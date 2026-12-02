import { isValidObjectId, Types } from "mongoose";
import { SavedJob, type ISavedJobSnapshot } from "../models/saved-job.model.js";
import { Job } from "../models/job.model.js";
import { Application } from "../models/application.model.js";
import { User } from "../models/user.model.js";
import { computeMatchScore } from "../utils/match-score.utils.js";
import { formatRelativeTime } from "../utils/time.utils.js";
import { AppError } from "./auth.service.js";

const MAX_SAVED_JOBS = 200;

export interface SavedJobCard {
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
  matchScore: number;
  description?: string;
  requirements?: string[];
  applyUrl?: string;
  source: "recruiter" | "scraped";
  savedAt: Date;
  /** Recruiter job no longer accepting applications. */
  isClosed: boolean;
  /** The student already applied (recruiter jobs only). */
  hasApplied: boolean;
}

class StudentSavedJobService {
  async save(studentId: string, jobKey: string, snapshot?: ISavedJobSnapshot) {
    const key = jobKey.trim();
    if (!key || key.length > 200) {
      throw new AppError(400, "Invalid internship id");
    }

    const count = await SavedJob.countDocuments({ studentId });
    if (count >= MAX_SAVED_JOBS) {
      throw new AppError(400, `You can save up to ${MAX_SAVED_JOBS} internships`);
    }

    let doc;
    if (isValidObjectId(key)) {
      const job = await Job.findById(key).select("_id").lean();
      if (!job) throw new AppError(404, "Internship not found");
      doc = { studentId, jobKey: key, jobId: job._id, source: "recruiter" as const, snapshot: null };
    } else {
      if (!snapshot) {
        throw new AppError(400, "Listing details are required to save this internship");
      }
      doc = { studentId, jobKey: key, jobId: null, source: "scraped" as const, snapshot };
    }

    try {
      const saved = await SavedJob.create(doc);
      return { jobKey: saved.jobKey, savedAt: saved.createdAt };
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new AppError(409, "Internship already saved");
      }
      throw error;
    }
  }

  async unsave(studentId: string, jobKey: string): Promise<void> {
    const result = await SavedJob.deleteOne({ studentId, jobKey: jobKey.trim() });
    if (result.deletedCount === 0) {
      throw new AppError(404, "Saved internship not found");
    }
  }

  /** Saved internships, newest first. Recruiter jobs are hydrated live. */
  async list(studentId: string): Promise<{ jobs: SavedJobCard[] }> {
    const sid = new Types.ObjectId(studentId);
    const [rows, user] = await Promise.all([
      SavedJob.find({ studentId: sid }).sort({ createdAt: -1 }).lean(),
      User.findById(studentId).select("studentSkills").lean(),
    ]);
    const studentSkills = user?.studentSkills ?? [];

    const jobIds = rows.flatMap((r) => (r.jobId ? [r.jobId] : []));
    const [jobs, counts, applied] = await Promise.all([
      Job.find({ _id: { $in: jobIds } }).lean(),
      Application.aggregate<{ _id: Types.ObjectId; count: number }>([
        { $match: { jobId: { $in: jobIds } } },
        { $group: { _id: "$jobId", count: { $sum: 1 } } },
      ]),
      Application.find({ studentId: sid, jobId: { $in: jobIds } }).select("jobId").lean(),
    ]);
    const jobById = new Map(jobs.map((j) => [j._id.toString(), j]));
    const countById = new Map(counts.map((c) => [c._id.toString(), c.count]));
    const appliedIds = new Set(applied.map((a) => a.jobId.toString()));

    const cards: SavedJobCard[] = [];
    for (const row of rows) {
      if (row.source === "recruiter" && row.jobId) {
        const job = jobById.get(row.jobId.toString());
        if (!job) continue; // deleted by the recruiter: nothing left to show
        const card: SavedJobCard = {
          id: job._id.toString(),
          title: job.title,
          company: job.company,
          location: job.location,
          type: job.workType,
          duration: job.duration,
          stipend: job.stipend,
          skills: job.skills,
          postedDate: formatRelativeTime((job as unknown as { createdAt: Date }).createdAt),
          applicants: countById.get(job._id.toString()) ?? 0,
          matchScore: computeMatchScore(studentSkills, job.skills),
          source: "recruiter",
          savedAt: row.createdAt,
          isClosed: !job.isActive,
          hasApplied: appliedIds.has(job._id.toString()),
        };
        if (job.description) card.description = job.description;
        if (job.requirements?.length) card.requirements = job.requirements;
        cards.push(card);
      } else if (row.snapshot) {
        const s = row.snapshot;
        const card: SavedJobCard = {
          id: row.jobKey,
          title: s.title,
          company: s.company,
          location: s.location,
          type: s.type,
          duration: s.duration,
          stipend: s.stipend,
          skills: s.skills,
          postedDate: s.postedDate,
          applicants: 0,
          matchScore: computeMatchScore(studentSkills, s.skills),
          source: "scraped",
          savedAt: row.createdAt,
          isClosed: false,
          hasApplied: false,
        };
        if (s.description) card.description = s.description;
        if (s.applyUrl) card.applyUrl = s.applyUrl;
        cards.push(card);
      }
    }

    return { jobs: cards };
  }
}

export const studentSavedJobService = new StudentSavedJobService();
