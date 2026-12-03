import { Types } from "mongoose";
import { Course } from "../models/course.model.js";
import { Enrollment } from "../models/enrollment.model.js";
import { LiveSession } from "../models/live-session.model.js";
import { Notification } from "../models/notification.model.js";
import { User } from "../models/user.model.js";
import { QuizAttempt } from "../models/quiz-attempt.model.js";
import { CourseQuiz } from "../models/course-quiz.model.js";
import { AppError } from "./auth.service.js";
import { notificationService } from "./notification.service.js";

const DAY_MS = 86_400_000;

/** A learner is "at risk" when they've gone quiet or barely started (MEN-07). */
export const AT_RISK_RULES = {
  inactiveDays: 14,
  slowStartDays: 14,
  slowStartProgress: 25,
  quizFailAttempts: 2,
} as const;

type EnrollmentLean = {
  _id: Types.ObjectId;
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  progress: number;
  moduleProgress: Array<{ moduleId: Types.ObjectId; completed: boolean }>;
  status: "active" | "completed" | "dropped";
  enrolledAt: Date;
  lastAccessedAt: Date | null;
  createdAt: Date;
};

export function riskReasons(
  e: Pick<EnrollmentLean, "status" | "progress" | "enrolledAt" | "lastAccessedAt" | "createdAt"> & { quizStruggle?: string | undefined },
  now = new Date(),
): string[] {
  if (e.status !== "active" || e.progress >= 100) return [];
  const reasons: string[] = [];
  const enrolledAt = e.enrolledAt ?? e.createdAt;
  const lastSeen = e.lastAccessedAt ?? enrolledAt;
  const idleDays = Math.floor((now.getTime() - new Date(lastSeen).getTime()) / DAY_MS);
  const enrolledDays = Math.floor((now.getTime() - new Date(enrolledAt).getTime()) / DAY_MS);
  if (idleDays >= AT_RISK_RULES.inactiveDays) reasons.push(`No activity for ${idleDays} days`);
  if (enrolledDays > AT_RISK_RULES.slowStartDays && e.progress < AT_RISK_RULES.slowStartProgress) {
    reasons.push(`Only ${e.progress}% done after ${enrolledDays} days`);
  }
  if (e.quizStruggle) reasons.push(e.quizStruggle);
  return reasons;
}

/**
 * "studentId:courseId" → reason, for students still failing a quiz after
 * AT_RISK_RULES.quizFailAttempts or more tries.
 */
async function quizStruggles(mentorId: Types.ObjectId): Promise<Map<string, string>> {
  const rows = await QuizAttempt.aggregate<{
    _id: { studentId: Types.ObjectId; courseId: Types.ObjectId; quizId: Types.ObjectId };
    attempts: number;
    best: number;
    passed: boolean;
    pending: number;
  }>([
    { $match: { mentorId } },
    {
      $group: {
        _id: { studentId: "$studentId", courseId: "$courseId", quizId: "$quizId" },
        attempts: { $sum: 1 },
        best: { $max: "$percentage" },
        passed: { $max: "$passed" },
        pending: { $sum: { $cond: [{ $eq: ["$status", "pending_review"] }, 1, 0] } },
      },
    },
    { $match: { passed: false, pending: 0, attempts: { $gte: AT_RISK_RULES.quizFailAttempts } } },
  ]);
  if (rows.length === 0) return new Map();
  const titles = new Map(
    (await CourseQuiz.find({ _id: { $in: rows.map((r) => r._id.quizId) } }).select("title").lean()).map((q) => [
      q._id.toString(),
      q.title,
    ]),
  );
  const out = new Map<string, string>();
  for (const r of rows) {
    const key = `${r._id.studentId.toString()}:${r._id.courseId.toString()}`;
    if (!out.has(key)) {
      out.set(key, `Failing "${titles.get(r._id.quizId.toString()) ?? "quiz"}" (best ${r.best}% in ${r.attempts} tries)`);
    }
  }
  return out;
}

const withStruggle = <T extends { studentId: Types.ObjectId; courseId: Types.ObjectId }>(e: T, m: Map<string, string>) => ({
  ...e,
  quizStruggle: m.get(`${e.studentId.toString()}:${e.courseId.toString()}`),
});

class MentorPortalService {
  private async myCourses(mentorId: string) {
    return Course.find({ mentorId: new Types.ObjectId(mentorId) })
      .select("_id title modules isPublished")
      .lean();
  }

  async getDashboard(mentorId: string) {
    const mid = new Types.ObjectId(mentorId);
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
    const twoWeeksAgo = new Date(now.getTime() - 14 * DAY_MS);

    const [courses, enrollments, sessions, me] = await Promise.all([
      this.myCourses(mentorId),
      Enrollment.find({ mentorId: mid, status: { $ne: "dropped" } })
        .select("studentId courseId progress status enrolledAt lastAccessedAt createdAt moduleProgress")
        .lean<EnrollmentLean[]>(),
      LiveSession.find({ mentorId: mid, status: { $ne: "cancelled" } })
        .select("scheduledAt status attendeeCount")
        .lean(),
      User.findById(mid).select("profileCompletion").lean(),
    ]);

    const studentIds = new Set(enrollments.map((e) => e.studentId.toString()));
    const enrolledAt = (e: EnrollmentLean) => new Date(e.enrolledAt ?? e.createdAt);
    const last7 = enrollments.filter((e) => enrolledAt(e) >= weekAgo).length;
    const prev7 = enrollments.filter((e) => enrolledAt(e) >= twoWeeksAgo && enrolledAt(e) < weekAgo).length;
    const avgCompletion = enrollments.length
      ? Math.round(enrollments.reduce((s, e) => s + (e.progress ?? 0), 0) / enrollments.length)
      : 0;
    const completedEnrollments = enrollments.filter((e) => e.status === "completed" || e.progress >= 100).length;
    const struggles = await quizStruggles(mid);
    const atRisk = enrollments.filter((e) => riskReasons(withStruggle(e, struggles), now).length > 0).length;

    const upcoming = sessions.filter((s) => s.status === "scheduled" && new Date(s.scheduledAt) > now).length;
    const completedSessions = sessions.filter((s) => s.status === "completed").length;
    const totalAttendees = sessions.reduce((sum, s) => sum + (s.attendeeCount ?? 0), 0);

    // Top learners: highest average progress across this mentor's courses.
    const byStudent = new Map<string, { total: number; n: number }>();
    for (const e of enrollments) {
      const k = e.studentId.toString();
      const cur = byStudent.get(k) ?? { total: 0, n: 0 };
      cur.total += e.progress ?? 0;
      cur.n += 1;
      byStudent.set(k, cur);
    }
    const ranked = [...byStudent.entries()]
      .map(([id, v]) => ({ id, avg: Math.round(v.total / v.n), courses: v.n }))
      .filter((r) => r.avg > 0)
      .sort((a, b) => b.avg - a.avg || b.courses - a.courses)
      .slice(0, 5);
    const names = await User.find({ _id: { $in: ranked.map((r) => r.id) } })
      .select("name avatar")
      .lean();
    const nameById = new Map(names.map((u) => [u._id.toString(), u]));

    return {
      profileCompletion: me?.profileCompletion ?? 0,
      courses: { total: courses.length, published: courses.filter((c) => c.isPublished).length },
      students: {
        total: studentIds.size,
        enrollments: enrollments.length,
        newLast7: last7,
        newPrev7: prev7,
      },
      completion: { average: avgCompletion, completedEnrollments, atRisk },
      sessions: { total: sessions.length, upcoming, completed: completedSessions, totalAttendees },
      topStudents: ranked.map((r) => ({
        id: r.id,
        name: nameById.get(r.id)?.name ?? "Student",
        avatar: nameById.get(r.id)?.avatar ?? null,
        progress: r.avg,
        courses: r.courses,
      })),
    };
  }

  /** Every enrollment in this mentor's courses with real progress and risk flags (MEN-06/07). */
  async listStudents(mentorId: string, opts: { courseId?: string; atRiskOnly?: boolean; q?: string } = {}) {
    const mid = new Types.ObjectId(mentorId);
    const now = new Date();
    const courses = await this.myCourses(mentorId);
    const courseById = new Map(courses.map((c) => [c._id.toString(), c]));

    const filter: Record<string, unknown> = { mentorId: mid };
    if (opts.courseId) {
      if (!courseById.has(opts.courseId)) throw new AppError(404, "Course not found");
      filter["courseId"] = new Types.ObjectId(opts.courseId);
    }
    const enrollments = await Enrollment.find(filter)
      .sort({ updatedAt: -1 })
      .lean<EnrollmentLean[]>();
    const struggles = await quizStruggles(mid);

    const students = await User.find({ _id: { $in: [...new Set(enrollments.map((e) => e.studentId.toString()))] } })
      .select("name email avatar college branch")
      .lean();
    const studentById = new Map(students.map((u) => [u._id.toString(), u]));

    const q = opts.q?.trim().toLowerCase();
    let rows = enrollments.map((e) => {
      const course = courseById.get(e.courseId.toString());
      const st = studentById.get(e.studentId.toString());
      const required = new Set(
        (course?.modules ?? [])
          .filter((m) => (m as { isRequired?: boolean }).isRequired ?? true)
          .map((m) => String((m as { _id?: unknown })._id)),
      );
      const totalModules = required.size;
      const completedModules = (e.moduleProgress ?? []).filter(
        (m) => m.completed && required.has(m.moduleId.toString()),
      ).length;
      const reasons = riskReasons(withStruggle(e, struggles), now);
      return {
        enrollmentId: e._id.toString(),
        studentId: e.studentId.toString(),
        name: st?.name ?? "Student",
        email: st?.email ?? "",
        avatar: st?.avatar ?? null,
        college: st?.college ?? null,
        branch: st?.branch ?? null,
        courseId: e.courseId.toString(),
        courseTitle: course?.title ?? "Course",
        progress: Math.round(e.progress ?? 0),
        completedModules,
        totalModules,
        status: e.status,
        enrolledAt: new Date(e.enrolledAt ?? e.createdAt).toISOString(),
        lastActiveAt: e.lastAccessedAt ? new Date(e.lastAccessedAt).toISOString() : null,
        atRisk: reasons.length > 0,
        riskReasons: reasons,
      };
    });
    if (q) rows = rows.filter((r) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q));
    if (opts.atRiskOnly) rows = rows.filter((r) => r.atRisk);

    return {
      students: rows,
      summary: {
        enrollments: rows.length,
        uniqueStudents: new Set(rows.map((r) => r.studentId)).size,
        atRisk: rows.filter((r) => r.atRisk).length,
        averageProgress: rows.length ? Math.round(rows.reduce((s, r) => s + r.progress, 0) / rows.length) : 0,
      },
      courses: courses.map((c) => ({ id: c._id.toString(), title: c.title })),
      rules: AT_RISK_RULES,
    };
  }

  /** One student's progress across this mentor's courses, module by module (MEN-06). */
  async getStudentProgress(mentorId: string, studentId: string) {
    if (!Types.ObjectId.isValid(studentId)) throw new AppError(404, "Student not found");
    if (!(await this.isMyStudent(mentorId, studentId))) {
      throw new AppError(403, "This student isn't in your courses or sessions");
    }
    const mid = new Types.ObjectId(mentorId);
    const sid = new Types.ObjectId(studentId);
    const now = new Date();
    const [student, enrollments, sessions, notes] = await Promise.all([
      User.findById(sid).select("name email avatar college branch cgpa semester studentSkills verifiedSkills").lean(),
      Enrollment.find({ mentorId: mid, studentId: sid }).lean<EnrollmentLean[]>(),
      LiveSession.find({ mentorId: mid, attendees: sid }).select("topic scheduledAt status").sort({ scheduledAt: -1 }).lean(),
      Notification.countDocuments({ senderId: mid, userId: sid, type: "guidance_note" }),
    ]);
    if (!student) throw new AppError(404, "Student not found");
    const courses = await Course.find({ _id: { $in: enrollments.map((e) => e.courseId) } })
      .select("title modules")
      .lean();
    const courseById = new Map(courses.map((c) => [c._id.toString(), c]));
    const struggles = await quizStruggles(mid);

    return {
      student: {
        id: student._id.toString(),
        name: student.name,
        email: student.email,
        avatar: student.avatar ?? null,
        college: student.college ?? null,
        branch: student.branch ?? null,
        cgpa: student.cgpa ?? null,
        semester: student.semester ?? null,
        skills: student.studentSkills ?? [],
        verifiedSkills: (student.verifiedSkills ?? []).map((v) => ({ skill: v.skill, score: v.score })),
      },
      courses: enrollments.map((e) => {
        const course = courseById.get(e.courseId.toString());
        const done = new Map(
          (e.moduleProgress ?? []).filter((m) => m.completed).map((m) => [m.moduleId.toString(), m as { completedAt?: Date | null }]),
        );
        const modules = [...(course?.modules ?? [])]
          .sort((a, b) => a.order - b.order)
          .map((m) => {
            const id = String((m as { _id?: unknown })._id);
            const entry = done.get(id);
            return {
              id,
              title: m.title,
              isRequired: (m as { isRequired?: boolean }).isRequired ?? true,
              completed: !!entry,
              completedAt: entry?.completedAt ? new Date(entry.completedAt).toISOString() : null,
            };
          });
        const reasons = riskReasons(withStruggle(e, struggles), now);
        return {
          courseId: e.courseId.toString(),
          courseTitle: course?.title ?? "Course",
          progress: Math.round(e.progress ?? 0),
          status: e.status,
          enrolledAt: new Date(e.enrolledAt ?? e.createdAt).toISOString(),
          lastActiveAt: e.lastAccessedAt ? new Date(e.lastAccessedAt).toISOString() : null,
          completedModules: modules.filter((m) => m.completed && m.isRequired).length,
          totalModules: modules.filter((m) => m.isRequired).length,
          modules,
          atRisk: reasons.length > 0,
          riskReasons: reasons,
        };
      }),
      sessionsAttended: sessions.map((s) => ({
        id: s._id.toString(),
        topic: s.topic,
        scheduledAt: new Date(s.scheduledAt).toISOString(),
        status: s.status,
      })),
      notesSent: notes,
    };
  }

  /** Students this mentor may message: enrolled in their courses or attended their sessions. */
  private async isMyStudent(mentorId: string, studentId: string) {
    const mid = new Types.ObjectId(mentorId);
    const sid = new Types.ObjectId(studentId);
    const [enrolled, attended] = await Promise.all([
      Enrollment.exists({ mentorId: mid, studentId: sid }),
      LiveSession.exists({ mentorId: mid, attendees: sid }),
    ]);
    return !!enrolled || !!attended;
  }

  async sendNote(mentorId: string, input: { studentId: string; message: string; title?: string | undefined }) {
    if (!Types.ObjectId.isValid(input.studentId)) throw new AppError(404, "Student not found");
    const [student, mentor] = await Promise.all([
      User.findById(input.studentId).select("name role").lean(),
      User.findById(mentorId).select("name").lean(),
    ]);
    if (!student || student.role !== "student") throw new AppError(404, "Student not found");
    if (!(await this.isMyStudent(mentorId, input.studentId))) {
      throw new AppError(403, "You can only message students enrolled in your courses or sessions");
    }
    const n = await notificationService.create({
      userId: new Types.ObjectId(input.studentId),
      title: input.title?.trim() || `Note from ${mentor?.name ?? "your mentor"}`,
      message: input.message.trim(),
      type: "guidance_note",
      priority: "medium",
      link: "/student/notifications",
      senderId: mentorId,
      ...(mentor?.name ? { senderName: mentor.name } : {}),
    });
    return { id: n._id.toString(), studentName: student.name, sentAt: n.createdAt.toISOString() };
  }

  /** Notes this mentor has sent, newest first, with read receipts. */
  async listSentNotes(mentorId: string, limit = 50) {
    const notes = await Notification.find({ senderId: new Types.ObjectId(mentorId), type: "guidance_note" })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    const users = await User.find({ _id: { $in: notes.map((n) => n.userId) } })
      .select("name avatar")
      .lean();
    const byId = new Map(users.map((u) => [u._id.toString(), u]));
    return notes.map((n) => ({
      id: n._id.toString(),
      studentId: n.userId.toString(),
      studentName: byId.get(n.userId.toString())?.name ?? "Student",
      title: n.title,
      message: n.message,
      read: n.read,
      sentAt: new Date(n.createdAt).toISOString(),
    }));
  }
}

export const mentorPortalService = new MentorPortalService();
