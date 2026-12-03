import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award,
  Calendar,
  ChevronDown,
  ChevronUp,
  History,
  Lightbulb,
  Mic,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  mockInterviewService,
  type InterviewSessionHistoryItem,
} from "@/services/mockInterview.service";

export default function InterviewHistory() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<InterviewSessionHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        setLoading(true);
        setError(null);
        const list = await mockInterviewService.getHistory();
        setSessions(list);
        if (list.length > 0) {
          setExpandedId(list[0].id);
        }
      } catch {
        setError("Unable to load interview history right now.");
      } finally {
        setLoading(false);
      }
    };

    void loadHistory();
  }, []);

  const averageScore =
    sessions.length > 0
      ? Number(
          (
            sessions.reduce((sum, s) => sum + s.overallScore, 0) /
            sessions.length
          ).toFixed(1),
        )
      : 0;

  const bestScore =
    sessions.length > 0
      ? Math.max(...sessions.map((s) => s.overallScore))
      : 0;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-xl bg-muted" />
        <div className="h-44 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="glass-card rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wide">
            <History className="h-4 w-4" />
            Readiness Progress
          </div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Mock Interview History
          </h1>
          <p className="text-sm text-muted-foreground">
            Review past mock interview scores, strengths, and detailed Q&amp;A
            feedback transcripts.
          </p>
        </div>

        <Button onClick={() => navigate("/student/interview")}>
          <Mic className="mr-2 h-4 w-4" />
          New Mock Interview
        </Button>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-xl p-4 space-y-1">
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <History className="h-3.5 w-3.5" />
            Completed Sessions
          </p>
          <p className="text-2xl font-bold text-foreground">{sessions.length}</p>
        </div>
        <div className="glass-card rounded-xl p-4 space-y-1">
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5" />
            Average Score
          </p>
          <p className="text-2xl font-bold text-foreground">
            {averageScore} / 10
          </p>
        </div>
        <div className="glass-card rounded-xl p-4 space-y-1">
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5" />
            Best Score
          </p>
          <p className="text-2xl font-bold text-primary">{bestScore} / 10</p>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-destructive">
          {error}
        </div>
      ) : sessions.length === 0 ? (
        <div className="glass-card rounded-xl p-8 text-center space-y-3">
          <p className="text-sm text-muted-foreground">
            You haven&apos;t completed any mock interviews yet.
          </p>
          <Button onClick={() => navigate("/student/interview")}>
            Start Your First Mock Interview
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => {
            const isExpanded = expandedId === session.id;
            const strengths = Array.from(
              new Set(
                session.evaluations.flatMap((e) => e.strongPoints ?? []),
              ),
            ).slice(0, 4);

            return (
              <section
                key={session.id}
                className="glass-card rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <h3 className="font-semibold text-foreground text-base">
                      {session.jobContext}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(session.completedAt).toLocaleString()}
                      </span>
                      <span>{session.questions.length} rounds</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        session.overallScore >= 7
                          ? "default"
                          : session.overallScore >= 5
                            ? "secondary"
                            : "destructive"
                      }
                    >
                      Score: {session.overallScore} / 10
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : session.id)
                      }
                    >
                      {isExpanded ? (
                        <>
                          Hide Transcript
                          <ChevronUp className="ml-1.5 h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          View Transcript
                          <ChevronDown className="ml-1.5 h-3.5 w-3.5" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {strengths.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {strengths.map((pt, idx) => (
                      <Badge
                        key={idx}
                        variant="outline"
                        className="text-xs border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      >
                        {pt}
                      </Badge>
                    ))}
                  </div>
                )}

                {isExpanded && (
                  <div className="space-y-3 pt-2 border-t border-border">
                    {session.questions.map((question, idx) => {
                      const response = session.responses[idx] ?? "";
                      const evaluation = session.evaluations[idx];

                      return (
                        <div
                          key={idx}
                          className="rounded-lg border border-border bg-background/50 p-4 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium text-foreground">
                              Q{idx + 1}. {question}
                            </p>
                            {evaluation && (
                              <Badge variant="secondary" className="shrink-0">
                                {evaluation.score}/10
                              </Badge>
                            )}
                          </div>

                          {response && (
                            <p className="text-xs text-foreground/85 whitespace-pre-wrap pl-3 border-l-2 border-border">
                              {response}
                            </p>
                          )}

                          {evaluation && (
                            <div className="space-y-1.5 text-xs text-muted-foreground pt-1">
                              <p>{evaluation.feedback}</p>
                              {evaluation.improvementAreas.length > 0 && (
                                <p className="text-amber-600 dark:text-amber-400">
                                  <strong>Improve:</strong>{" "}
                                  {evaluation.improvementAreas.join(" • ")}
                                </p>
                              )}
                              {evaluation.suggestedAnswerOutline && (
                                <p className="flex items-start gap-1.5">
                                  <Lightbulb className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                                  <span>
                                    <strong>Outline:</strong>{" "}
                                    {evaluation.suggestedAnswerOutline}
                                  </span>
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
