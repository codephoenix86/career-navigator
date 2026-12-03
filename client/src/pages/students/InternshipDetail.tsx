import { useEffect, useMemo, useState } from "react";
import type { AxiosError } from "axios";
import { useParams, Link, useLocation } from "react-router-dom";
import Navbar from "@/components/Navbar";
import SkillTag from "@/components/SkillTag";
import MatchScoreBadge from "@/components/MatchScoreBadge";
import InternshipCard from "@/components/InternshipCard";
<<<<<<< HEAD
import SaveJobButton from "@/components/SaveJobButton";
=======
import { Badge } from "@/components/ui/badge";
>>>>>>> ai-integration
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { InternshipJob } from "@/services/jobService";
import { combinedInternshipsService } from "@/services/combinedInternships.service";
import { studentPortalService } from "@/services/studentPortal.service";
import {
  studentProfileService,
  type RecommendedCourse,
} from "@/services/studentProfile.service";
import {
  getMatch,
  getSuggestions,
  type MatchData,
  type SuggestionsData,
} from "@/services/matchService";
import { studentCoursesService } from "@/services/studentCourses.service";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Separator } from "@/components/ui/separator";
<<<<<<< HEAD
import { jobHasEnrolledSkillOverlap, enrolledSkillsFromRows, normalizeSkill } from "@/lib/skill-overlap";
=======
import {
  jobHasEnrolledSkillOverlap,
  enrolledSkillsFromRows,
} from "@/lib/skill-overlap";
>>>>>>> ai-integration
import {
  MapPin,
  Clock,
  Users,
  Building2,
  ArrowLeft,
  CheckCircle,
  Loader2,
  ExternalLink,
  BookOpen,
  Crosshair,
  Target,
  Sparkles,
} from "lucide-react";

type InternshipDetailRecord = InternshipJob & {
  description?: string;
  requirements?: string[];
  applicationDeadline?: string | null;
  openingsCount?: number;
  eligibility?: { minCgpa: number | null; allowedBranches: string[] };
};

interface InternshipLocationState {
  internship?: InternshipDetailRecord;
}

const titleWords = (title: string) =>
  new Set(
    title
      .toLowerCase()
      .split(/[^a-z0-9+#]+/)
      .filter((w) => w.length > 2 && w !== "intern" && w !== "internship"),
  );

/**
 * Up to 3 listings most like `current`: shared skills count most, shared title
 * words break ties. Falls back to the newest listings when nothing overlaps.
 */
function pickSimilar(current: InternshipJob | null, items: InternshipJob[]): InternshipJob[] {
  const others = items.filter((item) => item.id !== current?.id);
  if (!current) return others.slice(0, 3);

  const skills = new Set(current.skills.map(normalizeSkill));
  const words = titleWords(current.title);
  const scored = others
    .map((item) => {
      const sharedSkills = item.skills.filter((s) => skills.has(normalizeSkill(s))).length;
      const sharedWords = [...titleWords(item.title)].filter((w) => words.has(w)).length;
      return { item, score: sharedSkills * 2 + sharedWords };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.item);

  return [...scored, ...others.filter((o) => !scored.includes(o))].slice(0, 3);
}

const InternshipDetail = () => {
  const { id } = useParams();
  const location = useLocation();
  const state = location.state as InternshipLocationState | null;
  const { toast } = useToast();

  const [internship, setInternship] = useState<InternshipDetailRecord | null>(
    state?.internship ?? null,
  );
  const [similar, setSimilar] = useState<InternshipJob[]>([]);
  const [isLoading, setIsLoading] = useState(!state?.internship);
  const [isApplying, setIsApplying] = useState(false);
  const [hasApplied, setHasApplied] = useState(false);
  const [matchData, setMatchData] = useState<MatchData | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestionsData | null>(null);
  const [aiRecommendations, setAiRecommendations] = useState<
    RecommendedCourse[]
  >([]);
  const [aiMissingSkills, setAiMissingSkills] = useState<string[]>([]);
  const [recSource, setRecSource] = useState<"ai" | "fallback" | null>(null);
  const [isLoadingMatch, setIsLoadingMatch] = useState(false);
  const [enrolledSkillSet, setEnrolledSkillSet] = useState<Set<string>>(
    () => new Set(),
  );

  const { user } = useAuth();

  useEffect(() => {
    if (user?.role !== "student") {
      setEnrolledSkillSet(new Set());
      return;
    }
    let cancelled = false;
    const run = async (): Promise<void> => {
      try {
        const rows = await studentCoursesService.listMyEnrollments();
        if (!cancelled) {
          setEnrolledSkillSet(
            enrolledSkillsFromRows(rows.map((r) => r.skills)),
          );
        }
      } catch {
        if (!cancelled) setEnrolledSkillSet(new Set());
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [user?.role]);

  useEffect(() => {
    // Runs on every internship change — including clicks on "Similar internships",
    // which reuse this component — so reset everything from the previous listing.
    let cancelled = false;
    setInternship(state?.internship ?? null);
    setIsLoading(!state?.internship);
    setMatchData(null);
    setSuggestions(null);
    setHasApplied(false);
    window.scrollTo({ top: 0 });

    const loadDetail = async (): Promise<void> => {
      if (!id) {
        setIsLoading(false);
        return;
      }

      try {
        let resolved: InternshipDetailRecord | null = state?.internship ?? null;

        if (!state?.internship) {
          // Try DB-backed job detail first (works for recruiter/seed jobs when logged in).
          const dbJob = await studentPortalService
            .getJobById(id)
            .then((j) => ({
              id: j.id,
              title: j.title,
              company: j.company,
              location: j.location,
              type: j.type,
              duration: j.duration,
              stipend: j.stipend,
              skills: j.skills,
              postedDate: j.postedDate,
              applicants: j.applicants,
              matchScore: j.matchScore,
              description: j.description,
              requirements: j.requirements,
              applicationDeadline: j.applicationDeadline ?? null,
              openingsCount: j.openingsCount ?? 1,
              eligibility: j.eligibility ?? { minCgpa: null, allowedBranches: [] },
              applyUrl: undefined,
            }))
            .catch(() => null);

          if (dbJob) {
            resolved = dbJob;
          } else {
<<<<<<< HEAD
            const combined = await combinedInternshipsService.list({ limit: 200 });
            resolved = combined.items.find((x) => x.id === id) ?? null;
=======
            const combined = await combinedInternshipsService.list({
              limit: 200,
            });
            setInternship(combined.items.find((x) => x.id === id) ?? null);
>>>>>>> ai-integration
          }
          if (cancelled) return;
          setInternship(resolved);
        }

        const combined = await combinedInternshipsService.list({ limit: 160 });
        if (cancelled) return;
        setSimilar(pickSimilar(resolved, combined.items));

<<<<<<< HEAD
        // Load match data if user is student. Pass the listing's skills so scraped
        // (non-database) internships can be scored too.
        if (user?.role === "student" && id && resolved) {
          setIsLoadingMatch(true);
          try {
            const [matchResult, suggestionsResult] = await Promise.all([
              getMatch(user._id, id, resolved.skills),
              getSuggestions(user._id, id, resolved.skills)
            ]);
            if (cancelled) return;
            setMatchData(matchResult);
            setSuggestions(suggestionsResult);
=======
        // Load match data & semantic gap-closing recommendations if user is student
        if (user?.role === "student" && id) {
          setIsLoadingMatch(true);
          try {
            const [matchResult, suggestionsResult, recResult] =
              await Promise.all([
                getMatch(user._id, id).catch(() => null),
                getSuggestions(user._id, id).catch(() => null),
                studentProfileService
                  .getCourseRecommendations(id)
                  .catch(() => null),
              ]);
            if (matchResult) setMatchData(matchResult);
            if (suggestionsResult) setSuggestions(suggestionsResult);
            if (recResult) {
              setAiRecommendations(recResult.recommendations ?? []);
              setAiMissingSkills(recResult.missingSkills ?? []);
              setRecSource(recResult.source ?? null);
            }
>>>>>>> ai-integration
          } catch (error) {
            console.error("Failed to load match data:", error);
          } finally {
            if (!cancelled) setIsLoadingMatch(false);
          }
        }
      } catch (error) {
        console.error("Failed to load internship details:", error);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadDetail();
    return () => {
      cancelled = true;
    };
  }, [id, state?.internship, user?._id, user?.role]);

  const applyOnPlatform = async (): Promise<void> => {
    if (!id) {
      toast({
        title: "Cannot apply",
        description: "Missing job id.",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsApplying(true);
      await studentPortalService.applyToJob(id);
      setHasApplied(true);
      toast({
        title: "Application submitted",
        description: "Your application has been sent to the recruiter.",
      });
    } catch (error: unknown) {
      const axiosError = error as AxiosError<{ message?: string }>;
      const message =
        axiosError.response?.data?.message ??
        "Could not apply right now. Please try again.";
      toast({
        title: "Apply failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsApplying(false);
    }
  };

  const description = useMemo(() => {
    if (!internship) {
      return "";
    }

    if (internship.description) {
      return internship.description;
    }

    return `This is a live internship listing from ${internship.company}. Review the details and use the apply link to submit your application on the source platform.`;
  }, [internship]);

  const requirements = useMemo(() => {
    if (!internship) {
      return [];
    }

    if (internship.requirements && internship.requirements.length > 0) {
      return internship.requirements;
    }

    const skillRequirements = internship.skills.map(
      (skill) => `Working knowledge of ${skill}`,
    );

    return [
      ...skillRequirements,
      "Strong communication and collaboration skills",
      "Willingness to learn and adapt quickly",
    ].slice(0, 6);
  }, [internship]);

  const effectiveMissingSkills = useMemo(() => {
    if (aiMissingSkills.length > 0) {
      return aiMissingSkills;
    }
    return matchData?.missingSkills ?? [];
  }, [aiMissingSkills, matchData?.missingSkills]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin mx-auto mb-3" />
          <p>Loading internship details...</p>
        </div>
      </div>
    );
  }

  if (!internship) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="text-center py-20">
          <p className="text-muted-foreground">Internship not found.</p>
          <Link to="/internships">
            <Button variant="outline" className="mt-4">
              Back to Listings
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const showFitCard =
    user?.role === "student" &&
    !isLoadingMatch &&
    (Boolean(matchData) || aiRecommendations.length > 0);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          to="/internships"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6"
        >
          <ArrowLeft className="h-4 w-4" /> Back to listings
        </Link>

        <div className="glass-card rounded-xl p-6 sm:p-8 mb-8">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {internship.title}
              </h1>
              <div className="flex items-center gap-2 mt-1 text-muted-foreground">
                <Building2 className="h-4 w-4" /> {internship.company}
              </div>
            </div>
            <MatchScoreBadge
              score={matchData?.score || internship.matchScore}
              size="lg"
            />
          </div>

          <div className="flex flex-wrap gap-4 mb-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {internship.location}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {internship.duration}
            </span>
            <span className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              {internship.applicants} applicants
            </span>
            <span className="font-semibold text-foreground">
              {internship.stipend}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-6">
            {internship.skills.map((s) => (
              <SkillTag key={s} skill={s} />
            ))}
          </div>

          <h3 className="font-semibold text-foreground mb-2">Description</h3>
          <p className="text-sm text-muted-foreground mb-6">{description}</p>

          {(internship.applicationDeadline ||
            (internship.openingsCount ?? 1) > 1 ||
            internship.eligibility?.minCgpa != null ||
            (internship.eligibility?.allowedBranches.length ?? 0) > 0) && (
            <div className="mb-6 grid gap-3 rounded-xl border border-border bg-muted/30 p-4 text-sm sm:grid-cols-2">
              {internship.applicationDeadline && (
                <div>
                  <p className="text-xs text-muted-foreground">Apply by</p>
                  <p className="font-medium text-foreground">
                    {new Date(internship.applicationDeadline).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
              )}
              {(internship.openingsCount ?? 1) > 1 && (
                <div>
                  <p className="text-xs text-muted-foreground">Openings</p>
                  <p className="font-medium text-foreground">{internship.openingsCount}</p>
                </div>
              )}
              {internship.eligibility?.minCgpa != null && (
                <div>
                  <p className="text-xs text-muted-foreground">Minimum CGPA</p>
                  <p className="font-medium text-foreground">{internship.eligibility.minCgpa}</p>
                </div>
              )}
              {(internship.eligibility?.allowedBranches.length ?? 0) > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground">Open to branches</p>
                  <p className="font-medium text-foreground">{internship.eligibility!.allowedBranches.join(", ")}</p>
                </div>
              )}
            </div>
          )}

          <h3 className="font-semibold text-foreground mb-2">Requirements</h3>
          <ul className="space-y-1.5 mb-6">
            {requirements.map((r, i) => (
              <li
                key={i}
                className="flex items-center gap-2 text-sm text-muted-foreground"
              >
                <CheckCircle className="h-4 w-4 text-accent flex-shrink-0" />{" "}
                {r}
              </li>
            ))}
          </ul>

          {user?.role === "student" && isLoadingMatch && (
            <div className="mb-6 rounded-xl border border-border bg-muted/30 p-6">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading your fit score & course recommendations…
              </div>
            </div>
          )}

          {showFitCard && (
            <Card className="mb-6 border-primary/20 bg-gradient-to-br from-primary/[0.06] to-transparent shadow-card">
              <CardHeader className="pb-2">
                <CardTitle className="font-display flex items-center gap-2 text-lg">
                  <Crosshair className="h-5 w-5 stroke-[1.55] text-primary" />
                  Your fit
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  How your skills align with this role — and what to learn next.
                </p>
              </CardHeader>
              <CardContent className="space-y-6">
                {matchData && (
                  <>
                    <div>
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <Target className="h-4 w-4" />
                          Match score
                        </span>
                        <span className="font-semibold text-foreground">
                          {Math.round(matchData.score)}%
                        </span>
                      </div>
                      <Progress value={matchData.score} className="h-2.5" />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                      <div>
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-accent">
                          Strong matches
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {matchData.matchedSkills.length > 0 ? (
                            matchData.matchedSkills.map((skill) => (
                              <span
                                key={skill}
                                className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-foreground"
                              >
                                <CheckCircle className="h-3 w-3 text-accent" />
                                {skill}
                              </span>
                            ))
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              No direct overlaps yet — courses below can help.
                            </p>
                          )}
                        </div>
                      </div>
                      <div>
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-chart-4">
                          Close the gap
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {effectiveMissingSkills.length > 0 ? (
                            effectiveMissingSkills.map((skill) => (
                              <SkillTag key={skill} skill={skill} />
                            ))
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              You cover the listed skill tags.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {jobHasEnrolledSkillOverlap(
                  internship.skills,
                  enrolledSkillSet,
                ) && (
                  <div className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent/5 px-3 py-2 text-sm text-foreground">
                    <CheckCircle className="h-4 w-4 shrink-0 text-accent" />
                    You have enrolled courses that cover related skills for this
                    role.
                  </div>
                )}

                {aiRecommendations.length > 0 ? (
                  <>
                    <Separator />
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-primary" />
                          <p className="font-medium text-foreground">
                            Close Your Skill Gaps — Recommended Courses
                          </p>
                        </div>
                        {recSource && (
                          <Badge variant="outline" className="text-[11px]">
                            {recSource === "ai"
                              ? "AI Vector Match"
                              : "Skill Match"}
                          </Badge>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        {aiRecommendations.map((course) => (
                          <Card
                            key={course.courseId}
                            className="border-border/80 shadow-sm transition-shadow hover:shadow-md flex flex-col justify-between"
                          >
                            <CardHeader className="pb-2">
                              <div className="flex items-start justify-between gap-2">
                                <CardTitle className="flex items-center gap-2 text-sm font-semibold leading-snug">
                                  <BookOpen className="h-4 w-4 shrink-0 text-primary" />
                                  <span>{course.title}</span>
                                </CardTitle>
                                <Badge
                                  variant="secondary"
                                  className="shrink-0 text-[11px] font-semibold"
                                >
                                  {course.relevanceScore}% Match
                                </Badge>
                              </div>
                              {(course.category ||
                                course.difficulty ||
                                course.duration) && (
                                <p className="text-[11px] text-muted-foreground">
                                  {[
                                    course.category,
                                    course.difficulty,
                                    course.duration,
                                  ]
                                    .filter(Boolean)
                                    .join(" • ")}
                                </p>
                              )}
                            </CardHeader>

                            <CardContent className="pt-0 space-y-3">
                              {course.coveredMissingSkills.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {course.coveredMissingSkills.map((skill) => (
                                    <span
                                      key={skill}
                                      className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                                    >
                                      Covers: {skill}
                                    </span>
                                  ))}
                                </div>
                              )}

                              {course.rationale && (
                                <p className="text-xs text-muted-foreground leading-relaxed">
                                  {course.rationale}
                                </p>
                              )}

                              <Button variant="outline" size="sm" asChild>
                                <Link
<<<<<<< HEAD
                                  to={`/student/courses/${course._id}`}
                                  className="inline-flex items-center gap-1"
                                >
                                  View course <ExternalLink className="h-3 w-3" />
=======
                                  to={`/student/courses/${course.courseId}`}
                                  className="inline-flex items-center gap-1"
                                >
                                  View course{" "}
                                  <ExternalLink className="h-3 w-3" />
>>>>>>> ai-integration
                                </Link>
                              </Button>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  suggestions &&
                  suggestions.recommendedCourses.length > 0 && (
                    <>
                      <Separator />
                      <div>
                        <p className="mb-3 font-medium text-foreground">
                          Recommended next courses
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {suggestions.recommendedCourses.map((course) => (
                            <Card
                              key={course._id}
                              className="border-border/80 shadow-sm transition-shadow hover:shadow-md"
                            >
                              <CardHeader className="pb-2">
                                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                                  <BookOpen className="h-4 w-4 text-primary" />
                                  {course.name}
                                </CardTitle>
                              </CardHeader>
                              <CardContent className="pt-0">
                                <Button variant="outline" size="sm" asChild>
                                  <a
                                    href={`/courses/${course.link}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1"
                                  >
                                    View course{" "}
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                </Button>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      </div>
                    </>
                  )
                )}
              </CardContent>
            </Card>
          )}

<<<<<<< HEAD
          <div className="flex items-center gap-3">
            {internship.applyUrl ? (
              <a href={internship.applyUrl} target="_blank" rel="noreferrer">
                <Button size="lg" className="gradient-primary text-primary-foreground border-0">
                  Apply Now
                </Button>
              </a>
            ) : (
              <Button
                size="lg"
                className="gradient-primary text-primary-foreground border-0"
                disabled={isApplying || hasApplied}
                onClick={() => void applyOnPlatform()}
              >
                {hasApplied ? "Applied" : isApplying ? "Applying..." : "Apply Now"}
              </Button>
            )}
            <SaveJobButton job={internship} className="h-11 w-11" />
          </div>
=======
          {internship.applyUrl ? (
            <a href={internship.applyUrl} target="_blank" rel="noreferrer">
              <Button
                size="lg"
                className="gradient-primary text-primary-foreground border-0"
              >
                Apply Now
              </Button>
            </a>
          ) : (
            <Button
              size="lg"
              className="gradient-primary text-primary-foreground border-0"
              disabled={isApplying || hasApplied}
              onClick={() => void applyOnPlatform()}
            >
              {hasApplied
                ? "Applied"
                : isApplying
                  ? "Applying..."
                  : "Apply Now"}
            </Button>
          )}
>>>>>>> ai-integration
        </div>

        {similar.length > 0 && (
          <div>
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Similar Internships
            </h2>
            <div className="grid gap-4">
              {similar.map((i) => (
                <InternshipCard
                  key={i.id}
                  {...i}
                  hasRelatedCourseCoverage={
                    user?.role === "student" &&
                    jobHasEnrolledSkillOverlap(i.skills, enrolledSkillSet)
                  }
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default InternshipDetail;
