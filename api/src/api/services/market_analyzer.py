from collections import Counter

from api.models.constants import normalize_skill_name
from api.models.schemas import (
    MarketSkillsRequest,
    MarketSkillsResponse,
    MarketSkillTrend,
)


def analyze_market_skills(payload: MarketSkillsRequest) -> MarketSkillsResponse:
    """Compute top in-demand skills and frequency trends from a job corpus."""
    jobs = payload.jobs
    if payload.domain and payload.domain.strip().lower() != "all":
        target_domain = payload.domain.strip().lower()
        jobs = [j for j in jobs if j.domain.strip().lower() == target_domain]

    total_jobs = len(jobs)
    if total_jobs == 0:
        return MarketSkillsResponse(top_skills=[])

    counts: Counter[str] = Counter()
    canonical_names: dict[str, str] = {}
    per_job_skills: list[set[str]] = []

    for job in jobs:
        job_skill_keys: set[str] = set()
        for raw in job.skills:
            canonical = normalize_skill_name(raw)
            if not canonical:
                continue
            key = canonical.lower()
            canonical_names.setdefault(key, canonical)
            job_skill_keys.add(key)
        per_job_skills.append(job_skill_keys)
        counts.update(job_skill_keys)

    # Estimate trend by comparing earlier half vs recent half when corpus has >= 4 jobs
    mid = total_jobs // 2
    use_split_trend = total_jobs >= 4
    early_counts: Counter[str] = Counter()
    recent_counts: Counter[str] = Counter()
    if use_split_trend:
        for skill_set in per_job_skills[:mid]:
            early_counts.update(skill_set)
        for skill_set in per_job_skills[mid:]:
            recent_counts.update(skill_set)

    trends: list[MarketSkillTrend] = []
    for key, count in counts.items():
        demand_score = round(min(1.0, count / total_jobs), 4)
        if use_split_trend:
            early_rate = early_counts[key] / max(mid, 1)
            recent_rate = recent_counts[key] / max(total_jobs - mid, 1)
            delta = recent_rate - early_rate
            if delta >= 0.1:
                trend = "up"
            elif delta <= -0.1:
                trend = "down"
            else:
                trend = "stable"
        else:
            trend = "up" if demand_score >= 0.5 else "stable"

        trends.append(
            MarketSkillTrend(
                skill=canonical_names[key],
                demand_score=demand_score,
                job_count=count,
                trend=trend,
            )
        )

    trends.sort(key=lambda item: (-item.job_count, item.skill))
    return MarketSkillsResponse(top_skills=trends[: payload.limit])
