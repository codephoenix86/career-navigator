import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { quizService, type QuizResults } from "@/services/quiz.service";
import { cn } from "@/lib/utils";
import { ArrowLeft, CheckCircle2, ClipboardList, FilePenLine, Loader2, XCircle } from "lucide-react";

type Attempt = QuizResults["attempts"][number];

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const GradeSheet = ({
  attempt,
  quiz,
  onClose,
  onGraded,
}: {
  attempt: Attempt | null;
  quiz: QuizResults["quiz"];
  onClose: () => void;
  onGraded: () => void;
}) => {
  const { toast } = useToast();
  const [points, setPoints] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!attempt) return;
    setPoints(
      Object.fromEntries(
        attempt.answers
          .filter((a) => quiz.questions.find((q) => q.id === a.questionId)?.type === "short_answer")
          .map((a) => [a.questionId, a.awardedPoints == null ? "" : String(a.awardedPoints)]),
      ),
    );
    setFeedback(attempt.feedback);
  }, [attempt, quiz.questions]);

  const save = async () => {
    if (!attempt) return;
    const grades = Object.entries(points)
      .filter(([, v]) => v !== "")
      .map(([questionId, v]) => ({ questionId, points: Math.max(0, Number(v) || 0) }));
    if (grades.length === 0) {
      toast({ title: "Enter points for at least one answer", variant: "destructive" });
      return;
    }
    try {
      setSaving(true);
      await quizService.grade(attempt.id, { grades, ...(feedback.trim() ? { feedback: feedback.trim() } : {}) });
      toast({ title: `Grades saved for ${attempt.studentName}` });
      onGraded();
      onClose();
    } catch (e) {
      toast({ title: "Could not save grades", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const hasShort = Object.keys(points).length > 0;

  return (
    <Sheet open={!!attempt} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
        {attempt && (
          <div className="space-y-5">
            <SheetHeader className="text-left">
              <SheetTitle className="font-display">
                {attempt.studentName} · attempt {attempt.attemptNumber}
              </SheetTitle>
              <SheetDescription>
                Submitted {fmt(attempt.submittedAt)} ·{" "}
                {attempt.status === "pending_review" ? "waiting for your grading" : `${attempt.percentage}% (${attempt.score}/${attempt.maxScore})`}
              </SheetDescription>
            </SheetHeader>

            <ol className="space-y-4">
              {quiz.questions.map((q, i) => {
                const a = attempt.answers.find((x) => x.questionId === q.id);
                return (
                  <li key={q.id} className="space-y-2 rounded-lg border border-border p-4">
                    <p className="text-sm font-medium text-foreground">
                      {i + 1}. {q.text} <span className="text-xs font-normal text-muted-foreground">({q.points} pts)</span>
                    </p>
                    {q.type === "mcq" ? (
                      <ul className="space-y-1 text-sm">
                        {q.options.map((o, j) => {
                          const picked = a?.selectedIndex === j;
                          const correct = q.correctIndex === j;
                          return (
                            <li
                              key={j}
                              className={cn(
                                "flex items-center gap-2 rounded px-2 py-1",
                                correct && "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
                                picked && !correct && "bg-destructive/10 text-destructive",
                              )}
                            >
                              {picked ? (correct ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />) : <span className="w-4" />}
                              {o}
                            </li>
                          );
                        })}
                        {a?.selectedIndex == null && <li className="text-xs text-muted-foreground">Not answered</li>}
                      </ul>
                    ) : (
                      <div className="space-y-2">
                        <p className="whitespace-pre-wrap rounded bg-muted/50 p-3 text-sm text-foreground">
                          {a?.text || <span className="text-muted-foreground">Left blank</span>}
                        </p>
                        {q.sampleAnswer && (
                          <p className="text-xs text-muted-foreground">
                            <span className="font-medium">Reference:</span> {q.sampleAnswer}
                          </p>
                        )}
                        {a?.text ? (
                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              min={0}
                              max={q.points}
                              value={points[q.id] ?? ""}
                              onChange={(e) => setPoints((p) => ({ ...p, [q.id]: e.target.value }))}
                              className="w-24"
                              aria-label={`Points for question ${i + 1}`}
                            />
                            <span className="text-sm text-muted-foreground">/ {q.points} pts</span>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">0 / {q.points} pts (blank)</p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>

            {hasShort && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">Feedback for the student</p>
                <Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={3} maxLength={2000} placeholder="Optional" />
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={onClose} disabled={saving}>
                    Cancel
                  </Button>
                  <Button onClick={() => void save()} disabled={saving}>
                    {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save grades
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

const MentorQuizResultsPage = () => {
  const { quizId = "" } = useParams<{ quizId: string }>();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<Attempt | null>(null);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["mentor", "quiz-results", quizId],
    queryFn: () => quizService.results(quizId),
    enabled: !!quizId,
  });

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading results…
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Results not available.{" "}
        <Link to="/mentor/quizzes" className="font-medium text-primary hover:underline">
          Back to quizzes
        </Link>
      </div>
    );
  }

  const { summary } = data;
  const pending = data.attempts.filter((a) => a.status === "pending_review");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link to="/mentor/quizzes">
              <ArrowLeft className="mr-1 h-4 w-4" /> All quizzes
            </Link>
          </Button>
          <h2 className="mt-1 font-display text-xl font-semibold text-foreground">{data.quiz.title}</h2>
          <p className="text-xs text-muted-foreground">Pass mark {data.quiz.passingScore}%</p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to={`/mentor/quizzes/${quizId}`}>
            <FilePenLine className="mr-1 h-4 w-4" /> Edit quiz
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          ["Students", summary.students],
          ["Attempts", summary.attempts],
          ["Avg. score", summary.averageScore == null ? "—" : `${summary.averageScore}%`],
          ["Pass rate", summary.passRate == null ? "—" : `${summary.passRate}%`],
        ].map(([label, value]) => (
          <div key={label} className="glass-card rounded-lg p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-foreground">{value}</p>
          </div>
        ))}
      </div>

      {data.attempts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <ClipboardList className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
          <p className="font-medium text-foreground">No attempts yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Results show up here as soon as a student submits.</p>
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <section className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-4">
              <h3 className="mb-2 text-sm font-semibold text-foreground">Needs grading ({pending.length})</h3>
              <ul className="flex flex-wrap gap-2">
                {pending.map((a) => (
                  <li key={a.id}>
                    <Button size="sm" variant="outline" onClick={() => setOpen(a)}>
                      {a.studentName} · #{a.attemptNumber}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-xl border border-border bg-card p-5 shadow-card">
            <h3 className="mb-3 text-sm font-semibold text-foreground">How each question went</h3>
            <ol className="space-y-3">
              {data.quiz.questions.map((q, i) => {
                const s = data.questionStats.find((x) => x.questionId === q.id);
                return (
                  <li key={q.id} className="grid items-center gap-2 sm:grid-cols-[1fr_200px]">
                    <p className="truncate text-sm text-foreground" title={q.text}>
                      {i + 1}. {q.text}
                    </p>
                    <div className="flex items-center gap-2">
                      <Progress value={s?.correctRate ?? 0} className="h-1.5 flex-1" />
                      <span className="w-20 text-right text-xs tabular-nums text-muted-foreground">
                        {s?.correctRate == null ? "not graded" : `${s.correctRate}% full marks`}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Attempt</th>
                  <th className="px-4 py-3 font-medium">Score</th>
                  <th className="px-4 py-3 font-medium">Result</th>
                  <th className="px-4 py-3 font-medium">Submitted</th>
                </tr>
              </thead>
              <tbody>
                {data.attempts.map((a) => (
                  <tr key={a.id} className="cursor-pointer border-b border-border/60 last:border-0 hover:bg-muted/40" onClick={() => setOpen(a)}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{a.studentName}</p>
                      <p className="text-xs text-muted-foreground">{a.studentEmail}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">#{a.attemptNumber}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {a.score}/{a.maxScore} <span className="text-muted-foreground">({a.percentage}%)</span>
                    </td>
                    <td className="px-4 py-3">
                      {a.status === "pending_review" ? (
                        <Badge variant="outline" className="border-sky-500/40 text-sky-700 dark:text-sky-300">
                          Needs grading
                        </Badge>
                      ) : a.passed ? (
                        <Badge className="bg-emerald-600 hover:bg-emerald-600">Passed</Badge>
                      ) : (
                        <Badge variant="secondary">Not passed</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{fmt(a.submittedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <GradeSheet
        attempt={open}
        quiz={data.quiz}
        onClose={() => setOpen(null)}
        onGraded={() => {
          void queryClient.invalidateQueries({ queryKey: ["mentor", "quiz-results", quizId] });
          void queryClient.invalidateQueries({ queryKey: ["mentor", "quizzes"] });
          void queryClient.invalidateQueries({ queryKey: ["mentor", "students"] });
        }}
      />
    </div>
  );
};

export default MentorQuizResultsPage;
