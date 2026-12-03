import type { Request, Response } from "express";
import { sendSuccess, sendError } from "../utils/response.utils.js";
import { AppError } from "../services/auth.service.js";
import { quizService } from "../services/quiz.service.js";

const param = (req: Request, key: string) => {
  const v = req.params[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};

/** Wraps a handler with the shared AppError → HTTP mapping. */
const handle =
  (fallback: string, fn: (req: Request) => Promise<{ status?: number; data?: unknown } | void>) =>
  async (req: Request, res: Response): Promise<void> => {
    try {
      const out = (await fn(req)) ?? {};
      sendSuccess(res, out.status ?? 200, "OK", out.data ?? null);
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.statusCode, error.message);
        return;
      }
      console.error(error);
      sendError(res, 500, fallback);
    }
  };

// Mentor
export const listMentorQuizzes = handle("Failed to load quizzes", async (req) => ({
  data: await quizService.listForMentor(req.user!.userId),
}));
export const createMentorQuiz = handle("Failed to create quiz", async (req) => ({
  status: 201,
  data: await quizService.create(req.user!.userId, param(req, "courseId"), req.body),
}));
export const getMentorQuiz = handle("Failed to load quiz", async (req) => ({
  data: await quizService.get(req.user!.userId, param(req, "quizId")),
}));
export const updateMentorQuiz = handle("Failed to update quiz", async (req) => ({
  data: await quizService.update(req.user!.userId, param(req, "quizId"), req.body),
}));
export const deleteMentorQuiz = handle("Failed to delete quiz", async (req) => {
  await quizService.remove(req.user!.userId, param(req, "quizId"));
});
export const getMentorQuizResults = handle("Failed to load results", async (req) => ({
  data: await quizService.results(req.user!.userId, param(req, "quizId")),
}));
export const gradeMentorQuizAttempt = handle("Failed to grade attempt", async (req) => ({
  data: await quizService.grade(req.user!.userId, param(req, "attemptId"), req.body),
}));

// Student
export const listStudentCourseQuizzes = handle("Failed to load quizzes", async (req) => ({
  data: { quizzes: await quizService.listForStudent(req.user!.userId, param(req, "courseId")) },
}));
export const getStudentQuiz = handle("Failed to load quiz", async (req) => ({
  data: await quizService.getForStudent(req.user!.userId, param(req, "quizId")),
}));
export const submitStudentQuizAttempt = handle("Failed to submit quiz", async (req) => ({
  status: 201,
  data: await quizService.submit(req.user!.userId, param(req, "quizId"), req.body),
}));
