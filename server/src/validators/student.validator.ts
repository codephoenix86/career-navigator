import { z } from "zod";

export const jobListQuerySchema = z.object({
  keyword: z.string().optional(),
  location: z.string().optional(),
  skills: z
    .string()
    .optional()
    .transform((s) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : undefined)),
  sort: z.enum(["newest", "match"]).optional().default("newest"),
});

export const updateStudentProfileSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  phone: z.string().trim().max(20).optional().nullable(),
  avatar: z.string().trim().url().max(1000).optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable(),
  college: z.string().trim().max(200).optional().nullable(),
  branch: z.string().trim().max(120).optional().nullable(),
  location: z.string().trim().max(120).optional().nullable(),
  cgpa: z.string().trim().max(10).optional().nullable(),
  semester: z.string().trim().max(50).optional().nullable(),
  experienceSummary: z.string().trim().max(2000).optional().nullable(),
  studentSkills: z.array(z.string().trim().min(1)).max(50).optional(),
  studentProjects: z.array(z.string().trim().min(1)).max(20).optional(),
  achievements: z.array(z.string().trim().min(1)).max(30).optional(),
  targetJobRole: z.string().trim().max(200).optional().nullable(),
  targetSalary: z.number().min(0).optional().nullable(),
  targetCompanies: z.array(z.string().trim().min(1)).max(50).optional(),
  codingProfiles: z
    .object({
      leetcode: z.string().trim().max(1000).optional().nullable(),
      codechef: z.string().trim().max(1000).optional().nullable(),
      codeforces: z.string().trim().max(1000).optional().nullable(),
      github: z.string().trim().max(1000).optional().nullable(),
      linkedin: z.string().trim().max(1000).optional().nullable(),
      portfolio: z.string().trim().max(1000).optional().nullable(),
    })
    .optional(),
});

export const parseResumeBodySchema = z.object({
  fileUrl: z.string().url(),
});

/** Body for POST /jobs/:jobId/save. The snapshot is required for scraped listings. */
export const saveJobBodySchema = z.object({
  snapshot: z
    .object({
      title: z.string().trim().min(1).max(300),
      company: z.string().trim().min(1).max(300),
      location: z.string().trim().max(300).default(""),
      type: z.string().trim().max(50).default(""),
      duration: z.string().trim().max(100).default(""),
      stipend: z.string().trim().max(100).default(""),
      skills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
      postedDate: z.string().trim().max(100).default(""),
      applyUrl: z.string().trim().url().max(1000).nullable().default(null),
      description: z.string().trim().max(2000).nullable().default(null),
    })
    .optional(),
});

export const withdrawApplicationBodySchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const catalogCourseListQuerySchema = z.object({
  keyword: z.string().optional(),
  category: z.string().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const startAssessmentBodySchema = z.object({
  topic: z.string().trim().min(1).max(40),
  count: z.coerce.number().int().min(1).max(50).optional(),
  durationMinutes: z.coerce.number().int().min(1).max(180).optional(),
});

export const submitAssessmentBodySchema = z.object({
  answers: z.array(z.number().int().min(0).max(10).nullable()).max(50),
});

export const requestAssessmentBodySchema = z.object({
  skill: z.string().trim().min(1).max(60),
});
