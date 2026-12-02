import api from "@/lib/axios";

export type AssessmentQuestionType = "concept" | "code" | "debug" | "scenario";

export interface AssessmentTopic {
  key: string;
  label: string;
  description: string;
  verifies: string[];
  questionCount: number;
  bestScore: number | null;
  attempts: number;
  verified: boolean;
}

export interface AssessmentTopicsResponse {
  passMark: number;
  secondsPerQuestion: number;
  /** Selectable time limits in minutes. */
  durationOptionsMinutes: number[];
  defaultDurationMinutes: number;
  minQuestions: number;
  maxQuestions: number;
  topics: AssessmentTopic[];
  /** Skills seen in live internships and courses (for search suggestions). */
  knownSkills: string[];
  /** Untested skills this student has asked for. */
  myRequests: AssessmentSkillRequest[];
}

export interface AssessmentSkillRequest {
  key: string;
  label: string;
  requestCount: number;
}

export interface AssessmentQuestion {
  index: number;
  type: AssessmentQuestionType;
  question: string;
  options: string[];
}

export interface AssessmentAttempt {
  attemptId: string;
  topic: { key: string; label: string };
  durationSeconds: number;
  expiresAt: string;
  passMark: number;
  questions: AssessmentQuestion[];
}

export interface AssessmentReviewItem extends AssessmentQuestion {
  selected: number | null;
  correct: number;
  explanation: string;
}

export interface AssessmentOutcome {
  resultId: string;
  topic: { key: string; label: string };
  score: number;
  passed: boolean;
  passMark: number;
  correctCount: number;
  totalQuestions: number;
  timeSpentSeconds: number;
  /** Skills verified for the first time by this attempt. */
  newlyVerified: string[];
  review: AssessmentReviewItem[];
}

export interface AssessmentHistoryItem {
  id: string;
  topic: string;
  topicLabel: string;
  score: number;
  passed: boolean;
  correctCount: number;
  totalQuestions: number;
  timeSpentSeconds: number;
  submittedAt: string;
}

type Envelope<T> = { data: T };

export const assessmentService = {
  topics: async (): Promise<AssessmentTopicsResponse> =>
    (await api.get<Envelope<AssessmentTopicsResponse>>("/student/assessments/topics")).data.data,

  start: async (topic: string, count: number, durationMinutes: number): Promise<AssessmentAttempt> =>
    (
      await api.post<Envelope<AssessmentAttempt>>("/student/assessments", {
        topic,
        count,
        durationMinutes,
      })
    ).data.data,

  submit: async (attemptId: string, answers: Array<number | null>): Promise<AssessmentOutcome> =>
    (
      await api.post<Envelope<AssessmentOutcome>>(`/student/assessments/${attemptId}/submit`, {
        answers,
      })
    ).data.data,

  /** Ask for a test on a skill that has none yet. */
  requestSkill: async (skill: string): Promise<AssessmentSkillRequest & { alreadyRequested: boolean }> =>
    (await api.post<Envelope<AssessmentSkillRequest & { alreadyRequested: boolean }>>("/student/assessments/requests", { skill })).data.data,

  history: async (): Promise<AssessmentHistoryItem[]> =>
    (await api.get<Envelope<{ results: AssessmentHistoryItem[] }>>("/student/assessments/history")).data
      .data.results,
};
