import { Schema, model, type Types } from "mongoose";

export type AuditAction = "status_change" | "interview_scheduled" | "interview_rescheduled";

/**
 * Append-only record of recruiter decisions on an application. Entries are never
 * updated or deleted by the app (see the guards below).
 */
export interface IRecruiterAudit {
  _id: Types.ObjectId;
  recruiterId: Types.ObjectId;
  applicationId: Types.ObjectId;
  studentId: Types.ObjectId;
  jobId: Types.ObjectId;
  action: AuditAction;
  previousStatus: string;
  newStatus: string;
  notes: string | null;
  ipAddress: string | null;
  bulk: boolean;
  createdAt: Date;
}

const recruiterAuditSchema = new Schema<IRecruiterAudit>(
  {
    recruiterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    applicationId: { type: Schema.Types.ObjectId, ref: "Application", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    jobId: { type: Schema.Types.ObjectId, ref: "Job", required: true },
    action: {
      type: String,
      enum: ["status_change", "interview_scheduled", "interview_rescheduled"],
      required: true,
    },
    previousStatus: { type: String, required: true },
    newStatus: { type: String, required: true },
    notes: { type: String, default: null, maxlength: 500 },
    ipAddress: { type: String, default: null, maxlength: 64 },
    bulk: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

recruiterAuditSchema.index({ applicationId: 1, createdAt: -1 });
recruiterAuditSchema.index({ recruiterId: 1, createdAt: -1 });

recruiterAuditSchema.pre(
  /^(updateOne|updateMany|findOneAndUpdate|findOneAndReplace|replaceOne|deleteOne|deleteMany|findOneAndDelete)$/,
  function () {
    throw new Error("Recruiter audit entries are immutable");
  },
);

export const RecruiterAudit = model<IRecruiterAudit>("RecruiterAudit", recruiterAuditSchema);
