import mongoose, { Schema, type Document, type Types } from "mongoose";

/**
 * A student's bookmarked internship (STU-06).
 *
 * Internships come from two sources: recruiter jobs in MongoDB (jobKey = Job id)
 * and live-scraped listings that are never stored (jobKey = listing slug). For
 * scraped listings we keep a snapshot so the bookmark survives after the listing
 * leaves the live feed.
 */
export interface ISavedJobSnapshot {
  title: string;
  company: string;
  location: string;
  type: string;
  duration: string;
  stipend: string;
  skills: string[];
  postedDate: string;
  applyUrl: string | null;
  description: string | null;
}

export interface ISavedJob extends Document {
  studentId: Types.ObjectId;
  jobKey: string;
  jobId: Types.ObjectId | null;
  source: "recruiter" | "scraped";
  snapshot: ISavedJobSnapshot | null;
  createdAt: Date;
}

const snapshotSchema = new Schema<ISavedJobSnapshot>(
  {
    title: { type: String, required: true, maxlength: 300 },
    company: { type: String, required: true, maxlength: 300 },
    location: { type: String, default: "", maxlength: 300 },
    type: { type: String, default: "", maxlength: 50 },
    duration: { type: String, default: "", maxlength: 100 },
    stipend: { type: String, default: "", maxlength: 100 },
    skills: { type: [String], default: [] },
    postedDate: { type: String, default: "", maxlength: 100 },
    applyUrl: { type: String, default: null, maxlength: 1000 },
    description: { type: String, default: null, maxlength: 2000 },
  },
  { _id: false },
);

const savedJobSchema = new Schema<ISavedJob>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    jobKey: { type: String, required: true, maxlength: 200 },
    jobId: { type: Schema.Types.ObjectId, ref: "Job", default: null },
    source: { type: String, enum: ["recruiter", "scraped"], required: true },
    snapshot: { type: snapshotSchema, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

savedJobSchema.index({ studentId: 1, jobKey: 1 }, { unique: true });
savedJobSchema.index({ studentId: 1, createdAt: -1 });

export const SavedJob = mongoose.model<ISavedJob>("SavedJob", savedJobSchema);
