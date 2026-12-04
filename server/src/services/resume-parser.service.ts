import path from "node:path";
import { callAIWithFallback } from "./ai-client.service.js";
import { fileStorage, keyFromPublicPath } from "./file-storage.service.js";

export interface ExtractedSkill {
  canonical: string;
  raw_mention: string;
  confidence: number;
}

export interface EducationEntry {
  degree: string;
  institution: string;
  year: string;
  cgpa?: string | null;
}

export interface ProjectEntry {
  title: string;
  description: string;
  technologies: string[];
}

export interface ParsedResumeResult {
  raw_text: string;
  skills: ExtractedSkill[];
  education: EducationEntry[];
  projects: ProjectEntry[];
  experience_summary: string;
  links: Record<string, string>;
  confidence_score: number;
  source?: "ai" | "fallback";
  note?: string;
}

interface FastAPIResumeParseRequest {
  file_base64?: string | null;
  file_url?: string | null;
  filename: string;
}

function buildEmptyFallback(
  filename: string,
  reason: string,
): ParsedResumeResult {
  return {
    raw_text: "",
    skills: [],
    education: [],
    projects: [],
    experience_summary: "",
    links: {},
    confidence_score: 0,
    source: "fallback",
    note: `Fallback triggered for ${filename}: ${reason}`,
  };
}

/**
 * Resolve a stored resume path or URL into a FastAPI ResumeParseRequest payload.
 * - Our uploads (`/uploads/resumes/abc.pdf`) are read from file storage and base64-encoded.
 * - Other http(s) URLs are forwarded as `file_url`.
 * - Arbitrary local paths are rejected.
 */
async function buildParsePayload(
  filePathOrUrl: string,
  originalFilename?: string,
): Promise<FastAPIResumeParseRequest> {
  const trimmed = filePathOrUrl.trim();
  const isRemoteUrl = /^https?:\/\//i.test(trimmed);
  const derivedName =
    originalFilename?.trim() ||
    path.basename(trimmed.split("?")[0] ?? "") ||
    "resume.pdf";

  // Our own uploads ("/uploads/resumes/x.pdf", or an old absolute URL to it)
  // are read from storage (disk or S3) — never fetched over HTTP.
  if (keyFromPublicPath(trimmed)?.startsWith("resumes/")) {
    const fileBuffer = await fileStorage.readByPublicPath(trimmed);
    if (fileBuffer) return { file_base64: fileBuffer.toString("base64"), filename: derivedName };
  }

  if (isRemoteUrl) {
    return {
      file_url: trimmed,
      filename: derivedName,
    };
  }

  throw new Error("Unsupported resume location");
}

/**
 * Parse a resume file (from local disk or remote URL) using the FastAPI AI service.
 * Falls back gracefully to an empty structured payload if the file cannot be read
 * or the AI service is unreachable.
 */
export async function parseResumeFile(
  filePathOrUrl: string,
  originalFilename?: string,
): Promise<ParsedResumeResult> {
  const filename =
    originalFilename?.trim() ||
    path.basename(filePathOrUrl.split("?")[0] ?? "") ||
    "resume.pdf";

  let payload: FastAPIResumeParseRequest;
  try {
    payload = await buildParsePayload(filePathOrUrl, filename);
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "Unable to read resume file";
    return buildEmptyFallback(filename, reason);
  }

  const { data, source } = await callAIWithFallback<
    ParsedResumeResult,
    FastAPIResumeParseRequest
  >(
    "/ai/parse-resume",
    payload,
    () => buildEmptyFallback(filename, "AI service unavailable"),
    {
      timeoutMs: 45_000,
      context: "parseResumeFile",
    },
  );

  return {
    ...data,
    source,
  };
}
