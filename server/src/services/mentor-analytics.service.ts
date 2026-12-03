import { Types } from "mongoose";
import { Course } from "../models/course.model.js";
import { Enrollment } from "../models/enrollment.model.js";
import { LiveSession } from "../models/live-session.model.js";
import { QuizAttempt } from "../models/quiz-attempt.model.js";
import { SessionAttendance } from "../models/session-attendance.model.js";
import { mentorPortalService } from "./mentor-portal.service.js";

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : null);
const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

/** Spreadsheet-safe CSV cell. */
const cell = (v: unknown) => {
  let t = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

type QuizRow = { courseId: Types.ObjectId; studentId: Types.ObjectId; quizId: Types.ObjectId; attempts: number; best: number; passed: boolean };

/** Best result per student per quiz, for graded attempts only. */
async function quizBests(mentorId: Types.ObjectId) {
  const rows = await QuizAttempt.aggregate<{ _id: Omit<QuizRow, "attempts" | "best" | "passed">; attempts: number; best: number; passed: boolean }>([
    { $match: { mentorId, status: "graded" } },
    {
      $group: {
        _id: { courseId: "$courseId", studentId: "$studentId", quizId: "$quizId" },
        attempts: { $sum: 1 },
        best: { $max: "$percentage" },
        passed: { $max: "$passed" },
      },
    },
  ]);
  return rows.map<QuizRow>((r) => ({ ...r._id, attempts: r.attempts, best: r.best, passed: r.passed }));
}

class MentorAnalyticsService {
  /** MEN-11: per-course, per-session and overall teaching metrics. */
  async overview(mentorId: string) {
    const mid = new Types.ObjectId(mentorId);
    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [courses, enrollments, quizRows, sessions] = await Promise.all([
      Course.find({ mentorId: mid }).select("title isPublished").lean(),
      Enrollment.find({ mentorId: mid, status: { $ne: "dropped" } })
        .select("courseId studentId progress status enrolledAt createdAt")
        .lean(),
      quizBests(mid),
      LiveSession.find({ mentorId: mid, status: { $ne: "cancelled" }, scheduledAt: { $lte: now } })
        .select("topic date time scheduledAt maxAttendees attendees status")
        .sort({ scheduledAt: -1 })
        .limit(30)
        .lean(),
    ]);
    const attendance = await SessionAttendance.aggregate<{ _id: Types.ObjectId; present: number; marked: number }>([
      { $match: { sessionId: { $in: sessions.map((s) => s._id) } } },
      { $group: { _id: "$sessionId", present: { $sum: { $cond: ["$attended", 1, 0] } }, marked: { $sum: 1 } } },
    ]);
    const attBy = new Map(attendance.map((a) => [a._id.toString(), a]));

    const perCourse = courses
      .map((c) => {
        const id = c._id.toString();
        const es = enrollments.filter((e) => e.courseId.toString() === id);
        const qs = quizRows.filter((q) => q.courseId.toString() === id);
        return {
          courseId: id,
          title: c.title,
          isPublished: c.isPublished,
          enrolled: es.length,
          completed: es.filter((e) => e.status === "completed" || e.progress >= 100).length,
          averageProgress: avg(es.map((e) => e.progress ?? 0)),
          averageQuizScore: avg(qs.map((q) => q.best)),
          quizPassRate: pct(qs.filter((q) => q.passed).length, qs.length),
        };
      })
      .sort((a, b) => b.enrolled - a.enrolled);

    const perSession = sessions.map((s) => {
      const a = attBy.get(s._id.toString());
      return {
        sessionId: s._id.toString(),
        topic: s.topic,
        date: s.date,
        time: s.time,
        capacity: s.maxAttendees,
        registered: s.attendees.length,
        marked: a?.marked ?? 0,
        present: a?.present ?? 0,
        attendanceRate: a ? pct(a.present, s.attendees.length) : null,
      };
    });

    const months = Array.from({ length: 6 }, (_, i) => new Date(sixMonthsAgo.getFullYear(), sixMonthsAgo.getMonth() + i, 1));
    const enrollmentTrend = months.map((m) => {
      const next = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      return {
        month: m.toLocaleString("en", { month: "short", year: "2-digit" }),
        enrollments: enrollments.filter((e) => {
          const d = new Date(e.enrolledAt ?? e.createdAt);
          return d >= m && d < next;
        }).length,
      };
    });

    const taught = new Set([
      ...enrollments.map((e) => e.studentId.toString()),
      ...sessions.flatMap((s) => s.attendees.map((a) => a.toString())),
    ]);
    const withEnrollments = perCourse.filter((c) => c.enrolled > 0);
    const markedSessions = perSession.filter((s) => s.attendanceRate != null);

    return {
      overall: {
        studentsTaught: taught.size,
        enrollments: enrollments.length,
        completionRate: pct(enrollments.filter((e) => e.status === "completed" || e.progress >= 100).length, enrollments.length),
        averageQuizScore: avg(quizRows.map((q) => q.best)),
        averageAttendanceRate: avg(markedSessions.map((s) => s.attendanceRate!)),
        mostPopularCourse: withEnrollments[0] ? { title: withEnrollments[0].title, enrolled: withEnrollments[0].enrolled } : null,
        topPerformingCourse: (() => {
          const best = [...withEnrollments].sort((a, b) => (b.averageProgress ?? 0) - (a.averageProgress ?? 0))[0];
          return best ? { title: best.title, averageProgress: best.averageProgress ?? 0 } : null;
        })(),
      },
      perCourse,
      perSession,
      enrollmentTrend,
    };
  }

  /** One row per enrollment: progress, quiz results and risk flags. */
  async exportCsv(mentorId: string) {
    const mid = new Types.ObjectId(mentorId);
    const [{ students }, quizRows] = await Promise.all([mentorPortalService.listStudents(mentorId), quizBests(mid)]);
    const header = [
      "Student",
      "Email",
      "College",
      "Course",
      "Progress %",
      "Modules done",
      "Status",
      "Enrolled",
      "Last active",
      "Quizzes taken",
      "Quizzes passed",
      "Avg best quiz %",
      "At risk",
    ];
    const rows = students.map((s) => {
      const qs = quizRows.filter((q) => q.studentId.toString() === s.studentId && q.courseId.toString() === s.courseId);
      return [
        s.name,
        s.email,
        s.college ?? "",
        s.courseTitle,
        s.progress,
        `${s.completedModules}/${s.totalModules}`,
        s.status,
        s.enrolledAt.slice(0, 10),
        s.lastActiveAt ? s.lastActiveAt.slice(0, 10) : "",
        qs.length,
        qs.filter((q) => q.passed).length,
        avg(qs.map((q) => q.best)) ?? "",
        s.riskReasons.join("; "),
      ];
    });
    return "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
  }
}

export const mentorAnalyticsService = new MentorAnalyticsService();
