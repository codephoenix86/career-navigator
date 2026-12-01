import { Job } from "../models/job.model.js";
import { callAIWithFallback } from "./ai-client.service.js";

interface PythonMarketSkillsRequest {
  jobs: Array<{
    job_id: string;
    title: string;
    domain: string;
    skills: string[];
  }>;
  domain?: string;
  limit: number;
}

interface PythonMarketSkillsResponse {
  top_skills: Array<{
    skill: string;
    demand_score: number;
    job_count: number;
    trend: "up" | "stable" | "down";
  }>;
}

export interface MarketSkillInsight {
  skill: string;
  demandScore: number;
  jobCount: number;
  trend: "up" | "stable" | "down";
  inRecruiterJobs: boolean;
  recruiterJobCount: number;
}

export interface RecruiterMarketInsightsResult {
  topSkills: MarketSkillInsight[];
  recruiterSkills: string[];
  alignmentScore: number;
  totalActiveJobsAnalyzed: number;
  recruiterActiveJobsCount: number;
  source: "ai" | "fallback";
}

function computeDeterministicMarketSkills(
  payload: PythonMarketSkillsRequest,
): PythonMarketSkillsResponse {
  const totalJobs = payload.jobs.length;
  if (totalJobs === 0) {
    return { top_skills: [] };
  }

  const counts = new Map<string, { label: string; count: number }>();
  for (const job of payload.jobs) {
    const seenInJob = new Set<string>();
    for (const raw of job.skills) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seenInJob.has(key)) continue;
      seenInJob.add(key);

      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { label: trimmed, count: 1 });
      }
    }
  }

  const topSkills = Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, payload.limit)
    .map((entry) => {
      const demandScore = Number(Math.min(1, entry.count / totalJobs).toFixed(4));
      return {
        skill: entry.label,
        demand_score: demandScore,
        job_count: entry.count,
        trend: demandScore >= 0.5 ? ("up" as const) : ("stable" as const),
      };
    });

  return { top_skills: topSkills };
}

class RecruiterMarketInsightsService {
  async getMarketInsights(
    recruiterId: string,
  ): Promise<RecruiterMarketInsightsResult> {
    const activeJobs = await Job.find({ isActive: true })
      .sort({ createdAt: 1 })
      .limit(200)
      .select("_id title recruiterId skills")
      .lean();

    const recruiterJobs = activeJobs.filter(
      (job) => job.recruiterId?.toString() === recruiterId,
    );

    const recruiterSkillCounts = new Map<
      string,
      { label: string; count: number }
    >();
    for (const job of recruiterJobs) {
      const seenInJob = new Set<string>();
      for (const raw of job.skills ?? []) {
        const trimmed = raw.trim();
        if (!trimmed) continue;
        const key = trimmed.toLowerCase();
        if (seenInJob.has(key)) continue;
        seenInJob.add(key);

        const existing = recruiterSkillCounts.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          recruiterSkillCounts.set(key, { label: trimmed, count: 1 });
        }
      }
    }

    const aiPayload: PythonMarketSkillsRequest = {
      jobs: activeJobs.map((job) => ({
        job_id: job._id.toString(),
        title: job.title,
        domain: "general",
        skills: job.skills ?? [],
      })),
      limit: 10,
    };

    const { data, source } = await callAIWithFallback<
      PythonMarketSkillsResponse,
      PythonMarketSkillsRequest
    >(
      "/ai/market-skills",
      aiPayload,
      () => computeDeterministicMarketSkills(aiPayload),
      { context: "recruiter-market-insights" },
    );

    const topSkills: MarketSkillInsight[] = data.top_skills.map((item) => {
      const match = recruiterSkillCounts.get(item.skill.toLowerCase());
      return {
        skill: item.skill,
        demandScore: item.demand_score,
        jobCount: item.job_count,
        trend: item.trend,
        inRecruiterJobs: Boolean(match),
        recruiterJobCount: match?.count ?? 0,
      };
    });

    const alignedCount = topSkills.filter((s) => s.inRecruiterJobs).length;
    const alignmentScore =
      topSkills.length > 0
        ? Math.round((alignedCount / topSkills.length) * 100)
        : 0;

    return {
      topSkills,
      recruiterSkills: Array.from(recruiterSkillCounts.values()).map(
        (s) => s.label,
      ),
      alignmentScore,
      totalActiveJobsAnalyzed: activeJobs.length,
      recruiterActiveJobsCount: recruiterJobs.length,
      source,
    };
  }
}

export const recruiterMarketInsightsService =
  new RecruiterMarketInsightsService();
