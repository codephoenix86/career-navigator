import { Types } from "mongoose";
import {
  InterviewSession,
  type IInterviewEvaluationItem,
} from "../models/interview-session.model.js";
import { Job } from "../models/job.model.js";
import { User } from "../models/user.model.js";
import { callAIWithFallback } from "./ai-client.service.js";
import { AppError } from "./auth.service.js";

interface PythonInterviewStartRequest {
  student_id: string;
  job_title: string;
  job_description: string;
  required_skills: string[];
  student_skills: string[];
  total_rounds: number;
}

interface PythonInterviewRespondRequest {
  session_id: string;
  student_response: string;
}

interface PythonInterviewQuestionResponse {
  session_id: string;
  round_number: number;
  total_rounds: number;
  question: string;
  context: string;
  expected_topics: string[];
  is_completed: boolean;
}

interface PythonInterviewEvaluateRequest {
  question: string;
  student_response: string;
  expected_topics: string[];
  job_context: string;
}

interface PythonInterviewEvaluateResponse {
  score: number;
  feedback: string;
  strong_points: string[];
  improvement_areas: string[];
  suggested_answer_outline: string;
}

export interface InterviewQuestionDTO {
  sessionId: string;
  roundNumber: number;
  totalRounds: number;
  question: string;
  context: string;
  expectedTopics: string[];
  isCompleted: boolean;
  source: "ai" | "fallback";
}

export interface InterviewEvaluationDTO {
  score: number;
  feedback: string;
  strongPoints: string[];
  improvementAreas: string[];
  suggestedAnswerOutline: string;
  source: "ai" | "fallback";
}

export interface StartInterviewInput {
  jobId?: string | undefined;
  jobTitle?: string | undefined;
  jobDescription?: string | undefined;
  requiredSkills?: string[] | undefined;
  totalRounds?: number | undefined;
}

export interface InterviewSessionHistoryItem {
  id: string;
  sessionId: string;
  jobContext: string;
  questions: string[];
  responses: string[];
  evaluations: IInterviewEvaluationItem[];
  overallScore: number;
  completedAt: string;
}

interface ActiveSessionBuffer {
  studentId: string;
  jobContext: string;
  questions: string[];
  responses: string[];
  evaluations: IInterviewEvaluationItem[];
  isCompleted: boolean;
  persisted: boolean;
}

function mapQuestionResponse(
  data: PythonInterviewQuestionResponse,
  source: "ai" | "fallback",
): InterviewQuestionDTO {
  return {
    sessionId: data.session_id,
    roundNumber: data.round_number,
    totalRounds: data.total_rounds,
    question: data.question,
    context: data.context,
    expectedTopics: data.expected_topics,
    isCompleted: data.is_completed,
    source,
  };
}

function deterministicEvaluate(
  payload: PythonInterviewEvaluateRequest,
): PythonInterviewEvaluateResponse {
  const responseLower = payload.student_response.toLowerCase();
  const wordCount = payload.student_response.trim().split(/\s+/).filter(Boolean).length;
  const matchedTopics = payload.expected_topics.filter((t) =>
    responseLower.includes(t.toLowerCase()),
  );
  const missingTopics = payload.expected_topics.filter(
    (t) => !responseLower.includes(t.toLowerCase()),
  );

  let score = 4;
  if (wordCount >= 25) score += 2;
  if (wordCount >= 50) score += 1;
  if (payload.expected_topics.length > 0) {
    score += Math.round((matchedTopics.length / payload.expected_topics.length) * 3);
  } else if (wordCount >= 20) {
    score += 2;
  }
  score = Math.max(1, Math.min(10, score));

  return {
    score,
    feedback:
      "Evaluated using deterministic fallback. Your answer was checked for depth and coverage of expected topics.",
    strong_points:
      matchedTopics.length > 0
        ? matchedTopics.map((t) => `Covered ${t}`)
        : wordCount >= 20
          ? ["Provided a structured explanation"]
          : [],
    improvement_areas:
      missingTopics.length > 0
        ? missingTopics.map((t) => `Elaborate on ${t}`)
        : wordCount < 25
          ? ["Add concrete examples and technical depth"]
          : [],
    suggested_answer_outline:
      payload.expected_topics.length > 0
        ? `Discuss ${payload.expected_topics.join(", ")} with a real project example.`
        : "State the core concept, trade-offs, and a concrete example.",
  };
}

class StudentInterviewService {
  private readonly activeSessions = new Map<string, ActiveSessionBuffer>();

  private async tryPersistCompletedSession(sessionId: string): Promise<void> {
    const buffer = this.activeSessions.get(sessionId);
    if (
      !buffer ||
      buffer.persisted ||
      !buffer.isCompleted ||
      buffer.responses.length === 0 ||
      buffer.evaluations.length < buffer.responses.length
    ) {
      return;
    }

    buffer.persisted = true;
    const totalScore = buffer.evaluations.reduce(
      (sum, item) => sum + item.score,
      0,
    );
    const overallScore = Number(
      (totalScore / buffer.evaluations.length).toFixed(1),
    );

    try {
      await InterviewSession.findOneAndUpdate(
        { sessionId },
        {
          $setOnInsert: {
            studentId: new Types.ObjectId(buffer.studentId),
            sessionId,
            jobContext: buffer.jobContext,
            questions: buffer.questions.slice(0, buffer.responses.length),
            responses: buffer.responses,
            evaluations: buffer.evaluations,
            overallScore,
            completedAt: new Date(),
          },
        },
        { upsert: true, new: true },
      );
      this.activeSessions.delete(sessionId);
    } catch (error) {
      buffer.persisted = false;
      console.error("[InterviewSession] Failed to persist session:", error);
    }
  }

  async startInterview(
    studentId: string,
    input: StartInterviewInput,
  ): Promise<InterviewQuestionDTO> {
    const user = await User.findById(studentId)
      .select("studentSkills parsedResume")
      .lean();
    if (!user) {
      throw new AppError(404, "Student not found");
    }

    const parsedSkills =
      user.parsedResume?.skills?.map((s) => s.canonical).filter(Boolean) ?? [];
    const studentSkills = Array.from(
      new Set([...(user.studentSkills ?? []), ...parsedSkills]),
    );

    let jobTitle = input.jobTitle?.trim() || "Software Engineering Intern";
    let jobDescription = input.jobDescription?.trim() || "";
    let requiredSkills = input.requiredSkills ?? [];

    if (input.jobId && Types.ObjectId.isValid(input.jobId)) {
      const job = await Job.findById(input.jobId)
        .select("title description skills")
        .lean();
      if (job) {
        jobTitle = job.title;
        jobDescription = job.description ?? jobDescription;
        requiredSkills = job.skills?.length ? job.skills : requiredSkills;
      }
    }

    const totalRounds = input.totalRounds ?? 5;
    const aiPayload: PythonInterviewStartRequest = {
      student_id: studentId,
      job_title: jobTitle,
      job_description: jobDescription,
      required_skills: requiredSkills,
      student_skills: studentSkills,
      total_rounds: totalRounds,
    };

    const { data, source } = await callAIWithFallback<
      PythonInterviewQuestionResponse,
      PythonInterviewStartRequest
    >(
      "/ai/interview/start",
      aiPayload,
      () => ({
        session_id: `fallback-${Date.now()}`,
        round_number: 1,
        total_rounds: totalRounds,
        question: `Tell me about a project where you applied ${
          requiredSkills[0] ?? "your core technical skills"
        } and how you solved a key challenge.`,
        context: `${jobTitle} — Round 1`,
        expected_topics: requiredSkills.slice(0, 3),
        is_completed: false,
      }),
      { context: "student-interview-start", timeoutMs: 30_000 },
    );

    this.activeSessions.set(data.session_id, {
      studentId,
      jobContext: jobTitle,
      questions: [data.question],
      responses: [],
      evaluations: [],
      isCompleted: data.is_completed,
      persisted: false,
    });

    return mapQuestionResponse(data, source);
  }

  async respondInterview(input: {
    sessionId: string;
    studentResponse: string;
  }): Promise<InterviewQuestionDTO> {
    const aiPayload: PythonInterviewRespondRequest = {
      session_id: input.sessionId,
      student_response: input.studentResponse,
    };

    const { data, source } = await callAIWithFallback<
      PythonInterviewQuestionResponse,
      PythonInterviewRespondRequest
    >(
      "/ai/interview/respond",
      aiPayload,
      () => ({
        session_id: input.sessionId,
        round_number: 5,
        total_rounds: 5,
        question:
          "Interview session completed in fallback mode. Review your feedback above.",
        context: "Fallback summary",
        expected_topics: [],
        is_completed: true,
      }),
      { context: "student-interview-respond", timeoutMs: 30_000 },
    );

    const buffer = this.activeSessions.get(input.sessionId);
    if (buffer) {
      buffer.responses.push(input.studentResponse);
      if (!data.is_completed && data.question) {
        buffer.questions.push(data.question);
      }
      if (data.is_completed) {
        buffer.isCompleted = true;
        await this.tryPersistCompletedSession(input.sessionId);
      }
    }

    return mapQuestionResponse(data, source);
  }

  async evaluateInterview(input: {
    sessionId?: string | undefined;
    question: string;
    studentResponse: string;
    expectedTopics?: string[] | undefined;
    jobContext?: string | undefined;
  }): Promise<InterviewEvaluationDTO> {
    const aiPayload: PythonInterviewEvaluateRequest = {
      question: input.question,
      student_response: input.studentResponse,
      expected_topics: input.expectedTopics ?? [],
      job_context: input.jobContext ?? "",
    };

    const { data, source } = await callAIWithFallback<
      PythonInterviewEvaluateResponse,
      PythonInterviewEvaluateRequest
    >(
      "/ai/interview/evaluate",
      aiPayload,
      () => deterministicEvaluate(aiPayload),
      { context: "student-interview-evaluate", timeoutMs: 30_000 },
    );

    const mapped: InterviewEvaluationDTO = {
      score: data.score,
      feedback: data.feedback,
      strongPoints: data.strong_points,
      improvementAreas: data.improvement_areas,
      suggestedAnswerOutline: data.suggested_answer_outline,
      source,
    };

    if (input.sessionId) {
      const buffer = this.activeSessions.get(input.sessionId);
      if (buffer) {
        buffer.evaluations.push({
          score: mapped.score,
          feedback: mapped.feedback,
          strongPoints: mapped.strongPoints,
          improvementAreas: mapped.improvementAreas,
          suggestedAnswerOutline: mapped.suggestedAnswerOutline,
        });
        if (buffer.isCompleted) {
          await this.tryPersistCompletedSession(input.sessionId);
        }
      }
    }

    return mapped;
  }

  async getInterviewHistory(
    studentId: string,
  ): Promise<InterviewSessionHistoryItem[]> {
    const docs = await InterviewSession.find({
      studentId: new Types.ObjectId(studentId),
    })
      .sort({ completedAt: -1 })
      .limit(30)
      .lean();

    return docs.map((doc) => ({
      id: doc._id.toString(),
      sessionId: doc.sessionId,
      jobContext: doc.jobContext,
      questions: doc.questions,
      responses: doc.responses,
      evaluations: doc.evaluations,
      overallScore: doc.overallScore,
      completedAt: new Date(doc.completedAt).toISOString(),
    }));
  }
}

export const studentInterviewService = new StudentInterviewService();
