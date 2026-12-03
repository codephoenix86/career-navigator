import { Types } from "mongoose";
import { LiveSession } from "../models/live-session.model.js";
import { SessionAttendance } from "../models/session-attendance.model.js";
import { User } from "../models/user.model.js";
import { AppError } from "./auth.service.js";

async function ownSession(mentorId: string, sessionId: string) {
  if (!Types.ObjectId.isValid(sessionId)) throw new AppError(404, "Session not found");
  const session = await LiveSession.findById(sessionId)
    .select("mentorId topic date time duration scheduledAt status isCompleted maxAttendees attendees")
    .lean();
  if (!session) throw new AppError(404, "Session not found");
  if (session.mentorId.toString() !== mentorId) throw new AppError(403, "Not allowed to manage this session");
  return session;
}

class SessionAttendanceService {
  /** Registered students with their recorded attendance (null = not marked yet). */
  async participants(mentorId: string, sessionId: string) {
    const session = await ownSession(mentorId, sessionId);
    const [users, records] = await Promise.all([
      User.find({ _id: { $in: session.attendees } }).select("name email college").sort({ name: 1 }).lean(),
      SessionAttendance.find({ sessionId: session._id }).lean(),
    ]);
    const marked = new Map(records.map((r) => [r.studentId.toString(), r]));
    const started = session.isCompleted || new Date(session.scheduledAt).getTime() <= Date.now();
    const present = records.filter((r) => r.attended).length;
    return {
      session: {
        id: session._id.toString(),
        topic: session.topic,
        date: session.date,
        time: session.time,
        duration: session.duration,
        status: session.status,
        capacity: session.maxAttendees,
        registered: session.attendees.length,
        canMark: started && session.status !== "cancelled",
      },
      summary: {
        marked: records.length,
        present,
        attendanceRate: session.attendees.length ? Math.round((present / session.attendees.length) * 100) : null,
      },
      participants: users.map((u) => {
        const r = marked.get(u._id.toString());
        return {
          studentId: u._id.toString(),
          name: u.name,
          email: u.email,
          college: u.college ?? null,
          attended: r ? r.attended : null,
          markedAt: r ? r.markedAt.toISOString() : null,
        };
      }),
    };
  }

  async mark(mentorId: string, sessionId: string, records: Array<{ studentId: string; attended: boolean }>) {
    const session = await ownSession(mentorId, sessionId);
    if (session.status === "cancelled") throw new AppError(400, "This session was cancelled");
    if (!session.isCompleted && new Date(session.scheduledAt).getTime() > Date.now()) {
      throw new AppError(400, "Attendance can be marked once the session has started");
    }
    const registered = new Set(session.attendees.map((a) => a.toString()));
    const stranger = records.find((r) => !registered.has(r.studentId));
    if (stranger) throw new AppError(400, "Only students who registered for this session can be marked");

    const now = new Date();
    await SessionAttendance.bulkWrite(
      records.map((r) => ({
        updateOne: {
          filter: { sessionId: session._id, studentId: new Types.ObjectId(r.studentId) },
          update: { $set: { attended: r.attended, markedAt: now, mentorId: session.mentorId } },
          upsert: true,
        },
      })),
    );
    return this.participants(mentorId, sessionId);
  }
}

export const sessionAttendanceService = new SessionAttendanceService();
