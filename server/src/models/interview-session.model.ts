import { Schema, model, type Types } from "mongoose";

export interface IInterviewEvaluationItem {
  score: number;
  feedback: string;
  strongPoints: string[];
  improvementAreas: string[];
  suggestedAnswerOutline: string;
}

export interface IInterviewSession {
  _id: Types.ObjectId;
  studentId: Types.ObjectId;
  sessionId: string;
  jobContext: string;
  questions: string[];
  responses: string[];
  evaluations: IInterviewEvaluationItem[];
  overallScore: number;
  completedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const evaluationItemSchema = new Schema<IInterviewEvaluationItem>(
  {
    score: { type: Number, required: true, min: 0, max: 10 },
    feedback: { type: String, required: true },
    strongPoints: { type: [String], default: [] },
    improvementAreas: { type: [String], default: [] },
    suggestedAnswerOutline: { type: String, default: "" },
  },
  { _id: false },
);

const interviewSessionSchema = new Schema<IInterviewSession>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    sessionId: {
      type: String,
      required: true,
      unique: true,
    },
    jobContext: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    questions: {
      type: [String],
      default: [],
    },
    responses: {
      type: [String],
      default: [],
    },
    evaluations: {
      type: [evaluationItemSchema],
      default: [],
    },
    overallScore: {
      type: Number,
      required: true,
      min: 0,
      max: 10,
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

interviewSessionSchema.index({ studentId: 1, completedAt: -1 });

export const InterviewSession = model<IInterviewSession>(
  "InterviewSession",
  interviewSessionSchema,
);
