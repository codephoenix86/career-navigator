import { z } from "zod";

export const aiGenerateAssessmentSchema = z.object({
  skill: z.string().trim().min(1, "Skill is required").max(80),
  difficulty: z
    .enum(["beginner", "intermediate", "advanced"])
    .default("intermediate"),
  count: z.coerce.number().int().min(1).max(15).default(5),
});
