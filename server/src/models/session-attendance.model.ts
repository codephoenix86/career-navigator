import { Schema, model, type Types } from "mongoose";

/** Attendance the mentor records for a student who registered for a live session (MEN-10). */
export interface ISessionAttendance {
  _id: Types.ObjectId;
  sessionId: Types.ObjectId;
  mentorId: Types.ObjectId;
  studentId: Types.ObjectId;
  attended: boolean;
  markedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const sessionAttendanceSchema = new Schema<ISessionAttendance>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "LiveSession", required: true },
    mentorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    attended: { type: Boolean, required: true },
    markedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

sessionAttendanceSchema.index({ sessionId: 1, studentId: 1 }, { unique: true });
sessionAttendanceSchema.index({ mentorId: 1, attended: 1 });
sessionAttendanceSchema.index({ studentId: 1 });

export const SessionAttendance = model<ISessionAttendance>("SessionAttendance", sessionAttendanceSchema);
