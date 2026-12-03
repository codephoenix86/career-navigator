import { Router, type NextFunction, type Request, type Response } from "express";
import { isValidObjectId } from "mongoose";
import { authenticate } from "../middleware/auth.middleware.js";
import { Application } from "../models/application.model.js";
import { Job } from "../models/job.model.js";
import { getMatch, getSuggestions } from "../controllers/match.controller.js";

const router = Router();

/**
 * Students may only score themselves. Recruiters may score a student only when
 * that student applied to one of the recruiter's own internships. Mentors may
 * view any student (they review profiles). Everyone else is refused.
 */
const canViewStudentMatch = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const user = req.user!;
  const studentId = String(req.params.studentId ?? "");
  if (!isValidObjectId(studentId)) {
    res.status(400).json({ success: false, message: "Invalid student id" });
    return;
  }

  if (user.role === "student") {
    if (user.userId === studentId) return next();
  } else if (user.role === "mentor") {
    return next();
  } else if (user.role === "recruiter") {
    const jobIds = await Job.find({ recruiterId: user.userId }).distinct("_id");
    const applied = await Application.exists({ studentId, jobId: { $in: jobIds } });
    if (applied) return next();
  }
  res.status(403).json({ success: false, message: "You cannot view this student's match" });
};

router.get("/match/:studentId/:internshipId", authenticate, canViewStudentMatch, getMatch);
router.get("/suggestions/:studentId/:internshipId", authenticate, canViewStudentMatch, getSuggestions);

export default router;
