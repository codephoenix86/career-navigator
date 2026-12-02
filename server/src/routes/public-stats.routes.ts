import { Router } from "express";
import { Job } from "../models/job.model.js";
import { User } from "../models/user.model.js";
import { Course } from "../models/course.model.js";
import { sendError, sendSuccess } from "../utils/response.utils.js";

const router = Router();

/**
 * Public platform counts for the landing page — all read live from the database.
 * (Scraped Internshala listings are counted client-side from /api/internships.)
 */
router.get("/", async (_req, res) => {
  try {
    const [students, mentors, activeJobs, publishedCourses, companies] = await Promise.all([
      User.countDocuments({ role: "student", isActive: true }),
      User.countDocuments({ role: "mentor", isActive: true }),
      Job.countDocuments({ isActive: true }),
      Course.countDocuments({ isPublished: true }),
      Job.distinct("company", { isActive: true }),
    ]);

    sendSuccess(res, 200, "OK", {
      students,
      mentors,
      activeJobs,
      publishedCourses,
      companies: companies.filter(Boolean),
    });
  } catch (error) {
    console.error("Public stats error:", error);
    sendError(res, 500, "Failed to load platform stats");
  }
});

export default router;
