import { User, type IParsedResume } from "../models/user.model.js";
import { AppError } from "./auth.service.js";
import {
  parseResumeFile,
  type ParsedResumeResult,
} from "./resume-parser.service.js";

const hasValue = (value: string | null | undefined): boolean =>
  typeof value === "string" && value.trim().length > 0;

class StudentProfileService {
  private recomputeProfileCompletion(user: {
    name: string;
    college: string | null;
    branch: string | null;
    location: string | null;
    studentSkills: string[];
    studentProjects: string[];
    resumeUrl: string | null;
    profileCompletion: number;
  }): void {
    const basicInfoComplete =
      hasValue(user.name) &&
      hasValue(user.college) &&
      hasValue(user.branch) &&
      hasValue(user.location);
    const skillsComplete = user.studentSkills.length > 0;
    const resumeComplete = hasValue(user.resumeUrl);
    const projectsComplete = user.studentProjects.length > 0;

    const completedCount = [
      basicInfoComplete,
      skillsComplete,
      resumeComplete,
      projectsComplete,
    ].filter(Boolean).length;

    user.profileCompletion = Math.round((completedCount / 4) * 100);
  }

  async getProfile(studentId: string) {
    const user = await User.findById(studentId).lean();
    if (!user) {
      throw new AppError(404, "User not found");
    }

    return {
      name: user.name,
      email: user.email,
      phone: user.phone,
      avatar: user.avatar,
      bio: user.bio,
      role: "Student",
      college: user.college,
      branch: user.branch,
      location: user.location,
      cgpa: user.cgpa,
      semester: user.semester,
      experienceSummary: user.experienceSummary,
      profileCompletion: user.profileCompletion,
      studentSkills: user.studentSkills ?? [],
      studentProjects: user.studentProjects ?? [],
      achievements: user.achievements ?? [],
      targetJobRole: user.targetJobRole ?? null,
      targetSalary: user.targetSalary ?? null,
      targetCompanies: user.targetCompanies ?? [],
      codingProfiles: {
        leetcode: user.codingProfiles?.leetcode ?? null,
        codechef: user.codingProfiles?.codechef ?? null,
        codeforces: user.codingProfiles?.codeforces ?? null,
        github: user.codingProfiles?.github ?? null,
        linkedin: user.codingProfiles?.linkedin ?? null,
        portfolio: user.codingProfiles?.portfolio ?? null,
      },
      resumeUrl: user.resumeUrl,
      parsedResume: user.parsedResume,
      updatedAt: user.updatedAt,
    };
  }

  async updateProfile(
    studentId: string,
    input: {
      name?: string;
      phone?: string | null;
      avatar?: string | null;
      bio?: string | null;
      college?: string | null;
      branch?: string | null;
      location?: string | null;
      cgpa?: string | null;
      semester?: string | null;
      experienceSummary?: string | null;
      studentSkills?: string[];
      studentProjects?: string[];
      achievements?: string[];
      targetJobRole?: string | null;
      targetSalary?: number | null;
      targetCompanies?: string[];
      codingProfiles?: {
        leetcode?: string | null;
        codechef?: string | null;
        codeforces?: string | null;
        github?: string | null;
        linkedin?: string | null;
        portfolio?: string | null;
      };
    },
  ) {
    const user = await User.findById(studentId);
    if (!user) {
      throw new AppError(404, "User not found");
    }

    if (input.name !== undefined) user.name = input.name;
    if (input.phone !== undefined) user.phone = input.phone;
    if (input.avatar !== undefined) user.avatar = input.avatar;
    if (input.bio !== undefined) user.bio = input.bio;
    if (input.college !== undefined) user.college = input.college;
    if (input.branch !== undefined) user.branch = input.branch;
    if (input.location !== undefined) user.location = input.location;
    if (input.cgpa !== undefined) user.cgpa = input.cgpa;
    if (input.semester !== undefined) user.semester = input.semester;
    if (input.experienceSummary !== undefined) {
      user.experienceSummary = input.experienceSummary;
    }
    if (input.studentSkills !== undefined)
      user.studentSkills = input.studentSkills;
    if (input.studentProjects !== undefined) {
      user.studentProjects = input.studentProjects;
    }
    if (input.achievements !== undefined) {
      user.achievements = input.achievements;
    }
    if (input.targetJobRole !== undefined)
      user.targetJobRole = input.targetJobRole;
    if (input.targetSalary !== undefined)
      user.targetSalary = input.targetSalary;
    if (input.targetCompanies !== undefined)
      user.targetCompanies = input.targetCompanies;
    if (input.codingProfiles !== undefined) {
      user.codingProfiles = {
        ...(user.codingProfiles ?? {}),
        ...input.codingProfiles,
      };
    }

    this.recomputeProfileCompletion(user);

    await user.save();

    return this.getProfile(studentId);
  }

  async setResume(
    studentId: string,
    resumeUrl: string,
    parsedResume: IParsedResume | null,
  ) {
    const user = await User.findById(studentId);
    if (!user) {
      throw new AppError(404, "User not found");
    }
    user.resumeUrl = resumeUrl;
    if (parsedResume !== null) {
      user.parsedResume = parsedResume;
    }

    this.recomputeProfileCompletion(user);

    await user.save();
    return { resumeUrl: user.resumeUrl, parsedResume: user.parsedResume };
  }

  /**
   * Placeholder parser — swap for real PDF/text extraction later.
   */
  parseResumeStub(studentName: string, studentEmail: string) {
    return {
      name: studentName,
      email: studentEmail,
      phone: null as string | null,
      education: [] as Array<{
        degree: string;
        institution: string;
        year: string;
        gpa: string;
      }>,
      skills: [] as string[],
      experience: [] as Array<{
        title: string;
        company: string;
        duration: string;
      }>,
      projects: [] as Array<{ name: string; tech: string }>,
      _note:
        "Structured parsing not implemented — populate skills from your profile.",
    };
  }

  mapParsedResumeToDocument(parsed: ParsedResumeResult) {
    return {
      rawText: parsed.raw_text,
      skills: parsed.skills.map((s) => ({
        canonical: s.canonical,
        rawMention: s.raw_mention,
        confidence: s.confidence,
      })),
      education: parsed.education,
      projects: parsed.projects,
      experienceSummary: parsed.experience_summary,
      links: parsed.links,
      confidenceScore: parsed.confidence_score,
      parsedAt: new Date(),
      source: parsed.source ?? "ai",
    };
  }

  async parseAndSaveStudentResume(
    userId: string,
    resumeUrlOverride?: string,
    originalFilename?: string,
  ) {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error("Student not found");
    }

    const targetResumeUrl = resumeUrlOverride || user.resumeUrl;
    if (!targetResumeUrl) {
      throw new Error("No resume uploaded for this student");
    }

    const parsed = await parseResumeFile(targetResumeUrl, originalFilename);
    const mappedResume =
      studentProfileService.mapParsedResumeToDocument(parsed);

    user.parsedResume = mappedResume;
    if (resumeUrlOverride) {
      user.resumeUrl = resumeUrlOverride;
    }

    // Auto-populate missing social/coding profile links if empty on User
    if (parsed.links?.github && !user.codingProfiles?.github) {
      user.set("codingProfiles.github", parsed.links.github);
    }
    if (parsed.links?.linkedin && !user.codingProfiles?.linkedin) {
      user.set("codingProfiles.linkedin", parsed.links.linkedin);
    }
    if (parsed.links?.leetcode && !user.codingProfiles?.leetcode) {
      user.set("codingProfiles.leetcode", parsed.links.leetcode);
    }

    await user.save();

    return {
      resumeUrl: user.resumeUrl,
      parsedResume: user.parsedResume,
    };
  }
}

export const studentProfileService = new StudentProfileService();
