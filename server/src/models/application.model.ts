import { Schema, model, type Types } from "mongoose";

export const APPLICATION_STATUSES = [
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Statuses from which a student may withdraw (see recruiter state matrix). */
export const WITHDRAWABLE_STATUSES: readonly ApplicationStatus[] = ["Applied", "Screening"];

export interface IApplicationTimelineEntry {
  status: ApplicationStatus;
  changedAt: Date;
  note: string | null;
  actor: "student" | "recruiter" | "system";
}

export const MEETING_TYPES = ["google_meet", "zoom", "teams", "in_person", "phone"] as const;
export type MeetingType = (typeof MEETING_TYPES)[number];

export interface IInterviewDetails {
  scheduledAt: Date;
  durationMinutes: number;
  meetingType: MeetingType;
  /** Video link, or the address for in-person / number for phone. */
  meetingUrl: string | null;
  location: string | null;
  notesToCandidate: string | null;
}

export interface IApplication {
  _id: Types.ObjectId;
  studentId: Types.ObjectId;
  jobId: Types.ObjectId;
  status: ApplicationStatus;
  matchScore: number;
  /** Every stage change, oldest first (STU-11). */
  timeline: IApplicationTimelineEntry[];
  withdrawnAt?: Date | null;
  interviewDetails?: IInterviewDetails | null;
  createdAt: Date;
  updatedAt: Date;

  semanticMatchScore?: number | null;
  semanticSimilarity?: number | null;
  skillOverlapScore?: number | null;
  matchedSkills?: string[];
  missingSkills?: string[];
  matchExplanation?: string | null;
  matchSource?: "ai" | "fallback" | null;
  matchCachedAt?: Date | null;
}

const applicationSchema = new Schema<IApplication>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    jobId: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: "Applied",
    },
    matchScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    timeline: {
      type: [
        new Schema<IApplicationTimelineEntry>(
          {
            status: { type: String, enum: APPLICATION_STATUSES, required: true },
            changedAt: { type: Date, required: true },
            note: { type: String, default: null, maxlength: 500 },
            actor: { type: String, enum: ["student", "recruiter", "system"], required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    withdrawnAt: { type: Date, default: null },
    interviewDetails: {
      type: new Schema<IInterviewDetails>(
        {
          scheduledAt: { type: Date, required: true },
          durationMinutes: { type: Number, required: true, min: 10, max: 240 },
          meetingType: { type: String, enum: MEETING_TYPES, required: true },
          meetingUrl: { type: String, default: null, maxlength: 1000 },
          location: { type: String, default: null, maxlength: 300 },
          notesToCandidate: { type: String, default: null, maxlength: 1000 },
        },
        { _id: false },
      ),
      default: null,
    },
    semanticMatchScore: { type: Number, default: null },
    semanticSimilarity: { type: Number, default: null },
    skillOverlapScore: { type: Number, default: null },
    matchedSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    matchExplanation: { type: String, default: null },
    matchSource: {
      type: String,
      enum: ["ai", "fallback", null],
      default: null,
    },
    matchCachedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

applicationSchema.index({ studentId: 1, jobId: 1 }, { unique: true });
applicationSchema.index({ jobId: 1, status: 1 });

export const Application = model<IApplication>(
  "Application",
  applicationSchema,
);
