import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import { resumeUpload } from "../config/upload.config.js";
import {
  getDashboard,
  getSkillGap,
  listJobs,
  listRecommended,
  getJob,
  getMatchScore,
  applyToJob,
  listSavedJobs,
  saveJob,
  unsaveJob,
  listApplications,
  withdrawApplication,
  getStudentProfile,
  patchStudentProfile,
  postResumeUpload,
  postParseResume,
  listAssessmentTopics,
  startAssessment,
  submitAssessment,
  listAssessmentHistory,
  requestAssessment,
  getRoadmap,
  patchRoadmapTask,
  getCourses,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getRecommendations,
} from "../controllers/student-portal.controller.js";
import {
  listCatalogCourses,
  getCatalogCourse,
  enrollCatalogCourse,
  unenrollCatalogCourse,
  listMyEnrollments,
  setModuleCompletion,
} from "../controllers/student-course.controller.js";
import {
  startInterview,
  respondInterview,
  evaluateInterview,
  getInterviewHistory,
} from "../controllers/student-interview.controller.js";
import { aiEndpointLimiter } from "../middleware/ai-rate-limit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { submitAttemptSchema } from "../validators/quiz.validator.js";
import {
  listStudentCourseQuizzes,
  getStudentQuiz,
  submitStudentQuizAttempt,
} from "../controllers/quiz.controller.js";

const router = Router();

router.use(authenticate, authorize("student"));

router.get("/enrollments", listMyEnrollments);
router.get("/catalog/courses", listCatalogCourses);
router.get("/catalog/courses/:courseId", getCatalogCourse);
router.get("/catalog/courses/:courseId/quizzes", listStudentCourseQuizzes);
router.get("/quizzes/:quizId", getStudentQuiz);
router.post("/quizzes/:quizId/attempts", validate(submitAttemptSchema), submitStudentQuizAttempt);
router.post("/catalog/courses/:courseId/enroll", enrollCatalogCourse);
router.delete("/catalog/courses/:courseId/enroll", unenrollCatalogCourse);
router.post("/catalog/courses/:courseId/modules/:moduleId/complete", setModuleCompletion);
router.delete("/catalog/courses/:courseId/modules/:moduleId/complete", setModuleCompletion);

router.get("/dashboard", getDashboard);
router.get("/skill-gap", getSkillGap);

router.get("/jobs/recommended", listRecommended);
router.get("/jobs/saved", listSavedJobs);
router.post("/jobs/:jobId/save", saveJob);
router.delete("/jobs/:jobId/save", unsaveJob);
router.get("/recommendations", aiEndpointLimiter, getRecommendations);
router.get("/jobs", listJobs);
router.get("/jobs/:jobId/match-score", getMatchScore);
router.get("/jobs/:jobId", getJob);
router.post("/jobs/:jobId/apply", applyToJob);

router.get("/applications", listApplications);
router.post("/applications/:applicationId/withdraw", withdrawApplication);

router.get("/profile", getStudentProfile);
router.patch("/profile", patchStudentProfile);
router.post("/resume", resumeUpload.single("resume"), postResumeUpload);
router.post("/resume/parse", postParseResume);

router.get("/assessments/topics", listAssessmentTopics);
router.get("/assessments/history", listAssessmentHistory);
router.post("/assessments/requests", requestAssessment);
router.post("/assessments", startAssessment);
router.post("/assessments/:attemptId/submit", submitAssessment);
router.get("/content/roadmap", getRoadmap);
router.patch("/content/roadmap/tasks/:taskId", patchRoadmapTask);
router.get("/content/courses", getCourses);

router.post("/interview/start", startInterview);
router.post("/interview/respond", respondInterview);
router.post("/interview/evaluate", evaluateInterview);
router.get("/interview/history", getInterviewHistory);

router.get("/notifications", listNotifications);
router.patch("/notifications/:id/read", markNotificationRead);
router.post("/notifications/read-all", markAllNotificationsRead);

export default router;
