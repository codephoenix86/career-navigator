const hasValue = (value: string | null | undefined): boolean =>
  typeof value === "string" && value.trim().length > 0;

export interface StudentCompletionInput {
  name: string;
  college: string | null;
  branch: string | null;
  location: string | null;
  studentSkills: string[];
  studentProjects: string[];
  resumeUrl: string | null;
}

/**
 * Student profile completion (0–100), derived purely from the saved profile.
 * Shared by the profile service and the seed script so stored values are never invented.
 */
export function computeStudentProfileCompletion(user: StudentCompletionInput): number {
  const checks = [
    hasValue(user.name) && hasValue(user.college) && hasValue(user.branch) && hasValue(user.location),
    user.studentSkills.length > 0,
    hasValue(user.resumeUrl),
    user.studentProjects.length > 0,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
