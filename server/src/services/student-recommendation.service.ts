import { Types } from "mongoose";
import { Course } from "../models/course.model.js";
import { Enrollment } from "../models/enrollment.model.js";
import { Job } from "../models/job.model.js";
import { User } from "../models/user.model.js";
import { callAIWithFallback } from "./ai-client.service.js";
import { AppError } from "./auth.service.js";

interface FastAPICourseCatalogItem {
  course_id: string;
  title: string;
  description: string;
  skills_taught: string[];
  category: string;
  difficulty: string;
  duration: string;
}

interface FastAPICourseRecRequest {
  missing_skills: string[];
  current_skills: string[];
  target_role: string;
  target_description: string;
  enrolled_course_ids: string[];
  courses: FastAPICourseCatalogItem[];
  top_k: number;
}

interface FastAPICourseRecItem {
  course_id: string;
  title: string;
  category: string;
  difficulty: string;
  duration: string;
  relevance_score: number;
  semantic_similarity: number;
  skill_coverage_score: number;
  covered_missing_skills: string[];
  rationale: string;
}

interface FastAPICourseRecResponse {
  recommendations: FastAPICourseRecItem[];
}

export interface RecommendedCourseDTO {
  courseId: string;
  title: string;
  category: string;
  difficulty: string;
  duration: string;
  relevanceScore: number;
  skillCoverageScore: number;
  coveredMissingSkills: string[];
  rationale: string;
}

export interface StudentRecommendationsResult {
  jobId: string | null;
  missingSkills: string[];
  recommendations: RecommendedCourseDTO[];
  source: "ai" | "fallback";
}

function computeFallbackRecommendations(
  courses: FastAPICourseCatalogItem[],
  enrolledIds: Set<string>,
  missingSkills: string[],
  topK: number,
): FastAPICourseRecResponse {
  const missingMap = new Map<string, string>();
  for (const s of missingSkills) {
    const trimmed = s.trim();
    if (trimmed) missingMap.set(trimmed.toLowerCase(), trimmed);
  }

  const scored: FastAPICourseRecItem[] = [];
  for (const course of courses) {
    if (enrolledIds.has(course.course_id)) continue;

    const covered: string[] = [];
    for (const taught of course.skills_taught) {
      const match = missingMap.get(taught.trim().toLowerCase());
      if (match && !covered.includes(match)) {
        covered.push(match);
      }
    }

    const coverage = missingMap.size > 0 ? covered.length / missingMap.size : 0;
    const score = Math.round(coverage * 100);

    scored.push({
      course_id: course.course_id,
      title: course.title,
      category: course.category,
      difficulty: course.difficulty,
      duration: course.duration,
      relevance_score: score,
      semantic_similarity: coverage,
      skill_coverage_score: coverage,
      covered_missing_skills: covered,
      rationale:
        covered.length > 0
          ? `Covers ${covered.join(", ")} required for this role.`
          : "Recommended platform course for skill development.",
    });
  }

  scored.sort((a, b) => b.relevance_score - a.relevance_score);
  return { recommendations: scored.slice(0, topK) };
}

export async function getStudentCourseRecommendations(
  studentId: string,
  options: { jobId?: string; topK?: number } = {},
): Promise<StudentRecommendationsResult> {
  const topK = options.topK ?? 4;

  const [student, enrollments, allCourses] = await Promise.all([
    User.findById(studentId).select("studentSkills parsedResume").lean(),
    Enrollment.find({ studentId }).select("courseId").lean(),
    Course.find({})
      .select("title description skills category difficulty duration")
      .lean(),
  ]);

  if (!student) {
    throw new AppError(404, "Student not found");
  }

  // Collect student's current skills (profile + parsed resume)
  const currentSkillMap = new Map<string, string>();
  for (const s of student.studentSkills ?? []) {
    if (s.trim()) currentSkillMap.set(s.trim().toLowerCase(), s.trim());
  }
  for (const s of student.parsedResume?.skills ?? []) {
    if (s.canonical?.trim()) {
      currentSkillMap.set(s.canonical.trim().toLowerCase(), s.canonical.trim());
    }
  }
  const currentSkills = Array.from(currentSkillMap.values());

  // Optional job context to compute missing skills
  let targetRole = "";
  let targetDescription = "";
  let missingSkills: string[] = [];

  if (options.jobId && Types.ObjectId.isValid(options.jobId)) {
    const job = await Job.findById(options.jobId)
      .select("title description skills")
      .lean();
    if (job) {
      targetRole = job.title ?? "";
      targetDescription = job.description ?? "";
      missingSkills = (job.skills ?? []).filter(
        (reqSkill) => !currentSkillMap.has(reqSkill.trim().toLowerCase()),
      );
    }
  }

  const enrolledIds = enrollments.map((e) => e.courseId.toString());
  const enrolledSet = new Set(enrolledIds);

  const catalogPayload: FastAPICourseCatalogItem[] = allCourses.map((c) => {
    const record = c as unknown as Record<string, unknown>;
    const rawSkills = Array.isArray(record.skills)
      ? (record.skills as string[])
      : Array.isArray(record.skillsTaught)
        ? (record.skillsTaught as string[])
        : [];

    return {
      course_id: c._id.toString(),
      title: String(record.title ?? ""),
      description: String(record.description ?? ""),
      skills_taught: rawSkills,
      category: String(record.category ?? ""),
      difficulty: String(record.difficulty ?? ""),
      duration: String(record.duration ?? ""),
    };
  });

  const { data, source } = await callAIWithFallback<
    FastAPICourseRecResponse,
    FastAPICourseRecRequest
  >(
    "/ai/recommend-courses",
    {
      missing_skills: missingSkills,
      current_skills: currentSkills,
      target_role: targetRole,
      target_description: targetDescription,
      enrolled_course_ids: enrolledIds,
      courses: catalogPayload,
      top_k: topK,
    },
    () =>
      computeFallbackRecommendations(
        catalogPayload,
        enrolledSet,
        missingSkills,
        topK,
      ),
    {
      timeoutMs: 15_000,
      context: "getStudentCourseRecommendations",
    },
  );

  return {
    jobId: options.jobId ?? null,
    missingSkills,
    recommendations: (data.recommendations ?? []).map((rec) => ({
      courseId: rec.course_id,
      title: rec.title,
      category: rec.category,
      difficulty: rec.difficulty,
      duration: rec.duration,
      relevanceScore: rec.relevance_score,
      skillCoverageScore: rec.skill_coverage_score,
      coveredMissingSkills: rec.covered_missing_skills,
      rationale: rec.rationale,
    })),
    source,
  };
}
