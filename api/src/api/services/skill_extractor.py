import re

from langchain_core.prompts import ChatPromptTemplate
from pydantic import BaseModel, Field

from api.models.constants import (
    SKILL_ALIASES,
    extract_profile_links,
    normalize_skill_name,
)
from api.models.schemas import (
    EducationEntry,
    ExtractedSkill,
    ProjectEntry,
    ResumeParseResponse,
)
from api.services.llm_client import get_structured_llm


class _LLMResumeOutput(BaseModel):
    skills: list[ExtractedSkill] = Field(default_factory=list)
    education: list[EducationEntry] = Field(default_factory=list)
    projects: list[ProjectEntry] = Field(default_factory=list)
    experience_summary: str = Field(
        default="",
        description="2-3 sentence summary of candidate experience and technical focus.",
    )
    links: dict[str, str] = Field(
        default_factory=dict,
        description="Extracted profile links such as github, linkedin, portfolio.",
    )
    confidence_score: float = Field(default=0.85, ge=0.0, le=1.0)


class _LLMSkillsOnlyOutput(BaseModel):
    skills: list[ExtractedSkill] = Field(default_factory=list)


RESUME_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You are a precise technical resume parser. Extract structured skills, "
            "education, projects, experience summary, and profile URLs from the "
            "provided resume text. Only include skills explicitly evidenced in the "
            "text. Normalize technology names cleanly (e.g., 'React.js' -> 'React').",
        ),
        ("human", "Resume Text:\n\n{resume_text}"),
    ]
)

SKILLS_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "Extract all technical skills, programming languages, frameworks, "
            "databases, tools, and CS concepts explicitly mentioned in the text.",
        ),
        ("human", "Text:\n\n{text}"),
    ]
)


def _deduplicate_and_normalize_skills(
    skills: list[ExtractedSkill],
) -> list[ExtractedSkill]:
    seen: dict[str, ExtractedSkill] = {}
    for item in skills:
        canonical = normalize_skill_name(item.canonical or item.raw_mention)
        if not canonical:
            continue
        key = canonical.lower()
        normalized_item = ExtractedSkill(
            canonical=canonical,
            raw_mention=item.raw_mention or canonical,
            confidence=item.confidence,
        )
        if key not in seen or normalized_item.confidence > seen[key].confidence:
            seen[key] = normalized_item
    return list(seen.values())


def fallback_extract_skills(text: str) -> list[ExtractedSkill]:
    """Deterministic regex word-boundary scan against known skill aliases."""
    found: dict[str, ExtractedSkill] = {}
    sorted_aliases = sorted(
        SKILL_ALIASES.items(), key=lambda x: len(x[0]), reverse=True
    )
    for alias, canonical in sorted_aliases:
        pattern = rf"(?<![A-Za-z0-9_.]){re.escape(alias)}(?![A-Za-z0-9_])"
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if match and canonical.lower() not in found:
            found[canonical.lower()] = ExtractedSkill(
                canonical=canonical,
                raw_mention=match.group(0),
                confidence=0.8,
            )
    return list(found.values())


async def parse_resume_with_llm(raw_text: str) -> ResumeParseResponse:
    """Parse raw resume text via LangChain + Gemini structured output."""
    regex_links = extract_profile_links(raw_text)
    truncated_text = raw_text[:18_000]

    try:
        structured_llm = get_structured_llm(_LLMResumeOutput, temperature=0.1)
        chain = RESUME_PROMPT | structured_llm
        parsed: _LLMResumeOutput = await chain.ainvoke({"resume_text": truncated_text})

        normalized_skills = _deduplicate_and_normalize_skills(parsed.skills)
        for proj in parsed.projects:
            proj.technologies = [
                normalize_skill_name(tech) for tech in proj.technologies if tech.strip()
            ]

        merged_links = {**parsed.links, **regex_links}

        return ResumeParseResponse(
            raw_text=raw_text,
            skills=normalized_skills,
            education=parsed.education,
            projects=parsed.projects,
            experience_summary=parsed.experience_summary,
            links=merged_links,
            confidence_score=parsed.confidence_score,
        )
    except Exception:
        # Deterministic fallback if GOOGLE_API_KEY is unset or Gemini fails
        fallback_skills = fallback_extract_skills(raw_text)
        return ResumeParseResponse(
            raw_text=raw_text,
            skills=fallback_skills,
            education=[],
            projects=[],
            experience_summary="",
            links=regex_links,
            confidence_score=0.55 if fallback_skills else 0.1,
        )


async def extract_skills_from_text(text: str) -> list[ExtractedSkill]:
    """Extract normalized technical skills from arbitrary text."""
    try:
        structured_llm = get_structured_llm(_LLMSkillsOnlyOutput, temperature=0.1)
        chain = SKILLS_PROMPT | structured_llm
        result: _LLMSkillsOnlyOutput = await chain.ainvoke({"text": text[:10_000]})
        return _deduplicate_and_normalize_skills(result.skills)
    except Exception:
        return fallback_extract_skills(text)
