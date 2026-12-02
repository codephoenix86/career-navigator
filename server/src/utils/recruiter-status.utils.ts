import type { ApplicationStatus } from "../models/application.model.js";

/** Labels used by the recruiter UI (`ApplicantStatusFilter`, `Applicant` type). */
export const RECRUITER_APPLICATION_STATUSES = [
  "Pending",
  "Shortlisted",
  "Interview",
  "Accepted",
  "Rejected",
] as const;
export type RecruiterApplicationStatus =
  (typeof RECRUITER_APPLICATION_STATUSES)[number];

/** Withdrawn is set only by students and is hidden from recruiter lists. */
export type RecruiterVisibleStatus = RecruiterApplicationStatus | "Withdrawn";

const toRecruiter: Record<ApplicationStatus, RecruiterVisibleStatus> = {
  Applied: "Pending",
  Screening: "Shortlisted",
  Interview: "Interview",
  Offer: "Accepted",
  Rejected: "Rejected",
  Withdrawn: "Withdrawn",
};

const toDb: Record<RecruiterApplicationStatus, ApplicationStatus> = {
  Pending: "Applied",
  Shortlisted: "Screening",
  Interview: "Interview",
  Accepted: "Offer",
  Rejected: "Rejected",
};

export function applicationStatusToRecruiter(
  s: ApplicationStatus,
): RecruiterVisibleStatus {
  return toRecruiter[s];
}

export function recruiterStatusToApplication(
  s: RecruiterApplicationStatus,
): ApplicationStatus {
  return toDb[s];
}

export function isRecruiterApplicationStatus(
  s: string,
): s is RecruiterApplicationStatus {
  return (RECRUITER_APPLICATION_STATUSES as readonly string[]).includes(s);
}
