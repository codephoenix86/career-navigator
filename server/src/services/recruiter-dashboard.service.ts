import { Types } from "mongoose";
import { Application } from "../models/application.model.js";
import { Job } from "../models/job.model.js";
import type { RecruiterApplicationStatus } from "../utils/recruiter-status.utils.js";

const DAY_MS = 86_400_000;
const TREND_DAYS = 14;

const STATUS_ORDER: RecruiterApplicationStatus[] = ["Pending", "Shortlisted", "Interview", "Accepted", "Rejected"];
const DB_STATUS: Record<RecruiterApplicationStatus, string> = {
  Pending: "Applied",
  Shortlisted: "Screening",
  Interview: "Interview",
  Accepted: "Offer",
  Rejected: "Rejected",
};

/** Local-midnight day key (YYYY-MM-DD) in IST, matching how recruiters read dates. */
const dayKey = (d: Date) => new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

class RecruiterDashboardService {
  async getDashboard(recruiterId: string) {
    const rid = new Types.ObjectId(recruiterId);
    const now = new Date();
    const jobs = await Job.find({ recruiterId: rid, isArchived: { $ne: true } })
      .select("_id title isActive status applicationDeadline")
      .lean();
    const allJobIds = await Job.find({ recruiterId: rid }).distinct("_id");

    const activeListings = jobs.filter(
      (j) => j.isActive && (!j.applicationDeadline || j.applicationDeadline > now),
    ).length;

    const empty = {
      recruiter: { activeListings, totalApplicants: 0, shortlisted: 0, interviewsScheduled: 0 },
      statusBreakdown: STATUS_ORDER.map((name) => ({ name, value: 0 })),
      funnel: this.buildFunnel(0, 0, 0, 0),
      trends: this.buildTrends([], now, 0),
      topJobs: [] as Array<{ id: string; title: string; applicants: number; shortlisted: number; status: string }>,
    };
    if (allJobIds.length === 0) return empty;

    // Withdrawn applications left the pipeline, so they don't count anywhere here.
    const match = { jobId: { $in: allJobIds }, status: { $ne: "Withdrawn" as const } };
    const since = new Date(now.getTime() - TREND_DAYS * DAY_MS);

    const [statusRows, funnelRows, recent, upcomingInterviews, perJob] = await Promise.all([
      Application.aggregate<{ _id: string; c: number }>([
        { $match: match },
        { $group: { _id: "$status", c: { $sum: 1 } } },
      ]),
      // "Reached a stage" uses the timeline, so someone rejected after an interview still counts as interviewed.
      Application.aggregate<{ total: number; shortlisted: number; interviewed: number; offered: number }>([
        { $match: match },
        { $project: { stages: { $setUnion: [["$status"], { $ifNull: ["$timeline.status", []] }] } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            shortlisted: {
              $sum: { $cond: [{ $gt: [{ $size: { $setIntersection: ["$stages", ["Screening", "Interview", "Offer"]] } }, 0] }, 1, 0] },
            },
            interviewed: {
              $sum: { $cond: [{ $gt: [{ $size: { $setIntersection: ["$stages", ["Interview", "Offer"]] } }, 0] }, 1, 0] },
            },
            offered: { $sum: { $cond: [{ $in: ["Offer", "$stages"] }, 1, 0] } },
          },
        },
      ]),
      Application.find({ ...match, createdAt: { $gte: since } }).select("createdAt").lean(),
      Application.countDocuments({ ...match, status: "Interview", "interviewDetails.scheduledAt": { $gt: now } }),
      Application.aggregate<{ _id: Types.ObjectId; applicants: number; shortlisted: number }>([
        { $match: match },
        {
          $group: {
            _id: "$jobId",
            applicants: { $sum: 1 },
            shortlisted: { $sum: { $cond: [{ $in: ["$status", ["Screening", "Interview", "Offer"]] }, 1, 0] } },
          },
        },
        { $sort: { applicants: -1 } },
        { $limit: 5 },
      ]),
    ]);

    const counts = new Map(statusRows.map((r) => [r._id, r.c]));
    const statusBreakdown = STATUS_ORDER.map((name) => ({ name, value: counts.get(DB_STATUS[name]) ?? 0 }));
    const totalApplicants = statusRows.reduce((s, r) => s + r.c, 0);
    const f = funnelRows[0];

    const jobById = new Map(jobs.map((j) => [j._id.toString(), j]));
    const topJobs = perJob.map((r) => {
      const j = jobById.get(r._id.toString());
      const deadlinePassed = !!j?.applicationDeadline && j.applicationDeadline <= now;
      return {
        id: r._id.toString(),
        title: j?.title ?? "Archived listing",
        applicants: r.applicants,
        shortlisted: r.shortlisted,
        status: !j ? "archived" : j.status === "active" && deadlinePassed ? "expired" : (j.status ?? (j.isActive ? "active" : "closed")),
      };
    });

    return {
      recruiter: {
        activeListings,
        totalApplicants,
        shortlisted: counts.get("Screening") ?? 0,
        interviewsScheduled: counts.get("Interview") ?? 0,
      },
      statusBreakdown,
      funnel: this.buildFunnel(f?.total ?? 0, f?.shortlisted ?? 0, f?.interviewed ?? 0, f?.offered ?? 0),
      trends: this.buildTrends(recent.map((r) => r.createdAt as Date), now, upcomingInterviews),
      topJobs,
    };
  }

  private buildFunnel(total: number, shortlisted: number, interviewed: number, offered: number) {
    return [
      { stage: "Applied", count: total, rate: total > 0 ? 100 : 0 },
      { stage: "Shortlisted", count: shortlisted, rate: pct(shortlisted, total) },
      { stage: "Interviewed", count: interviewed, rate: pct(interviewed, total) },
      { stage: "Offered", count: offered, rate: pct(offered, total) },
    ];
  }

  private buildTrends(createdDates: Date[], now: Date, upcomingInterviews: number) {
    const weekAgo = now.getTime() - 7 * DAY_MS;
    const last7 = createdDates.filter((d) => d.getTime() >= weekAgo).length;
    const prev7 = createdDates.length - last7;
    const perDay = new Map<string, number>();
    for (const d of createdDates) perDay.set(dayKey(d), (perDay.get(dayKey(d)) ?? 0) + 1);
    const daily = Array.from({ length: TREND_DAYS }, (_, i) => {
      const key = dayKey(new Date(now.getTime() - (TREND_DAYS - 1 - i) * DAY_MS));
      return { date: key, count: perDay.get(key) ?? 0 };
    });
    return {
      applicationsLast7: last7,
      applicationsPrev7: prev7,
      /** null when there's nothing to compare against (avoids a fake "+∞%"). */
      deltaPct: prev7 > 0 ? Math.round(((last7 - prev7) / prev7) * 100) : null,
      upcomingInterviews,
      daily,
    };
  }
}

export const recruiterDashboardService = new RecruiterDashboardService();
