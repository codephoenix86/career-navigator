import api from "@/lib/axios";

export interface PlatformStats {
  students: number;
  mentors: number;
  activeJobs: number;
  publishedCourses: number;
  /** Distinct companies with an active recruiter-posted job. */
  companies: string[];
}

export const platformStatsService = {
  get: async (): Promise<PlatformStats> => {
    const { data } = await api.get<{ data: PlatformStats }>("/stats");
    return data.data;
  },
};
