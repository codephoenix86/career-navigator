import api from "@/lib/axios";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface InterviewQuestionTurn {
  sessionId: string;
  roundNumber: number;
  totalRounds: number;
  question: string;
  context: string;
  expectedTopics: string[];
  isCompleted: boolean;
  source: "ai" | "fallback";
}

export interface InterviewEvaluationResult {
  score: number;
  feedback: string;
  strongPoints: string[];
  improvementAreas: string[];
  suggestedAnswerOutline: string;
  source: "ai" | "fallback";
}

export interface StartInterviewPayload {
  jobId?: string;
  jobTitle?: string;
  jobDescription?: string;
  requiredSkills?: string[];
  totalRounds?: number;
}

export interface RespondInterviewPayload {
  sessionId: string;
  studentResponse: string;
}

export interface EvaluateInterviewPayload {
  sessionId?: string;
  question: string;
  studentResponse: string;
  expectedTopics?: string[];
  jobContext?: string;
}

export interface InterviewSessionHistoryItem {
  id: string;
  sessionId: string;
  jobContext: string;
  questions: string[];
  responses: string[];
  evaluations: Array<{
    score: number;
    feedback: string;
    strongPoints: string[];
    improvementAreas: string[];
    suggestedAnswerOutline: string;
  }>;
  overallScore: number;
  completedAt: string;
}

export const mockInterviewService = {
  startInterview: async (
    payload: StartInterviewPayload,
  ): Promise<InterviewQuestionTurn> => {
    const { data } = await api.post<ApiEnvelope<InterviewQuestionTurn>>(
      "/student/interview/start",
      payload,
    );
    return data.data;
  },

  respondInterview: async (
    payload: RespondInterviewPayload,
  ): Promise<InterviewQuestionTurn> => {
    const { data } = await api.post<ApiEnvelope<InterviewQuestionTurn>>(
      "/student/interview/respond",
      payload,
    );
    return data.data;
  },

  evaluateInterview: async (
    payload: EvaluateInterviewPayload,
  ): Promise<InterviewEvaluationResult> => {
    const { data } = await api.post<ApiEnvelope<InterviewEvaluationResult>>(
      "/student/interview/evaluate",
      payload,
    );
    return data.data;
  },

  getHistory: async (): Promise<InterviewSessionHistoryItem[]> => {
    const { data } = await api.get<
      ApiEnvelope<{ sessions: InterviewSessionHistoryItem[] }>
    >("/student/interview/history");
    return data.data.sessions;
  },
};
