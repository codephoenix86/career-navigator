import { isValidObjectId, Types } from "mongoose";
import { Job, openJobFilter, type IJob } from "../models/job.model.js";
import { Application } from "../models/application.model.js";
import { User } from "../models/user.model.js";
import { formatRelativeTime } from "../utils/time.utils.js";
import { computeMatchScore } from "../utils/match-score.utils.js";
import { AppError } from "./auth.service.js";

export interface JobListFilters {
  keyword?: string;
  location?: string;
  skills?: string[];
  sort?: "newest" | "match";
}

/** Minimum score for a job to count as "recommended". */
const RECOMMENDED_MIN_SCORE = 50;

function toCard(
  job: IJob & { createdAt: Date },
  applicantCount: number,
  matchScore: number,
) {
  return {
    id: job._id.toString(),
    title: job.title,
    company: job.company,
    location: job.location,
    type: job.workType,
    duration: job.duration,
    stipend: job.stipend,
    skills: job.skills,
    description: job.description,
    requirements: job.requirements,
    postedDate: formatRelativeTime(job.createdAt),
    applicants: applicantCount,
    matchScore,
    applicationDeadline: job.applicationDeadline ? job.applicationDeadline.toISOString() : null,
    openingsCount: job.openingsCount ?? 1,
    eligibility: {
      minCgpa: job.eligibility?.minCgpa ?? null,
      allowedBranches: job.eligibility?.allowedBranches ?? [],
    },
  };
}

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

class StudentInternshipService {
  /** Applicant counts for many jobs in a single aggregation (avoids N+1 queries). */
  private async applicantCounts(jobIds: Types.ObjectId[]): Promise<Map<string, number>> {
    if (jobIds.length === 0) return new Map();
    const rows = await Application.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { jobId: { $in: jobIds } } },
      { $group: { _id: "$jobId", count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((r) => [r._id.toString(), r.count]));
  }

  private async studentSkills(studentId: string): Promise<string[]> {
    const user = await User.findById(studentId).select("studentSkills").lean();
    return user?.studentSkills ?? [];
  }

  /** Active DB job by id, or 404 — never a CastError for scraped slugs. */
  private async findActiveJob(jobId: string) {
    if (!isValidObjectId(jobId)) {
      throw new AppError(404, "Internship not found");
    }
    const job = await Job.findOne({ _id: jobId, ...openJobFilter() }).lean();
    if (!job) {
      throw new AppError(404, "Internship not found");
    }
    return job as IJob & { createdAt: Date };
  }

  async listJobs(studentId: string, filters: JobListFilters = {}) {
    const studentSkills = await this.studentSkills(studentId);

    const q: Record<string, unknown> = { $and: [openJobFilter()] };

    if (filters.location && filters.location !== "all") {
      q.location = new RegExp(escapeRegex(filters.location), "i");
    }

    if (filters.keyword?.trim()) {
      const re = new RegExp(escapeRegex(filters.keyword.trim()), "i");
      q.$or = [{ title: re }, { company: re }, { skills: re }];
    }

    if (filters.skills && filters.skills.length > 0) {
      q.skills = { $in: filters.skills };
    }

    const jobs = (await Job.find(q).sort({ createdAt: -1 }).lean()) as Array<
      IJob & { createdAt: Date }
    >;
    const counts = await this.applicantCounts(jobs.map((j) => j._id));

    let rows = jobs.map((job) => ({
      job,
      matchScore: computeMatchScore(studentSkills, job.skills),
      applicants: counts.get(job._id.toString()) ?? 0,
    }));

    if (filters.sort === "match") {
      rows = [...rows].sort((a, b) => b.matchScore - a.matchScore);
    }

    return {
      jobs: rows.map(({ job, matchScore, applicants }) =>
        toCard(job, applicants, matchScore),
      ),
    };
  }

  async getRecommended(studentId: string) {
    const { jobs } = await this.listJobs(studentId, { sort: "match" });
    return {
      jobs: jobs.filter((j) => j.matchScore >= RECOMMENDED_MIN_SCORE),
    };
  }

  async getJobById(studentId: string, jobId: string) {
    const [job, studentSkills] = await Promise.all([
      this.findActiveJob(jobId),
      this.studentSkills(studentId),
    ]);
    const applicants = await Application.countDocuments({ jobId: job._id });

    return {
      job: toCard(job, applicants, computeMatchScore(studentSkills, job.skills)),
    };
  }

  async getMatchScore(studentId: string, jobId: string) {
    const [job, studentSkills] = await Promise.all([
      this.findActiveJob(jobId),
      this.studentSkills(studentId),
    ]);
    return { score: computeMatchScore(studentSkills, job.skills) };
  }
}

export const studentInternshipService = new StudentInternshipService();
