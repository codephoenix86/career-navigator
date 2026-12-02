import { Types } from "mongoose";
import {
  Application,
  type ApplicationStatus,
} from "../models/application.model.js";
import { Job } from "../models/job.model.js";
import { User, type IParsedResume } from "../models/user.model.js";
import {
  applicationStatusToRecruiter,
  isRecruiterApplicationStatus,
  recruiterStatusToApplication,
} from "../utils/recruiter-status.utils.js";
import { notificationService } from "./notification.service.js";
import { AppError } from "./auth.service.js";
import { callAIWithFallback } from "./ai-client.service.js";

const MATCH_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface FastAPICandidateMatchRequest {
  job_id?: string;
  job_title: string;
  job_description: string;
  required_skills: string[];
  candidate_skills: string[];
  candidate_projects: string[];
  experience_summary: string;
  education_summary: string;
}

interface FastAPICandidateMatchResponse {
  overall_score: number;
  semantic_similarity: number;
  skill_overlap_score: number;
  matched_skills: string[];
  missing_skills: string[];
  rationale: string;
}

export interface ComputedApplicantMatch {
  semanticMatchScore: number;
  semanticSimilarity: number;
  skillOverlapScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  matchExplanation: string;
  matchSource: "ai" | "fallback";
}

function applicantNumericId(idHex: string): number {
  let h = 0;
  for (let i = 0; i < idHex.length; i++) {
    h = (Math.imul(31, h) + idHex.charCodeAt(i)) | 0;
  }
  return Math.abs(h) % 2147483647;
}

function computeDeterministicFallbackMatch(
  candidateSkills: string[],
  requiredSkills: string[],
  jobTitle: string,
): FastAPICandidateMatchResponse {
  const candMap = new Map<string, string>();
  for (const skill of candidateSkills) {
    const trimmed = skill.trim();
    if (trimmed) candMap.set(trimmed.toLowerCase(), trimmed);
  }

  const reqMap = new Map<string, string>();
  for (const skill of requiredSkills) {
    const trimmed = skill.trim();
    if (trimmed && !reqMap.has(trimmed.toLowerCase())) {
      reqMap.set(trimmed.toLowerCase(), trimmed);
    }
  }

  if (reqMap.size === 0) {
    return {
      overall_score: 100,
      semantic_similarity: 1,
      skill_overlap_score: 1,
      matched_skills: [],
      missing_skills: [],
      rationale: `No specific required skills listed for ${jobTitle || "this role"}.`,
    };
  }

  const matched: string[] = [];
  const missing: string[] = [];
  for (const [key, display] of reqMap.entries()) {
    if (candMap.has(key)) {
      matched.push(display);
    } else {
      missing.push(display);
    }
  }

  const ratio = matched.length / reqMap.size;
  const score = Math.round(ratio * 100);
  const rationale =
    matched.length > 0
      ? `Matches ${matched.length} of ${reqMap.size} required skills (${matched.join(", ")}).`
      : `Missing required skills: ${missing.slice(0, 4).join(", ")}.`;

  return {
    overall_score: score,
    semantic_similarity: ratio,
    skill_overlap_score: ratio,
    matched_skills: matched,
    missing_skills: missing,
    rationale,
  };
}

async function resolveApplicantSemanticMatch(params: {
  applicationId: string;
  cached: {
    semanticMatchScore?: number | null;
    semanticSimilarity?: number | null;
    skillOverlapScore?: number | null;
    matchedSkills?: string[];
    missingSkills?: string[];
    matchExplanation?: string | null;
    matchSource?: "ai" | "fallback" | null;
    matchCachedAt?: Date | string | null;
  };
  job: {
    id?: string;
    title: string;
    description?: string;
    skills: string[];
  };
  student: {
    studentSkills?: string[];
    parsedResume?: IParsedResume | null;
    college?: string | null;
    branch?: string | null;
  };
}): Promise<ComputedApplicantMatch> {
  const { applicationId, cached, job, student } = params;

  // 1. Return valid 24h cached AI result if fresh
  if (
    typeof cached.semanticMatchScore === "number" &&
    cached.matchExplanation &&
    cached.matchCachedAt
  ) {
    const cachedAgeMs = Date.now() - new Date(cached.matchCachedAt).getTime();
    if (cachedAgeMs < MATCH_CACHE_TTL_MS) {
      return {
        semanticMatchScore: cached.semanticMatchScore,
        semanticSimilarity: cached.semanticSimilarity ?? 0,
        skillOverlapScore: cached.skillOverlapScore ?? 0,
        matchedSkills: cached.matchedSkills ?? [],
        missingSkills: cached.missingSkills ?? [],
        matchExplanation: cached.matchExplanation,
        matchSource: cached.matchSource ?? "ai",
      };
    }
  }

  // 2. Merge profile skills + parsed resume canonical skills
  const skillSet = new Map<string, string>();
  for (const s of student.studentSkills ?? []) {
    if (s.trim()) skillSet.set(s.trim().toLowerCase(), s.trim());
  }
  for (const s of student.parsedResume?.skills ?? []) {
    if (s.canonical?.trim()) {
      skillSet.set(s.canonical.trim().toLowerCase(), s.canonical.trim());
    }
  }
  const candidateSkills = Array.from(skillSet.values());

  const candidateProjects = (student.parsedResume?.projects ?? []).map((p) => {
    const tech = p.technologies?.length
      ? ` (${p.technologies.join(", ")})`
      : "";
    return `${p.title}: ${p.description}${tech}`.trim();
  });

  const educationParts: string[] = [];
  if (student.branch) educationParts.push(student.branch);
  if (student.college) educationParts.push(student.college);
  for (const edu of student.parsedResume?.education ?? []) {
    educationParts.push(`${edu.degree} - ${edu.institution}`.trim());
  }

  const requestBody: FastAPICandidateMatchRequest = {
    ...(job.id ? { job_id: job.id } : {}),
    job_title: job.title,
    job_description: job.description ?? "",
    required_skills: job.skills ?? [],
    candidate_skills: candidateSkills,
    candidate_projects: candidateProjects,
    experience_summary: student.parsedResume?.experienceSummary ?? "",
    education_summary: educationParts.join(" | "),
  };

  // 3. Call FastAPI POST /ai/match-candidate with deterministic fallback
  const { data, source } = await callAIWithFallback<
    FastAPICandidateMatchResponse,
    FastAPICandidateMatchRequest
  >(
    "/ai/match-candidate",
    requestBody,
    () =>
      computeDeterministicFallbackMatch(
        candidateSkills,
        job.skills ?? [],
        job.title,
      ),
    {
      timeoutMs: 15_000,
      context: "resolveApplicantSemanticMatch",
    },
  );

  const result: ComputedApplicantMatch = {
    semanticMatchScore: data.overall_score,
    semanticSimilarity: data.semantic_similarity,
    skillOverlapScore: data.skill_overlap_score,
    matchedSkills: data.matched_skills,
    missingSkills: data.missing_skills,
    matchExplanation: data.rationale,
    matchSource: source,
  };

  // 4. Persist cache on Application document (cache AI results for 24h)
  if (source === "ai") {
    await Application.findByIdAndUpdate(applicationId, {
      $set: {
        semanticMatchScore: result.semanticMatchScore,
        semanticSimilarity: result.semanticSimilarity,
        skillOverlapScore: result.skillOverlapScore,
        matchedSkills: result.matchedSkills,
        missingSkills: result.missingSkills,
        matchExplanation: result.matchExplanation,
        matchSource: "ai",
        matchCachedAt: new Date(),
      },
    }).catch((err) => {
      console.warn("[RecruiterApplicant] Failed to cache AI match score:", err);
    });
  }

  return result;
}

type PopulatedJobSummary = {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  skills?: string[];
};

type StudentSummary = {
  name: string;
  email: string;
  college?: string | null;
  branch?: string | null;
  studentSkills: string[];
  parsedResume?: IParsedResume | null;
  resumeUrl: string | null;
};

class RecruiterApplicantService {
  async listApplicants(recruiterId: string, filters: { status?: string }) {
    const rid = new Types.ObjectId(recruiterId);
    const jobIds = await Job.find({ recruiterId: rid }).distinct("_id");
    if (jobIds.length === 0) {
      return { applicants: [] };
    }

    // Withdrawn applications leave the recruiter pipeline entirely.
    const match: Record<string, unknown> = {
      jobId: { $in: jobIds },
      status: { $ne: "Withdrawn" },
    };
    if (
      filters.status &&
      filters.status !== "all" &&
      isRecruiterApplicationStatus(filters.status)
    ) {
      match["status"] = recruiterStatusToApplication(filters.status);
    }

    const apps = await Application.find(match)
      .sort({ createdAt: -1 })
      .populate<{
        jobId: PopulatedJobSummary;
      }>("jobId", "title description skills")
      .lean();

    const studentIds = [...new Set(apps.map((a) => a.studentId.toString()))];
    const students = await User.find({ _id: { $in: studentIds } })
      .select("name email college branch studentSkills parsedResume resumeUrl")
      .lean();
    const byStudent = new Map<string, StudentSummary>(
      students.map((u) => [u._id.toString(), u as unknown as StudentSummary]),
    );

    const applicants = await Promise.all(
      apps.map((a) => {
        const job = a.jobId as unknown as PopulatedJobSummary;
        const st = byStudent.get(a.studentId.toString());
        return this.mapApplicant(a, job, st);
      }),
    );

    return { applicants };
  }

  private async mapApplicant(
    a: {
      _id: Types.ObjectId;
      studentId: Types.ObjectId;
      status: string;
      matchScore: number;
      semanticMatchScore?: number | null;
      semanticSimilarity?: number | null;
      skillOverlapScore?: number | null;
      matchedSkills?: string[];
      missingSkills?: string[];
      matchExplanation?: string | null;
      matchSource?: "ai" | "fallback" | null;
      matchCachedAt?: Date | null;
    },
    job: PopulatedJobSummary,
    st: StudentSummary | undefined,
  ) {
    const seed = a._id.toString();
    const computed = await resolveApplicantSemanticMatch({
      applicationId: seed,
      cached: {
        semanticMatchScore: a.semanticMatchScore ?? null,
        semanticSimilarity: a.semanticSimilarity ?? null,
        skillOverlapScore: a.skillOverlapScore ?? null,
        matchedSkills: a.matchedSkills ?? [],
        missingSkills: a.missingSkills ?? [],
        matchExplanation: a.matchExplanation ?? null,
        matchSource: a.matchSource ?? null,
        matchCachedAt: a.matchCachedAt ?? null,
      },
      job: {
        id: job._id.toString(),
        title: job.title,
        description: job.description ?? "",
        skills: job.skills ?? [],
      },
      student: {
        studentSkills: st?.studentSkills ?? [],
        parsedResume: st?.parsedResume ?? null,
        college: st?.college ?? null,
        branch: st?.branch ?? null,
      },
    });

    const status = applicationStatusToRecruiter(a.status as ApplicationStatus);

    return {
      id: applicantNumericId(seed),
      applicationId: seed,
      name: st?.name ?? "Unknown",
      email: st?.email ?? "",
      appliedFor: job.title,
      matchScore: computed.semanticMatchScore,
      semanticMatchScore: computed.semanticMatchScore,
      skills: st?.studentSkills ?? [],
      skillMatch: Math.round(computed.skillOverlapScore * 100),
      matchedSkills: computed.matchedSkills,
      missingSkills: computed.missingSkills,
      matchExplanation: computed.matchExplanation,
      matchSource: computed.matchSource,
      status,
      resumeUrl: st?.resumeUrl ?? null,
    };
  }

  async updateApplicationStatus(
    recruiterId: string,
    applicationId: string,
    status: string,
  ) {
    if (!isRecruiterApplicationStatus(status)) {
      throw new AppError(400, "Invalid status");
    }

    const app = await Application.findById(applicationId)
      .populate<{
        jobId: { recruiterId: Types.ObjectId; title: string };
      }>("jobId", "recruiterId title")
      .lean();

    if (!app) {
      throw new AppError(404, "Application not found");
    }

    const job = app.jobId as unknown as {
      recruiterId: Types.ObjectId;
      title: string;
    };
    if (job.recruiterId?.toString() !== recruiterId) {
      throw new AppError(403, "Not allowed to update this application");
    }

    if (app.status === "Withdrawn") {
      throw new AppError(409, "The student has withdrawn this application");
    }

    const next = recruiterStatusToApplication(status);
    if (next === app.status) {
      return { applicationId, status };
    }
    await Application.updateOne(
      { _id: applicationId },
      {
        status: next,
        $push: {
          timeline: { status: next, changedAt: new Date(), note: null, actor: "recruiter" },
        },
      },
    );

    const student = await User.findById(app.studentId).select("_id").lean();
    if (student) {
      await notificationService.create({
        userId: app.studentId,
        title: "Application update",
        message: `Your application for "${job.title}" is now: ${status}.`,
        type: "application_update",
        priority: "medium",
        link: `/student/applications`,
        senderId: recruiterId,
      });
    }

    return { applicationId, status };
  }
}

export const recruiterApplicantService = new RecruiterApplicantService();
