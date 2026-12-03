import { Schema, model, type Types } from "mongoose";

/** One student submission of a course quiz. MCQs are graded on submit; short answers wait for the mentor. */
export interface IQuizAnswer {
  questionId: Types.ObjectId;
  selectedIndex: number | null;
  text: string;
  awardedPoints: number | null; // null = awaiting manual grading
  maxPoints: number;
}

export interface IQuizAttempt {
  _id: Types.ObjectId;
  quizId: Types.ObjectId;
  courseId: Types.ObjectId;
  mentorId: Types.ObjectId;
  studentId: Types.ObjectId;
  attemptNumber: number;
  answers: IQuizAnswer[];
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  status: "graded" | "pending_review";
  feedback: string;
  submittedAt: Date;
  gradedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const answerSchema = new Schema<IQuizAnswer>(
  {
    questionId: { type: Schema.Types.ObjectId, required: true },
    selectedIndex: { type: Number, default: null },
    text: { type: String, default: "", maxlength: 5000 },
    awardedPoints: { type: Number, default: null, min: 0 },
    maxPoints: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const quizAttemptSchema = new Schema<IQuizAttempt>(
  {
    quizId: { type: Schema.Types.ObjectId, ref: "CourseQuiz", required: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    mentorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    attemptNumber: { type: Number, required: true, min: 1 },
    answers: { type: [answerSchema], default: [] },
    score: { type: Number, default: 0, min: 0 },
    maxScore: { type: Number, default: 0, min: 0 },
    percentage: { type: Number, default: 0, min: 0, max: 100 },
    passed: { type: Boolean, default: false },
    status: { type: String, enum: ["graded", "pending_review"], default: "graded" },
    feedback: { type: String, default: "", maxlength: 2000 },
    submittedAt: { type: Date, default: Date.now },
    gradedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

quizAttemptSchema.index({ quizId: 1, studentId: 1, attemptNumber: 1 }, { unique: true });
quizAttemptSchema.index({ mentorId: 1, status: 1 });
quizAttemptSchema.index({ studentId: 1, courseId: 1 });

export const QuizAttempt = model<IQuizAttempt>("QuizAttempt", quizAttemptSchema);
