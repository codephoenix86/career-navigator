import { Course } from "../models/course.model.js";
import { computeSkillMatch } from "../utils/match-score.utils.js";
import { canonicalSkillKey } from "../utils/skill-taxonomy.js";

export interface MatchResult {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  coverageRatio: number;
}

export interface CourseSuggestion {
  _id: string;
  name: string;
  link: string;
  /** Which of the missing skills this course teaches. */
  coversSkills: string[];
}

export interface SuggestionsResult {
  missingSkills: string[];
  recommendedCourses: CourseSuggestion[];
}

/**
 * Calculate match score between student skills and internship requirements.
 * Delegates to the shared engine so every page reports the same number.
 */
export function calculateMatch(
  studentSkills: string[],
  requiredSkills: string[]
): MatchResult {
  return computeSkillMatch(studentSkills, requiredSkills);
}

/**
 * Required skills the student does not have (alias-aware).
 */
export function findMissingSkills(
  studentSkills: string[],
  requiredSkills: string[]
): string[] {
  return computeSkillMatch(studentSkills, requiredSkills).missingSkills;
}

/**
 * Published courses that teach at least one missing skill, ranked by how many
 * missing skills they cover (alias-aware: a "React.js" course covers "React").
 */
export async function suggestCourses(
  missingSkills: string[],
  limit = 4
): Promise<CourseSuggestion[]> {
  const missing = new Map(
    missingSkills.map((s) => [canonicalSkillKey(s), s] as const).filter(([k]) => k),
  );
  if (missing.size === 0) {
    return [];
  }

  const courses = await Course.find({ isPublished: true })
    .select("_id title slug skills")
    .lean();

  return courses
    .map((course) => {
      const covers = new Set<string>();
      for (const skill of course.skills ?? []) {
        const label = missing.get(canonicalSkillKey(skill));
        if (label) covers.add(label);
      }
      return { course, coversSkills: [...covers] };
    })
    .filter((row) => row.coversSkills.length > 0)
    .sort((a, b) => b.coversSkills.length - a.coversSkills.length)
    .slice(0, limit)
    .map(({ course, coversSkills }) => ({
      _id: course._id.toString(),
      name: course.title,
      link: course.slug,
      coversSkills,
    }));
}
