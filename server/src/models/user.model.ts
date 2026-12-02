import { Schema, model, type Types } from "mongoose";

export interface IParsedResume {
  rawText: string;
  skills: {
    canonical: string;
    rawMention: string;
    confidence: number;
  }[];
  education: {
    degree: string;
    institution: string;
    year: string;
    cgpa?: string | null;
  }[];
  projects: {
    title: string;
    description: string;
    technologies: string[];
  }[];
  experienceSummary: string;
  links: Record<string, string>;
  confidenceScore: number;
  parsedAt: Date | null;
  source: "ai" | "fallback";
  note?: string;
}

// ── Interface
export interface IUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password: string | null; // null for OAuth users
  role: "student" | "mentor" | "recruiter";
  avatar: string | null;
  provider: "local" | "google" | "github";
  providerId: string | null;

  // Student-specific
  phone: string | null;
  college: string | null;
  branch: string | null;
  location: string | null;
  cgpa: string | null;
  semester: string | null;
  experienceSummary: string | null;
  studentSkills: string[];
  /** Skills proven by passing a platform assessment (STU-15). */
  verifiedSkills: Array<{ skill: string; score: number; verifiedAt: Date; resultId: Types.ObjectId }>;
  studentProjects: string[];
  achievements: string[];
  targetJobRole: string | null;
  targetSalary: number | null;
  targetCompanies: string[];
  codingProfiles: {
    leetcode: string | null;
    codechef: string | null;
    codeforces: string | null;
    github: string | null;
    linkedin: string | null;
    portfolio: string | null;
  };
  resumeUrl: string | null;
  parsedResume: IParsedResume | null;
  skillGapCache?: {
    gapScore: number;
    matchedSkills: string[];
    missingSkills: Array<{
      skill: string;
      severity: "critical" | "important" | "optional";
      marketDemandScore: number;
    }>;
    recommendedCourses: Array<{
      courseId: string;
      title: string;
      level: string;
      matchedSkills: string[];
      url: string;
    }>;
    source: "ai" | "fallback";
    cachedAt: Date;
  } | null;
  profileViews: number;
  roadmapTasks: Array<{
    id: string;
    title: string;
    category: string;
    completed: boolean;
  }>;
  roadmapInterests: string[];

  // Mentor-specific
  expertise: string[];
  bio: string | null;

  // Recruiter-specific
  companyName: string | null;
  companyEmail: string | null;

  profileCompletion: number;
  isVerified: boolean;
  isActive: boolean;
  lastLoginAt: Date | null;
  lastLoginIp: string | null;

  createdAt: Date;
  updatedAt: Date;
}

// ── Schema ───
const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      default: null,
      select: false, // Don't return password by default
    },
    role: {
      type: String,
      enum: ["student", "mentor", "recruiter"],
      required: true,
    },
    avatar: {
      type: String,
      default: null, // Cloudinary URL
    },
    provider: {
      type: String,
      enum: ["local", "google", "github"],
      default: "local",
    },
    providerId: {
      type: String,
      default: null,
    },

    // ── Student Fields ──
    phone: {
      type: String,
      default: null,
      trim: true,
    },
    college: {
      type: String,
      default: null,
      trim: true,
      maxlength: 200,
    },
    branch: {
      type: String,
      default: null,
      trim: true,
      maxlength: 120,
    },
    location: {
      type: String,
      default: null,
      trim: true,
      maxlength: 120,
    },
    cgpa: {
      type: String,
      default: null,
      trim: true,
      maxlength: 10,
    },
    semester: {
      type: String,
      default: null,
      trim: true,
      maxlength: 50,
    },
    experienceSummary: {
      type: String,
      default: null,
      trim: true,
      maxlength: 2000,
    },
    studentSkills: {
      type: [String],
      default: [],
    },
    verifiedSkills: {
      type: [
        new Schema(
          {
            skill: { type: String, required: true, trim: true },
            score: { type: Number, required: true, min: 0, max: 100 },
            verifiedAt: { type: Date, required: true },
            resultId: { type: Schema.Types.ObjectId, ref: "AssessmentResult", required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    studentProjects: {
      type: [String],
      default: [],
    },
    achievements: {
      type: [String],
      default: [],
    },
    targetJobRole: {
      type: String,
      default: null,
      trim: true,
      maxlength: 200,
    },
    targetSalary: {
      type: Number,
      default: null,
      min: 0,
    },
    targetCompanies: {
      type: [String],
      default: [],
    },
    codingProfiles: {
      leetcode: { type: String, default: null, trim: true },
      codechef: { type: String, default: null, trim: true },
      codeforces: { type: String, default: null, trim: true },
      github: { type: String, default: null, trim: true },
      linkedin: { type: String, default: null, trim: true },
      portfolio: { type: String, default: null, trim: true },
    },
    resumeUrl: {
      type: String,
      default: null,
    },
    parsedResume: {
      type: Schema.Types.Mixed,
      default: null,
    },
    skillGapCache: {
      type: Schema.Types.Mixed,
      default: null,
    },
    profileViews: {
      type: Number,
      default: 0,
      min: 0,
    },
    roadmapTasks: {
      type: [
        {
          id: { type: String, required: true },
          title: { type: String, required: true },
          category: { type: String, required: true },
          completed: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    roadmapInterests: {
      type: [String],
      default: [],
    },

    // ── Mentor Fields ──
    expertise: {
      type: [String],
      default: [],
    },
    bio: {
      type: String,
      default: null,
      maxlength: 500,
    },

    // ── Recruiter Fields ──
    companyName: {
      type: String,
      default: null,
      trim: true,
    },
    companyEmail: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
    },

    // ── Common ──
    profileCompletion: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    lastLoginIp: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete (ret as Partial<IUser & { __v: unknown }>).password;
        delete (ret as Partial<IUser & { __v: unknown }>).__v;
        return ret;
      },
    },
  },
);

// ── Indexes ───
userSchema.index({ role: 1 });
userSchema.index({ provider: 1, providerId: 1 });

export const User = model<IUser>("User", userSchema);
