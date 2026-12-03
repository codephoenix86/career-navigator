import { Types } from "mongoose";
import { Job, type IJob, type JobStatus, type JobWorkType } from "../models/job.model.js";
import { Application } from "../models/application.model.js";
import { formatRelativeTime } from "../utils/time.utils.js";
import { AppError } from "./auth.service.js";

type WorkTypeInput = "remote" | "onsite" | "hybrid" | JobWorkType;

type EligibilityInput = { minCgpa?: number | null | undefined; allowedBranches?: string[] | undefined };

/** PATCH body for recruiter job updates (avoids `exactOptionalPropertyTypes` issues with Zod). */
export type RecruiterJobUpdateInput = {
  title?: string;
  company?: string;
  location?: string;
  type?: WorkTypeInput;
  duration?: string;
  stipend?: string;
  skills?: string[];
  description?: string;
  requirements?: string[];
  isActive?: boolean;
  status?: JobStatus;
  applicationDeadline?: Date | null;
  openingsCount?: number;
  eligibility?: EligibilityInput;
};

export type RecruiterJobCreateInput = {
  title: string;
  company: string;
  location: string;
  type: "remote" | "onsite" | "hybrid";
  duration: string;
  stipend: string;
  skills: string[];
  description: string;
  requirements?: string[];
  status?: JobStatus;
  applicationDeadline?: Date | null;
  openingsCount?: number;
  eligibility?: EligibilityInput;
};

export type ListingStatusFilter = "all" | JobStatus | "expired" | "archived";

/** What the recruiter sees: stored status, plus "expired" once an active listing passes its deadline. */
export type ListingDisplayStatus = JobStatus | "expired";

function workTypeFromBody(type: WorkTypeInput): JobWorkType {
  if (type === "remote" || type === "Remote") return "Remote";
  if (type === "onsite" || type === "On-site") return "On-site";
  if (type === "hybrid" || type === "Hybrid") return "Hybrid";
  return type as JobWorkType;
}

function displayStatus(job: Pick<IJob, "status" | "isActive" | "applicationDeadline">, now: Date): ListingDisplayStatus {
  // Legacy rows created before the lifecycle fields only had isActive.
  const status: JobStatus = job.status ?? (job.isActive ? "active" : "closed");
  if (status === "active" && job.applicationDeadline && job.applicationDeadline <= now) return "expired";
  return status;
}

function cleanEligibility(e: EligibilityInput | undefined) {
  return {
    minCgpa: e?.minCgpa ?? null,
    allowedBranches: [...new Set((e?.allowedBranches ?? []).map((b) => b.trim()).filter(Boolean))],
  };
}

function toRow(job: IJob & { applicants?: number }, now: Date) {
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
    postedDate: formatRelativeTime(job.createdAt as Date),
    createdAt: (job.createdAt as Date).toISOString(),
    applicants: job.applicants ?? 0,
    isActive: job.isActive,
    status: displayStatus(job, now),
    isArchived: job.isArchived ?? false,
    applicationDeadline: job.applicationDeadline ? job.applicationDeadline.toISOString() : null,
    openingsCount: job.openingsCount ?? 1,
    eligibility: {
      minCgpa: job.eligibility?.minCgpa ?? null,
      allowedBranches: job.eligibility?.allowedBranches ?? [],
    },
  };
}

function statusMatch(filter: ListingStatusFilter, now: Date): Record<string, unknown> {
  switch (filter) {
    case "archived":
      return { isArchived: true };
    case "draft":
      return { isArchived: { $ne: true }, status: "draft" };
    case "closed":
      return { isArchived: { $ne: true }, $or: [{ status: "closed" }, { status: { $exists: false }, isActive: false }] };
    case "expired":
      return { isArchived: { $ne: true }, isActive: true, applicationDeadline: { $ne: null, $lte: now } };
    case "active":
      return {
        isArchived: { $ne: true },
        isActive: true,
        $or: [{ applicationDeadline: null }, { applicationDeadline: { $gt: now } }],
      };
    default:
      return { isArchived: { $ne: true } };
  }
}

class RecruiterJobService {
  async listJobs(
    recruiterId: string,
    opts: { page?: number; limit?: number; status?: ListingStatusFilter } = {},
  ) {
    const page = Math.max(1, opts.page ?? 1);
    const limit = Math.min(50, Math.max(1, opts.limit ?? 10));
    const now = new Date();
    const rid = new Types.ObjectId(recruiterId);
    const match = { recruiterId: rid, ...statusMatch(opts.status ?? "all", now) };

    const [result] = await Job.aggregate<{
      rows: (IJob & { applicants: number })[];
      total: { n: number }[];
    }>([
      { $match: match },
      { $sort: { createdAt: -1 } },
      {
        $facet: {
          rows: [
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $lookup: {
                from: Application.collection.name,
                let: { jid: "$_id" },
                pipeline: [
                  { $match: { $expr: { $eq: ["$jobId", "$$jid"] }, status: { $ne: "Withdrawn" } } },
                  { $count: "n" },
                ],
                as: "appCount",
              },
            },
            { $addFields: { applicants: { $ifNull: [{ $first: "$appCount.n" }, 0] } } },
            { $project: { appCount: 0 } },
          ],
          total: [{ $count: "n" }],
        },
      },
    ]);

    // Per-status counts for the filter tabs (one cheap pass over this recruiter's jobs).
    const all = await Job.find({ recruiterId: rid })
      .select("status isActive isArchived applicationDeadline")
      .lean();
    const counts = { all: 0, active: 0, draft: 0, closed: 0, expired: 0, archived: 0 };
    for (const j of all) {
      if (j.isArchived) {
        counts.archived += 1;
        continue;
      }
      counts.all += 1;
      counts[displayStatus(j, now)] += 1;
    }

    const total = result?.total[0]?.n ?? 0;
    return {
      jobs: (result?.rows ?? []).map((j) => toRow(j, now)),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      counts,
    };
  }

  async getJob(recruiterId: string, jobId: string) {
    const job = await Job.findOne({ _id: jobId, recruiterId }).lean();
    if (!job) {
      throw new AppError(404, "Listing not found");
    }
    const applicants = await Application.countDocuments({ jobId, status: { $ne: "Withdrawn" } });
    return { job: toRow({ ...job, applicants }, new Date()) };
  }

  async createJob(recruiterId: string, body: RecruiterJobCreateInput) {
    const status: JobStatus = body.status ?? "active";
    if (status === "active" && body.applicationDeadline && body.applicationDeadline <= new Date()) {
      throw new AppError(400, "Application deadline must be in the future");
    }
    const created = await Job.create({
      recruiterId,
      title: body.title,
      company: body.company,
      location: body.location,
      workType: workTypeFromBody(body.type),
      duration: body.duration,
      stipend: body.stipend,
      skills: body.skills,
      description: body.description,
      requirements: body.requirements ?? [],
      status,
      isActive: status === "active",
      applicationDeadline: body.applicationDeadline ?? null,
      openingsCount: body.openingsCount ?? 1,
      eligibility: cleanEligibility(body.eligibility),
    });

    return { jobId: created._id.toString(), status };
  }

  async updateJob(recruiterId: string, jobId: string, body: RecruiterJobUpdateInput) {
    const job = await Job.findOne({ _id: jobId, recruiterId });
    if (!job) {
      throw new AppError(404, "Listing not found");
    }

    if (body.title !== undefined) job.title = body.title;
    if (body.company !== undefined) job.company = body.company;
    if (body.location !== undefined) job.location = body.location;
    if (body.type !== undefined) job.workType = workTypeFromBody(body.type);
    if (body.duration !== undefined) job.duration = body.duration;
    if (body.stipend !== undefined) job.stipend = body.stipend;
    if (body.skills !== undefined) job.skills = body.skills;
    if (body.description !== undefined) job.description = body.description;
    if (body.requirements !== undefined) job.requirements = body.requirements;
    if (body.applicationDeadline !== undefined) job.applicationDeadline = body.applicationDeadline;
    if (body.openingsCount !== undefined) job.openingsCount = body.openingsCount;
    if (body.eligibility !== undefined) {
      job.eligibility = cleanEligibility({ ...job.eligibility, ...body.eligibility });
    }

    // `status` is the source of truth; legacy `isActive` toggles map onto it.
    let status: JobStatus | undefined = body.status;
    if (status === undefined && body.isActive !== undefined) status = body.isActive ? "active" : "closed";
    if (status !== undefined) {
      if (status === "active" && job.isArchived) {
        throw new AppError(409, "Archived listings cannot be reopened");
      }
      job.status = status;
      job.isActive = status === "active";
    }
    if (job.status === "active" && job.applicationDeadline && job.applicationDeadline <= new Date()) {
      throw new AppError(400, "Set a future application deadline before publishing");
    }

    await job.save();
    return { jobId: job._id.toString(), status: displayStatus(job, new Date()) };
  }

  async closeJob(recruiterId: string, jobId: string) {
    return this.updateJob(recruiterId, jobId, { status: "closed" });
  }

  /**
   * Hard-delete a listing nobody applied to; otherwise archive it (closed + hidden
   * from the recruiter's main list) so students keep their application history.
   */
  async deleteJob(recruiterId: string, jobId: string) {
    const job = await Job.findOne({ _id: jobId, recruiterId });
    if (!job) {
      throw new AppError(404, "Listing not found");
    }
    const applications = await Application.countDocuments({ jobId: job._id });
    if (applications === 0) {
      await job.deleteOne();
      return { jobId, outcome: "deleted" as const };
    }
    job.status = "closed";
    job.isActive = false;
    job.isArchived = true;
    await job.save();
    return { jobId, outcome: "archived" as const, applications };
  }
}

export const recruiterJobService = new RecruiterJobService();
