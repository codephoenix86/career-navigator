import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const quizQuestionSchema = z
  .object({
    id: objectId.optional(),
    text: z.string().trim().min(1, "Question text is required").max(2000),
    type: z.enum(["mcq", "short_answer"]),
    options: z.array(z.string().trim().min(1, "Options can't be empty").max(500)).max(6).optional().default([]),
    correctIndex: z.number().int().min(0).nullable().optional().default(null),
    sampleAnswer: z.string().trim().max(2000).optional().default(""),
    explanation: z.string().trim().max(2000).optional().default(""),
    points: z.number().int().min(1).max(100).optional().default(1),
  })
  .superRefine((q, ctx) => {
    if (q.type !== "mcq") return;
    if (q.options.length < 2) {
      ctx.addIssue({ code: "custom", path: ["options"], message: "Multiple choice needs at least 2 options" });
    }
    if (q.correctIndex == null || q.correctIndex >= q.options.length) {
      ctx.addIssue({ code: "custom", path: ["correctIndex"], message: "Pick the correct option" });
    }
  });

const quizFields = {
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(2000).optional(),
  maxAttempts: z.number().int().min(1).max(10).optional(),
  passingScore: z.number().int().min(0).max(100).optional(),
  questions: z.array(quizQuestionSchema).max(50).optional(),
};

export const createQuizSchema = z.object(quizFields);

export const updateQuizSchema = z
  .object({ ...quizFields, title: quizFields.title.optional(), isPublished: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const gradeAttemptSchema = z.object({
  grades: z
    .array(z.object({ questionId: objectId, points: z.number().min(0).max(100) }))
    .min(1)
    .max(50),
  feedback: z.string().trim().max(2000).optional(),
});

export const submitAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: objectId,
        selectedIndex: z.number().int().min(0).nullable().optional(),
        text: z.string().max(5000).optional(),
      }),
    )
    .max(50),
});

export type QuizQuestionInput = z.infer<typeof quizQuestionSchema>;
export type CreateQuizInput = z.infer<typeof createQuizSchema>;
export type UpdateQuizInput = z.infer<typeof updateQuizSchema>;
export type GradeAttemptInput = z.infer<typeof gradeAttemptSchema>;
export type SubmitAttemptInput = z.infer<typeof submitAttemptSchema>;
