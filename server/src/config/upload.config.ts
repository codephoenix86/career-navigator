import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import multer from "multer";
import type { Request } from "express";

/**
 * Uploads land in a temp dir first; controllers then hand them to
 * fileStorage (local disk or S3). Streaming from disk keeps large course
 * videos out of memory on small servers.
 */
const tempDir = path.join(os.tmpdir(), "career-navigator-uploads");
fs.mkdirSync(tempDir, { recursive: true });
const uploadDir = tempDir;
/** Unguessable file name: owner, time and random suffix. */
const uniqueName = (req: Request, ext: string) =>
  `${req.user?.userId ?? "anon"}-${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`;
const avatarDir = tempDir;
const courseContentDir = tempDir;

const storage = multer.diskStorage({
  destination: (_req: Request, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req: Request, file, cb) => {
    const ext = path.extname(file.originalname) || ".pdf";
    cb(null, uniqueName(req, ext));
  },
});

export const resumeUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error("Only PDF or Word documents are allowed"));
  },
});

const avatarStorage = multer.diskStorage({
  destination: (_req: Request, _file, cb) => {
    cb(null, avatarDir);
  },
  filename: (req: Request, file, cb) => {
    const extFromMime =
      file.mimetype === "image/png"
        ? ".png"
        : file.mimetype === "image/webp"
          ? ".webp"
          : ".jpg";
    cb(null, uniqueName(req, extFromMime));
  },
});

export const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error("Only JPG, PNG, or WEBP images are allowed"));
  },
});

const courseContentStorage = multer.diskStorage({
  destination: (_req: Request, _file, cb) => {
    cb(null, courseContentDir);
  },
  filename: (req: Request, file, cb) => {
    const ext = path.extname(file.originalname) || ".bin";
    cb(null, uniqueName(req, ext));
  },
});

export const courseContentUpload = multer({
  storage: courseContentStorage,
  limits: { fileSize: 80 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "video/mp4",
      "video/webm",
      "application/octet-stream",
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error("Only PDF, MP4, or WEBM video files are allowed"));
  },
});
