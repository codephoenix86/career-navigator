import api from "@/lib/axios";
import type { InterviewDetails } from "./studentProfile.service";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface StudentApplicationItem {
  id: string;
  internship: string;
  company: string;
  status: "Applied" | "Screening" | "Interview" | "Offer" | "Rejected";
  date: string;
  matchScore: number;
}

export interface RecruiterApplicantItem {
  id: number;
  applicationId: string;
  name: string;
  email: string;
  appliedFor: string;
  matchScore: number;
  semanticMatchScore?: number;
  skills: string[];
  skillMatch: number;
  matchedSkills?: string[];
  missingSkills?: string[];
  matchExplanation?: string | null;
  matchSource?: "ai" | "fallback" | null;
  status: RecruiterApplicantStatus;
  resumeUrl: string | null;
  studentId?: string;
  jobId?: string;
  avatar?: string | null;
  college?: string | null;
  branch?: string | null;
  cgpa?: string | null;
  verifiedSkills?: string[];
  appliedAt?: string | null;
  breakdown?: CandidateBreakdown;
  interview?: InterviewDetails | null;
}

export type ScheduleInterviewPayload = {
  scheduledAt: string;
  durationMinutes: number;
  meetingType: InterviewDetails["meetingType"];
  meetingUrl?: string | null;
  location?: string | null;
  notesToCandidate?: string | null;
};

export type CandidateBreakdown = {
  overall: number;
  skills: { score: number; matched: string[]; missing: string[]; verifiedMatched: string[] };
  education: {
    score: number;
    cgpa: number | null;
    minCgpa: number | null;
    meetsCgpa: boolean | null;
    branch: string | null;
    allowedBranches: string[];
    meetsBranch: boolean | null;
  };
  experience: { score: number; matchedKeywords: string[]; consideredKeywords: number };
};

export type RecruiterApplicantStatus = "Pending" | "Shortlisted" | "Interview" | "Accepted" | "Rejected";

export type ApplicantQuery = {
  status?: string;
  jobId?: string;
  q?: string;
  minScore?: number;
  page?: number;
  limit?: number;
};

export type RecruiterApplicantsPage = {
  applicants: RecruiterApplicantItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  counts: Record<"all" | RecruiterApplicantStatus, number>;
};

export type AuditEntry = {
  id: string;
  action: "status_change" | "interview_scheduled" | "interview_rescheduled";
  previousStatus: string;
  newStatus: string;
  notes: string | null;
  bulk: boolean;
  at: string;
  by: { id: string; name: string } | null;
};

export type CandidateProfile = {
  applicationId: string;
  audit: AuditEntry[];
  jobTitle: string;
  status: RecruiterApplicantStatus;
  appliedAt: string | null;
  timeline: Array<{ status: string; changedAt: string; actor: string; note: string | null }>;
  candidate: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    avatar: string | null;
    bio: string | null;
    college: string | null;
    branch: string | null;
    cgpa: string | null;
    semester: string | null;
    location: string | null;
    experienceSummary: string | null;
    skills: string[];
    verifiedSkills: Array<{ skill: string; score: number; verifiedAt: string }>;
    projects: string[];
    achievements: string[];
    codingProfiles: Partial<Record<"leetcode" | "codechef" | "codeforces" | "github" | "linkedin" | "portfolio", string | null>>;
    resumeUrl: string | null;
  };
};

export const applicationService = {
  getApplications: async (): Promise<StudentApplicationItem[]> => {
    const { data } = await api.get<
      ApiEnvelope<{ applications: StudentApplicationItem[] }>
    >("/student/applications");
    return data.data.applications;
  },

  apply: async (jobId: string): Promise<{ applicationId: string }> => {
    const { data } = await api.post<ApiEnvelope<{ applicationId: string }>>(
      `/student/jobs/${jobId}/apply`,
    );
    return data.data;
  },

  getApplicants: async (query: ApplicantQuery = {}): Promise<RecruiterApplicantsPage> => {
    const params = Object.fromEntries(
      Object.entries(query).filter(([, v]) => v !== undefined && v !== "" && v !== "all" && v !== 0),
    );
    const { data } = await api.get<ApiEnvelope<RecruiterApplicantsPage>>("/recruiter/applicants", { params });
    return data.data;
  },

  /** Downloads the filtered applicant list as a CSV file. */
  exportApplicantsCsv: async (query: ApplicantQuery = {}): Promise<void> => {
    const params = Object.fromEntries(
      Object.entries(query).filter(
        ([k, v]) => k !== "page" && k !== "limit" && v !== undefined && v !== "" && v !== "all" && v !== 0,
      ),
    );
    const res = await api.get<Blob>("/recruiter/applicants/export", { params, responseType: "blob" });
    const disposition = String(res.headers["content-disposition"] ?? "");
    const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? "applicants.csv";
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  getCandidate: async (applicationId: string): Promise<CandidateProfile> => {
    const { data } = await api.get<ApiEnvelope<CandidateProfile>>(
      `/recruiter/applications/${applicationId}/candidate`,
    );
    return data.data;
  },

  scheduleInterview: async (
    applicationId: string,
    payload: ScheduleInterviewPayload,
  ): Promise<{ applicationId: string; status: "Interview"; interview: InterviewDetails }> => {
    const { data } = await api.post<
      ApiEnvelope<{ applicationId: string; status: "Interview"; interview: InterviewDetails }>
    >(`/recruiter/applications/${applicationId}/schedule-interview`, payload);
    return data.data;
  },

  bulkUpdateStatus: async (
    applicationIds: string[],
    status: RecruiterApplicantStatus,
  ): Promise<{ updated: number; unchanged: number; skipped: number }> => {
    const { data } = await api.patch<ApiEnvelope<{ updated: number; unchanged: number; skipped: number }>>(
      "/recruiter/applications/bulk-status",
      { applicationIds, status },
    );
    return data.data;
  },

  updateStatus: async (
    applicationId: string,
    status: "Pending" | "Shortlisted" | "Interview" | "Accepted" | "Rejected",
  ): Promise<{ applicationId: string; status: string }> => {
    const { data } = await api.patch<
      ApiEnvelope<{ applicationId: string; status: string }>
    >(`/recruiter/applications/${applicationId}`, { status });
    return data.data;
  },

  uploadResume: async (
    file: File,
  ): Promise<{ url: string; parsedResume: Record<string, unknown> | null }> => {
    const formData = new FormData();
    formData.append("resume", file);

    const { data } = await api.post<
      ApiEnvelope<{ url: string; parsedResume: Record<string, unknown> | null }>
    >("/student/resume", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });

    return data.data;
  },

  parseResume: async (fileUrl: string): Promise<Record<string, unknown>> => {
    const { data } = await api.post<ApiEnvelope<Record<string, unknown>>>(
      "/student/resume/parse",
      { fileUrl },
    );
    return data.data;
  },

  getMatchScore: async (
    _studentId: string,
    jobId: string,
  ): Promise<{ score: number }> => {
    const { data } = await api.get<ApiEnvelope<{ score: number }>>(
      `/student/jobs/${jobId}/match-score`,
    );
    return data.data;
  },
};
