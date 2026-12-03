import type { Request, Response } from "express";
import { z } from "zod";
import { sendSuccess, sendError } from "../utils/response.utils.js";
import { formatRelativeTime } from "../utils/time.utils.js";
import { AppError } from "../services/auth.service.js";
import { aiGenerateAssessmentSchema } from "../validators/mentor.validator.js";
import { generateMentorAssessmentDrafts } from "../services/mentor-assessment.service.js";
import { mentorPortalService } from "../services/mentor-portal.service.js";
import { notificationService } from "../services/notification.service.js";
import { sessionAttendanceService } from "../services/session-attendance.service.js";
import { mentorAnalyticsService } from "../services/mentor-analytics.service.js";

const fail = (res: Response, error: unknown, message: string) => {
  if (error instanceof AppError) {
    sendError(res, error.statusCode, error.message);
    return;
  }
  console.error(error);
  sendError(res, 500, message);
};

export const aiGenerateAssessmentQuestions = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const parsed = aiGenerateAssessmentSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        parsed.error.issues[0]?.message ?? "Invalid request body",
      );
      return;
    }

    const result = await generateMentorAssessmentDrafts(parsed.data);
    sendSuccess(res, 200, "Draft questions generated", result);
  } catch (error) {
    fail(res, error, "Failed to generate assessment questions");
  }
};

export const getMentorDashboard = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    sendSuccess(
      res,
      200,
      "OK",
      await mentorPortalService.getDashboard(req.user!.userId),
    );
  } catch (error) {
    fail(res, error, "Failed to load dashboard");
  }
};

const studentsQuerySchema = z.object({
  courseId: z
    .string()
    .regex(/^[a-f\d]{24}$/i)
    .optional(),
  atRisk: z.enum(["true", "false"]).optional(),
  q: z.string().trim().max(100).optional(),
});

export const listMentorStudents = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const parsed = studentsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(res, 400, "Invalid query", parsed.error.flatten().fieldErrors);
      return;
    }
    const data = await mentorPortalService.listStudents(req.user!.userId, {
      ...(parsed.data.courseId ? { courseId: parsed.data.courseId } : {}),
      ...(parsed.data.q ? { q: parsed.data.q } : {}),
      atRiskOnly: parsed.data.atRisk === "true",
    });
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    fail(res, error, "Failed to load students");
  }
};

const sendNoteSchema = z.object({
  studentId: z.string().regex(/^[a-f\d]{24}$/i),
  title: z.string().trim().max(120).optional(),
  message: z.string().trim().min(1).max(1000),
});

export const sendMentorNote = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const parsed = sendNoteSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "Invalid note", parsed.error.flatten().fieldErrors);
      return;
    }
    const data = await mentorPortalService.sendNote(
      req.user!.userId,
      parsed.data,
    );
    sendSuccess(res, 201, "Note sent", data);
  } catch (error) {
    fail(res, error, "Failed to send note");
  }
};

export const listMentorSentNotes = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    sendSuccess(res, 200, "OK", {
      notes: await mentorPortalService.listSentNotes(req.user!.userId),
    });
  } catch (error) {
    fail(res, error, "Failed to load notes");
  }
};

export const listMentorNotifications = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query["page"]) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query["limit"]) || 20));
    const result = await notificationService.getByUserId(
      req.user!.userId,
      page,
      limit,
      false,
    );
    sendSuccess(res, 200, "OK", {
      notifications: result.notifications.map((n) => ({
        id: n._id.toString(),
        title: n.title,
        message: n.message,
        type: n.type,
        read: n.read,
        link: n.link ?? null,
        time: formatRelativeTime(n.createdAt as Date),
        createdAt: (n.createdAt as Date).toISOString(),
      })),
      total: result.total,
      unreadCount: result.unreadCount,
      page: result.page,
      totalPages: result.totalPages,
    });
  } catch (error) {
    fail(res, error, "Failed to load notifications");
  }
};

export const markMentorNotificationRead = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const id = String(req.params["id"] ?? "");
    await notificationService.markAsRead(id, req.user!.userId);
    sendSuccess(res, 200, "Marked as read");
  } catch (error) {
    fail(res, error, "Failed to update notification");
  }
};

export const markAllMentorNotificationsRead = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    await notificationService.markAllAsRead(req.user!.userId);
    sendSuccess(res, 200, "All marked as read");
  } catch (error) {
    fail(res, error, "Failed to update notifications");
  }
};

export const getMentorStudentProgress = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const data = await mentorPortalService.getStudentProgress(
      req.user!.userId,
      String(req.params["studentId"] ?? ""),
    );
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    fail(res, error, "Failed to load student progress");
  }
};

export const listAtRiskStudents = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const data = await mentorPortalService.listStudents(req.user!.userId, {
      atRiskOnly: true,
    });
    sendSuccess(res, 200, "OK", { students: data.students, rules: data.rules });
  } catch (error) {
    fail(res, error, "Failed to load at-risk students");
  }
};

// ── MEN-10: session attendance ──
const attendanceSchema = z.object({
  records: z
    .array(
      z.object({
        studentId: z.string().regex(/^[a-f\d]{24}$/i),
        attended: z.boolean(),
      }),
    )
    .min(1)
    .max(1000),
});

const idParam = (req: Request) => {
  const v = req.params["id"];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};

export const getSessionParticipants = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    sendSuccess(
      res,
      200,
      "OK",
      await sessionAttendanceService.participants(
        req.user!.userId,
        idParam(req),
      ),
    );
  } catch (error) {
    fail(res, error, "Failed to load participants");
  }
};

export const markSessionAttendance = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const parsed = attendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        "Invalid attendance",
        parsed.error.flatten().fieldErrors,
      );
      return;
    }
    sendSuccess(
      res,
      200,
      "Attendance saved",
      await sessionAttendanceService.mark(
        req.user!.userId,
        idParam(req),
        parsed.data.records,
      ),
    );
  } catch (error) {
    fail(res, error, "Failed to save attendance");
  }
};

// ── MEN-11: analytics ──
export const getMentorAnalytics = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    sendSuccess(
      res,
      200,
      "OK",
      await mentorAnalyticsService.overview(req.user!.userId),
    );
  } catch (error) {
    fail(res, error, "Failed to load analytics");
  }
};

export const exportMentorStudentsCsv = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const csv = await mentorAnalyticsService.exportCsv(req.user!.userId);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="student-progress-${new Date().toISOString().slice(0, 10)}.csv"`,
    );
    res.status(200).send(csv);
  } catch (error) {
    fail(res, error, "Failed to export students");
  }
};
