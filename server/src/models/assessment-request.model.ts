import { Schema, model, type Types } from "mongoose";

/**
 * Demand for a skill assessment that doesn't exist yet (e.g. "RAG"). One row per
 * skill; each student counts once. Used to prioritise which tests to add.
 */
export interface IAssessmentRequest {
  _id: Types.ObjectId;
  /** Canonical comparison key (alias-aware). */
  key: string;
  /** Display name as first requested. */
  label: string;
  requestedBy: Types.ObjectId[];
  requestCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const assessmentRequestSchema = new Schema<IAssessmentRequest>(
  {
    key: { type: String, required: true, unique: true, maxlength: 80 },
    label: { type: String, required: true, maxlength: 80 },
    requestedBy: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    requestCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

assessmentRequestSchema.index({ requestCount: -1 });

export const AssessmentRequest = model<IAssessmentRequest>("AssessmentRequest", assessmentRequestSchema);
