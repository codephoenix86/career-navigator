import api from "@/lib/axios";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export type RecruiterDashboardResponse = {
  recruiter: {
    activeListings: number;
    totalApplicants: number;
    shortlisted: number;
    interviewsScheduled: number;
  };
  statusBreakdown: Array<{ name: string; value: number }>;
  funnel: Array<{ stage: string; count: number; rate: number }>;
  trends: {
    applicationsLast7: number;
    applicationsPrev7: number;
    deltaPct: number | null;
    upcomingInterviews: number;
    daily: Array<{ date: string; count: number }>;
  };
  topJobs: Array<{ id: string; title: string; applicants: number; shortlisted: number; status: string }>;
};

export type RecruiterJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  duration: string;
  stipend: string;
  skills: string[];
  description: string;
  requirements: string[];
  postedDate: string;
  applicants: number;
  isActive: boolean;
  createdAt: string;
  status: RecruiterJobStatus;
  isArchived: boolean;
  applicationDeadline: string | null;
  openingsCount: number;
  eligibility: JobEligibility;
};

export type RecruiterJobStatus = "draft" | "active" | "closed" | "expired";
export type ListingFilter = "all" | RecruiterJobStatus | "archived";
export type JobEligibility = { minCgpa: number | null; allowedBranches: string[] };

export type RecruiterJobsPage = {
  jobs: RecruiterJob[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  counts: Record<ListingFilter, number>;
};

export type MarketSkillInsight = {
  skill: string;
  demandScore: number;
  jobCount: number;
  trend: "up" | "stable" | "down";
  inRecruiterJobs: boolean;
  recruiterJobCount: number;
};

export type RecruiterMarketInsightsResponse = {
  topSkills: MarketSkillInsight[];
  recruiterSkills: string[];
  alignmentScore: number;
  totalActiveJobsAnalyzed: number;
  recruiterActiveJobsCount: number;
  source: "ai" | "fallback";
};

export type CreateRecruiterJobPayload = {
  title: string;
  company: string;
  location: string;
  type: "remote" | "onsite" | "hybrid";
  duration: string;
  stipend: string;
  skills: string[] | string;
  description: string;
  requirements?: string[];
  status?: "draft" | "active" | "closed";
  applicationDeadline?: string | null;
  openingsCount?: number;
  eligibility?: { minCgpa?: number | null; allowedBranches?: string[] };
};

export type UpdateRecruiterJobPayload = Partial<CreateRecruiterJobPayload>;

export type RecruiterProfile = {
  name: string;
  email: string;
  companyName: string;
  companyEmail: string;
  avatar?: string | null;
};

export const recruiterPortalService = {
  getProfile: async (): Promise<RecruiterProfile> => {
    const { data } = await api.get<ApiEnvelope<RecruiterProfile>>("/recruiter/profile");
    return data.data;
  },

  updateProfile: async (
    payload: { name?: string; companyName?: string; companyEmail?: string | null },
  ): Promise<RecruiterProfile> => {
    const { data } = await api.patch<ApiEnvelope<RecruiterProfile>>("/recruiter/profile", payload);
    return data.data;
  },

  getDashboard: async (): Promise<RecruiterDashboardResponse> => {
    const { data } = await api.get<ApiEnvelope<RecruiterDashboardResponse>>(
      "/recruiter/dashboard",
    );
    return data.data;
  },

  getMarketInsights: async (): Promise<RecruiterMarketInsightsResponse> => {
    const { data } = await api.get<ApiEnvelope<RecruiterMarketInsightsResponse>>(
      "/recruiter/market-insights",
    );
    return data.data;
  },

  listJobs: async (
    params: { page?: number; limit?: number; status?: ListingFilter } = {},
  ): Promise<RecruiterJobsPage> => {
    const { data } = await api.get<ApiEnvelope<RecruiterJobsPage>>("/recruiter/jobs", { params });
    return data.data;
  },

  getJob: async (jobId: string): Promise<RecruiterJob> => {
    const { data } = await api.get<ApiEnvelope<{ job: RecruiterJob }>>(
      `/recruiter/jobs/${jobId}`,
    );
    return data.data.job;
  },

  createJob: async (
    payload: CreateRecruiterJobPayload,
  ): Promise<{ jobId: string; status: string }> => {
    const { data } = await api.post<ApiEnvelope<{ jobId: string; status: string }>>(
      "/recruiter/jobs",
      payload,
    );
    return data.data;
  },

  updateJob: async (
    jobId: string,
    payload: UpdateRecruiterJobPayload,
  ): Promise<{ jobId: string }> => {
    const { data } = await api.patch<ApiEnvelope<{ jobId: string }>>(
      `/recruiter/jobs/${jobId}`,
      payload,
    );
    return data.data;
  },

  closeJob: async (jobId: string): Promise<{ jobId: string }> => {
    const { data } = await api.patch<ApiEnvelope<{ jobId: string }>>(
      `/recruiter/jobs/${jobId}/close`,
    );
    return data.data;
  },

  deleteJob: async (
    jobId: string,
  ): Promise<{ jobId: string; outcome: "deleted" | "archived"; applications?: number }> => {
    const { data } = await api.delete<
      ApiEnvelope<{ jobId: string; outcome: "deleted" | "archived"; applications?: number }>
    >(`/recruiter/jobs/${jobId}`);
    return data.data;
  },
};

