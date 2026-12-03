import { z } from "zod";

const lifecycleFields = {
  status: z.enum(["draft", "active", "closed"]).optional(),
  applicationDeadline: z
    .union([z.string().datetime({ offset: true }), z.string().date()])
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v === null ? null : new Date(v))),
  openingsCount: z.coerce.number().int().min(1).max(1000).optional(),
  eligibility: z
    .object({
      minCgpa: z.number().min(0).max(10).nullable().optional(),
      allowedBranches: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
    })
    .optional(),
};

export const createRecruiterJobSchema = z.object({
  title: z.string().trim().min(1).max(200),
  company: z.string().trim().min(1).max(120),
  location: z.string().trim().min(1).max(120),
  type: z.enum(["remote", "onsite", "hybrid"]),
  duration: z.string().trim().min(1).max(64),
  stipend: z.string().trim().min(1).max(64),
  skills: z
    .union([
      z.array(z.string().trim().min(1)),
      z.string().transform((s) =>
        s
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      ),
    ])
    .pipe(z.array(z.string()).min(1).max(50)),
  description: z.string().trim().min(1).max(8000),
  requirements: z.array(z.string().trim().min(1)).max(50).optional(),
  ...lifecycleFields,
});

export const updateRecruiterJobSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    company: z.string().trim().min(1).max(120).optional(),
    location: z.string().trim().min(1).max(120).optional(),
    type: z.enum(["remote", "onsite", "hybrid"]).optional(),
    duration: z.string().trim().min(1).max(64).optional(),
    stipend: z.string().trim().min(1).max(64).optional(),
    skills: z.array(z.string().trim().min(1)).min(1).max(50).optional(),
    description: z.string().trim().min(1).max(8000).optional(),
    requirements: z.array(z.string().trim().min(1)).max(50).optional(),
    isActive: z.boolean().optional(),
    ...lifecycleFields,
  })
  .strict();

export const patchRecruiterApplicationSchema = z.object({
  status: z.enum([
    "Pending",
    "Shortlisted",
    "Interview",
    "Accepted",
    "Rejected",
  ]),
});

export const recruiterProfilePatchSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  companyName: z.string().trim().max(120).optional(),
  companyEmail: z.string().email().max(120).optional().nullable(),
});

export const listJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
  status: z.enum(["all", "draft", "active", "closed", "expired", "archived"]).optional().default("all"),
});

export const applicantsQuerySchema = z.object({
  status: z.string().optional(),
  jobId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  q: z.string().trim().max(100).optional(),
  minScore: z.coerce.number().min(0).max(100).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(15),
});

export const scheduleInterviewSchema = z.object({
  scheduledAt: z.string().datetime({ offset: true }).transform((v) => new Date(v)),
  durationMinutes: z.coerce.number().int().min(10).max(240),
  meetingType: z.enum(["google_meet", "zoom", "teams", "in_person", "phone"]),
  meetingUrl: z.string().trim().url().max(1000).nullable().optional(),
  location: z.string().trim().max(300).nullable().optional(),
  notesToCandidate: z.string().trim().max(1000).nullable().optional(),
});

export const bulkApplicationStatusSchema = z.object({
  applicationIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(100),
  status: z.enum(["Pending", "Shortlisted", "Interview", "Accepted", "Rejected"]),
});
