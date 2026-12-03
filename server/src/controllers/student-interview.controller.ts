import type { Request, Response } from "express";
import { z } from "zod";
import { AppError } from "../services/auth.service.js";
import { studentInterviewService } from "../services/student-interview.service.js";
import { sendError, sendSuccess } from "../utils/response.utils.js";

const startInterviewSchema = z.object({
  jobId: z.string().trim().optional(),
  jobTitle: z.string().trim().max(200).optional(),
  jobDescription: z.string().trim().max(4000).optional(),
  requiredSkills: z.array(z.string().trim().min(1)).max(30).optional(),
  totalRounds: z.number().int().min(1).max(10).optional(),
});

const respondInterviewSchema = z.object({
  sessionId: z.string().trim().min(1),
  studentResponse: z.string().trim().min(1).max(8000),
});

const evaluateInterviewSchema = z.object({
  sessionId: z.string().trim().min(1).optional(),
  question: z.string().trim().min(1).max(2000),
  studentResponse: z.string().trim().min(1).max(8000),
  expectedTopics: z.array(z.string().trim()).max(20).optional(),
  jobContext: z.string().trim().max(500).optional(),
});

export const startInterview = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const parsed = startInterviewSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "Invalid interview start payload");
      return;
    }

    const data = await studentInterviewService.startInterview(
      req.user!.userId,
      parsed.data,
    );
    sendSuccess(res, 200, "Interview session started", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to start mock interview");
  }
};

export const respondInterview = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const parsed = respondInterviewSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "Invalid interview response payload");
      return;
    }

    const data = await studentInterviewService.respondInterview(parsed.data);
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to process interview response");
  }
};

export const evaluateInterview = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const parsed = evaluateInterviewSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "Invalid interview evaluation payload");
      return;
    }

    const data = await studentInterviewService.evaluateInterview(parsed.data);
    sendSuccess(res, 200, "OK", data);
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to evaluate interview response");
  }
};

export const getInterviewHistory = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const sessions = await studentInterviewService.getInterviewHistory(
      req.user!.userId,
    );
    sendSuccess(res, 200, "OK", { sessions });
  } catch (error) {
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error(error);
    sendError(res, 500, "Failed to load interview history");
  }
};
