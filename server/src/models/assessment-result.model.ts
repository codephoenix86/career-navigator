import { Schema, model, type Types } from "mongoose";

/**
 * One skill-assessment attempt (STU-13). Created when the test starts so the
 * question set and time limit are fixed server-side; scored on submission.
 */
export interface IAssessmentResult {
  _id: Types.ObjectId;
  studentId: Types.ObjectId;
  topic: string;
  topicLabel: string;
  /** Bank question ids in the order they were shown. */
  questionIds: number[];
  /** Selected option index per question; null = not attempted. */
  answers: Array<number | null>;
  status: "in_progress" | "submitted" | "expired";
  correctCount: number;
  totalQuestions: number;
  /** 0–100. */
  score: number;
  passed: boolean;
  startedAt: Date;
  expiresAt: Date;
  submittedAt: Date | null;
  timeSpentSeconds: number;
  createdAt: Date;
}

const assessmentResultSchema = new Schema<IAssessmentResult>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    topic: { type: String, required: true },
    topicLabel: { type: String, required: true },
    questionIds: { type: [Number], required: true },
    answers: { type: [Schema.Types.Mixed], default: [] },
    status: {
      type: String,
      enum: ["in_progress", "submitted", "expired"],
      default: "in_progress",
    },
    correctCount: { type: Number, default: 0 },
    totalQuestions: { type: Number, required: true },
    score: { type: Number, default: 0, min: 0, max: 100 },
    passed: { type: Boolean, default: false },
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date, default: null },
    timeSpentSeconds: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

assessmentResultSchema.index({ studentId: 1, createdAt: -1 });
assessmentResultSchema.index({ studentId: 1, topic: 1, status: 1 });

export const AssessmentResult = model<IAssessmentResult>(
  "AssessmentResult",
  assessmentResultSchema,
);
