import { User } from "../models/user.model.js";
import { ProfileView } from "../models/profile-view.model.js";

export type PublicStudentCard = {
  id: string;
  name: string;
  avatar?: string;
  college?: string;
  branch?: string;
  location?: string;
  bio?: string;
  experienceSummary?: string;
  studentSkills: string[];
  /** Skill names proven via platform assessments. */
  verifiedSkills: string[];
  studentProjects: string[];
  achievements: string[];
  codingProfiles?: {
    leetcode?: string;
    codechef?: string;
    codeforces?: string;
    github?: string;
    linkedin?: string;
    portfolio?: string;
  };
  profileCompletion: number;
  updatedAt: Date;
};

export type PublicStudentProfile = PublicStudentCard;

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function addIfPresent<T extends Record<string, unknown>>(
  target: T,
  key: string,
  value: unknown,
): void {
  if (value === null || value === undefined) return;
  target[key as keyof T] = value as T[keyof T];
}

class PublicStudentsService {
  async list(input: {
    page: number;
    limit: number;
    q?: string;
    college?: string;
    branch?: string;
    location?: string;
    skills?: string[];
    sort: "updatedAt" | "name" | "profileCompletion";
    order: "asc" | "desc";
  }): Promise<{
    items: PublicStudentCard[];
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  }> {
    const page = input.page;
    const limit = input.limit;
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {
      role: "student",
      isActive: true,
    };

    if (input.q) {
      const rx = new RegExp(escapeRegex(input.q), "i");
      filter["name"] = rx;
    }
    if (input.college) {
      filter["college"] = new RegExp(escapeRegex(input.college), "i");
    }
    if (input.branch) {
      filter["branch"] = new RegExp(escapeRegex(input.branch), "i");
    }
    if (input.location) {
      filter["location"] = new RegExp(escapeRegex(input.location), "i");
    }
    if (input.skills && input.skills.length > 0) {
      filter["studentSkills"] = { $all: input.skills };
    }

    const sortDir = input.order === "asc" ? 1 : -1;
    const sort: Record<string, 1 | -1> = { [input.sort]: sortDir };

    const [total, docs] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .select(
          [
            "name",
            "avatar",
            "college",
            "branch",
            "location",
            "bio",
            "experienceSummary",
            "studentSkills",
            "verifiedSkills",
            "studentProjects",
            "achievements",
            "codingProfiles",
            "profileCompletion",
            "updatedAt",
          ].join(" "),
        )
        .lean(),
    ]);

    const items: PublicStudentCard[] = docs.map((u) => {
      const out: PublicStudentCard = {
        id: u._id.toString(),
        name: u.name,
        studentSkills: u.studentSkills ?? [],
        verifiedSkills: (u.verifiedSkills ?? []).map((v) => v.skill),
        studentProjects: u.studentProjects ?? [],
        achievements: u.achievements ?? [],
        profileCompletion: u.profileCompletion ?? 0,
        updatedAt: u.updatedAt,
      };

      addIfPresent(out, "avatar", u.avatar);
      addIfPresent(out, "college", u.college);
      addIfPresent(out, "branch", u.branch);
      addIfPresent(out, "location", u.location);
      addIfPresent(out, "bio", (u as unknown as { bio?: string | null }).bio);
      addIfPresent(out, "experienceSummary", u.experienceSummary);

      const coding: NonNullable<PublicStudentCard["codingProfiles"]> = {};
      const cp = u.codingProfiles;
      if (cp) {
        addIfPresent(coding, "leetcode", cp.leetcode);
        addIfPresent(coding, "codechef", cp.codechef);
        addIfPresent(coding, "codeforces", cp.codeforces);
        addIfPresent(coding, "github", cp.github);
        addIfPresent(coding, "linkedin", cp.linkedin);
        addIfPresent(coding, "portfolio", cp.portfolio);
      }
      if (Object.keys(coding).length > 0) {
        out.codingProfiles = coding;
      }

      return out;
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));
    return { items, page, limit, total, totalPages };
  }

  async getById(studentId: string): Promise<{ student: PublicStudentProfile } | null> {
    const doc = await User.findOne({
      _id: studentId,
      role: "student",
      isActive: true,
    })
      .select(
        [
          "name",
          "avatar",
          "college",
          "branch",
          "location",
          "bio",
          "experienceSummary",
          "studentSkills",
          "verifiedSkills",
          "studentProjects",
          "achievements",
          "codingProfiles",
          "profileCompletion",
          "updatedAt",
        ].join(" "),
      )
      .lean();

    if (!doc) return null;

    const out: PublicStudentProfile = {
      id: doc._id.toString(),
      name: doc.name,
      studentSkills: doc.studentSkills ?? [],
      verifiedSkills: (doc.verifiedSkills ?? []).map((v) => v.skill),
      studentProjects: doc.studentProjects ?? [],
      achievements: doc.achievements ?? [],
      profileCompletion: doc.profileCompletion ?? 0,
      updatedAt: doc.updatedAt,
    };

    addIfPresent(out, "avatar", doc.avatar);
    addIfPresent(out, "college", doc.college);
    addIfPresent(out, "branch", doc.branch);
    addIfPresent(out, "location", doc.location);
    addIfPresent(out, "bio", (doc as unknown as { bio?: string | null }).bio);
    addIfPresent(out, "experienceSummary", doc.experienceSummary);

    const coding: NonNullable<PublicStudentProfile["codingProfiles"]> = {};
    const cp = doc.codingProfiles;
    if (cp) {
      addIfPresent(coding, "leetcode", cp.leetcode);
      addIfPresent(coding, "codechef", cp.codechef);
      addIfPresent(coding, "codeforces", cp.codeforces);
      addIfPresent(coding, "github", cp.github);
      addIfPresent(coding, "linkedin", cp.linkedin);
      addIfPresent(coding, "portfolio", cp.portfolio);
    }
    if (Object.keys(coding).length > 0) {
      out.codingProfiles = coding;
    }

    return { student: out };
  }

  /**
   * Record that a signed-in user viewed a student's profile. Counted at most once
   * per viewer per UTC day; students viewing their own profile are ignored.
   */
  async recordProfileView(
    studentId: string,
    viewer: { userId: string; role: "student" | "mentor" | "recruiter" },
  ): Promise<void> {
    if (viewer.userId === studentId) return;

    const day = new Date().toISOString().slice(0, 10);
    const result = await ProfileView.updateOne(
      { studentId, viewerId: viewer.userId, day },
      { $setOnInsert: { viewerRole: viewer.role } },
      { upsert: true },
    );

    if (result.upsertedCount > 0) {
      await User.updateOne({ _id: studentId, role: "student" }, { $inc: { profileViews: 1 } });
    }
  }
}

export const publicStudentsService = new PublicStudentsService();

