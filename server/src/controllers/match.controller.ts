import type { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { User } from "../models/user.model.js";
import { Job } from "../models/job.model.js";
import {
  calculateMatch,
  findMissingSkills,
  suggestCourses,
  type MatchResult,
  type SuggestionsResult
} from "../services/match.service.js";

type MatchInputs =
  | { ok: true; studentSkills: string[]; requiredSkills: string[] }
  | { ok: false; status: number; message: string };

/** Max skills accepted via the `skills` query param (scraped listings carry ≤ 8). */
const MAX_QUERY_SKILLS = 30;

/** Parse `?skills=React,Node.js` (comma-separated) into a clean list. */
const parseSkillsQuery = (raw: unknown): string[] | null => {
  if (typeof raw !== "string") return null;
  const skills = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.length <= 60)
    .slice(0, MAX_QUERY_SKILLS);
  return skills.length > 0 ? skills : null;
};

/**
 * Resolve student skills and the internship's required skills.
 *
 * Internships come from two places: recruiter jobs stored in MongoDB (ObjectId ids)
 * and live-scraped listings (slug ids like "web-development-acme") that never touch
 * the database. For scraped listings the caller passes the listing's skills via
 * `?skills=`, so we score them in memory instead of querying Mongo with a non-ObjectId
 * (which used to throw a CastError → 500).
 */
const resolveMatchInputs = async (req: Request): Promise<MatchInputs> => {
  const studentId = String(req.params.studentId ?? "");
  const internshipId = String(req.params.internshipId ?? "");

  if (!isValidObjectId(studentId)) {
    return { ok: false, status: 400, message: "Invalid student id" };
  }

  const student = await User.findById(studentId).select("role studentSkills").lean();
  if (!student || student.role !== "student") {
    return { ok: false, status: 404, message: "Student not found" };
  }
  const studentSkills = student.studentSkills ?? [];

  if (isValidObjectId(internshipId)) {
    const internship = await Job.findById(internshipId).select("skills").lean();
    if (internship) {
      return { ok: true, studentSkills, requiredSkills: internship.skills ?? [] };
    }
  }

  const querySkills = parseSkillsQuery(req.query.skills);
  if (querySkills) {
    return { ok: true, studentSkills, requiredSkills: querySkills };
  }

  return { ok: false, status: 404, message: "Internship not found" };
};

/**
 * Get match score and skills for a student and internship
 */
export const getMatch = async (req: Request, res: Response): Promise<void> => {
  try {
    const inputs = await resolveMatchInputs(req);
    if (!inputs.ok) {
      res.status(inputs.status).json({ success: false, message: inputs.message });
      return;
    }

    const result: MatchResult = calculateMatch(inputs.studentSkills, inputs.requiredSkills);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error("Error in getMatch:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

/**
 * Get missing skills and course suggestions for a student and internship
 */
export const getSuggestions = async (req: Request, res: Response): Promise<void> => {
  try {
    const inputs = await resolveMatchInputs(req);
    if (!inputs.ok) {
      res.status(inputs.status).json({ success: false, message: inputs.message });
      return;
    }

    const missingSkills = findMissingSkills(inputs.studentSkills, inputs.requiredSkills);
    const recommendedCourses = await suggestCourses(missingSkills);

    const result: SuggestionsResult = {
      missingSkills,
      recommendedCourses
    };

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error("Error in getSuggestions:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};
