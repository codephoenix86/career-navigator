import api from "@/lib/axios";
import type { ParsedResume } from "../types/resume.types";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface StudentProfile {
  name: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  bio: string | null;
  role: string;
  college: string | null;
  branch: string | null;
  location: string | null;
  cgpa: string | null;
  semester: string | null;
  experienceSummary: string | null;
  profileCompletion: number;
  /** Weighted checklist behind profileCompletion (weights sum to 100). */
  completionItems: ProfileCompletionItem[];
  studentSkills: string[];
  /** Skills proven by passing a platform assessment. */
  verifiedSkills: Array<{ skill: string; score: number; verifiedAt: string }>;
  studentProjects: string[];
  achievements: string[];
  codingProfiles: {
    leetcode: string | null;
    codechef: string | null;
    codeforces: string | null;
    github: string | null;
    linkedin: string | null;
    portfolio: string | null;
  };
  resumeUrl: string | null;
  parsedResume: Record<string, unknown> | null;
  updatedAt: string;
}

export interface ProfileCompletionItem {
  key: string;
  label: string;
  /** Percentage points this item adds when done. */
  weight: number;
  done: boolean;
  tip: string;
  action: "profile" | "resume";
}

export interface StudentDashboardStats {
  student: {
    applicationsSubmitted: number;
    interviewsScheduled: number;
    profileViews: number;
    /** Average fit across applied jobs; null when there are none to average. */
    matchScore: number | null;
  };
}

export type StudentApplicationStatus =
  | "Applied"
  | "Screening"
  | "Interview"
  | "Offer"
  | "Rejected"
  | "Withdrawn";

export interface ApplicationTimelineEntry {
  status: StudentApplicationStatus;
  changedAt: string;
  note: string | null;
  actor: "student" | "recruiter" | "system";
}

export interface StudentApplication {
  id: string;
  jobId: string;
  internship: string;
  company: string;
  location: string;
  workType: string;
  duration: string;
  stipend: string;
  skills: string[];
  jobIsActive: boolean;
  status: StudentApplicationStatus;
  /** ISO timestamp the application was submitted. */
  date: string;
  updatedAt: string;
  matchScore: number;
  /** Every stage change, oldest first. */
  timeline: ApplicationTimelineEntry[];
  canWithdraw: boolean;
  interview?: InterviewDetails | null;
  recruiter: { name: string; companyName: string | null; companyEmail: string | null } | null;
}

export interface UpdateStudentProfilePayload {
  name?: string;
  phone?: string | null;
  avatar?: string | null;
  bio?: string | null;
  college?: string | null;
  branch?: string | null;
  location?: string | null;
  cgpa?: string | null;
  semester?: string | null;
  experienceSummary?: string | null;
  studentSkills?: string[];
  studentProjects?: string[];
  achievements?: string[];
  codingProfiles?: {
    leetcode?: string | null;
    codechef?: string | null;
    codeforces?: string | null;
    github?: string | null;
    linkedin?: string | null;
    portfolio?: string | null;
  };
}

export interface ResumeUploadResult {
  url: string;
  parsedResume: Record<string, unknown> | null;
}

interface StudentApplicationsResponse {
  applications: StudentApplication[];
}

export interface RecommendedCourse {
  courseId: string;
  title: string;
  category: string;
  difficulty: string;
  duration: string;
  relevanceScore: number;
  skillCoverageScore: number;
  coveredMissingSkills: string[];
  rationale: string;
}

export interface StudentRecommendationsResponse {
  jobId: string | null;
  missingSkills: string[];
  recommendations: RecommendedCourse[];
  source: "ai" | "fallback";
}

export const studentProfileService = {
  getProfile: async (): Promise<StudentProfile> => {
    const { data } =
      await api.get<ApiEnvelope<StudentProfile>>("/student/profile");
    return data.data;
  },

  updateProfile: async (
    payload: UpdateStudentProfilePayload,
  ): Promise<StudentProfile> => {
    const { data } = await api.patch<ApiEnvelope<StudentProfile>>(
      "/student/profile",
      payload,
    );
    return data.data;
  },

  uploadResume: async (file: File): Promise<ResumeUploadResult> => {
    const formData = new FormData();
    formData.append("resume", file);

    const { data } = await api.post<ApiEnvelope<ResumeUploadResult>>(
      "/student/resume",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );

    return data.data;
  },

  async parseResume(
    fileUrl: string,
    filename?: string,
  ): Promise<{ resumeUrl: string; parsedResume: Record<string, unknown> }> {
    const response = await api.post("/student/resume/parse", {
      fileUrl,
      filename,
    });
    return response.data.data;
  },

  getDashboardStats: async (): Promise<StudentDashboardStats> => {
    const { data } =
      await api.get<ApiEnvelope<StudentDashboardStats>>("/student/dashboard");
    return data.data;
  },

  getSkillGap: async (refresh = false): Promise<StudentSkillGapData> => {
    const { data } = await api.get<ApiEnvelope<StudentSkillGapData>>(
      refresh ? "/student/skill-gap?refresh=true" : "/student/skill-gap",
    );
    return data.data;
  },

  getApplications: async (): Promise<StudentApplication[]> => {
    const { data } = await api.get<ApiEnvelope<StudentApplicationsResponse>>(
      "/student/applications",
    );
    return data.data.applications;
  },

<<<<<<< HEAD
  withdrawApplication: async (applicationId: string, reason?: string): Promise<void> => {
    await api.post(`/student/applications/${applicationId}/withdraw`, reason ? { reason } : {});
=======
  getCourseRecommendations: async (
    jobId?: string,
  ): Promise<StudentRecommendationsResponse> => {
    const { data } = await api.get<{
      success: boolean;
      data: StudentRecommendationsResponse;
    }>("/student/recommendations", {
      params: jobId ? { jobId } : undefined,
    });
    return data.data;
>>>>>>> ai-integration
  },
};

export interface StudentSkillGapMissingItem {
  skill: string;
  severity: "critical" | "important" | "optional";
  marketDemandScore: number;
}

export interface StudentSkillGapCourseLink {
  courseId: string;
  title: string;
  level: string;
  matchedSkills: string[];
  url: string;
}

export interface StudentSkillGapData {
  gapScore: number;
  matchedSkills: string[];
  missingSkills: StudentSkillGapMissingItem[];
  recommendedCourses: StudentSkillGapCourseLink[];
  source: "ai" | "fallback";
  cachedAt: string;
}

export interface SyncResumePayload {
  existingSkills: string[];
  selectedSkills: string[];
  existingCodingProfiles?: Record<string, string>;
  selectedLinks?: Record<string, string>;
}

export async function triggerResumeParse(
  fileUrl: string,
  filename?: string,
): Promise<{ resumeUrl: string; parsedResume: ParsedResume }> {
  const response = await api.post("/student/resume/parse", {
    fileUrl,
    filename,
  });
  return response.data.data;
}

export async function syncResumeToProfile({
  existingSkills,
  selectedSkills,
  existingCodingProfiles = {},
  selectedLinks = {},
}: SyncResumePayload) {
  // Case-insensitive deduplication preserving existing casing
  const seen = new Set(existingSkills.map((s) => s.trim().toLowerCase()));
  const mergedSkills = [...existingSkills];

  for (const skill of selectedSkills) {
    const trimmed = skill.trim();
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      mergedSkills.push(trimmed);
    }
  }

  const mergedCodingProfiles = {
    ...existingCodingProfiles,
    ...Object.fromEntries(
      Object.entries(selectedLinks).filter(([, url]) => Boolean(url?.trim())),
    ),
  };

  const response = await api.patch("/student/profile", {
    studentSkills: mergedSkills,
    codingProfiles: mergedCodingProfiles,
  });
  return response.data.data;
}

export type InterviewDetails = {
  scheduledAt: string;
  durationMinutes: number;
  meetingType: "google_meet" | "zoom" | "teams" | "in_person" | "phone";
  meetingLabel: string;
  meetingUrl: string | null;
  location: string | null;
  notesToCandidate: string | null;
};
