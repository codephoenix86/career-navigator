import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { courseContentUpload } from "../config/upload.config.js";
import {
  createSessionSchema,
  updateSessionSchema,
} from "../validators/live-session.validator.js";
import {
  createMentorCourseSchema,
  updateMentorCourseSchema,
  addCourseModuleSchema,
  updateCourseModuleSchema,
  reorderCourseModulesSchema,
} from "../validators/mentor-course.validator.js";
import {
  createSession,
  getMentorSessions,
  getSessionById,
  updateSession,
  completeSession,
  deleteSession,
} from "../controllers/live-session.controller.js";
import {
  listMentorCourses,
  createMentorCourse,
  getMentorCourse,
  updateMentorCourse,
  addMentorCourseModule,
  updateMentorCourseModule,
  uploadMentorModuleContent,
  listMentorCourseStudents,
  deleteMentorCourseModule,
  reorderMentorCourseModules,
} from "../controllers/mentor-course.controller.js";
import { aiGenerateAssessmentQuestions } from "../controllers/mentor-portal.controller.js";
import { aiEndpointLimiter } from "../middleware/ai-rate-limit.middleware.js";
import {
  getMentorDashboard,
  listMentorStudents,
  sendMentorNote,
  listMentorSentNotes,
  listMentorNotifications,
  markMentorNotificationRead,
  markAllMentorNotificationsRead,
  getMentorStudentProgress,
  listAtRiskStudents,
  getSessionParticipants,
  markSessionAttendance,
  getMentorAnalytics,
  exportMentorStudentsCsv,
} from "../controllers/mentor-portal.controller.js";
import { createQuizSchema, updateQuizSchema, gradeAttemptSchema } from "../validators/quiz.validator.js";
import {
  listMentorQuizzes,
  createMentorQuiz,
  getMentorQuiz,
  updateMentorQuiz,
  deleteMentorQuiz,
  getMentorQuizResults,
  gradeMentorQuizAttempt,
} from "../controllers/quiz.controller.js";

const router = Router();

// All mentor routes require authentication + mentor role
router.use(authenticate);
router.use(authorize("mentor"));

router.get("/dashboard", getMentorDashboard);
router.get("/analytics", getMentorAnalytics);
router.get("/analytics/export", exportMentorStudentsCsv);
router.get("/students", listMentorStudents);
router.get("/students/at-risk", listAtRiskStudents);
router.get("/students/:studentId/progress", getMentorStudentProgress);
router.get("/notes", listMentorSentNotes);
router.post("/notes", sendMentorNote);
router.get("/notifications", listMentorNotifications);
router.post("/notifications/read-all", markAllMentorNotificationsRead);
router.patch("/notifications/:id/read", markMentorNotificationRead);

// quizzes (MEN-08)
router.get("/quizzes", listMentorQuizzes);
router.post("/courses/:courseId/quizzes", validate(createQuizSchema), createMentorQuiz);
router.get("/quizzes/:quizId", getMentorQuiz);
router.patch("/quizzes/:quizId", validate(updateQuizSchema), updateMentorQuiz);
router.delete("/quizzes/:quizId", deleteMentorQuiz);
router.get("/quizzes/:quizId/results", getMentorQuizResults);
router.patch("/quiz-attempts/:attemptId/grade", validate(gradeAttemptSchema), gradeMentorQuizAttempt);

// course routes (specific paths before generic :courseId)
router.get("/courses", listMentorCourses);
router.post("/courses", validate(createMentorCourseSchema), createMentorCourse);
router.get("/courses/:courseId/students", listMentorCourseStudents);
router.get("/courses/:courseId", getMentorCourse);
router.patch(
  "/courses/:courseId",
  validate(updateMentorCourseSchema),
  updateMentorCourse,
);
router.post(
  "/courses/:courseId/modules",
  validate(addCourseModuleSchema),
  addMentorCourseModule,
);
router.patch(
  "/courses/:courseId/modules/reorder",
  validate(reorderCourseModulesSchema),
  reorderMentorCourseModules,
);
router.delete("/courses/:courseId/modules/:moduleId", deleteMentorCourseModule);
router.patch(
  "/courses/:courseId/modules/:moduleId",
  validate(updateCourseModuleSchema),
  updateMentorCourseModule,
);
router.post(
  "/courses/:courseId/modules/:moduleId/content",
  courseContentUpload.single("file"),
  uploadMentorModuleContent,
);

// session routes
router.post("/sessions", validate(createSessionSchema), createSession);
router.get("/sessions", getMentorSessions);
router.get("/sessions/:id/participants", getSessionParticipants);
router.post("/sessions/:id/attendance", markSessionAttendance);
router.get("/sessions/:id", getSessionById);
router.put("/sessions/:id", validate(updateSessionSchema), updateSession);
router.patch("/sessions/:id/complete", completeSession);
router.delete("/sessions/:id", deleteSession);

router.post(
  "/assessments/ai-generate",
  aiEndpointLimiter,
  aiGenerateAssessmentQuestions,
);

export default router;
