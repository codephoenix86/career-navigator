import { Types } from "mongoose";
import {
  Application,
  type ApplicationStatus,
  type IInterviewDetails,
  type MeetingType,
} from "../models/application.model.js";
import { Job } from "../models/job.model.js";
import { RecruiterAudit } from "../models/recruiter-audit.model.js";
import { User, type IParsedResume } from "../models/user.model.js";
import {
  applicationStatusToRecruiter,
  isRecruiterApplicationStatus,
  recruiterStatusToApplication,
} from "../utils/recruiter-status.utils.js";
import { notificationService } from "./notification.service.js";
import { AppError } from "./auth.service.js";
import { callAIWithFallback } from "./ai-client.service.js";
import { computeCandidateBreakdown } from "../utils/match-score.utils.js";
import { MEETING_LABEL, serializeInterview } from "../utils/interview.utils.js";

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
  eligibility?: { minCgpa?: number | null; allowedBranches?: string[] };
};

type StudentSummary = {
  name: string;
  email: string;
  avatar?: string | null;
  college?: string | null;
  branch?: string | null;
  cgpa?: string | null;
  studentSkills: string[];
  verifiedSkills?: Array<{ skill: string; score: number }>;
  studentProjects?: string[];
  experienceSummary?: string | null;
  parsedResume?: IParsedResume | null;
  resumeUrl: string | null;
};

export type ApplicantListFilters = {
  status?: string;
  jobId?: string;
  q?: string;
  minScore?: number;
  page?: number;
  limit?: number;
};

type AppRow = {
  _id: Types.ObjectId;
  studentId: Types.ObjectId;
  jobId: unknown;
  status: string;
  matchScore: number;
  createdAt: Date;
  semanticMatchScore?: number | null;
  semanticSimilarity?: number | null;
  skillOverlapScore?: number | null;
  matchedSkills?: string[];
  missingSkills?: string[];
  matchExplanation?: string | null;
  matchSource?: "ai" | "fallback" | null;
  matchCachedAt?: Date | null;
  interviewDetails?: IInterviewDetails | null;
};

export type AuditMeta = { ipAddress?: string | null };

export type ScheduleInterviewInput = {
  scheduledAt: Date;
  durationMinutes: number;
  meetingType: MeetingType;
  meetingUrl?: string | null | undefined;
  location?: string | null | undefined;
  notesToCandidate?: string | null | undefined;
};

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const STUDENT_FIELDS =
  "name email avatar college branch cgpa studentSkills verifiedSkills studentProjects experienceSummary parsedResume resumeUrl";

class RecruiterApplicantService {
  /** Applications the recruiter owns that match job / status / search filters (no score filter). */
  private async baseMatch(recruiterId: string, filters: ApplicantListFilters) {
    const rid = new Types.ObjectId(recruiterId);
    let jobIds = await Job.find({ recruiterId: rid }).distinct("_id");
    if (filters.jobId) {
      jobIds = jobIds.filter((id) => id.toString() === filters.jobId);
    }
    if (jobIds.length === 0) return null;

    // Withdrawn applications leave the recruiter pipeline entirely.
    const match: Record<string, unknown> = { jobId: { $in: jobIds }, status: { $ne: "Withdrawn" } };

    const q = filters.q?.trim();
    if (q) {
      const re = new RegExp(escapeRegex(q), "i");
      const studentIds = await User.find({
        role: "student",
        $or: [{ name: re }, { email: re }, { studentSkills: re }],
      }).distinct("_id");
      match["studentId"] = { $in: studentIds };
    }
    return match;
  }

  async listApplicants(recruiterId: string, filters: ApplicantListFilters, opts: { unpaginated?: boolean } = {}) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(50, Math.max(1, filters.limit ?? 15));
    const minScore = Math.max(0, Math.min(100, filters.minScore ?? 0));
    const empty = {
      applicants: [],
      pagination: { page, limit, total: 0, totalPages: 1 },
      counts: { all: 0, Pending: 0, Shortlisted: 0, Interview: 0, Accepted: 0, Rejected: 0 },
    };

    const base = await this.baseMatch(recruiterId, filters);
    if (!base) return empty;

    // Per-status counts for the filter tabs (respecting job + search filters).
    const grouped = await Application.aggregate<{ _id: ApplicationStatus; n: number }>([
      { $match: base },
      { $group: { _id: "$status", n: { $sum: 1 } } },
    ]);
    const counts = { ...empty.counts };
    for (const g of grouped) {
      const key = applicationStatusToRecruiter(g._id);
      if (key !== "Withdrawn") counts[key] += g.n;
      counts.all += g.n;
    }

    const match: Record<string, unknown> = { ...base };
    if (filters.status && filters.status !== "all" && isRecruiterApplicationStatus(filters.status)) {
      match["status"] = recruiterStatusToApplication(filters.status);
    }

    const query = () =>
      Application.find(match)
        .sort({ createdAt: -1 })
        .populate<{ jobId: PopulatedJobSummary }>("jobId", "title description skills eligibility")
        .lean();

    let apps: AppRow[];
    let total: number;
    if (minScore > 0 || opts.unpaginated) {
      // Scores are computed per applicant, so the score filter runs after mapping.
      apps = (await query()) as unknown as AppRow[];
      total = 0;
    } else {
      [apps, total] = await Promise.all([
        query().skip((page - 1) * limit).limit(limit) as unknown as Promise<AppRow[]>,
        Application.countDocuments(match),
      ]);
    }

    const studentIds = [...new Set(apps.map((a) => a.studentId.toString()))];
    const students = await User.find({ _id: { $in: studentIds } }).select(STUDENT_FIELDS).lean();
    const byStudent = new Map<string, StudentSummary>(
      students.map((u) => [u._id.toString(), u as unknown as StudentSummary]),
    );

    let applicants = await Promise.all(
      apps.map((a) => this.mapApplicant(a, a.jobId as PopulatedJobSummary, byStudent.get(a.studentId.toString()))),
    );

    if (minScore > 0 || opts.unpaginated) {
      applicants = applicants.filter((a) => a.matchScore >= minScore);
      total = applicants.length;
      if (!opts.unpaginated) applicants = applicants.slice((page - 1) * limit, page * limit);
    }

    return {
      applicants,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      counts,
    };
  }

  private async mapApplicant(a: AppRow, job: PopulatedJobSummary, st: StudentSummary | undefined) {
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

    const verifiedSkills = (st?.verifiedSkills ?? []).map((v) => v.skill);
    const breakdown = computeCandidateBreakdown({
      studentSkills: [
        ...(st?.studentSkills ?? []),
        ...(st?.parsedResume?.skills ?? []).map((sk) => sk.canonical).filter(Boolean),
      ],
      verifiedSkills,
      cgpa: st?.cgpa ?? null,
      branch: st?.branch ?? null,
      experienceTexts: [
        ...(st?.studentProjects ?? []),
        st?.experienceSummary ?? "",
        st?.parsedResume?.experienceSummary ?? "",
        ...(st?.parsedResume?.projects ?? []).map((p) => `${p.title} ${p.description} ${(p.technologies ?? []).join(" ")}`),
      ].filter(Boolean),
      job: {
        title: job.title,
        description: job.description ?? "",
        skills: job.skills ?? [],
        minCgpa: job.eligibility?.minCgpa ?? null,
        allowedBranches: job.eligibility?.allowedBranches ?? [],
      },
    });
    // With the AI service up we show its semantic score; otherwise our own
    // multi-dimensional score (never the naive exact-string fallback).
    const useAi = computed.matchSource === "ai";
    const matchScore = useAi ? computed.semanticMatchScore : breakdown.overall;

    return {
      id: applicantNumericId(seed),
      applicationId: seed,
      studentId: a.studentId.toString(),
      jobId: job._id.toString(),
      name: st?.name ?? "Unknown",
      email: st?.email ?? "",
      avatar: st?.avatar ?? null,
      college: st?.college ?? null,
      branch: st?.branch ?? null,
      cgpa: st?.cgpa ?? null,
      verifiedSkills,
      appliedFor: job.title,
      appliedAt: a.createdAt ? new Date(a.createdAt).toISOString() : null,
      matchScore,
      semanticMatchScore: useAi ? computed.semanticMatchScore : breakdown.overall,
      skills: st?.studentSkills ?? [],
      skillMatch: breakdown.skills.score,
      matchedSkills: useAi ? computed.matchedSkills : breakdown.skills.matched,
      missingSkills: useAi ? computed.missingSkills : breakdown.skills.missing,
      matchExplanation: useAi
        ? computed.matchExplanation
        : `Skills ${breakdown.skills.score}% · Education ${breakdown.education.score}% · Projects & experience ${breakdown.experience.score}%`,
      breakdown,
      matchSource: computed.matchSource,
      status,
      resumeUrl: st?.resumeUrl ?? null,
      interview: status === "Interview" ? serializeInterview(a.interviewDetails) : null,
    };
  }

  /** Schedule (or reschedule) an interview: moves the application to Interview and alerts the student. */
  async scheduleInterview(
    recruiterId: string,
    applicationId: string,
    input: ScheduleInterviewInput,
    meta: AuditMeta = {},
  ) {
    if (!Types.ObjectId.isValid(applicationId)) throw new AppError(404, "Application not found");
    const app = await Application.findById(applicationId).populate<{
      jobId: { recruiterId: Types.ObjectId; title: string; company: string };
    }>("jobId", "recruiterId title company");
    if (!app) throw new AppError(404, "Application not found");
    const job = app.jobId as unknown as { recruiterId: Types.ObjectId; title: string; company: string };
    if (job.recruiterId?.toString() !== recruiterId) {
      throw new AppError(403, "Not allowed to update this application");
    }
    if (app.status === "Withdrawn") throw new AppError(409, "The student has withdrawn this application");
    if (app.status === "Rejected" || app.status === "Offer") {
      throw new AppError(409, `Cannot schedule an interview for an application that is ${applicationStatusToRecruiter(app.status)}`);
    }
    if (input.scheduledAt.getTime() <= Date.now()) {
      throw new AppError(400, "Interview time must be in the future");
    }
    const isVideo = input.meetingType === "google_meet" || input.meetingType === "zoom" || input.meetingType === "teams";
    if (isVideo && !input.meetingUrl) throw new AppError(400, "Add the meeting link for a video interview");
    if (input.meetingType === "in_person" && !input.location) throw new AppError(400, "Add the interview address");

    const rescheduling = app.status === "Interview" && !!app.interviewDetails;
    const previousStatus = applicationStatusToRecruiter(app.status);
    app.interviewDetails = {
      scheduledAt: input.scheduledAt,
      durationMinutes: input.durationMinutes,
      meetingType: input.meetingType,
      meetingUrl: isVideo ? (input.meetingUrl ?? null) : null,
      location: input.meetingType === "in_person" ? (input.location ?? null) : input.meetingType === "phone" ? (input.location ?? null) : null,
      notesToCandidate: input.notesToCandidate?.trim() || null,
    };
    const when = input.scheduledAt;
    const note = `${rescheduling ? "Interview rescheduled" : "Interview scheduled"} for ${when.toISOString()}`;
    if (app.status !== "Interview") {
      app.status = "Interview";
    }
    app.timeline.push({ status: "Interview", changedAt: new Date(), note, actor: "recruiter" });
    await app.save();
    await RecruiterAudit.create({
      recruiterId,
      applicationId: app._id,
      studentId: app.studentId,
      jobId: (app.jobId as unknown as { _id: Types.ObjectId })._id,
      action: rescheduling ? "interview_rescheduled" : "interview_scheduled",
      previousStatus,
      newStatus: "Interview",
      notes: `${MEETING_LABEL[input.meetingType]}, ${input.durationMinutes} min, ${input.scheduledAt.toISOString()}`,
      ipAddress: meta.ipAddress ?? null,
    });

    const whenText = when.toLocaleString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    });
    await notificationService.create({
      userId: app.studentId,
      title: rescheduling ? "Interview rescheduled" : "Interview scheduled",
      message: `${job.company} ${rescheduling ? "moved" : "scheduled"} your interview for "${job.title}" to ${whenText} IST (${MEETING_LABEL[input.meetingType]}, ${input.durationMinutes} min).`,
      type: "interview_scheduled",
      priority: "high",
      link: `/student/applications`,
      senderId: recruiterId,
    });

    return { applicationId, status: "Interview" as const, interview: serializeInterview(app.interviewDetails) };
  }

  /** CSV of every applicant matching the filters (ignores pagination). */
  async exportApplicantsCsv(recruiterId: string, filters: ApplicantListFilters) {
    const { applicants } = await this.listApplicants(recruiterId, filters, { unpaginated: true });
    const header = [
      "Candidate Name",
      "Email",
      "Job Title",
      "Status",
      "Match Score",
      "Skill Match",
      "CGPA",
      "College",
      "Branch",
      "Verified Skills",
      "Applied Date",
      "Interview",
      "Resume Link",
    ];
    const base = (process.env.PUBLIC_API_URL ?? process.env.API_URL ?? "").replace(/\/$/, "");
    const cell = (v: unknown) => {
      let t = v === null || v === undefined ? "" : String(v);
      // Neutralise spreadsheet formula injection.
      if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
      return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
    };
    const rows = applicants.map((a) => [
      a.name,
      a.email,
      a.appliedFor,
      a.status,
      `${a.matchScore}%`,
      `${a.skillMatch}%`,
      a.cgpa ?? "",
      a.college ?? "",
      a.branch ?? "",
      a.verifiedSkills.join("; "),
      a.appliedAt ? a.appliedAt.slice(0, 10) : "",
      a.interview ? `${a.interview.scheduledAt.replace("T", " ").slice(0, 16)} UTC (${a.interview.meetingLabel})` : "",
      a.resumeUrl ? (a.resumeUrl.startsWith("/") && base ? `${base}${a.resumeUrl}` : a.resumeUrl) : "",
    ]);
    // BOM so Excel opens UTF-8 names correctly.
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
    return { csv, count: applicants.length };
  }

  /** Who changed what on this application, newest first. */
  async getAuditTrail(applicationId: string) {
    const entries = await RecruiterAudit.find({ applicationId })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate<{ recruiterId: { _id: Types.ObjectId; name: string } | null }>("recruiterId", "name")
      .lean();
    return entries.map((e) => {
      const r = e.recruiterId as unknown as { _id: Types.ObjectId; name: string } | null;
      return {
        id: e._id.toString(),
        action: e.action,
        previousStatus: e.previousStatus,
        newStatus: e.newStatus,
        notes: e.notes ?? null,
        bulk: e.bulk,
        at: new Date(e.createdAt).toISOString(),
        by: r ? { id: r._id.toString(), name: r.name } : null,
      };
    });
  }

  /** Full candidate profile for one of the recruiter's applications (drawer view). */
  async getCandidate(recruiterId: string, applicationId: string) {
    if (!Types.ObjectId.isValid(applicationId)) throw new AppError(404, "Application not found");
    const app = await Application.findById(applicationId)
      .populate<{ jobId: { _id: Types.ObjectId; recruiterId: Types.ObjectId; title: string } }>(
        "jobId",
        "recruiterId title",
      )
      .lean();
    if (!app) throw new AppError(404, "Application not found");
    const job = app.jobId as unknown as { _id: Types.ObjectId; recruiterId: Types.ObjectId; title: string };
    if (job.recruiterId?.toString() !== recruiterId) {
      throw new AppError(403, "Not allowed to view this candidate");
    }

    const u = await User.findById(app.studentId)
      .select(
        "name email phone avatar bio college branch cgpa semester location experienceSummary studentSkills verifiedSkills studentProjects achievements codingProfiles resumeUrl parsedResume",
      )
      .lean();
    if (!u) throw new AppError(404, "Candidate not found");

    const audit = await this.getAuditTrail(applicationId);

    return {
      applicationId,
      audit,
      jobTitle: job.title,
      status: applicationStatusToRecruiter(app.status as ApplicationStatus),
      appliedAt: (app as { createdAt?: Date }).createdAt?.toISOString() ?? null,
      timeline: (app.timeline ?? []).map((t) => ({
        status: applicationStatusToRecruiter(t.status as ApplicationStatus),
        changedAt: new Date(t.changedAt).toISOString(),
        actor: t.actor,
        note: t.note ?? null,
      })),
      candidate: {
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        phone: u.phone ?? null,
        avatar: u.avatar ?? null,
        bio: u.bio ?? null,
        college: u.college ?? null,
        branch: u.branch ?? null,
        cgpa: u.cgpa ?? null,
        semester: u.semester ?? null,
        location: u.location ?? null,
        experienceSummary: u.experienceSummary ?? u.parsedResume?.experienceSummary ?? null,
        skills: u.studentSkills ?? [],
        verifiedSkills: (u.verifiedSkills ?? []).map((v) => ({
          skill: v.skill,
          score: v.score,
          verifiedAt: new Date(v.verifiedAt).toISOString(),
        })),
        projects: u.studentProjects ?? [],
        achievements: u.achievements ?? [],
        codingProfiles: u.codingProfiles ?? {},
        resumeUrl: u.resumeUrl ?? null,
      },
    };
  }

  async updateApplicationStatus(recruiterId: string, applicationId: string, status: string, meta: AuditMeta = {}) {
    const [result] = await this.applyStatus(recruiterId, [applicationId], status, { strict: true, meta });
    return { applicationId, status: result?.status ?? status };
  }

  /** Bulk status change; skips withdrawn or foreign applications and reports them. */
  async bulkUpdateStatus(recruiterId: string, applicationIds: string[], status: string, meta: AuditMeta = {}) {
    const results = await this.applyStatus(recruiterId, applicationIds, status, { strict: false, bulk: true, meta });
    const updated = results.filter((r) => r.outcome === "updated").length;
    const unchanged = results.filter((r) => r.outcome === "unchanged").length;
    const skipped = results.filter((r) => r.outcome === "skipped").length;
    return { status, updated, unchanged, skipped, results };
  }

  private async applyStatus(
    recruiterId: string,
    applicationIds: string[],
    status: string,
    opts: { strict: boolean; bulk?: boolean; meta?: AuditMeta },
  ): Promise<Array<{ applicationId: string; status: string; outcome: "updated" | "unchanged" | "skipped"; reason?: string }>> {
    if (!isRecruiterApplicationStatus(status)) {
      throw new AppError(400, "Invalid status");
    }
    const ids = [...new Set(applicationIds)].filter((id) => Types.ObjectId.isValid(id));
    if (opts.strict && ids.length === 0) throw new AppError(404, "Application not found");

    const apps = await Application.find({ _id: { $in: ids } })
      .populate<{ jobId: { recruiterId: Types.ObjectId; title: string } }>("jobId", "recruiterId title")
      .lean();
    const byId = new Map(apps.map((a) => [a._id.toString(), a]));
    const next = recruiterStatusToApplication(status);
    const now = new Date();
    const results: Array<{ applicationId: string; status: string; outcome: "updated" | "unchanged" | "skipped"; reason?: string }> = [];
    const toUpdate: typeof apps = [];

    for (const id of ids) {
      const app = byId.get(id);
      const job = app?.jobId as unknown as { recruiterId: Types.ObjectId; title: string } | undefined;
      if (!app || !job) {
        if (opts.strict) throw new AppError(404, "Application not found");
        results.push({ applicationId: id, status, outcome: "skipped", reason: "not found" });
        continue;
      }
      if (job.recruiterId?.toString() !== recruiterId) {
        if (opts.strict) throw new AppError(403, "Not allowed to update this application");
        results.push({ applicationId: id, status, outcome: "skipped", reason: "not yours" });
        continue;
      }
      if (app.status === "Withdrawn") {
        if (opts.strict) throw new AppError(409, "The student has withdrawn this application");
        results.push({ applicationId: id, status, outcome: "skipped", reason: "withdrawn" });
        continue;
      }
      if (app.status === next) {
        results.push({ applicationId: id, status, outcome: "unchanged" });
        continue;
      }
      toUpdate.push(app);
      results.push({ applicationId: id, status, outcome: "updated" });
    }

    if (toUpdate.length > 0) {
      await Application.updateMany(
        { _id: { $in: toUpdate.map((a) => a._id) } },
        {
          $set: { status: next },
          $push: { timeline: { status: next, changedAt: now, note: null, actor: "recruiter" } },
        },
      );
      await RecruiterAudit.insertMany(
        toUpdate.map((app) => ({
          recruiterId,
          applicationId: app._id,
          studentId: app.studentId,
          jobId: (app.jobId as unknown as { _id: Types.ObjectId })._id,
          action: "status_change",
          previousStatus: applicationStatusToRecruiter(app.status),
          newStatus: status,
          ipAddress: opts.meta?.ipAddress ?? null,
          bulk: opts.bulk ?? false,
        })),
      );
      await Promise.all(
        toUpdate.map((app) => {
          const job = app.jobId as unknown as { title: string };
          return notificationService.create({
            userId: app.studentId,
            title: "Application update",
            message: `Your application for "${job.title}" is now: ${status}.`,
            type: "application_update",
            priority: "medium",
            link: `/student/applications`,
            senderId: recruiterId,
          });
        }),
      );
    }

    return results;
  }
}

export const recruiterApplicantService = new RecruiterApplicantService();
