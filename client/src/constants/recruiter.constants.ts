/** Chart colour per applicant status (data always comes from the API). */
export const STATUS_COLORS: Record<string, string> = {
  Pending: "hsl(35, 92%, 56%)",
  Shortlisted: "hsl(217, 71%, 53%)",
  Interview: "hsl(162, 72%, 40%)",
  Accepted: "hsl(162, 72%, 30%)",
  Rejected: "hsl(0, 72%, 51%)",
};

export const APPLICANT_STATUS_FILTERS = [
  "all",
  "Pending",
  "Shortlisted",
  "Interview",
  "Accepted",
  "Rejected",
] as const;

export type ApplicantStatusFilter = (typeof APPLICANT_STATUS_FILTERS)[number];
