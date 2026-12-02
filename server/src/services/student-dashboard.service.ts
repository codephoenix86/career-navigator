import { Types } from "mongoose";
import { Application } from "../models/application.model.js";
import { Job } from "../models/job.model.js";
import { User } from "../models/user.model.js";
import { computeMatchScore } from "../utils/match-score.utils.js";

class StudentDashboardService {
  async getDashboard(studentId: string) {
    const sid = new Types.ObjectId(studentId);

    const [user, applications] = await Promise.all([
      User.findById(studentId).select("profileViews studentSkills").lean(),
      Application.find({ studentId: sid }).select("jobId status").lean(),
    ]);

    const studentSkills = user?.studentSkills ?? [];

    // Average fit across the jobs applied to, computed from the student's *current*
    // skills so it improves as they add skills. null when there is nothing to average.
    const jobs = await Job.find({
      _id: { $in: applications.map((a) => a.jobId) },
    })
      .select("skills")
      .lean();
    const scores = jobs
      .filter((job) => (job.skills ?? []).length > 0)
      .map((job) => computeMatchScore(studentSkills, job.skills));
    const avgMatch =
      scores.length > 0
        ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length)
        : null;

    return {
      student: {
        applicationsSubmitted: applications.length,
        interviewsScheduled: applications.filter((a) => a.status === "Interview").length,
        profileViews: user?.profileViews ?? 0,
        matchScore: avgMatch,
      },
    };
  }
}

export const studentDashboardService = new StudentDashboardService();
