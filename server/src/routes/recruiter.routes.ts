import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import {
  getDashboard,
  getMarketInsights,
  listJobs,
  getJob,
  postJob,
  patchJob,
  closeJob,
  deleteJob,
  getCandidate,
  exportApplicants,
  scheduleInterview,
  bulkPatchApplications,
  listApplicants,
  patchApplication,
  getProfile,
  patchProfile,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "../controllers/recruiter-portal.controller.js";

const router = Router();

router.use(authenticate, authorize("recruiter"));

router.get("/dashboard", getDashboard);
router.get("/market-insights", getMarketInsights);

router.get("/jobs", listJobs);
router.get("/jobs/:jobId", getJob);
router.post("/jobs", postJob);
router.patch("/jobs/:jobId", patchJob);
router.patch("/jobs/:jobId/close", closeJob);
router.delete("/jobs/:jobId", deleteJob);

router.get("/applicants/export", exportApplicants);
router.get("/applicants", listApplicants);
router.patch("/applications/bulk-status", bulkPatchApplications);
router.get("/applications/:applicationId/candidate", getCandidate);
router.post("/applications/:applicationId/schedule-interview", scheduleInterview);
router.patch("/applications/:applicationId", patchApplication);

router.get("/profile", getProfile);
router.patch("/profile", patchProfile);

router.get("/notifications", listNotifications);
router.patch("/notifications/:id/read", markNotificationRead);
router.post("/notifications/read-all", markAllNotificationsRead);

export default router;
