const hasValue = (value: string | null | undefined): boolean =>
  typeof value === "string" && value.trim().length > 0;

export interface StudentCompletionInput {
  name: string;
  phone?: string | null;
  bio?: string | null;
  college: string | null;
  branch: string | null;
  location: string | null;
  cgpa?: string | null;
  semester?: string | null;
  experienceSummary?: string | null;
  studentSkills: string[];
  studentProjects: string[];
  resumeUrl: string | null;
  codingProfiles?: {
    leetcode?: string | null;
    codechef?: string | null;
    codeforces?: string | null;
    github?: string | null;
    linkedin?: string | null;
    portfolio?: string | null;
  } | null;
}

/** Where in the app the student can complete an item. */
export type CompletionAction = "profile" | "resume";

export interface CompletionItem {
  key: string;
  label: string;
  /** Percentage points this item contributes when done. */
  weight: number;
  done: boolean;
  /** What to do, phrased as an instruction (shown when not done). */
  tip: string;
  action: CompletionAction;
}

export interface StudentCompletion {
  /** 0–100: sum of weights of completed items. */
  score: number;
  items: CompletionItem[];
}

/** Minimum number of skills for the skills item to count as done. */
export const MIN_PROFILE_SKILLS = 3;

/**
 * Weighted student profile completion (STU-05). Weights favour what recruiters
 * actually screen on — resume, skills, projects, education — and sum to 100.
 *
 * Shared by the profile service and the seed script so stored values are never invented.
 */
export function computeStudentCompletion(user: StudentCompletionInput): StudentCompletion {
  const cp = user.codingProfiles ?? {};
  const skills = user.studentSkills.filter((s) => hasValue(s));

  const items: CompletionItem[] = [
    {
      key: "resume",
      label: "Resume",
      weight: 20,
      done: hasValue(user.resumeUrl),
      tip: "Upload your resume",
      action: "resume",
    },
    {
      key: "skills",
      label: `At least ${MIN_PROFILE_SKILLS} skills`,
      weight: 15,
      done: skills.length >= MIN_PROFILE_SKILLS,
      tip:
        skills.length === 0
          ? `Add at least ${MIN_PROFILE_SKILLS} skills`
          : `Add ${MIN_PROFILE_SKILLS - skills.length} more skill${MIN_PROFILE_SKILLS - skills.length === 1 ? "" : "s"}`,
      action: "profile",
    },
    {
      key: "projects",
      label: "Projects",
      weight: 15,
      done: user.studentProjects.some((p) => hasValue(p)),
      tip: "Add a project you've built",
      action: "profile",
    },
    {
      key: "education",
      label: "Education",
      weight: 15,
      done:
        hasValue(user.college) &&
        hasValue(user.branch) &&
        hasValue(user.cgpa) &&
        hasValue(user.semester),
      tip: "Complete your college, branch, CGPA and semester",
      action: "profile",
    },
    {
      key: "basics",
      label: "Contact & location",
      weight: 10,
      done: hasValue(user.name) && hasValue(user.phone) && hasValue(user.location),
      tip: "Add your phone number and location",
      action: "profile",
    },
    {
      key: "bio",
      label: "Bio",
      weight: 5,
      done: hasValue(user.bio),
      tip: "Write a short bio",
      action: "profile",
    },
    {
      key: "experience",
      label: "Experience summary",
      weight: 5,
      done: hasValue(user.experienceSummary),
      tip: "Summarise your experience",
      action: "profile",
    },
    {
      key: "github",
      label: "GitHub",
      weight: 5,
      done: hasValue(cp.github),
      tip: "Link your GitHub profile",
      action: "profile",
    },
    {
      key: "linkedin",
      label: "LinkedIn",
      weight: 5,
      done: hasValue(cp.linkedin),
      tip: "Link your LinkedIn profile",
      action: "profile",
    },
    {
      key: "coding",
      label: "Coding profile",
      weight: 5,
      done: hasValue(cp.leetcode) || hasValue(cp.codechef) || hasValue(cp.codeforces),
      tip: "Link LeetCode, CodeChef or Codeforces",
      action: "profile",
    },
  ];

  const score = items.reduce((sum, item) => sum + (item.done ? item.weight : 0), 0);
  return { score, items };
}

/** Score only (0–100). */
export function computeStudentProfileCompletion(user: StudentCompletionInput): number {
  return computeStudentCompletion(user).score;
}
