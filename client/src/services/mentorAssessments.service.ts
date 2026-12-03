import api from "@/lib/axios";

export interface AIDraftQuestion {
  question: string;
  options: [string, string, string, string];
  correctAnswer: string;
  explanation: string;
}

export interface AIGenerateAssessmentResponse {
  skill: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  questions: AIDraftQuestion[];
  filteredDuplicates: number;
  source: "ai" | "fallback";
}

export const generateAIQuestions = async (payload: {
  skill: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  count: number;
}): Promise<AIGenerateAssessmentResponse> => {
  const { data } = await api.post<{
    success: boolean;
    data: AIGenerateAssessmentResponse;
  }>("/mentor/assessments/ai-generate", payload);
  return data.data;
};
