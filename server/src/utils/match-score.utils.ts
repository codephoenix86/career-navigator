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

/* ───────────── Multi-dimensional candidate evaluation (recruiter view) ───────────── */

/** Verified (assessment-passed) skills count this much more than self-declared ones. */
export const VERIFIED_SKILL_WEIGHT = 1.2;

/** How much each dimension contributes to the overall score (sums to 1). */
export const BREAKDOWN_WEIGHTS = { skills: 0.6, education: 0.2, experience: 0.2 } as const;

export interface CandidateBreakdownInput {
  studentSkills: string[];
  verifiedSkills: string[];
  cgpa: string | null;
  branch: string | null;
  /** Free text: project descriptions, experience summary. */
  experienceTexts: string[];
  job: {
    title: string;
    description: string;
    skills: string[];
    minCgpa: number | null;
    allowedBranches: string[];
  };
}

export interface CandidateBreakdown {
  overall: number;
  skills: {
    score: number;
    matched: string[];
    missing: string[];
    /** Matched skills the student has verified through an assessment. */
    verifiedMatched: string[];
  };
  education: {
    score: number;
    cgpa: number | null;
    minCgpa: number | null;
    meetsCgpa: boolean | null;
    branch: string | null;
    allowedBranches: string[];
    meetsBranch: boolean | null;
  };
  experience: { score: number; matchedKeywords: string[]; consideredKeywords: number };
}

const STOPWORDS = new Set(
  (
    "the and for with you your our are will this that from have has into about who what when where how " +
    "able work working team teams role intern interns internship company candidate candidates using use " +
    "strong good great basic knowledge understanding experience skills skill etc also must should can " +
    "help build building develop developing including across within more other they them their its new"
  ).split(" "),
);

const tokens = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t) && !/^\d+$/.test(t));

/** Most distinctive job keywords considered for the experience score. */
const MAX_JOB_KEYWORDS = 20;

const branchMatches = (mine: string, allowed: string[]): boolean => {
  const m = mine.trim().toLowerCase();
  return allowed.some((b) => {
    const w = b.trim().toLowerCase();
    return m === w || m.includes(w) || w.includes(m);
  });
};

/**
 * Score a candidate on three real dimensions. Missing data scores 0 for that
 * dimension; nothing is invented.
 */
export function computeCandidateBreakdown(input: CandidateBreakdownInput): CandidateBreakdown {
  // Skills: alias-aware coverage, verified skills weighted up (capped at 100).
  const base = computeSkillMatch(input.studentSkills.concat(input.verifiedSkills), input.job.skills);
  const verifiedKeys = new Set(input.verifiedSkills.map(canonicalSkillKey));
  const verifiedMatched = base.matchedSkills.filter((s) => verifiedKeys.has(canonicalSkillKey(s)));
  const requiredCount = base.matchedSkills.length + base.missingSkills.length;
  const weighted =
    requiredCount === 0
      ? 0
      : (base.matchedSkills.length - verifiedMatched.length + verifiedMatched.length * VERIFIED_SKILL_WEIGHT) /
        requiredCount;
  const skillsScore = Math.min(100, Math.round(weighted * 100));

  // Education: CGPA against the listing's minimum (or the 10-point scale), branch against allowed list.
  const cgpaNum = input.cgpa ? Number.parseFloat(input.cgpa) : Number.NaN;
  const cgpa = Number.isFinite(cgpaNum) && cgpaNum >= 0 && cgpaNum <= 10 ? cgpaNum : null;
  const minCgpa = input.job.minCgpa;
  const parts: number[] = [];
  let meetsCgpa: boolean | null = null;
  if (cgpa !== null) {
    if (minCgpa !== null && minCgpa > 0) {
      meetsCgpa = cgpa >= minCgpa;
      parts.push(meetsCgpa ? 100 : Math.round((cgpa / minCgpa) * 60));
    } else {
      parts.push(Math.round((cgpa / 10) * 100));
    }
  } else if (minCgpa !== null) {
    meetsCgpa = false;
  }
  const branch = input.branch?.trim() || null;
  const allowed = input.job.allowedBranches;
  let meetsBranch: boolean | null = null;
  if (branch) {
    if (allowed.length > 0) {
      meetsBranch = branchMatches(branch, allowed);
      parts.push(meetsBranch ? 100 : 0);
    } else {
      parts.push(100);
    }
  } else if (allowed.length > 0) {
    meetsBranch = false;
  }
  const educationScore = parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : 0;

  // Experience: share of the job's distinctive keywords found in projects / experience text.
  const freq = new Map<string, number>();
  for (const t of tokens(`${input.job.title} ${input.job.skills.join(" ")} ${input.job.description}`)) {
    freq.set(t, (freq.get(t) ?? 0) + 1);
  }
  const jobKeywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, MAX_JOB_KEYWORDS)
    .map(([t]) => t);
  const candTokens = new Set(tokens(input.experienceTexts.join(" ")));
  const matchedKeywords = jobKeywords.filter((k) => candTokens.has(k));
  const experienceScore =
    candTokens.size === 0 || jobKeywords.length === 0
      ? 0
      : Math.min(100, Math.round((matchedKeywords.length / Math.min(jobKeywords.length, 10)) * 100));

  const overall = Math.round(
    skillsScore * BREAKDOWN_WEIGHTS.skills +
      educationScore * BREAKDOWN_WEIGHTS.education +
      experienceScore * BREAKDOWN_WEIGHTS.experience,
  );

  return {
    overall,
    skills: { score: skillsScore, matched: base.matchedSkills, missing: base.missingSkills, verifiedMatched },
    education: { score: educationScore, cgpa, minCgpa, meetsCgpa, branch, allowedBranches: allowed, meetsBranch },
    experience: { score: experienceScore, matchedKeywords, consideredKeywords: jobKeywords.length },
  };
}
