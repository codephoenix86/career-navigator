import { callAIWithFallback } from "./ai-client.service.js";

interface FastAPIAssessmentRequest {
  skill: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  count: number;
}

export interface GeneratedAssessmentQuestion {
  question: string;
  options: [string, string, string, string];
  correct_answer: string;
  explanation: string;
}

interface FastAPIAssessmentResponse {
  skill: string;
  difficulty: string;
  questions: GeneratedAssessmentQuestion[];
  filtered_duplicates: number;
  source: "ai" | "fallback";
}

export interface MentorAIGenerateResult {
  skill: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  questions: {
    question: string;
    options: [string, string, string, string];
    correctAnswer: string;
    explanation: string;
  }[];
  filteredDuplicates: number;
  source: "ai" | "fallback";
}

function buildFallbackDraftQuestions(
  skill: string,
  difficulty: "beginner" | "intermediate" | "advanced",
  count: number,
): FastAPIAssessmentResponse {
  const templates: GeneratedAssessmentQuestion[] = [
    {
      question: `Which practice best improves reliability when building ${difficulty}-level systems with ${skill}?`,
      options: [
        "Validating inputs and handling edge-case errors explicitly",
        "Skipping automated tests to deploy faster",
        "Hardcoding credentials directly in source files",
        "Ignoring runtime logs until users report issues",
      ],
      correct_answer:
        "Validating inputs and handling edge-case errors explicitly",
      explanation: `Explicit validation and error handling prevent silent failures in ${skill} applications.`,
    },
    {
      question: `When diagnosing a ${difficulty} performance issue in ${skill}, what should be done first?`,
      options: [
        "Profile and measure execution bottlenecks before optimizing",
        "Rewrite the entire application from scratch",
        "Disable caching across all services",
        "Increase timeouts without inspecting traces",
      ],
      correct_answer:
        "Profile and measure execution bottlenecks before optimizing",
      explanation:
        "Profiling locates the true bottleneck rather than relying on guesswork.",
    },
  ];

  return {
    skill,
    difficulty,
    questions: templates.slice(0, count),
    filtered_duplicates: 0,
    source: "fallback",
  };
}

export async function generateMentorAssessmentDrafts(params: {
  skill: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  count: number;
}): Promise<MentorAIGenerateResult> {
  const { skill, difficulty, count } = params;

  const { data, source } = await callAIWithFallback<
    FastAPIAssessmentResponse,
    FastAPIAssessmentRequest
  >(
    "/ai/generate-assessment",
    { skill, difficulty, count },
    () => buildFallbackDraftQuestions(skill, difficulty, count),
    {
      timeoutMs: 25_000,
      context: "generateMentorAssessmentDrafts",
    },
  );

  return {
    skill: data.skill || skill,
    difficulty,
    questions: (data.questions ?? []).map((q) => ({
      question: q.question,
      options: q.options,
      correctAnswer: q.correct_answer,
      explanation: q.explanation,
    })),
    filteredDuplicates: data.filtered_duplicates ?? 0,
    source,
  };
}
