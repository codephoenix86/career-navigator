import api from "@/lib/axios";

export interface InternshipJob {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  duration: string;
  stipend: string;
  skills: string[];
  postedDate: string;
  applicants: number;
  matchScore?: number;
  applyUrl?: string;
  source?: string;
  description?: string;
  requirements?: string[];
}

interface JobsResponse {
  success: boolean;
  message: string;
  data: {
    internships: InternshipJob[];
    sourceWarnings?: string[];
  };
}

export const jobService = {
  getJobs: async (filters?: {
    keyword?: string;
    location?: string;
    limit?: number;
  }): Promise<{ data: InternshipJob[]; sourceWarnings: string[] }> => {
    const { data } = await api.get<JobsResponse>("/internships", {
      params: {
        keyword: filters?.keyword,
        location: filters?.location,
        limit: filters?.limit,
      },
    });

    return {
      data: data.data.internships,
      sourceWarnings: data.data.sourceWarnings ?? [],
    };
  },

};
