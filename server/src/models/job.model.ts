import { Schema, model, type Types } from "mongoose";

export type JobWorkType = "Remote" | "Hybrid" | "On-site";

/** Stored lifecycle. "expired" is derived at read time from applicationDeadline. */
export type JobStatus = "draft" | "active" | "closed";
export const JOB_STATUSES: JobStatus[] = ["draft", "active", "closed"];

export interface JobEligibility {
  minCgpa: number | null;
  allowedBranches: string[];
}

export interface IJob {
  _id: Types.ObjectId;
  recruiterId: Types.ObjectId | null;
  title: string;
  company: string;
  location: string;
  workType: JobWorkType;
  duration: string;
  stipend: string;
  skills: string[];
  description: string;
  requirements: string[];
  /** True only while status is "active" (kept in sync; used by student-facing queries). */
  isActive: boolean;
  status: JobStatus;
  isArchived: boolean;
  applicationDeadline: Date | null;
  openingsCount: number;
  eligibility: JobEligibility;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<IJob>(
  {
    recruiterId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    company: { type: String, required: true, trim: true, maxlength: 120 },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    workType: {
      type: String,
      enum: ["Remote", "Hybrid", "On-site"],
      required: true,
    },
    duration: { type: String, required: true, maxlength: 64 },
    stipend: { type: String, required: true, maxlength: 64 },
    skills: [{ type: String, trim: true }],
    description: { type: String, required: true, maxlength: 8000 },
    requirements: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true },
    status: { type: String, enum: JOB_STATUSES, default: "active" },
    isArchived: { type: Boolean, default: false },
    applicationDeadline: { type: Date, default: null },
    openingsCount: { type: Number, default: 1, min: 1, max: 1000 },
    eligibility: {
      minCgpa: { type: Number, default: null, min: 0, max: 10 },
      allowedBranches: { type: [String], default: [] },
    },
  },
  { timestamps: true, toJSON: { virtuals: true } },
);

jobSchema.index({ company: 1, isActive: 1 });
jobSchema.index({ recruiterId: 1, status: 1, applicationDeadline: 1 });

/** Filter for listings students can see and apply to: published and not past deadline. */
export const openJobFilter = (now = new Date()) => ({
  isActive: true,
  $or: [{ applicationDeadline: null }, { applicationDeadline: { $gt: now } }],
});
jobSchema.index({ title: "text", company: "text", skills: "text" });

export const Job = model<IJob>("Job", jobSchema);
