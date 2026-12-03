import { Schema, model, type Types } from "mongoose";

/** Course quizzes built by mentors (MEN-08). Questions are embedded so a quiz is edited atomically. */
export const QUIZ_QUESTION_TYPES = ["mcq", "short_answer"] as const;
export type QuizQuestionType = (typeof QUIZ_QUESTION_TYPES)[number];

export interface IQuizQuestion {
  _id: Types.ObjectId;
  text: string;
  type: QuizQuestionType;
  options: string[]; // mcq only
  correctIndex: number | null; // mcq only
  sampleAnswer: string; // short_answer: reference answer shown to the mentor while grading
  explanation: string;
  points: number;
}

export interface ICourseQuiz {
  _id: Types.ObjectId;
  courseId: Types.ObjectId;
  mentorId: Types.ObjectId;
  title: string;
  description: string;
  maxAttempts: number;
  passingScore: number; // percentage
  isPublished: boolean;
  publishedAt: Date | null;
  questions: IQuizQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

const questionSchema = new Schema<IQuizQuestion>({
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  type: { type: String, enum: QUIZ_QUESTION_TYPES, required: true },
  options: { type: [String], default: [] },
  correctIndex: { type: Number, default: null, min: 0 },
  sampleAnswer: { type: String, default: "", maxlength: 2000 },
  explanation: { type: String, default: "", maxlength: 2000 },
  points: { type: Number, default: 1, min: 1, max: 100 },
});

const courseQuizSchema = new Schema<ICourseQuiz>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    mentorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: "", maxlength: 2000 },
    maxAttempts: { type: Number, default: 3, min: 1, max: 10 },
    passingScore: { type: Number, default: 60, min: 0, max: 100 },
    isPublished: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null },
    questions: { type: [questionSchema], default: [] },
  },
  { timestamps: true },
);

courseQuizSchema.index({ mentorId: 1, createdAt: -1 });
courseQuizSchema.index({ courseId: 1, isPublished: 1 });

export const CourseQuiz = model<ICourseQuiz>("CourseQuiz", courseQuizSchema);
