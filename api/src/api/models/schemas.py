from typing import Literal

from pydantic import BaseModel, Field


# --- 1. Resume Parsing & Skill Extraction ---
class ExtractedSkill(BaseModel):
    canonical: str = Field(..., description="Normalized canonical skill name")
    raw_mention: str = Field(..., description="Original skill text found in resume")
    confidence: float = Field(default=0.9, ge=0.0, le=1.0)


class EducationEntry(BaseModel):
    degree: str = ""
    institution: str = ""
    year: str = ""
    cgpa: str | None = None


class ProjectEntry(BaseModel):
    title: str
    description: str = ""
    technologies: list[str] = Field(default_factory=list)


class ResumeParseRequest(BaseModel):
    file_base64: str | None = None
    file_url: str | None = None
    filename: str


class ResumeParseResponse(BaseModel):
    raw_text: str = ""
    skills: list[ExtractedSkill] = Field(default_factory=list)
    education: list[EducationEntry] = Field(default_factory=list)
    projects: list[ProjectEntry] = Field(default_factory=list)
    experience_summary: str = ""
    links: dict[str, str] = Field(default_factory=dict)
    confidence_score: float = Field(default=0.0, ge=0.0, le=1.0)


class SkillExtractRequest(BaseModel):
    text: str = Field(..., min_length=1)


class SkillExtractResponse(BaseModel):
    skills: list[ExtractedSkill] = Field(default_factory=list)


# --- 2. Skill-Gap & Market Demand Analysis ---
class SkillGapRequest(BaseModel):
    student_skills: list[str] = Field(default_factory=list)
    target_job_skills: list[str] = Field(default_factory=list)
    market_top_skills: list[str] = Field(default_factory=list)


class MissingSkillItem(BaseModel):
    skill: str
    severity: Literal["critical", "important", "optional"]
    market_demand_score: float = Field(default=0.5, ge=0.0, le=1.0)


class SkillGapResponse(BaseModel):
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[MissingSkillItem] = Field(default_factory=list)
    gap_score: int = Field(..., ge=0, le=100)


class JobCorpusItem(BaseModel):
    job_id: str
    title: str
    domain: str = "general"
    skills: list[str] = Field(default_factory=list)


class MarketSkillsRequest(BaseModel):
    jobs: list[JobCorpusItem] = Field(default_factory=list)
    domain: str | None = None
    limit: int = Field(default=10, ge=1, le=50)


class MarketSkillTrend(BaseModel):
    skill: str
    demand_score: float = Field(..., ge=0.0, le=1.0)
    job_count: int
    trend: Literal["up", "stable", "down"] = "stable"


class MarketSkillsResponse(BaseModel):
    top_skills: list[MarketSkillTrend] = Field(default_factory=list)


# --- 3. Semantic Candidate-Job Matching ---
class CandidateMatchRequest(BaseModel):
    job_id: str | None = Field(
        default=None,
        description=(
            "Optional MongoDB job ID to look up in ChromaDB before inline fallback."
        ),
    )
    job_title: str = Field(default="")
    job_description: str = Field(default="")
    required_skills: list[str] = Field(default_factory=list)
    candidate_skills: list[str] = Field(default_factory=list)
    candidate_projects: list[str] = Field(default_factory=list)
    experience_summary: str = Field(default="")
    education_summary: str = Field(default="")


class CandidateMatchResponse(BaseModel):
    overall_score: int = Field(..., ge=0, le=100)
    semantic_similarity: float = Field(..., ge=0.0, le=1.0)
    skill_overlap_score: float = Field(..., ge=0.0, le=1.0)
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    rationale: str


# --- 4. Personalized Course Recommendations ---
class CourseCatalogItem(BaseModel):
    course_id: str
    title: str
    description: str = ""
    skills: list[str] = Field(default_factory=list)
    level: str = "beginner"
    enrolled_count: int = 0


class CourseRecommendRequest(BaseModel):
    missing_skills: list[str] = Field(default_factory=list)
    enrolled_course_ids: list[str] = Field(default_factory=list)
    student_level: str = "beginner"
    available_courses: list[CourseCatalogItem] = Field(default_factory=list)
    limit: int = Field(default=5, ge=1, le=20)


class RecommendedCourseItem(BaseModel):
    course_id: str
    title: str
    relevance_score: int = Field(..., ge=0, le=100)
    covers_skills: list[str] = Field(default_factory=list)
    rationale: str


class CourseRecommendResponse(BaseModel):
    recommended_courses: list[RecommendedCourseItem] = Field(default_factory=list)


# --- 5. AI Assessment Generation ---
class AssessmentGenerateRequest(BaseModel):
    skill: str = Field(..., min_length=1)
    difficulty: Literal["beginner", "intermediate", "advanced"] = "intermediate"
    question_count: int = Field(default=5, ge=1, le=20)


class GeneratedMCQ(BaseModel):
    question: str
    options: list[str] = Field(..., min_length=4, max_length=4)
    correct_answer: str
    explanation: str


class AssessmentGenerateResponse(BaseModel):
    questions: list[GeneratedMCQ] = Field(default_factory=list)


# --- 6. Mock Interview Engine & Evaluation ---
class InterviewTurn(BaseModel):
    role: Literal["interviewer", "candidate"]
    content: str


class InterviewStartRequest(BaseModel):
    student_id: str
    job_title: str
    job_description: str = ""
    required_skills: list[str] = Field(default_factory=list)
    student_skills: list[str] = Field(default_factory=list)
    total_rounds: int = Field(default=5, ge=1, le=10)


class InterviewRespondRequest(BaseModel):
    session_id: str
    student_response: str = Field(..., min_length=1)


class InterviewQuestionResponse(BaseModel):
    session_id: str
    round_number: int
    total_rounds: int
    question: str
    context: str = ""
    expected_topics: list[str] = Field(default_factory=list)
    is_completed: bool = False


class InterviewEvaluateRequest(BaseModel):
    question: str
    student_response: str
    expected_topics: list[str] = Field(default_factory=list)
    job_context: str = ""


class InterviewEvaluateResponse(BaseModel):
    score: int = Field(..., ge=0, le=10)
    feedback: str
    strong_points: list[str] = Field(default_factory=list)
    improvement_areas: list[str] = Field(default_factory=list)
    suggested_answer_outline: str


class JobIndexRequest(BaseModel):
    job_id: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1)
    description: str = Field(default="")
    required_skills: list[str] = Field(default_factory=list)
    company: str = Field(default="")
    domain: str = Field(default="")


class JobIndexResponse(BaseModel):
    job_id: str
    indexed: bool
    collection: str = "job_descriptions"


class CourseCatalogItem(BaseModel):
    course_id: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1)
    description: str = Field(default="")
    skills_taught: list[str] = Field(default_factory=list)
    category: str = Field(default="")
    difficulty: str = Field(default="")
    duration: str = Field(default="")


class CourseRecommendationRequest(BaseModel):
    missing_skills: list[str] = Field(default_factory=list)
    current_skills: list[str] = Field(default_factory=list)
    target_role: str = Field(default="")
    target_description: str = Field(default="")
    enrolled_course_ids: list[str] = Field(default_factory=list)
    courses: list[CourseCatalogItem] = Field(default_factory=list)
    top_k: int = Field(default=5, ge=1, le=20)


class RecommendedCourseItem(BaseModel):
    course_id: str
    title: str
    category: str = ""
    difficulty: str = ""
    duration: str = ""
    relevance_score: int = Field(..., ge=0, le=100)
    semantic_similarity: float = Field(..., ge=0.0, le=1.0)
    skill_coverage_score: float = Field(..., ge=0.0, le=1.0)
    covered_missing_skills: list[str] = Field(default_factory=list)
    rationale: str


class CourseRecommendationResponse(BaseModel):
    recommendations: list[RecommendedCourseItem] = Field(default_factory=list)
