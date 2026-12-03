import api from "@/lib/axios";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export type QuizQuestionType = "mcq" | "short_answer";

export type QuizQuestion = {
  id?: string;
  text: string;
  type: QuizQuestionType;
  options: string[];
  correctIndex: number | null;
  sampleAnswer: string;
  explanation: string;
  points: number;
};

export type MentorQuizSummary = {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  isPublished: boolean;
  questionCount: number;
  totalPoints: number;
  maxAttempts: number;
  passingScore: number;
  enrolled: number;
  stats: {
    attempts: number;
    students: number;
    pendingReview: number;
    averageBest: number | null;
    passRate: number | null;
  };
  updatedAt: string;
};

export type MentorQuiz = {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  description: string;
  maxAttempts: number;
  passingScore: number;
  isPublished: boolean;
  publishedAt: string | null;
  questions: Array<QuizQuestion & { id: string }>;
  totalPoints: number;
  /** Questions can't change once a student has attempted. */
  locked: boolean;
  updatedAt: string;
};

export type QuizAnswer = {
  questionId: string;
  selectedIndex: number | null;
  text: string;
  awardedPoints: number | null;
  maxPoints: number;
};

export type QuizResults = {
  quiz: { id: string; title: string; passingScore: number; questions: Array<QuizQuestion & { id: string }> };
  summary: {
    attempts: number;
    students: number;
    pendingReview: number;
    averageScore: number | null;
    passRate: number | null;
  };
  questionStats: Array<{ questionId: string; answered: number; correctRate: number | null }>;
  attempts: Array<{
    id: string;
    studentId: string;
    studentName: string;
    studentEmail: string;
    attemptNumber: number;
    score: number;
    maxScore: number;
    percentage: number;
    passed: boolean;
    status: "graded" | "pending_review";
    feedback: string;
    submittedAt: string;
    answers: QuizAnswer[];
  }>;
};

export type QuizInput = {
  title: string;
  description?: string;
  maxAttempts?: number;
  passingScore?: number;
  questions?: QuizQuestion[];
  isPublished?: boolean;
};

export type StudentQuizSummary = {
  id: string;
  title: string;
  description: string;
  questionCount: number;
  totalPoints: number;
  maxAttempts: number;
  passingScore: number;
  attemptsUsed: number;
  passed: boolean;
  pendingReview: boolean;
  bestScore: number | null;
};

export type StudentQuiz = {
  id: string;
  courseId: string;
  title: string;
  description: string;
  maxAttempts: number;
  passingScore: number;
  totalPoints: number;
  revealAnswers: boolean;
  questions: Array<{
    id: string;
    text: string;
    type: QuizQuestionType;
    options: string[];
    points: number;
    correctIndex?: number | null;
    explanation?: string;
  }>;
  attempts: Array<{
    id: string;
    attemptNumber: number;
    score: number;
    maxScore: number;
    percentage: number;
    passed: boolean;
    status: "graded" | "pending_review";
    feedback: string;
    submittedAt: string;
    answers: Array<QuizAnswer & { correct: boolean | null }>;
  }>;
};

export const quizService = {
  // Mentor
  list: async () =>
    (await api.get<ApiEnvelope<{ courses: Array<{ id: string; title: string }>; quizzes: MentorQuizSummary[] }>>("/mentor/quizzes"))
      .data.data,
  create: async (courseId: string, input: QuizInput) =>
    (await api.post<ApiEnvelope<MentorQuiz>>(`/mentor/courses/${courseId}/quizzes`, input)).data.data,
  get: async (quizId: string) => (await api.get<ApiEnvelope<MentorQuiz>>(`/mentor/quizzes/${quizId}`)).data.data,
  update: async (quizId: string, input: Partial<QuizInput>) =>
    (await api.patch<ApiEnvelope<MentorQuiz>>(`/mentor/quizzes/${quizId}`, input)).data.data,
  remove: async (quizId: string) => {
    await api.delete(`/mentor/quizzes/${quizId}`);
  },
  results: async (quizId: string) =>
    (await api.get<ApiEnvelope<QuizResults>>(`/mentor/quizzes/${quizId}/results`)).data.data,
  grade: async (attemptId: string, input: { grades: Array<{ questionId: string; points: number }>; feedback?: string }) =>
    (await api.patch<ApiEnvelope<unknown>>(`/mentor/quiz-attempts/${attemptId}/grade`, input)).data.data,

  // Student
  listForCourse: async (courseId: string) =>
    (await api.get<ApiEnvelope<{ quizzes: StudentQuizSummary[] }>>(`/student/catalog/courses/${courseId}/quizzes`)).data.data
      .quizzes,
  getForStudent: async (quizId: string) =>
    (await api.get<ApiEnvelope<StudentQuiz>>(`/student/quizzes/${quizId}`)).data.data,
  submit: async (quizId: string, answers: Array<{ questionId: string; selectedIndex?: number | null; text?: string }>) =>
    (await api.post<ApiEnvelope<StudentQuiz>>(`/student/quizzes/${quizId}/attempts`, { answers })).data.data,
};
