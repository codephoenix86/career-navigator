import { canonicalSkillKey } from "./skill-taxonomy.js";

export interface SkillMatchResult {
  /** 0–100, rounded: share of the job's required skills the student has. */
  score: number;
  /** Required skills the student has (job's spelling). */
  matchedSkills: string[];
  /** Required skills the student lacks (job's spelling). */
  missingSkills: string[];
  /** matched / required, 0–1 (unrounded). */
  coverageRatio: number;
}

/**
 * The single skill-matching formula used everywhere on the server.
 *
 * - Score = matched required skills / total required skills × 100.
 *   Extra student skills never lower the score.
 * - Skills are compared by canonical key, so aliases match ("React.js" = "React")
 *   but substrings never do ("Java" ≠ "JavaScript").
 * - No artificial floor: zero overlap means 0.
 */
export function computeSkillMatch(
  studentSkills: string[],
  requiredSkills: string[],
): SkillMatchResult {
  const required = new Map<string, string>();
  for (const skill of requiredSkills) {
    const key = canonicalSkillKey(skill);
    if (key && !required.has(key)) required.set(key, skill.trim());
  }

  if (required.size === 0) {
    return { score: 0, matchedSkills: [], missingSkills: [], coverageRatio: 0 };
  }

  const have = new Set(studentSkills.map(canonicalSkillKey).filter(Boolean));
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  for (const [key, label] of required) {
    (have.has(key) ? matchedSkills : missingSkills).push(label);
  }

  const coverageRatio = matchedSkills.length / required.size;
  return {
    score: Math.round(coverageRatio * 100),
    matchedSkills,
    missingSkills,
    coverageRatio,
  };
}

/** Convenience wrapper returning only the 0–100 score. */
export function computeMatchScore(
  studentSkills: string[],
  jobSkills: string[],
): number {
  return computeSkillMatch(studentSkills, jobSkills).score;
}
