import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  studentProfileService,
  type StudentSkillGapData,
} from "@/services/studentProfile.service";

const SEVERITY_BADGE: Record<
  "critical" | "important" | "optional",
  { label: string; className: string }
> = {
  critical: {
    label: "Critical",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  important: {
    label: "Important",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  optional: {
    label: "Optional",
    className: "border-border bg-muted text-muted-foreground",
  },
};

export default function SkillGapWidget() {
  const navigate = useNavigate();
  const [data, setData] = useState<StudentSkillGapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSkillGap = useCallback(async (forceRefresh = false) => {
    try {
      if (forceRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      const result = await studentProfileService.getSkillGap(forceRefresh);
      setData(result);
    } catch {
      setError("Unable to load skill-gap analysis right now.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSkillGap(false);
  }, [loadSkillGap]);

  if (loading) {
    return (
      <section className="glass-card rounded-xl p-5 space-y-3 animate-pulse">
        <div className="h-5 w-48 rounded bg-muted" />
        <div className="h-3 w-full rounded bg-muted" />
        <div className="grid gap-3 md:grid-cols-3">
          <div className="h-24 rounded-lg bg-muted" />
          <div className="h-24 rounded-lg bg-muted" />
          <div className="h-24 rounded-lg bg-muted" />
        </div>
      </section>
    );
  }

  if (error || !data) {
    return (
      <section className="glass-card rounded-xl p-5 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display font-semibold text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            AI Skill-Gap Analysis
          </h3>
          <p className="text-sm text-muted-foreground">
            {error ?? "No skill-gap data available."}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void loadSkillGap(true)}>
          Retry
        </Button>
      </section>
    );
  }

  const criticalSkills = data.missingSkills.filter((m) => m.severity === "critical");
  const topMissing = (
    criticalSkills.length > 0 ? criticalSkills : data.missingSkills
  ).slice(0, 3);

  const readinessScore = Math.max(0, 100 - data.gapScore);

  const findCourseForSkill = (skill: string) => {
    const lower = skill.toLowerCase();
    return data.recommendedCourses.find((course) =>
      course.matchedSkills.some((s) => s.toLowerCase() === lower),
    );
  };

  return (
    <section className="glass-card rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="font-display font-semibold text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            AI Skill-Gap Analysis
          </h3>
          <p className="text-xs text-muted-foreground">
            Compared against your target internships and live market demand
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            Readiness: {readinessScore}%
          </Badge>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void loadSkillGap(true)}
            disabled={refreshing}
            aria-label="Refresh skill-gap analysis"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{data.matchedSkills.length} matched skills</span>
          <span>Gap score: {data.gapScore}%</span>
        </div>
        <Progress value={readinessScore} className="h-2" />
      </div>

      {topMissing.length === 0 ? (
        <div className="rounded-lg border border-border p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            <span>You match all current target skills! Explore courses to keep growing.</span>
          </div>
          <Button size="sm" variant="outline" onClick={() => navigate("/student/courses")}>
            Browse Courses
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {topMissing.map((item) => {
            const severityStyle = SEVERITY_BADGE[item.severity];
            const course = findCourseForSkill(item.skill);
            const demandPct = Math.round(item.marketDemandScore * 100);

            return (
              <div
                key={item.skill}
                className="rounded-lg border border-border bg-background/50 p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-sm text-foreground flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      {item.skill}
                    </span>
                    <Badge variant="outline" className={severityStyle.className}>
                      {severityStyle.label}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Market demand: <span className="font-medium text-foreground">{demandPct}%</span>
                  </p>
                </div>

                {course ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="w-full justify-between text-xs"
                    onClick={() => navigate(course.url)}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <BookOpen className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{course.title}</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full justify-between text-xs"
                    onClick={() => navigate("/student/courses")}
                  >
                    <span className="flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 shrink-0" />
                      Find {item.skill} courses
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
