import express from "express";
import mongoose from "mongoose";
import fs from "fs";
import cookieParser from "cookie-parser";
import requestIp from "request-ip";

// Routes
import authRoutes from "./routes/auth.routes.js";
import mentorRoutes from "./routes/mentor.routes.js";
import sessionRoutes from "./routes/session.routes.js";
import studentRoutes from "./routes/student.routes.js";
import recruiterRoutes from "./routes/recruiter.routes.js";
import internshipRoutes from "./routes/internship.routes.js";
import publicStudentsRoutes from "./routes/public-students.routes.js";
import publicRecruitersRoutes from "./routes/public-recruiters.routes.js";
import publicMentorsRoutes from "./routes/public-mentors.routes.js";
import connectionRoutes from "./routes/connection.routes.js";
import matchRoutes from "./routes/match.routes.js";
import publicStatsRoutes from "./routes/public-stats.routes.js";
import { ENV } from "./config/env.js";
import { checkAIServiceHealth } from "./services/ai-client.service.js";
import { fileStorage, keyFromPublicPath } from "./services/file-storage.service.js";

const app = express();

// Local driver keeps files under ./uploads; S3 driver needs no local dir.
const uploadsDir = fileStorage.localRoot;
if (fileStorage.driver === "local") fs.mkdirSync(uploadsDir, { recursive: true });

// ── Core Middleware ───────────────────────────────────
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(requestIp.mw());

// ── CORS ─────────────────────────────────────────────
const allowedOrigins = new Set([
  process.env["CLIENT_URL"] ?? "http://localhost:8080",
  "http://localhost:8080",
  "http://localhost:8081",
  "http://localhost:5173",
]);

app.use((req, res, next) => {
  const requestOrigin = req.headers.origin;
  const isAllowedLocalhost =
    typeof requestOrigin === "string" &&
    /^http:\/\/localhost:\d+$/.test(requestOrigin);

  if (
    requestOrigin &&
    (allowedOrigins.has(requestOrigin) || isAllowedLocalhost)
  ) {
    res.header("Access-Control-Allow-Origin", requestOrigin);
  }
  res.header(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  );
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.header("Access-Control-Allow-Credentials", "true");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

// ── Uploaded files (FOUND-06) ───────────────────────
// Stored paths stay "/uploads/<folder>/<name>". With S3 the bucket is private
// and we redirect to a short-lived signed URL; locally we serve from disk.
const serveUploads = express.static(uploadsDir, { fallthrough: true });
app.use("/uploads", (req, res, next) => {
  const signedUrl = fileStorage.signedUrl;
  if (signedUrl) {
    const key = keyFromPublicPath(`/uploads${req.path}`);
    if (!key) {
      res.sendStatus(404);
      return;
    }
    signedUrl(key)
      .then((url) => {
        res.setHeader("Cache-Control", "private, max-age=300");
        res.redirect(302, url);
      })
      .catch(next);
    return;
  }
  serveUploads(req, res, (err) => {
    if (err && (err as { code?: string }).code === "ENOENT") {
      res.sendStatus(404);
      return;
    }
    next(err);
  });
});

// ── API Routes ───────────────────────────────────────
// Dev: If the browser uses 127.0.0.1 for the API but GOOGLE_REDIRECT_URI uses
// localhost, OAuth cookies are set on 127.0.0.1 while Google sends the user to
// localhost — cookies are missing on callback. Normalize to localhost.
let googleOAuthCallbackHost = "";
if (ENV.NODE_ENV !== "production") {
  try {
    googleOAuthCallbackHost = new URL(ENV.GOOGLE_REDIRECT_URI).hostname;
  } catch {
    googleOAuthCallbackHost = "";
  }
  app.use("/api/auth", (req, res, next) => {
    if (req.hostname === "127.0.0.1" && googleOAuthCallbackHost === "localhost") {
      const pathAndQuery = req.originalUrl || req.url;
      res.redirect(
        302,
        `http://localhost:${ENV.PORT}${pathAndQuery}`,
      );
      return;
    }
    next();
  });
}

app.use("/api/auth", authRoutes);
app.use("/api/mentor", mentorRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/recruiter", recruiterRoutes);
app.use("/api/internships", internshipRoutes);
app.use("/api/students", publicStudentsRoutes);
app.use("/api/recruiters", publicRecruitersRoutes);
app.use("/api/mentors", publicMentorsRoutes);
app.use("/api/connections", connectionRoutes);
app.use("/api/stats", publicStatsRoutes);
app.use("/api", matchRoutes);

// ── Health Check ─────────────────────────────────────
app.get("/health", async (_req, res) => {
  const databaseReadyState = mongoose.connection.readyState;
  const databaseStatus =
    databaseReadyState === 1
      ? "up"
      : databaseReadyState === 2
        ? "connecting"
        : databaseReadyState === 3
          ? "disconnecting"
          : "down";
  const databaseConnected = databaseReadyState === 1;
  const aiHealth = await checkAIServiceHealth();
  const status = !databaseConnected
    ? "down"
    : aiHealth.reachable
      ? "up"
      : "degraded";

  res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    status,
    services: {
      api: { status: "up" },
      database: {
        status: databaseStatus,
        name: mongoose.connection.name || "career-navigator",
      },
      ai: {
        status: aiHealth.reachable ? "up" : "down",
        required: false,
        ...(aiHealth.version ? { version: aiHealth.version } : {}),
      },
    },
  });
});

// ── 404 + Error Handlers ─────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("Unhandled error:", err);
    res.status(500).json({ success: false, message: "Internal server error" });
  },
);

export default app;
