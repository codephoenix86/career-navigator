import type { StudentApplicationStatus } from "@/services/studentProfile.service";

/** Pipeline stages in order (terminal states Rejected/Withdrawn are separate). */
export const PIPELINE_STAGES = ["Applied", "Screening", "Interview", "Offer"] as const;

/** Columns shown on the tracker board. */
export const BOARD_STAGES: StudentApplicationStatus[] = [
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Rejected",
];

/** Small coloured status pill. */
export const STATUS_PILL: Record<StudentApplicationStatus, string> = {
  Applied: "bg-chart-1/10 text-chart-1",
  Screening: "bg-chart-4/15 text-amber-700 dark:text-amber-400",
  Interview: "bg-chart-3/10 text-chart-3",
  Offer: "bg-chart-2/10 text-chart-2",
  Rejected: "bg-chart-5/10 text-chart-5",
  Withdrawn: "bg-muted text-muted-foreground",
};

/** Solid colour for dots and bars. */
export const STATUS_DOT: Record<StudentApplicationStatus, string> = {
  Applied: "bg-chart-1",
  Screening: "bg-chart-4",
  Interview: "bg-chart-3",
  Offer: "bg-chart-2",
  Rejected: "bg-chart-5",
  Withdrawn: "bg-muted-foreground/50",
};

/** What each stage means for the student. */
export const STATUS_DESCRIPTION: Record<StudentApplicationStatus, string> = {
  Applied: "Your application was sent to the recruiter.",
  Screening: "The recruiter shortlisted you and is reviewing your profile.",
  Interview: "You've been moved to the interview stage.",
  Offer: "You received an offer.",
  Rejected: "The recruiter decided not to move forward.",
  Withdrawn: "You withdrew this application.",
};

export const formatDay = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(d);
};
