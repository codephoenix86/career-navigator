import { isValidObjectId } from "mongoose";
import {
  Application,
  WITHDRAWABLE_STATUSES,
  type ApplicationStatus,
  type IApplicationTimelineEntry,
} from "../models/application.model.js";
import { Job } from "../models/job.model.js";
import { User } from "../models/user.model.js";
import { computeMatchScore } from "../utils/match-score.utils.js";
import { AppError } from "./auth.service.js";
import { serializeInterview } from "../utils/interview.utils.js";
import { notificationService } from "./notification.service.js";

interface PopulatedJob {
  _id: { toString(): string };
  title: string;
  company: string;
  location: string;
  workType: string;
  duration: string;
  stipend: string;
  skills: string[];
  isActive: boolean;
  recruiterId: { toString(): string } | null;
}

interface RecruiterContact {
  name: string;
  companyName: string | null;
  companyEmail: string | null;
}

/**
 * Applications created before timelines existed have none stored; rebuild the
 * best history we can from their timestamps so every card has a timeline.
 */
function timelineOf(app: {
  status: ApplicationStatus;
  timeline?: IApplicationTimelineEntry[];
  createdAt: Date;
  updatedAt: Date;
}): IApplicationTimelineEntry[] {
  if (app.timeline && app.timeline.length > 0) return app.timeline;
  const entries: IApplicationTimelineEntry[] = [
    { status: "Applied", changedAt: app.createdAt, note: null, actor: "student" },
  ];
  if (app.status !== "Applied") {
    entries.push({ status: app.status, changedAt: app.updatedAt, note: null, actor: "system" });
  }
  return entries;
}


/** Returns a human-readable reason when the student doesn't meet the listing's criteria. */
export function eligibilityProblem(
  eligibility: { minCgpa?: number | null; allowedBranches?: string[] } | undefined,
  cgpa: string | null,
  branch: string | null,
): string | null {
  if (!eligibility) return null;
  const min = eligibility.minCgpa ?? null;
  if (min !== null) {
    const value = cgpa ? Number.parseFloat(cgpa) : Number.NaN;
    if (Number.isNaN(value)) return `This internship requires a minimum CGPA of ${min}. Add your CGPA to your profile first.`;
    if (value < min) return `This internship requires a minimum CGPA of ${min}.`;
  }
  const branches = eligibility.allowedBranches ?? [];
  if (branches.length > 0) {
    const mine = (branch ?? "").trim().toLowerCase();
    if (!mine) return `This internship is open to ${branches.join(", ")}. Add your branch to your profile first.`;
    const ok = branches.some((b) => {
      const want = b.trim().toLowerCase();
      return mine === want || mine.includes(want) || want.includes(mine);
    });
    if (!ok) return `This internship is open to ${branches.join(", ")} only.`;
  }
  return null;
}

class StudentApplicationService {
  async listForStudent(studentId: string) {
    const apps = await Application.find({ studentId })
      .sort({ createdAt: -1 })
      .populate<{ jobId: PopulatedJob | null }>(
        "jobId",
        "title company location workType duration stipend skills isActive recruiterId",
      )
      .lean();

    const recruiterIds = [
      ...new Set(
        apps.flatMap((a) => {
          const job = a.jobId as unknown as PopulatedJob | null;
          return job?.recruiterId ? [job.recruiterId.toString()] : [];
        }),
      ),
    ];
    const recruiters = await User.find({ _id: { $in: recruiterIds } })
      .select("name companyName companyEmail")
      .lean();
    const contactById = new Map<string, RecruiterContact>(
      recruiters.map((r) => [
        r._id.toString(),
        { name: r.name, companyName: r.companyName ?? null, companyEmail: r.companyEmail ?? null },
      ]),
    );

    return {
      applications: apps.flatMap((a) => {
        const job = a.jobId as unknown as PopulatedJob | null;
        if (!job) return []; // job deleted — nothing meaningful to show
        const createdAt = a.createdAt as Date;
        return [
          {
            id: a._id.toString(),
            jobId: job._id.toString(),
            internship: job.title,
            company: job.company,
            location: job.location,
            workType: job.workType,
            duration: job.duration,
            stipend: job.stipend,
            skills: job.skills ?? [],
            jobIsActive: job.isActive,
            status: a.status,
            date: createdAt.toISOString(),
            updatedAt: (a.updatedAt as Date).toISOString(),
            matchScore: a.matchScore,
            timeline: timelineOf({
              status: a.status,
              timeline: a.timeline,
              createdAt,
              updatedAt: a.updatedAt as Date,
            }),
            canWithdraw: WITHDRAWABLE_STATUSES.includes(a.status),
            interview: a.status === "Interview" ? serializeInterview(a.interviewDetails) : null,
            recruiter: job.recruiterId ? contactById.get(job.recruiterId.toString()) ?? null : null,
          },
        ];
      }),
    };
  }

  async apply(studentId: string, jobId: string) {
    if (!isValidObjectId(jobId)) {
      throw new AppError(404, "Internship not found");
    }
    const job = await Job.findOne({ _id: jobId, isActive: true });
    if (!job) {
      throw new AppError(404, "Internship not found");
    }
    if (job.applicationDeadline && job.applicationDeadline <= new Date()) {
      throw new AppError(410, "Applications for this internship have closed");
    }

    const existing = await Application.findOne({ studentId, jobId });
    if (existing) {
      throw new AppError(409, "You have already applied to this internship");
    }

    const user = await User.findById(studentId)
      .select("studentSkills name cgpa branch")
      .lean();
    const ineligible = eligibilityProblem(job.eligibility, user?.cgpa ?? null, user?.branch ?? null);
    if (ineligible) {
      throw new AppError(403, ineligible);
    }
    const studentSkills = user?.studentSkills ?? [];
    const matchScore = computeMatchScore(studentSkills, job.skills);

    const created = await Application.create({
      studentId,
      jobId,
      status: "Applied",
      matchScore,
      timeline: [{ status: "Applied", changedAt: new Date(), note: null, actor: "student" }],
    });

    if (job.recruiterId) {
      await notificationService.create({
        userId: job.recruiterId,
        title: "New applicant",
        message: `${user?.name ?? "A student"} applied to "${job.title}".`,
        type: "new_applicant",
        priority: "medium",
        link: `/recruiter/applicants`,
        metadata: {
          applicationId: created._id.toString(),
          jobId: jobId.toString(),
        },
        senderId: studentId,
        ...(user?.name ? { senderName: user.name } : {}),
      });
    }

    return { applicationId: created._id.toString() };
  }

  /**
   * Student withdraws an application that a recruiter has not yet advanced past
   * screening (STU-11). The recruiter is notified and the application leaves
   * their pipeline.
   */
  async withdraw(studentId: string, applicationId: string, reason?: string) {
    if (!isValidObjectId(applicationId)) {
      throw new AppError(404, "Application not found");
    }

    const app = await Application.findOne({ _id: applicationId, studentId })
      .populate<{ jobId: PopulatedJob | null }>("jobId", "title recruiterId")
      .lean();
    if (!app) {
      throw new AppError(404, "Application not found");
    }
    if (app.status === "Withdrawn") {
      throw new AppError(409, "This application is already withdrawn");
    }
    if (!WITHDRAWABLE_STATUSES.includes(app.status)) {
      throw new AppError(
        409,
        `Applications at the ${app.status} stage can no longer be withdrawn`,
      );
    }

    const note = reason?.trim() ? reason.trim().slice(0, 500) : null;
    const now = new Date();

    // Conditional update guards against a recruiter advancing it concurrently.
    const result = await Application.updateOne(
      { _id: app._id, status: { $in: WITHDRAWABLE_STATUSES } },
      {
        status: "Withdrawn",
        withdrawnAt: now,
        $push: { timeline: { status: "Withdrawn", changedAt: now, note, actor: "student" } },
      },
    );
    if (result.modifiedCount === 0) {
      throw new AppError(409, "This application changed stage — refresh and try again");
    }

    const job = app.jobId as unknown as PopulatedJob | null;
    if (job?.recruiterId) {
      const student = await User.findById(studentId).select("name").lean();
      await notificationService.create({
        userId: job.recruiterId.toString(),
        title: "Application withdrawn",
        message: `${student?.name ?? "A student"} withdrew their application for "${job.title}".`,
        type: "application_update",
        priority: "low",
        link: `/recruiter/applicants`,
        metadata: { applicationId: app._id.toString() },
        senderId: studentId,
        ...(student?.name ? { senderName: student.name } : {}),
      });
    }

    return { applicationId: app._id.toString(), status: "Withdrawn" as const };
  }
}

export const studentApplicationService = new StudentApplicationService();
