import { Types } from "mongoose";
import { Application } from "../models/application.model.js";
import { Course } from "../models/course.model.js";
import { Job } from "../models/job.model.js";
import { User } from "../models/user.model.js";
import { callAIWithFallback } from "./ai-client.service.js";
import { AppError } from "./auth.service.js";

const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface PythonSkillGapRequest {
  student_skills: string[];
  target_job_skills: string[];
  market_top_skills: string[];
}

interface PythonSkillGapResponse {
  matched_skills: string[];
  missing_skills: Array<{
    skill: string;
    severity: "critical" | "important" | "optional";
    market_demand_score: number;
  }>;
  gap_score: number;
}

export interface StudentSkillGapResult {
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
  cachedAt: string;
}

function dedupeStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const val of values) {
    const trimmed = val.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

function computeDeterministicSkillGap(
  payload: PythonSkillGapRequest,
): PythonSkillGapResponse {
  const studentSet = new Set(
    payload.student_skills.map((s) => s.trim().toLowerCase()),
  );
  const targets =
    payload.target_job_skills.length > 0
      ? payload.target_job_skills
      : payload.market_top_skills;

  if (targets.length === 0) {
    return { matched_skills: [], missing_skills: [], gap_score: 0 };
  }

  const matched: string[] = [];
  const missing: PythonSkillGapResponse["missing_skills"] = [];
  const marketRank = new Map(
    payload.market_top_skills.map((s, idx) => [
      s.toLowerCase(),
      Math.max(0.5, Number((1 - idx * 0.05).toFixed(2))),
    ]),
  );

  for (const skill of targets) {
    const key = skill.toLowerCase();
    if (studentSet.has(key)) {
      matched.push(skill);
    } else {
      const demand = marketRank.get(key) ?? 0.5;
      missing.push({
        skill,
        severity: demand >= 0.7 ? "critical" : "important",
        market_demand_score: demand,
      });
    }
  }

  const gapScore = Math.round((missing.length / targets.length) * 100);
  return { matched_skills: matched, missing_skills: missing, gap_score: gapScore };
}

class StudentSkillGapService {
  async getSkillGap(
    studentId: string,
    forceRefresh = false,
  ): Promise<StudentSkillGapResult> {
    const user = await User.findById(studentId).select(
      "studentSkills parsedResume skillGapCache",
    );
    if (!user) {
      throw new AppError(404, "Student not found");
    }

    if (!forceRefresh && user.skillGapCache?.cachedAt) {
      const ageMs = Date.now() - new Date(user.skillGapCache.cachedAt).getTime();
      if (ageMs < CACHE_TTL_MS) {
        return {
          gapScore: user.skillGapCache.gapScore,
          matchedSkills: user.skillGapCache.matchedSkills,
          missingSkills: user.skillGapCache.missingSkills,
          recommendedCourses: user.skillGapCache.recommendedCourses,
          source: user.skillGapCache.source,
          cachedAt: new Date(user.skillGapCache.cachedAt).toISOString(),
        };
      }
    }

    const parsedSkills =
      user.parsedResume?.skills?.map((s) => s.canonical).filter(Boolean) ?? [];
    const studentSkills = dedupeStrings([...user.studentSkills, ...parsedSkills]);

    const sid = new Types.ObjectId(studentId);
    const [appliedDocs, activeJobs] = await Promise.all([
      Application.find({ studentId: sid })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate("jobId", "skills")
        .lean(),
      Job.find({ isActive: true })
        .sort({ createdAt: -1 })
        .limit(30)
        .select("skills")
        .lean(),
    ]);

    const appliedSkills: string[] = [];
    for (const app of appliedDocs) {
      const job = app.jobId as unknown as { skills?: string[] } | null;
      if (job?.skills) {
        appliedSkills.push(...job.skills);
      }
    }

    const marketFreq = new Map<string, { label: string; count: number }>();
    for (const job of activeJobs) {
      for (const skill of job.skills ?? []) {
        const trimmed = skill.trim();
        if (!trimmed) continue;
        const key = trimmed.toLowerCase();
        const existing = marketFreq.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          marketFreq.set(key, { label: trimmed, count: 1 });
        }
      }
    }

    const marketTopSkills = Array.from(marketFreq.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 15)
      .map((entry) => entry.label);

    const targetJobSkills = dedupeStrings(
      appliedSkills.length > 0 ? appliedSkills : marketTopSkills.slice(0, 8),
    );

    const aiPayload: PythonSkillGapRequest = {
      student_skills: studentSkills,
      target_job_skills: targetJobSkills,
      market_top_skills: marketTopSkills,
    };

    const { data, source } = await callAIWithFallback<
      PythonSkillGapResponse,
      PythonSkillGapRequest
    >(
      "/ai/skill-gap",
      aiPayload,
      () => computeDeterministicSkillGap(aiPayload),
      { context: "student-skill-gap" },
    );

    const missingSkills = data.missing_skills.map((item) => ({
      skill: item.skill,
      severity: item.severity,
      marketDemandScore: item.market_demand_score,
    }));

    const missingSet = new Set(missingSkills.map((m) => m.skill.toLowerCase()));
    const publishedCourses = await Course.find({ isPublished: true })
      .sort({ enrollmentCount: -1 })
      .limit(50)
      .select("_id title level skills")
      .lean();

    const recommendedCourses = publishedCourses
      .map((course) => {
        const matched = (course.skills ?? []).filter((s) =>
          missingSet.has(s.trim().toLowerCase()),
        );
        return {
          courseId: course._id.toString(),
          title: course.title,
          level: course.level,
          matchedSkills: dedupeStrings(matched),
          url: `/student/courses/${course._id.toString()}`,
        };
      })
      .filter((c) => c.matchedSkills.length > 0)
      .sort((a, b) => b.matchedSkills.length - a.matchedSkills.length)
      .slice(0, 5);

    const now = new Date();
    user.skillGapCache = {
      gapScore: data.gap_score,
      matchedSkills: data.matched_skills,
      missingSkills,
      recommendedCourses,
      source,
      cachedAt: now,
    };
    await user.save();

    return {
      gapScore: data.gap_score,
      matchedSkills: data.matched_skills,
      missingSkills,
      recommendedCourses,
      source,
      cachedAt: now.toISOString(),
    };
  }
}

export const studentSkillGapService = new StudentSkillGapService();
