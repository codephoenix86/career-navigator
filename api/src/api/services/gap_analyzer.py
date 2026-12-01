from api.models.constants import normalize_skill_name
from api.models.schemas import MissingSkillItem, SkillGapRequest, SkillGapResponse

_SEVERITY_RANK = {"critical": 0, "important": 1, "optional": 2}


def _dedupe_canonical(skills: list[str]) -> list[str]:
    seen: dict[str, str] = {}
    for raw in skills:
        canonical = normalize_skill_name(raw)
        if not canonical:
            continue
        key = canonical.lower()
        if key not in seen:
            seen[key] = canonical
    return list(seen.values())


def _build_market_weights(market_skills: list[str]) -> dict[str, float]:
    total = len(market_skills)
    if total == 0:
        return {}
    weights: dict[str, float] = {}
    for idx, skill in enumerate(market_skills):
        # Linearly decay from 1.0 (most in-demand) to 0.5 (tail of market list)
        score = 1.0 - (0.5 * idx / max(total - 1, 1)) if total > 1 else 1.0
        weights[skill.lower()] = round(score, 2)
    return weights


def analyze_skill_gap(payload: SkillGapRequest) -> SkillGapResponse:
    """Compare student skills against target job requirements and market demand."""
    student_skills = _dedupe_canonical(payload.student_skills)
    target_skills = _dedupe_canonical(payload.target_job_skills)
    market_skills = _dedupe_canonical(payload.market_top_skills)

    student_set = {s.lower() for s in student_skills}
    market_weights = _build_market_weights(market_skills)

    matched_skills: list[str] = []
    missing_items: list[MissingSkillItem] = []

    if target_skills:
        target_set = {s.lower() for s in target_skills}
        for skill in target_skills:
            key = skill.lower()
            if key in student_set:
                matched_skills.append(skill)
            else:
                demand = market_weights.get(key, 0.5)
                severity = (
                    "critical" if (not market_weights or demand >= 0.7) else "important"
                )
                missing_items.append(
                    MissingSkillItem(
                        skill=skill,
                        severity=severity,
                        market_demand_score=demand,
                    )
                )

        # Surface up to 5 high-demand market skills absent from both student
        # & target job as optional
        optional_added = 0
        for skill in market_skills:
            key = skill.lower()
            if key not in student_set and key not in target_set:
                missing_items.append(
                    MissingSkillItem(
                        skill=skill,
                        severity="optional",
                        market_demand_score=market_weights[key],
                    )
                )
                optional_added += 1
                if optional_added >= 5:
                    break

        missing_target_count = len(target_skills) - len(matched_skills)
        gap_score = round((missing_target_count / len(target_skills)) * 100)
    elif market_skills:
        total_market = len(market_skills)
        for idx, skill in enumerate(market_skills):
            key = skill.lower()
            if key in student_set:
                matched_skills.append(skill)
            else:
                ratio = idx / total_market
                if ratio < 0.34:
                    severity = "critical"
                elif ratio < 0.67:
                    severity = "important"
                else:
                    severity = "optional"
                missing_items.append(
                    MissingSkillItem(
                        skill=skill,
                        severity=severity,
                        market_demand_score=market_weights[key],
                    )
                )

        missing_count = total_market - len(matched_skills)
        gap_score = round((missing_count / total_market) * 100)
    else:
        gap_score = 0

    missing_items.sort(
        key=lambda item: (
            _SEVERITY_RANK[item.severity],
            -item.market_demand_score,
            item.skill,
        )
    )

    return SkillGapResponse(
        matched_skills=matched_skills,
        missing_skills=missing_items,
        gap_score=gap_score,
    )
