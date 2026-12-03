import type { Request, Response } from "express";
import { sendSuccess, sendError } from "../utils/response.utils.js";
import { AppError } from "../services/auth.service.js";
import { aiGenerateAssessmentSchema } from "../validators/mentor.validator.js";
import { generateMentorAssessmentDrafts } from "../services/mentor-assessment.service.js";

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
    if (error instanceof AppError) {
      sendError(res, error.statusCode, error.message);
      return;
    }
    console.error("Failed to generate assessment drafts:", error);
    sendError(res, 500, "Failed to generate assessment questions");
  }
};
