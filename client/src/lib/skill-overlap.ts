import { canonicalSkillKey } from "@/lib/skill-taxonomy";

/**
 * Comparison key for a skill. Alias-aware ("React.js" → "react"), mirroring the
 * server's matching engine so client- and server-computed scores agree.
 */
export function normalizeSkill(value: string): string {
  return canonicalSkillKey(value);
}

export interface SkillMatch {
  /** 0–100: share of the job's required skills the student has. */
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
}

/**
 * Score how well a student's skills cover a job's required skills.
 *
 * - Divides by the number of *job* skills, so a student with many extra skills
 *   is never penalised (job [React, Node.js] vs student [React, Node.js, Python, Java] → 100).
 * - Compares whole normalised skill names, never substrings, so "C" does not
 *   match "Cloud" and "Java" does not match "JavaScript".
 */
export function computeSkillMatch(
  studentSkills: string[],
  jobSkills: string[],
): SkillMatch {
  // Dedupe by normalised name, keeping the first spelling as the display label.
  const requiredMap = new Map<string, string>();
  for (const s of jobSkills) {
    const key = normalizeSkill(s);
    if (key && !requiredMap.has(key)) requiredMap.set(key, s.trim());
  }
  const required = Array.from(requiredMap.entries());
  if (required.length === 0) {
    return { score: 0, matchedSkills: [], missingSkills: [] };
  }

  const have = new Set(studentSkills.map(normalizeSkill).filter(Boolean));
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  for (const [key, label] of required) {
    (have.has(key) ? matchedSkills : missingSkills).push(label);
  }

  return {
    score: Math.round((matchedSkills.length / required.length) * 100),
    matchedSkills,
    missingSkills,
  };
}

export function enrolledSkillsFromRows(skillsLists: string[][]): Set<string> {
  const set = new Set<string>();
  for (const list of skillsLists) {
    for (const s of list) {
      set.add(normalizeSkill(s));
    }
  }
  return set;
}

/** True when at least one job skill appears in the learner's enrolled course skills */
export function jobHasEnrolledSkillOverlap(
  jobSkills: string[],
  enrolledSkills: Set<string>,
): boolean {
  if (jobSkills.length === 0 || enrolledSkills.size === 0) return false;
  return jobSkills.some((s) => enrolledSkills.has(normalizeSkill(s)));
}

export function countJobsMatchingCourseSkills(
  jobSkills: string[],
  jobs: { skills: string[] }[],
): number {
  if (jobSkills.length === 0) return 0;
  const want = new Set(jobSkills.map(normalizeSkill));
  return jobs.filter((job) =>
    job.skills.some((s) => want.has(normalizeSkill(s))),
  ).length;
}
