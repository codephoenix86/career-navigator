import api from "@/lib/axios";
import type { InternshipJob } from "@/services/jobService";

/** A bookmarked internship as returned by GET /student/jobs/saved. */
export interface SavedJob extends InternshipJob {
  matchScore: number;
  source: "recruiter" | "scraped";
  savedAt: string;
  /** Recruiter job no longer accepting applications. */
  isClosed: boolean;
  /** Already applied (recruiter jobs only). */
  hasApplied: boolean;
}

/** Scraped listings are not stored server-side, so we send what the card shows. */
const snapshotOf = (job: InternshipJob) => ({
  title: job.title,
  company: job.company,
  location: job.location ?? "",
  type: job.type ?? "",
  duration: job.duration ?? "",
  stipend: job.stipend ?? "",
  skills: job.skills.slice(0, 30),
  postedDate: job.postedDate ?? "",
  applyUrl: job.applyUrl ?? null,
  description: job.description ? job.description.slice(0, 2000) : null,
});

export const savedJobsService = {
  list: async (): Promise<SavedJob[]> => {
    const { data } = await api.get<{ data: { jobs: SavedJob[] } }>("/student/jobs/saved");
    return data.data.jobs;
  },

  save: async (job: InternshipJob): Promise<void> => {
    await api.post(`/student/jobs/${encodeURIComponent(job.id)}/save`, {
      snapshot: snapshotOf(job),
    });
  },

  unsave: async (jobId: string): Promise<void> => {
    await api.delete(`/student/jobs/${encodeURIComponent(jobId)}/save`);
  },
};
