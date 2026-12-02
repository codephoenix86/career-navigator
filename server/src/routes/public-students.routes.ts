import { Router } from "express";
import { optionalAuthenticate } from "../middleware/auth.middleware.js";
import {
  getPublicStudent,
  listPublicStudents,
} from "../controllers/public-students.controller.js";

const router = Router();

// Public: list non-sensitive student profile cards
router.get("/", listPublicStudents);

// Public: fetch one non-sensitive student profile
router.get("/:studentId", optionalAuthenticate, getPublicStudent);

export default router;

