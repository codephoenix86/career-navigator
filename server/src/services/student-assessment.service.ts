import { isValidObjectId, Types } from "mongoose";
import { AssessmentResult } from "../models/assessment-result.model.js";
import { User } from "../models/user.model.js";
import { Job } from "../models/job.model.js";
import { Course } from "../models/course.model.js";
import { AssessmentRequest } from "../models/assessment-request.model.js";
import {
  ASSESSMENT_TOPICS,
  QUESTION_BY_ID,
  QUESTIONS_BY_TOPIC,
} from "../data/assessment-bank.js";
import { canonicalSkillKey } from "../utils/skill-taxonomy.js";
import { AppError } from "./auth.service.js";

export const PASS_MARK = 75;
export const SECONDS_PER_QUESTION = 90;
/** Time limits a student can choose, in minutes (15 min to 1.5 h). */
export const DURATION_OPTIONS_MINUTES = [15, 20, 30, 40, 50, 60, 70, 80, 90] as const;
export const DEFAULT_DURATION_MINUTES = 15;
export const MIN_QUESTIONS = 10;
export const MAX_QUESTIONS = 60;

/**
 * Questions for a time limit: 5 questions per 10 minutes (15 min → 10,
 * 30 min → 15 … 90 min → 45), at least MIN_QUESTIONS, and never more than the
 * topic's bank holds.
 */
export function questionsForDuration(durationMinutes: number, poolSize: number): number {
  const byTime = Math.round(durationMinutes / 10) * 5;
  return Math.min(poolSize, MAX_QUESTIONS, Math.max(MIN_QUESTIONS, byTime));
}
/** Network/clock slack after the timer hits zero before a submission is refused. */
const SUBMIT_GRACE_SECONDS = 30;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

class StudentAssessmentService {
  /** Topics with the student's best score and verification state. */
  async listTopics(studentId: string) {
    const sid = new Types.ObjectId(studentId);
    const [best, user, jobSkills, courseSkills, myRequests] = await Promise.all([
      AssessmentResult.aggregate<{ _id: string; best: number; attempts: number }>([
        { $match: { studentId: sid, status: "submitted" } },
        { $group: { _id: "$topic", best: { $max: "$score" }, attempts: { $sum: 1 } } },
      ]),
      User.findById(studentId).select("verifiedSkills").lean(),
      Job.distinct("skills", { isActive: true }),
      Course.distinct("skills", { isPublished: true }),
      AssessmentRequest.find({ requestedBy: sid }).select("key label requestCount").lean(),
    ]);

    // Every skill people actually hire or teach for, de-duplicated by canonical key,
    // so the search box can suggest real skills (not only the ones with tests).
    const known = new Map<string, string>();
    for (const skill of [...(jobSkills as string[]), ...(courseSkills as string[])]) {
      const key = canonicalSkillKey(skill);
      if (key && !known.has(key)) known.set(key, skill.trim());
    }
    const bestByTopic = new Map(best.map((b) => [b._id, b]));
    const verified = new Set((user?.verifiedSkills ?? []).map((v) => canonicalSkillKey(v.skill)));

    return {
      passMark: PASS_MARK,
      secondsPerQuestion: SECONDS_PER_QUESTION,
      durationOptionsMinutes: DURATION_OPTIONS_MINUTES,
      defaultDurationMinutes: DEFAULT_DURATION_MINUTES,
      minQuestions: MIN_QUESTIONS,
      maxQuestions: MAX_QUESTIONS,
      topics: ASSESSMENT_TOPICS.map((t) => ({
        key: t.key,
        label: t.label,
        description: t.description,
        verifies: t.verifies,
        questionCount: QUESTIONS_BY_TOPIC.get(t.key)?.length ?? 0,
        bestScore: bestByTopic.get(t.key)?.best ?? null,
        attempts: bestByTopic.get(t.key)?.attempts ?? 0,
        verified: t.verifies.every((s) => verified.has(canonicalSkillKey(s))),
      })),
      knownSkills: [...known.values()].sort((a, b) => a.localeCompare(b)),
      myRequests: myRequests.map((r) => ({ key: r.key, label: r.label, requestCount: r.requestCount })),
    };
  }

  /**
   * Record that a student wants a test for a skill we don't assess yet.
   * Idempotent per student; returns how many students have asked for it.
   */
  async requestSkill(studentId: string, rawSkill: string) {
    const label = rawSkill.trim().replace(/\s+/g, " ");
    const key = canonicalSkillKey(label);
    if (!key || label.length > 60) {
      throw new AppError(400, "Enter a skill name (up to 60 characters)");
    }

    const covered = ASSESSMENT_TOPICS.some(
      (t) => canonicalSkillKey(t.label) === key || t.verifies.some((s) => canonicalSkillKey(s) === key),
    );
    if (covered) {
      throw new AppError(409, "A test for this skill already exists — pick it from the list");
    }

    const sid = new Types.ObjectId(studentId);
    const existing = await AssessmentRequest.findOne({ key }).select("requestedBy").lean();
    const alreadyRequested = Boolean(existing?.requestedBy.some((id) => id.equals(sid)));

    const doc = await AssessmentRequest.findOneAndUpdate(
      { key },
      alreadyRequested
        ? {}
        : { $setOnInsert: { label }, $addToSet: { requestedBy: sid }, $inc: { requestCount: 1 } },
      { upsert: true, new: true },
    ).lean();

    return {
      key,
      label: doc?.label ?? label,
      requestCount: doc?.requestCount ?? 1,
      alreadyRequested,
    };
  }

  /** Start an attempt: fix the questions and deadline server-side; never send answers. */
  async start(
    studentId: string,
    topicKey: string,
    requestedCount: number | undefined,
    durationMinutes: number | undefined,
  ) {
    if (
      durationMinutes !== undefined &&
      !(DURATION_OPTIONS_MINUTES as readonly number[]).includes(durationMinutes)
    ) {
      throw new AppError(400, "Choose a time limit between 15 minutes and 1.5 hours");
    }
    const topic = ASSESSMENT_TOPICS.find((t) => t.key === topicKey);
    const pool = QUESTIONS_BY_TOPIC.get(topicKey) ?? [];
    if (!topic || pool.length === 0) {
      throw new AppError(400, "Unknown assessment topic");
    }

    // The time limit decides how many questions are asked (requestedCount is
    // only honoured for older clients that don't send a duration).
    const count =
      durationMinutes !== undefined
        ? questionsForDuration(durationMinutes, pool.length)
        : Math.min(pool.length, Math.max(MIN_QUESTIONS, Math.min(MAX_QUESTIONS, requestedCount ?? MIN_QUESTIONS)));

    // Cover every question type first, then fill randomly.
    const selected = new Map<number, (typeof pool)[number]>();
    for (const type of ["concept", "code", "debug", "scenario"] as const) {
      const pick = shuffle(pool.filter((q) => q.type === type))[0];
      if (pick && selected.size < count) selected.set(pick.id, pick);
    }
    for (const question of shuffle(pool)) {
      if (selected.size >= count) break;
      selected.set(question.id, question);
    }
    const questions = shuffle([...selected.values()]);

    // Abandon any earlier unfinished attempt on this topic.
    await AssessmentResult.updateMany(
      { studentId, topic: topic.key, status: "in_progress" },
      { status: "expired" },
    );

    const startedAt = new Date();
    const durationSeconds = (durationMinutes ?? DEFAULT_DURATION_MINUTES) * 60;
    const attempt = await AssessmentResult.create({
      studentId,
      topic: topic.key,
      topicLabel: topic.label,
      questionIds: questions.map((q) => q.id),
      totalQuestions: questions.length,
      startedAt,
      expiresAt: new Date(startedAt.getTime() + durationSeconds * 1000),
    });

    return {
      attemptId: attempt._id.toString(),
      topic: { key: topic.key, label: topic.label },
      durationSeconds,
      expiresAt: attempt.expiresAt,
      passMark: PASS_MARK,
      questions: questions.map((q, idx) => ({
        index: idx,
        type: q.type,
        question: q.question,
        options: q.options,
      })),
    };
  }

  /** Score an attempt on the server, persist it, and verify the skill on a pass. */
  async submit(studentId: string, attemptId: string, rawAnswers: Array<number | null>) {
    if (!isValidObjectId(attemptId)) throw new AppError(404, "Assessment not found");

    const attempt = await AssessmentResult.findOne({ _id: attemptId, studentId });
    if (!attempt) throw new AppError(404, "Assessment not found");
    if (attempt.status === "submitted") throw new AppError(409, "This assessment was already submitted");
    if (attempt.status === "expired") throw new AppError(410, "This assessment is no longer active");

    const now = new Date();
    if (now.getTime() > attempt.expiresAt.getTime() + SUBMIT_GRACE_SECONDS * 1000) {
      attempt.status = "expired";
      await attempt.save();
      throw new AppError(410, "Time is up — this assessment has expired");
    }

    const questions = attempt.questionIds.map((id) => QUESTION_BY_ID.get(id));
    const answers = questions.map((question, idx) => {
      const a = rawAnswers[idx];
      return question && typeof a === "number" && Number.isInteger(a) && a >= 0 && a < question.options.length
        ? a
        : null;
    });
    const correctCount = questions.reduce(
      (n, question, idx) => (question && answers[idx] === question.correct ? n + 1 : n),
      0,
    );
    const score = Math.round((correctCount / attempt.totalQuestions) * 100);
    const passed = score >= PASS_MARK;

    attempt.answers = answers;
    attempt.correctCount = correctCount;
    attempt.score = score;
    attempt.passed = passed;
    attempt.status = "submitted";
    attempt.submittedAt = now;
    attempt.timeSpentSeconds = Math.min(
      Math.round((now.getTime() - attempt.startedAt.getTime()) / 1000),
      Math.round((attempt.expiresAt.getTime() - attempt.startedAt.getTime()) / 1000),
    );
    await attempt.save();

    const newlyVerified = passed ? await this.verifySkills(studentId, attempt) : [];

    return {
      resultId: attempt._id.toString(),
      topic: { key: attempt.topic, label: attempt.topicLabel },
      score,
      passed,
      passMark: PASS_MARK,
      correctCount,
      totalQuestions: attempt.totalQuestions,
      timeSpentSeconds: attempt.timeSpentSeconds,
      newlyVerified,
      review: questions.map((question, idx) => ({
        index: idx,
        type: question?.type ?? "concept",
        question: question?.question ?? "",
        options: question?.options ?? [],
        selected: answers[idx],
        correct: question?.correct ?? -1,
        explanation: question?.explanation ?? "",
      })),
    };
  }

  /**
   * Add the topic's skills to verifiedSkills (keeping the best score) and to the
   * profile's skills if missing. Returns skills verified for the first time.
   */
  private async verifySkills(
    studentId: string,
    attempt: { _id: Types.ObjectId; topic: string; score: number; submittedAt: Date | null },
  ): Promise<string[]> {
    const topic = ASSESSMENT_TOPICS.find((t) => t.key === attempt.topic);
    if (!topic) return [];
    const user = await User.findById(studentId);
    if (!user) return [];

    const newlyVerified: string[] = [];
    for (const skill of topic.verifies) {
      const key = canonicalSkillKey(skill);
      const existing = user.verifiedSkills.find((v) => canonicalSkillKey(v.skill) === key);
      if (!existing) {
        user.verifiedSkills.push({
          skill,
          score: attempt.score,
          verifiedAt: attempt.submittedAt ?? new Date(),
          resultId: attempt._id,
        });
        newlyVerified.push(skill);
      } else if (attempt.score > existing.score) {
        existing.score = attempt.score;
        existing.verifiedAt = attempt.submittedAt ?? new Date();
        existing.resultId = attempt._id;
      }
      if (!user.studentSkills.some((s) => canonicalSkillKey(s) === key)) {
        user.studentSkills.push(skill);
      }
    }
    user.markModified("verifiedSkills");
    await user.save();
    return newlyVerified;
  }

  /** Submitted attempts, newest first. */
  async history(studentId: string) {
    const rows = await AssessmentResult.find({ studentId, status: "submitted" })
      .sort({ submittedAt: -1 })
      .limit(50)
      .select("topic topicLabel score passed correctCount totalQuestions timeSpentSeconds submittedAt")
      .lean();
    return {
      results: rows.map((r) => ({
        id: r._id.toString(),
        topic: r.topic,
        topicLabel: r.topicLabel,
        score: r.score,
        passed: r.passed,
        correctCount: r.correctCount,
        totalQuestions: r.totalQuestions,
        timeSpentSeconds: r.timeSpentSeconds,
        submittedAt: r.submittedAt,
      })),
    };
  }
}

export const studentAssessmentService = new StudentAssessmentService();
