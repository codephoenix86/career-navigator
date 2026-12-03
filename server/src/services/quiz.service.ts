import { Types } from "mongoose";
import { Course } from "../models/course.model.js";
import { Enrollment } from "../models/enrollment.model.js";
import { User } from "../models/user.model.js";
import { CourseQuiz, type ICourseQuiz, type IQuizQuestion } from "../models/course-quiz.model.js";
import { QuizAttempt, type IQuizAnswer, type IQuizAttempt } from "../models/quiz-attempt.model.js";
import { notificationService } from "./notification.service.js";
import { AppError } from "./auth.service.js";
import type {
  CreateQuizInput,
  GradeAttemptInput,
  QuizQuestionInput,
  SubmitAttemptInput,
  UpdateQuizInput,
} from "../validators/quiz.validator.js";

const oid = (id: string) => new Types.ObjectId(id);
const pct = (score: number, max: number) => (max > 0 ? Math.round((score / max) * 100) : 0);
const totalPoints = (qs: Pick<IQuizQuestion, "points">[]) => qs.reduce((s, q) => s + q.points, 0);

const toQuestionDoc = (q: QuizQuestionInput) => ({
  ...(q.id ? { _id: oid(q.id) } : {}),
  text: q.text,
  type: q.type,
  options: q.type === "mcq" ? q.options : [],
  correctIndex: q.type === "mcq" ? q.correctIndex : null,
  sampleAnswer: q.type === "short_answer" ? q.sampleAnswer : "",
  explanation: q.explanation,
  points: q.points,
});

const questionDto = (q: IQuizQuestion) => ({
  id: q._id.toString(),
  text: q.text,
  type: q.type,
  options: q.options,
  correctIndex: q.correctIndex,
  sampleAnswer: q.sampleAnswer,
  explanation: q.explanation,
  points: q.points,
});

/** Recompute score/status from per-answer points. */
function finalize(attempt: Pick<IQuizAttempt, "answers">, passingScore: number) {
  const pending = attempt.answers.some((a) => a.awardedPoints == null);
  const score = attempt.answers.reduce((s, a) => s + (a.awardedPoints ?? 0), 0);
  const maxScore = attempt.answers.reduce((s, a) => s + a.maxPoints, 0);
  const percentage = pct(score, maxScore);
  return {
    score,
    maxScore,
    percentage,
    status: pending ? ("pending_review" as const) : ("graded" as const),
    passed: !pending && percentage >= passingScore,
  };
}

class QuizService {
  // ── Mentor ────────────────────────────────────────

  private async ownQuiz(mentorId: string, quizId: string) {
    if (!Types.ObjectId.isValid(quizId)) throw new AppError(404, "Quiz not found");
    const quiz = await CourseQuiz.findById(quizId);
    if (!quiz) throw new AppError(404, "Quiz not found");
    if (quiz.mentorId.toString() !== mentorId) throw new AppError(403, "Not allowed to manage this quiz");
    return quiz;
  }

  private mentorQuizDto(quiz: ICourseQuiz, courseTitle: string, attemptCount: number) {
    return {
      id: quiz._id.toString(),
      courseId: quiz.courseId.toString(),
      courseTitle,
      title: quiz.title,
      description: quiz.description,
      maxAttempts: quiz.maxAttempts,
      passingScore: quiz.passingScore,
      isPublished: quiz.isPublished,
      publishedAt: quiz.publishedAt?.toISOString() ?? null,
      questions: quiz.questions.map(questionDto),
      totalPoints: totalPoints(quiz.questions),
      locked: attemptCount > 0,
      updatedAt: quiz.updatedAt.toISOString(),
    };
  }

  async listForMentor(mentorId: string) {
    const mid = oid(mentorId);
    const [quizzes, courses, stats] = await Promise.all([
      CourseQuiz.find({ mentorId: mid }).sort({ createdAt: -1 }).lean(),
      Course.find({ mentorId: mid }).select("title").sort({ title: 1 }).lean(),
      QuizAttempt.aggregate<{
        _id: Types.ObjectId;
        attempts: number;
        students: Types.ObjectId[];
        pending: number;
        best: { studentId: Types.ObjectId; best: number; passed: boolean }[];
      }>([
        { $match: { mentorId: mid } },
        { $sort: { percentage: -1 } },
        {
          $group: {
            _id: { quizId: "$quizId", studentId: "$studentId" },
            attempts: { $sum: 1 },
            best: { $first: "$percentage" },
            passed: { $max: "$passed" },
            pending: { $sum: { $cond: [{ $eq: ["$status", "pending_review"] }, 1, 0] } },
          },
        },
        {
          $group: {
            _id: "$_id.quizId",
            attempts: { $sum: "$attempts" },
            pending: { $sum: "$pending" },
            students: { $push: "$_id.studentId" },
            best: { $push: { studentId: "$_id.studentId", best: "$best", passed: "$passed" } },
          },
        },
      ]),
    ]);
    const titles = new Map(courses.map((c) => [c._id.toString(), c.title]));
    const byQuiz = new Map(stats.map((s) => [s._id.toString(), s]));
    const enrolled = await Enrollment.aggregate<{ _id: Types.ObjectId; n: number }>([
      { $match: { mentorId: mid, status: { $in: ["active", "completed"] } } },
      { $group: { _id: "$courseId", n: { $sum: 1 } } },
    ]);
    const enrolledBy = new Map(enrolled.map((e) => [e._id.toString(), e.n]));

    return {
      courses: courses.map((c) => ({ id: c._id.toString(), title: c.title })),
      quizzes: quizzes.map((q) => {
        const s = byQuiz.get(q._id.toString());
        const studentCount = s?.students.length ?? 0;
        return {
          id: q._id.toString(),
          courseId: q.courseId.toString(),
          courseTitle: titles.get(q.courseId.toString()) ?? "Course",
          title: q.title,
          isPublished: q.isPublished,
          questionCount: q.questions.length,
          totalPoints: totalPoints(q.questions),
          maxAttempts: q.maxAttempts,
          passingScore: q.passingScore,
          enrolled: enrolledBy.get(q.courseId.toString()) ?? 0,
          stats: {
            attempts: s?.attempts ?? 0,
            students: studentCount,
            pendingReview: s?.pending ?? 0,
            averageBest: studentCount ? Math.round(s!.best.reduce((a, b) => a + b.best, 0) / studentCount) : null,
            passRate: studentCount ? pct(s!.best.filter((b) => b.passed).length, studentCount) : null,
          },
          updatedAt: q.updatedAt.toISOString(),
        };
      }),
    };
  }

  async create(mentorId: string, courseId: string, input: CreateQuizInput) {
    if (!Types.ObjectId.isValid(courseId)) throw new AppError(404, "Course not found");
    const course = await Course.findById(courseId).select("mentorId title").lean();
    if (!course) throw new AppError(404, "Course not found");
    if (course.mentorId.toString() !== mentorId) throw new AppError(403, "Not allowed to manage this course");
    const quiz = await CourseQuiz.create({
      courseId: course._id,
      mentorId: oid(mentorId),
      title: input.title,
      description: input.description ?? "",
      ...(input.maxAttempts != null ? { maxAttempts: input.maxAttempts } : {}),
      ...(input.passingScore != null ? { passingScore: input.passingScore } : {}),
      questions: (input.questions ?? []).map(toQuestionDoc),
    });
    return this.mentorQuizDto(quiz, course.title, 0);
  }

  async get(mentorId: string, quizId: string) {
    const quiz = await this.ownQuiz(mentorId, quizId);
    const [course, attempts] = await Promise.all([
      Course.findById(quiz.courseId).select("title").lean(),
      QuizAttempt.countDocuments({ quizId: quiz._id }),
    ]);
    return this.mentorQuizDto(quiz, course?.title ?? "Course", attempts);
  }

  async update(mentorId: string, quizId: string, input: UpdateQuizInput) {
    const quiz = await this.ownQuiz(mentorId, quizId);
    const attempts = await QuizAttempt.countDocuments({ quizId: quiz._id });
    if (input.questions && attempts > 0) {
      throw new AppError(409, "Questions are locked once students have attempted this quiz");
    }
    if (input.title != null) quiz.title = input.title;
    if (input.description != null) quiz.description = input.description;
    if (input.maxAttempts != null) quiz.maxAttempts = input.maxAttempts;
    if (input.passingScore != null) quiz.passingScore = input.passingScore;
    if (input.questions) quiz.set("questions", input.questions.map(toQuestionDoc));

    const publishingNow = input.isPublished === true && !quiz.isPublished;
    if (input.isPublished != null) {
      if (input.isPublished && quiz.questions.length === 0) {
        throw new AppError(400, "Add at least one question before publishing");
      }
      quiz.isPublished = input.isPublished;
    }
    if (publishingNow && !quiz.publishedAt) quiz.publishedAt = new Date();
    await quiz.save();

    const course = await Course.findById(quiz.courseId).select("title").lean();
    if (publishingNow) {
      const [students, mentor] = await Promise.all([
        Enrollment.find({ courseId: quiz.courseId, status: "active" }).distinct("studentId"),
        User.findById(mentorId).select("name").lean(),
      ]);
      await notificationService.createBulk({
        userIds: students,
        title: `New quiz: ${quiz.title}`,
        message: `A quiz was added to "${course?.title ?? "your course"}". ${quiz.questions.length} questions, pass mark ${quiz.passingScore}%.`,
        type: "assignment_created",
        link: `/student/courses/${quiz.courseId.toString()}`,
        senderId: mentorId,
        ...(mentor?.name ? { senderName: mentor.name } : {}),
      });
    }
    return this.mentorQuizDto(quiz, course?.title ?? "Course", attempts);
  }

  async remove(mentorId: string, quizId: string) {
    const quiz = await this.ownQuiz(mentorId, quizId);
    await Promise.all([QuizAttempt.deleteMany({ quizId: quiz._id }), quiz.deleteOne()]);
  }

  async results(mentorId: string, quizId: string) {
    const quiz = await this.ownQuiz(mentorId, quizId);
    const attempts = await QuizAttempt.find({ quizId: quiz._id }).sort({ submittedAt: -1 }).lean();
    const users = await User.find({ _id: { $in: attempts.map((a) => a.studentId) } })
      .select("name email")
      .lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    const questionStats = quiz.questions.map((q) => {
      const answers = attempts.flatMap((a) => a.answers.filter((x) => x.questionId.equals(q._id)));
      const graded = answers.filter((x) => x.awardedPoints != null);
      return {
        questionId: q._id.toString(),
        answered: answers.length,
        correctRate: graded.length ? pct(graded.filter((x) => x.awardedPoints === q.points).length, graded.length) : null,
      };
    });

    const bestByStudent = new Map<string, number>();
    for (const a of attempts) {
      const k = a.studentId.toString();
      bestByStudent.set(k, Math.max(bestByStudent.get(k) ?? 0, a.percentage));
    }
    const graded = attempts.filter((a) => a.status === "graded");

    return {
      quiz: { id: quiz._id.toString(), title: quiz.title, passingScore: quiz.passingScore, questions: quiz.questions.map(questionDto) },
      summary: {
        attempts: attempts.length,
        students: bestByStudent.size,
        pendingReview: attempts.length - graded.length,
        averageScore: graded.length ? Math.round(graded.reduce((s, a) => s + a.percentage, 0) / graded.length) : null,
        passRate: graded.length ? pct(graded.filter((a) => a.passed).length, graded.length) : null,
      },
      questionStats,
      attempts: attempts.map((a) => {
        const u = userMap.get(a.studentId.toString());
        return {
          id: a._id.toString(),
          studentId: a.studentId.toString(),
          studentName: u?.name ?? "Student",
          studentEmail: u?.email ?? "",
          attemptNumber: a.attemptNumber,
          score: a.score,
          maxScore: a.maxScore,
          percentage: a.percentage,
          passed: a.passed,
          status: a.status,
          feedback: a.feedback,
          submittedAt: a.submittedAt.toISOString(),
          answers: a.answers.map((x) => ({
            questionId: x.questionId.toString(),
            selectedIndex: x.selectedIndex,
            text: x.text,
            awardedPoints: x.awardedPoints,
            maxPoints: x.maxPoints,
          })),
        };
      }),
    };
  }

  async grade(mentorId: string, attemptId: string, input: GradeAttemptInput) {
    if (!Types.ObjectId.isValid(attemptId)) throw new AppError(404, "Attempt not found");
    const attempt = await QuizAttempt.findById(attemptId);
    if (!attempt) throw new AppError(404, "Attempt not found");
    if (attempt.mentorId.toString() !== mentorId) throw new AppError(403, "Not allowed to grade this attempt");
    const quiz = await CourseQuiz.findById(attempt.quizId).lean();
    if (!quiz) throw new AppError(404, "Quiz not found");

    const types = new Map(quiz.questions.map((q) => [q._id.toString(), q.type]));
    for (const g of input.grades) {
      const ans = attempt.answers.find((a) => a.questionId.toString() === g.questionId);
      if (!ans) throw new AppError(400, "Question is not part of this attempt");
      if (types.get(g.questionId) !== "short_answer") throw new AppError(400, "Only short answers are graded manually");
      ans.awardedPoints = Math.min(g.points, ans.maxPoints);
    }
    attempt.markModified("answers");
    if (input.feedback != null) attempt.feedback = input.feedback;
    const wasPending = attempt.status === "pending_review";
    Object.assign(attempt, finalize(attempt, quiz.passingScore));
    if (attempt.status === "graded") attempt.gradedAt = new Date();
    await attempt.save();

    if (wasPending && attempt.status === "graded") {
      await notificationService.create({
        userId: attempt.studentId,
        title: `Quiz graded: ${quiz.title}`,
        message: `You scored ${attempt.percentage}% — ${attempt.passed ? "passed" : `pass mark is ${quiz.passingScore}%`}.`,
        type: "assignment_graded",
        link: `/student/courses/${quiz.courseId.toString()}`,
        senderId: mentorId,
      });
    }
    return { id: attempt._id.toString(), ...finalize(attempt, quiz.passingScore), feedback: attempt.feedback };
  }

  // ── Student ───────────────────────────────────────

  private async assertEnrolled(studentId: string, courseId: Types.ObjectId | string) {
    const e = await Enrollment.exists({ studentId: oid(studentId), courseId, status: { $in: ["active", "completed"] } });
    if (!e) throw new AppError(403, "Enroll in this course to take its quizzes");
  }

  async listForStudent(studentId: string, courseId: string) {
    if (!Types.ObjectId.isValid(courseId)) throw new AppError(404, "Course not found");
    await this.assertEnrolled(studentId, courseId);
    const quizzes = await CourseQuiz.find({ courseId: oid(courseId), isPublished: true }).sort({ publishedAt: 1 }).lean();
    const attempts = await QuizAttempt.find({ studentId: oid(studentId), quizId: { $in: quizzes.map((q) => q._id) } })
      .select("quizId percentage passed status")
      .lean();
    return quizzes.map((q) => {
      const mine = attempts.filter((a) => a.quizId.equals(q._id));
      const best = mine.reduce<(typeof mine)[number] | null>((b, a) => (!b || a.percentage > b.percentage ? a : b), null);
      return {
        id: q._id.toString(),
        title: q.title,
        description: q.description,
        questionCount: q.questions.length,
        totalPoints: totalPoints(q.questions),
        maxAttempts: q.maxAttempts,
        passingScore: q.passingScore,
        attemptsUsed: mine.length,
        passed: mine.some((a) => a.passed),
        pendingReview: mine.some((a) => a.status === "pending_review"),
        bestScore: best?.percentage ?? null,
      };
    });
  }

  /** Correct answers are revealed once the student has passed or used every attempt. */
  private studentView(quiz: ICourseQuiz, attempts: IQuizAttempt[]) {
    const reveal = attempts.some((a) => a.passed) || attempts.length >= quiz.maxAttempts;
    const qMap = new Map(quiz.questions.map((q) => [q._id.toString(), q]));
    return {
      id: quiz._id.toString(),
      courseId: quiz.courseId.toString(),
      title: quiz.title,
      description: quiz.description,
      maxAttempts: quiz.maxAttempts,
      passingScore: quiz.passingScore,
      totalPoints: totalPoints(quiz.questions),
      revealAnswers: reveal,
      questions: quiz.questions.map((q) => ({
        id: q._id.toString(),
        text: q.text,
        type: q.type,
        options: q.options,
        points: q.points,
        ...(reveal ? { correctIndex: q.correctIndex, explanation: q.explanation } : {}),
      })),
      attempts: attempts.map((a) => ({
        id: a._id.toString(),
        attemptNumber: a.attemptNumber,
        score: a.score,
        maxScore: a.maxScore,
        percentage: a.percentage,
        passed: a.passed,
        status: a.status,
        feedback: a.feedback,
        submittedAt: a.submittedAt.toISOString(),
        answers: a.answers.map((x) => ({
          questionId: x.questionId.toString(),
          selectedIndex: x.selectedIndex,
          text: x.text,
          awardedPoints: x.awardedPoints,
          maxPoints: x.maxPoints,
          correct:
            x.awardedPoints == null ? null : qMap.get(x.questionId.toString())?.type === "mcq" ? x.awardedPoints > 0 : null,
        })),
      })),
    };
  }

  private async publishedQuiz(quizId: string) {
    if (!Types.ObjectId.isValid(quizId)) throw new AppError(404, "Quiz not found");
    const quiz = await CourseQuiz.findById(quizId);
    if (!quiz || !quiz.isPublished) throw new AppError(404, "Quiz not found");
    return quiz;
  }

  async getForStudent(studentId: string, quizId: string) {
    const quiz = await this.publishedQuiz(quizId);
    await this.assertEnrolled(studentId, quiz.courseId);
    const attempts = await QuizAttempt.find({ quizId: quiz._id, studentId: oid(studentId) }).sort({ attemptNumber: -1 }).lean();
    return this.studentView(quiz, attempts as IQuizAttempt[]);
  }

  async submit(studentId: string, quizId: string, input: SubmitAttemptInput) {
    const quiz = await this.publishedQuiz(quizId);
    await this.assertEnrolled(studentId, quiz.courseId);
    const sid = oid(studentId);
    const used = await QuizAttempt.countDocuments({ quizId: quiz._id, studentId: sid });
    if (used >= quiz.maxAttempts) throw new AppError(409, "No attempts left for this quiz");

    const given = new Map(input.answers.map((a) => [a.questionId, a]));
    const answers: IQuizAnswer[] = quiz.questions.map((q) => {
      const a = given.get(q._id.toString());
      if (q.type === "mcq") {
        const sel = a?.selectedIndex ?? null;
        return {
          questionId: q._id,
          selectedIndex: sel,
          text: "",
          awardedPoints: sel != null && sel === q.correctIndex ? q.points : 0,
          maxPoints: q.points,
        };
      }
      const text = (a?.text ?? "").trim();
      // Blank short answers score zero straight away; the rest wait for the mentor.
      return { questionId: q._id, selectedIndex: null, text, awardedPoints: text ? null : 0, maxPoints: q.points };
    });
    const result = finalize({ answers }, quiz.passingScore);

    try {
      await QuizAttempt.create({
        quizId: quiz._id,
        courseId: quiz.courseId,
        mentorId: quiz.mentorId,
        studentId: sid,
        attemptNumber: used + 1,
        answers,
        ...result,
        gradedAt: result.status === "graded" ? new Date() : null,
      });
    } catch (e) {
      if ((e as { code?: number }).code === 11000) throw new AppError(409, "This attempt was already submitted");
      throw e;
    }

    if (result.status === "pending_review") {
      const student = await User.findById(studentId).select("name").lean();
      await notificationService.create({
        userId: quiz.mentorId,
        title: `Quiz needs grading: ${quiz.title}`,
        message: `${student?.name ?? "A student"} submitted short answers for review.`,
        type: "submission_received",
        link: `/mentor/quizzes/${quiz._id.toString()}/results`,
        senderId: studentId,
        ...(student?.name ? { senderName: student.name } : {}),
      });
    }
    return this.getForStudent(studentId, quizId);
  }
}

export const quizService = new QuizService();
