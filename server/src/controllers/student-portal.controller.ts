import type { Request, Response } from "express";
import { studentInternshipService } from "../services/student-internship.service.js";
import { studentApplicationService } from "../services/student-application.service.js";
import { studentDashboardService } from "../services/student-dashboard.service.js";
import { studentSkillGapService } from "../services/student-skill-gap.service.js";
import { studentProfileService } from "../services/student-profile.service.js";
import { studentContentService } from "../services/student-content.service.js";
import { studentSavedJobService } from "../services/student-saved-job.service.js";
import { studentAssessmentService } from "../services/student-assessment.service.js";
import { notificationService } from "../services/notification.service.js";
import { User } from "../models/user.model.js";
import { fileStorage } from "../services/file-storage.service.js";
import { sendSuccess, sendError } from "../utils/response.utils.js";
import { AppError } from "../services/auth.service.js";
import {
  jobListQuerySchema,
  updateStudentProfileSchema,
  parseResumeBodySchema,
  saveJobBodySchema,
  withdrawApplicationBodySchema,
  startAssessmentBodySchema,
  submitAssessmentBodySchema,
  requestAssessmentBodySchema,
} from "../validators/student.validator.js";
import { formatRelativeTime } from "../utils/time.utils.js";
import { getStudentCourseRecommendations } from "../services/student-recommendation.service.js";

function routeParam(value: string | string[] | undefined): string | undefined {
  if (value == null) return undefined;
  return Array.isArray(value) ? value[0] : value;
}

const successUiTypes = new Set([
  "application_update",
  "interview_scheduled",
  "certificate_issued",
  "course_enrolled",
]);

/** Groups shown as filter tabs on the student notifications page (STU-19). */
export const NOTIFICATION_CATEGORIES = {
  applications: ["application_update", "interview_scheduled"],
  learning: [
    "session_scheduled",
    "session_reminder",
    "session_cancelled",
    "course_update",
    "course_enrolled",
    "certificate_issued",
    "assignment_created",
    "assignment_graded",
  ],
  network: ["friend_request", "message_received"],
  system: ["system", "reminder", "general"],
} as const;
type NotificationCategory = keyof typeof NOTIFICATION_CATEGORIES;

const categoryOf = (type: string): NotificationCategory =>
  (Object.keys(NOTIFICATION_CATEGORIES) as NotificationCategory[]).find((c) =>
    (NOTIFICATION_CATEGORIES[c] as readonly string[]).includes(type),
  ) ?? "system";

function mapNotification(n: {
  _id: { toString: () => string };
  title: string;
  message: string;
  read: boolean;
  type: string;
  link?: string | null;
  createdAt: Date;
}) {
  return {
    id: n._id.toString(),
    message: n.title ? `${n.title}: ${n.message}` : n.message,
    title: n.title ?? "",
    body: n.message,
    link: n.link ?? null,
    category: categoryOf(n.type),
    createdAt: n.createdAt,
    time: formatRelativeTime(n.createdAt),
    read: n.read,
    type: successUiTypes.has(n.type) ? ("success" as const) : ("info" as const),
  };
}

export const getDashboard = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const data = await studentDashboardService.getDashboard(userId);
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    console.error(error);
    sendError(res, 500, "Failed to load dashboard");
  }
};

export const getSkillGap = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const forceRefresh = req.query["refresh"] === "true";
    const data = await studentSkillGapService.getSkillGap(userId, forceRefresh);
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to analyze skill gap");
  }
};

export const listJobs = async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = jobListQuerySchema.safeParse(req.query);
    const f = parsed.success
      ? parsed.data
      : {
          sort: "newest" as const,
          keyword: undefined,
          location: undefined,
          skills: undefined,
        };
    const listFilters: {
      keyword?: string;
      location?: string;
      skills?: string[];
      sort: "newest" | "match";
    } = { sort: f.sort };
    if (f.keyword !== undefined) listFilters.keyword = f.keyword;
    if (f.location !== undefined) listFilters.location = f.location;
    if (f.skills !== undefined) listFilters.skills = f.skills;
    const data = await studentInternshipService.listJobs(
      req.user!.userId,
      listFilters,
    );
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    console.error(error);
    sendError(res, 500, "Failed to list internships");
  }
};

export const listRecommended = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const data = await studentInternshipService.getRecommended(
      req.user!.userId,
    );
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    console.error(error);
    sendError(res, 500, "Failed to load recommendations");
  }
};

export const getJob = async (req: Request, res: Response): Promise<void> => {
  try {
    const jobId = routeParam(req.params["jobId"]);
    if (!jobId) {
      sendError(res, 400, "Job ID required");
      return;
    }
    const data = await studentInternshipService.getJobById(
      req.user!.userId,
      jobId,
    );
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to load internship");
  }
};

export const getMatchScore = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const jobId = routeParam(req.params["jobId"]);
    if (!jobId) {
      sendError(res, 400, "Job ID required");
      return;
    }
    const data = await studentInternshipService.getMatchScore(
      req.user!.userId,
      jobId,
    );
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to compute match score");
  }
};

export const applyToJob = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const jobId = routeParam(req.params["jobId"]);
    if (!jobId) {
      sendError(res, 400, "Job ID required");
      return;
    }
    const data = await studentApplicationService.apply(req.user!.userId, jobId);
    sendSuccess(res, 201, "Application submitted", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to apply");
  }
};

export const listSavedJobs = async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await studentSavedJobService.list(req.user!.userId);
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    console.error(error);
    sendError(res, 500, "Failed to load saved internships");
  }
};

export const saveJob = async (req: Request, res: Response): Promise<void> => {
  try {
    const jobId = routeParam(req.params["jobId"]);
    if (!jobId) {
      sendError(res, 400, "Job ID required");
      return;
    }
    const parsed = saveJobBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendError(res, 400, "Invalid listing details", parsed.error.flatten().fieldErrors);
      return;
    }
    const data = await studentSavedJobService.save(
      req.user!.userId,
      jobId,
      parsed.data.snapshot,
    );
    sendSuccess(res, 201, "Internship saved", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to save internship");
  }
};

export const unsaveJob = async (req: Request, res: Response): Promise<void> => {
  try {
    const jobId = routeParam(req.params["jobId"]);
    if (!jobId) {
      sendError(res, 400, "Job ID required");
      return;
    }
    await studentSavedJobService.unsave(req.user!.userId, jobId);
    sendSuccess(res, 200, "Internship removed from saved", { jobKey: jobId });
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to remove saved internship");
  }
};

export const listApplications = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const data = await studentApplicationService.listForStudent(
      req.user!.userId,
    );
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    console.error(error);
    sendError(res, 500, "Failed to list applications");
  }
};

export const withdrawApplication = async (req: Request, res: Response): Promise<void> => {
  try {
    const applicationId = routeParam(req.params["applicationId"]);
    if (!applicationId) {
      sendError(res, 400, "Application ID required");
      return;
    }
    const parsed = withdrawApplicationBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendError(res, 400, "Invalid request", parsed.error.flatten().fieldErrors);
      return;
    }
    const data = await studentApplicationService.withdraw(
      req.user!.userId,
      applicationId,
      parsed.data.reason,
    );
    sendSuccess(res, 200, "Application withdrawn", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to withdraw application");
  }
};

export const getStudentProfile = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const data = await studentProfileService.getProfile(req.user!.userId);
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to load profile");
  }
};

export const patchStudentProfile = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const parsed = updateStudentProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "Invalid body");
      return;
    }
    const body = parsed.data;
    const update: {
      name?: string;
      phone?: string | null;
      avatar?: string | null;
      bio?: string | null;
      college?: string | null;
      branch?: string | null;
      location?: string | null;
      cgpa?: string | null;
      semester?: string | null;
      experienceSummary?: string | null;
      studentSkills?: string[];
      studentProjects?: string[];
      achievements?: string[];
      targetJobRole?: string | null;
      targetSalary?: number | null;
      targetCompanies?: string[];
      codingProfiles?: {
        leetcode?: string | null;
        codechef?: string | null;
        codeforces?: string | null;
        github?: string | null;
        linkedin?: string | null;
        portfolio?: string | null;
      };
    } = {};
    if (body.name !== undefined) update.name = body.name;
    if (body.phone !== undefined) update.phone = body.phone;
    if (body.avatar !== undefined) update.avatar = body.avatar;
    if (body.bio !== undefined) update.bio = body.bio;
    if (body.college !== undefined) update.college = body.college;
    if (body.branch !== undefined) update.branch = body.branch;
    if (body.location !== undefined) update.location = body.location;
    if (body.cgpa !== undefined) update.cgpa = body.cgpa;
    if (body.semester !== undefined) update.semester = body.semester;
    if (body.experienceSummary !== undefined) {
      update.experienceSummary = body.experienceSummary;
    }
    if (body.studentSkills !== undefined)
      update.studentSkills = body.studentSkills;
    if (body.studentProjects !== undefined) {
      update.studentProjects = body.studentProjects;
    }
    if (body.achievements !== undefined)
      update.achievements = body.achievements;
    if (body.targetJobRole !== undefined)
      update.targetJobRole = body.targetJobRole;
    if (body.targetSalary !== undefined)
      update.targetSalary = body.targetSalary;
    if (body.targetCompanies !== undefined) {
      update.targetCompanies = body.targetCompanies;
    }
    if (body.codingProfiles !== undefined) {
      const codingProfiles: {
        leetcode?: string | null;
        codechef?: string | null;
        codeforces?: string | null;
        github?: string | null;
        linkedin?: string | null;
        portfolio?: string | null;
      } = {};

      if (body.codingProfiles.leetcode !== undefined) {
        codingProfiles.leetcode = body.codingProfiles.leetcode;
      }
      if (body.codingProfiles.codechef !== undefined) {
        codingProfiles.codechef = body.codingProfiles.codechef;
      }
      if (body.codingProfiles.codeforces !== undefined) {
        codingProfiles.codeforces = body.codingProfiles.codeforces;
      }
      if (body.codingProfiles.github !== undefined) {
        codingProfiles.github = body.codingProfiles.github;
      }
      if (body.codingProfiles.linkedin !== undefined) {
        codingProfiles.linkedin = body.codingProfiles.linkedin;
      }
      if (body.codingProfiles.portfolio !== undefined) {
        codingProfiles.portfolio = body.codingProfiles.portfolio;
      }

      update.codingProfiles = codingProfiles;
    }
    const data = await studentProfileService.updateProfile(
      req.user!.userId,
      update,
    );
    sendSuccess(res, 200, "Profile updated", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to update profile");
  }
};

export const postResumeUpload = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const file = req.file;
    if (!file) {
      sendError(res, 400, "File is required");
      return;
    }

    const user = await User.findById(req.user!.userId).select("_id resumeUrl");
    if (!user) {
      res.status(404).json({ success: false, message: "Student not found" });
      return;
    }
    const previous = user.resumeUrl ?? null;
    // Stored as a host-independent path; the client resolves it against the API origin.
    const fileUrl = await fileStorage.storeUpload("resumes", file);

    const parsed = await studentProfileService.parseAndSaveStudentResume(
      req.user!.userId,
      fileUrl,
      req.file?.originalname,
    );

    await studentProfileService.setResume(
      req.user!.userId,
      fileUrl,
      parsed.parsedResume,
    );
    if (previous && previous !== fileUrl) void fileStorage.removeByPublicPath(previous);

    sendSuccess(res, 200, "Resume uploaded", {
      url: fileUrl,
      parsedResume: parsed,
    });
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to upload resume");
  }
};

export const postParseResume = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const parsed = parseResumeBodySchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "fileUrl is required");
      return;
    }
    const user = await User.findById(req.user!.userId).select("_id");
    if (!user) {
      res.status(404).json({ success: false, message: "Student not found" });
      return;
    }
    const data = await studentProfileService.parseAndSaveStudentResume(
      req.user!.userId,
      parsed.data.fileUrl,
      req.file?.originalname,
    );
    await studentProfileService.setResume(
      req.user!.userId,
      data.resumeUrl ?? parsed.data.fileUrl,
      data.parsedResume,
    );
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to parse resume");
  }
};

export const getRoadmap = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const rawFields = routeParam(
      req.query["fields"] as string | string[] | undefined,
    );
    const fields = rawFields
      ? rawFields
          .split(",")
          .map((f) => f.trim())
          .filter(Boolean)
      : undefined;
    const data = await studentContentService.getRoadmap(
      req.user!.userId,
      fields,
    );
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to load roadmap");
  }
};

export const patchRoadmapTask = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const taskId = routeParam(req.params["taskId"]);
    if (!taskId) {
      sendError(res, 400, "taskId required");
      return;
    }
    const data = await studentContentService.toggleRoadmapTask(
      req.user!.userId,
      taskId,
    );
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to update roadmap");
  }
};

export const getCourses = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const rawFields = routeParam(
      req.query["fields"] as string | string[] | undefined,
    );
    const fields = rawFields
      ? rawFields
          .split(",")
          .map((f) => f.trim())
          .filter(Boolean)
      : undefined;
    const data = await studentContentService.getCourses(fields);
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    console.error(error);
    sendError(res, 500, "Failed to load courses");
  }
};

export const listNotifications = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query["page"]) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query["limit"]) || 20));
    const unreadOnly = req.query["unread"] === "true";
    const category = routeParam(req.query["category"] as string | undefined);
    const types =
      category && category in NOTIFICATION_CATEGORIES
        ? NOTIFICATION_CATEGORIES[category as NotificationCategory]
        : undefined;
    const result = await notificationService.getByUserId(
      req.user!.userId,
      page,
      limit,
      unreadOnly,
      types,
    );
    const notifications = result.notifications.map((n) =>
      mapNotification(n as unknown as Parameters<typeof mapNotification>[0]),
    );
    sendSuccess(res, 200, "OK", {
      notifications,
      total: result.total,
      unreadCount: result.unreadCount,
      page: result.page,
      totalPages: result.totalPages,
    });
  } catch (error) {
    console.error(error);
    sendError(res, 500, "Failed to load notifications");
  }
};

export const markNotificationRead = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const id = routeParam(req.params["id"]);
    if (!id || !/^[0-9a-f]{24}$/i.test(id)) {
      sendError(res, 404, "Notification not found");
      return;
    }
    await notificationService.markAsRead(id, req.user!.userId);
    sendSuccess(res, 200, "Marked as read");
  } catch (error) {
    console.error(error);
    sendError(res, 500, "Failed to update notification");
  }
};

export const markAllNotificationsRead = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    await notificationService.markAllAsRead(req.user!.userId);
    sendSuccess(res, 200, "All marked as read");
  } catch (error) {
    console.error(error);
    sendError(res, 500, "Failed to update notifications");
  }
};

// ── Skill assessments (STU-13/14) ─────────────────────

function sendAppError(res: Response, error: unknown, fallback: string): void {
  if (error instanceof AppError) {
    sendError(res, error.statusCode, error.message);
    return;
  }
  console.error(error);
  sendError(res, 500, fallback);
}

export const listAssessmentTopics = async (req: Request, res: Response): Promise<void> => {
  try {
    sendSuccess(res, 200, "OK", await studentAssessmentService.listTopics(req.user!.userId));
  } catch (error) {
    sendAppError(res, error, "Failed to load assessment topics");
  }
};

export const startAssessment = async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = startAssessmentBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendError(res, 400, "Invalid request", parsed.error.flatten().fieldErrors);
      return;
    }
    const data = await studentAssessmentService.start(
      req.user!.userId,
      parsed.data.topic,
      parsed.data.count,
      parsed.data.durationMinutes,
    );
    sendSuccess(res, 201, "Assessment started", data);
  } catch (error) {
    sendAppError(res, error, "Failed to start assessment");
  }
};

export const submitAssessment = async (req: Request, res: Response): Promise<void> => {
  try {
    const attemptId = routeParam(req.params["attemptId"]);
    const parsed = submitAssessmentBodySchema.safeParse(req.body ?? {});
    if (!attemptId || !parsed.success) {
      sendError(res, 400, "Invalid submission");
      return;
    }
    const data = await studentAssessmentService.submit(
      req.user!.userId,
      attemptId,
      parsed.data.answers,
    );
    sendSuccess(res, 200, "Assessment submitted", data);
  } catch (error) {
    sendAppError(res, error, "Failed to submit assessment");
  }
};

export const listAssessmentHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    sendSuccess(res, 200, "OK", await studentAssessmentService.history(req.user!.userId));
  } catch (error) {
    sendAppError(res, error, "Failed to load assessment history");
  }
};

export const requestAssessment = async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = requestAssessmentBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendError(res, 400, "Enter a skill name");
      return;
    }
    const data = await studentAssessmentService.requestSkill(req.user!.userId, parsed.data.skill);
    sendSuccess(res, data.alreadyRequested ? 200 : 201, "Request recorded", data);
  } catch (error) {
    sendAppError(res, error, "Failed to record request");
  }
};

export const getRecommendations = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const jobId =
      typeof req.query["jobId"] === "string" ? req.query["jobId"] : undefined;
    const data = await getStudentCourseRecommendations(req.user!.userId, {
      ...(jobId !== undefined ? { jobId } : {}),
      topK: 4,
    });
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error("Failed to fetch recommendations:", error);
    sendError(res, 500, "Failed to load course recommendations");
  }
};
