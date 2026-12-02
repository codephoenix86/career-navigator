import mongoose, { Schema, type Document, type Types } from "mongoose";

/**
 * One row per (profile, viewer, UTC day). Used to count genuine profile views:
 * a viewer refreshing the page all day still counts once.
 */
export interface IProfileView extends Document {
  studentId: Types.ObjectId;
  viewerId: Types.ObjectId;
  viewerRole: "student" | "mentor" | "recruiter";
  day: string; // YYYY-MM-DD (UTC)
  createdAt: Date;
}

const profileViewSchema = new Schema<IProfileView>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    viewerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    viewerRole: {
      type: String,
      enum: ["student", "mentor", "recruiter"],
      required: true,
    },
    day: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

profileViewSchema.index({ studentId: 1, viewerId: 1, day: 1 }, { unique: true });
profileViewSchema.index({ studentId: 1, createdAt: -1 });

export const ProfileView = mongoose.model<IProfileView>("ProfileView", profileViewSchema);
