import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import {
  AlarmClock,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  History,
  Loader2,
  Timer,
} from "lucide-react";
import QuizQuestion from "@/components/student/QuizQuestion";
import QuizResult from "@/components/student/QuizResult";
import AssessmentSkillSearch from "@/components/student/AssessmentSkillSearch";
import EmptyState from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  assessmentService,
  type AssessmentAttempt,
  type AssessmentOutcome,
} from "@/services/assessment.service";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const TOPICS_KEY = ["student", "assessments", "topics"] as const;
const HISTORY_KEY = ["student", "assessments", "history"] as const;

const formatClock = (seconds: number): string => {
  const s = Math.max(0, seconds);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** 15 → "15 min", 60 → "1 hour", 90 → "1 h 30 min". */
const formatMinutes = (m: number): string => {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${h} hour${h > 1 ? "s" : ""}` : `${h} h ${rest} min`;
};

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

const SkillEvaluation = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const topicsQuery = useQuery({ queryKey: TOPICS_KEY, queryFn: assessmentService.topics });
  const historyQuery = useQuery({ queryKey: HISTORY_KEY, queryFn: assessmentService.history });

  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [attempt, setAttempt] = useState<AssessmentAttempt | null>(null);
  const [answers, setAnswers] = useState<Array<number | null>>([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [outcome, setOutcome] = useState<AssessmentOutcome | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const submittedRef = useRef(false);

  const config = topicsQuery.data;
  const topic = config?.topics.find((t) => t.key === selectedTopic) ?? null;
  // Mirrors the server: 5 questions per 10 minutes (min 10), capped by the topic's bank.
  const plannedQuestions = Math.max(10, Math.round(durationMinutes / 10) * 5);
  const questionCount = topic ? Math.min(plannedQuestions, topic.questionCount) : plannedQuestions;
  const cappedByBank = Boolean(topic) && plannedQuestions > questionCount;
  const attempted = useMemo(() => answers.filter((a) => a !== null).length, [answers]);

  const submit = useCallback(
    async (auto = false) => {
      if (!attempt || submittedRef.current) return;
      submittedRef.current = true;
      setIsSubmitting(true);
      setConfirmSubmit(false);
      try {
        const result = await assessmentService.submit(attempt.attemptId, answers);
        setOutcome(result);
        setAttempt(null);
        if (auto) toast({ title: "Time is up", description: "Your answers were submitted automatically." });
        void queryClient.invalidateQueries({ queryKey: ["student", "assessments"] });
        void queryClient.invalidateQueries({ queryKey: ["student", "profile"] });
      } catch (error) {
        const status = (error as AxiosError).response?.status;
        const message = (error as AxiosError<{ message?: string }>).response?.data?.message;
        if (status === 410 || status === 409) {
          setAttempt(null);
          toast({ title: "Assessment closed", description: message ?? "Please start a new one.", variant: "destructive" });
        } else {
          submittedRef.current = false; // allow a retry on network errors
          toast({ title: "Couldn't submit", description: message ?? "Check your connection and try again.", variant: "destructive" });
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [attempt, answers, queryClient, toast],
  );

  // Timer follows the server deadline, so it stays correct even if the tab sleeps.
  useEffect(() => {
    if (!attempt) return;
    const deadline = new Date(attempt.expiresAt).getTime();
    const tick = () => {
      const left = Math.round((deadline - Date.now()) / 1000);
      setSecondsLeft(left);
      if (left <= 0) void submit(true);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [attempt, submit]);

  // Warn before closing the tab mid-assessment.
  useEffect(() => {
    if (!attempt) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [attempt]);

  const start = async () => {
    if (!topic) return;
    setIsStarting(true);
    try {
      const result = await assessmentService.start(topic.key, questionCount, durationMinutes);
      submittedRef.current = false;
      setAttempt(result);
      setAnswers(result.questions.map(() => null));
      setCurrentQ(0);
      setOutcome(null);
    } catch (error) {
      const message = (error as AxiosError<{ message?: string }>).response?.data?.message;
      toast({ title: "Could not start assessment", description: message ?? "Please try again.", variant: "destructive" });
    } finally {
      setIsStarting(false);
    }
  };

  const reset = () => {
    setOutcome(null);
    setAttempt(null);
    setSelectedTopic(null);
  };

  // ── Result ─────────────────────────────────────────
  if (outcome) return <QuizResult outcome={outcome} onRetake={reset} />;

  // ── Exam ───────────────────────────────────────────
  if (attempt) {
    const question = attempt.questions[currentQ]!;
    const lowTime = secondsLeft <= 60;
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="glass-card sticky top-2 z-10 flex flex-wrap items-center justify-between gap-4 rounded-xl px-5 py-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Topic</p>
            <p className="font-semibold text-foreground">{attempt.topic.label}</p>
          </div>
          <div className="text-center">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Answered</p>
            <p className="font-semibold tabular-nums text-foreground">
              {attempted}/{attempt.questions.length}
            </p>
          </div>
          <div
            className={cn(
              "flex items-center gap-2 rounded-lg px-3 py-1.5 font-mono text-lg font-semibold tabular-nums",
              lowTime ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground",
            )}
            aria-live="polite"
            aria-label={`Time left ${formatClock(secondsLeft)}`}
          >
            <Timer className="h-4 w-4" />
            {formatClock(secondsLeft)}
          </div>
        </div>

        <Progress value={((currentQ + 1) / attempt.questions.length) * 100} className="h-1.5" />

        <QuizQuestion
          question={question.question}
          options={question.options}
          questionType={question.type}
          current={currentQ}
          total={attempt.questions.length}
          selectedAnswer={answers[currentQ] ?? null}
          onSelectAnswer={(i) =>
            setAnswers((prev) => prev.map((a, idx) => (idx === currentQ ? i : a)))
          }
        />

        <div className="glass-card rounded-xl p-4">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">Questions</p>
          <div className="flex flex-wrap gap-2">
            {attempt.questions.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setCurrentQ(i)}
                aria-label={`Go to question ${i + 1}${answers[i] !== null ? " (answered)" : ""}`}
                aria-current={i === currentQ}
                className={cn(
                  "h-9 w-9 rounded-md border text-sm font-medium transition-colors",
                  i === currentQ
                    ? "border-primary bg-primary text-primary-foreground"
                    : answers[i] !== null
                      ? "border-accent/40 bg-accent/10 text-foreground"
                      : "border-border bg-background text-foreground hover:border-primary/40",
                )}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap justify-between gap-2">
          <div className="flex gap-2">
            <Button variant="outline" disabled={currentQ === 0} onClick={() => setCurrentQ((q) => q - 1)}>
              Previous
            </Button>
            <Button
              variant="ghost"
              disabled={answers[currentQ] === null}
              onClick={() => setAnswers((prev) => prev.map((a, idx) => (idx === currentQ ? null : a)))}
            >
              Clear
            </Button>
            <Button
              variant="outline"
              disabled={currentQ >= attempt.questions.length - 1}
              onClick={() => setCurrentQ((q) => q + 1)}
            >
              Next
            </Button>
          </div>
          <Button onClick={() => setConfirmSubmit(true)} disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Submit
          </Button>
        </div>

        <AlertDialog open={confirmSubmit} onOpenChange={setConfirmSubmit}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Submit your answers?</AlertDialogTitle>
              <AlertDialogDescription>
                {attempted < attempt.questions.length
                  ? `You've answered ${attempted} of ${attempt.questions.length}. Unanswered questions count as wrong.`
                  : "You've answered every question. You can't change answers after submitting."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep going</AlertDialogCancel>
              <AlertDialogAction onClick={() => void submit()}>Submit</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  // ── Setup + history ────────────────────────────────
  const history = historyQuery.data ?? [];
  const verifiedCount = config?.topics.filter((t) => t.verified).length ?? 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Skill assessments</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Timed, single-topic tests graded on the server. Score {config?.passMark ?? 75}% or more to earn a
            verified badge that recruiters see on your profile.
          </p>
        </div>
        {config && (
          <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <BadgeCheck className="h-4 w-4 text-accent" />
            {verifiedCount} of {config.topics.length} skills verified
          </p>
        )}
      </header>

      <Tabs defaultValue="take">
        <TabsList>
          <TabsTrigger value="take">
            <ClipboardCheck className="mr-1.5 h-4 w-4" /> Take a test
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="mr-1.5 h-4 w-4" /> History{history.length > 0 ? ` (${history.length})` : ""}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="take" className="mt-5 space-y-5">
          {topicsQuery.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-28 animate-pulse rounded-xl border border-border bg-card" />
              ))}
            </div>
          ) : topicsQuery.isError || !config ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              Could not load assessments.{" "}
              <button type="button" className="font-medium underline" onClick={() => void topicsQuery.refetch()}>
                Try again
              </button>
            </div>
          ) : (
            <>
              <AssessmentSkillSearch
                topics={config.topics}
                knownSkills={config.knownSkills ?? []}
                myRequests={config.myRequests ?? []}
                onPickTopic={(key) => {
                  setSelectedTopic(key);
                  // Bring the start button into view once a tested skill is picked.
                  window.setTimeout(
                    () => document.getElementById("assessment-start")?.scrollIntoView({ behavior: "smooth", block: "center" }),
                    50,
                  );
                }}
              />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Choose a topic">
                {config.topics.map((t) => {
                  const on = t.key === selectedTopic;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setSelectedTopic(t.key)}
                      className={cn(
                        "glass-card flex flex-col rounded-xl p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        on ? "border-primary ring-1 ring-primary" : "hover:border-primary/40",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-foreground">{t.label}</span>
                        {t.verified && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
                            <BadgeCheck className="h-3 w-3" /> Verified
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{t.description}</p>
                      <p className="mt-auto pt-3 text-xs text-muted-foreground">
                        {t.bestScore === null
                          ? `${t.questionCount} questions in bank · not attempted`
                          : `Best ${t.bestScore}% · ${t.attempts} attempt${t.attempts === 1 ? "" : "s"}`}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div id="assessment-start" className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
                <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Questions</p>
                    <p className="mt-1 flex h-9 items-center text-lg font-semibold tabular-nums text-foreground" aria-live="polite">
                      {questionCount}
                    </p>
                    {cappedByBank && (
                      <p className="text-xs text-muted-foreground">All {topic?.questionCount} in this topic's bank</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Time limit</p>
                    <div className="mt-1 flex items-center gap-2">
                    <AlarmClock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <Select value={String(durationMinutes)} onValueChange={(v) => setDurationMinutes(Number(v))}>
                      <SelectTrigger className="h-9 w-[140px] font-medium" aria-label="Time limit">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(config.durationOptionsMinutes ?? [15]).map((m) => (
                          <SelectItem key={m} value={String(m)}>
                            {formatMinutes(m)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    </div>
                  </div>
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-accent" /> One best answer per question
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-accent" /> Auto-submits when time runs out
                    </li>
                  </ul>
                </div>
                <Button onClick={() => void start()} disabled={!topic || isStarting} size="lg">
                  {isStarting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {topic ? `Start ${topic.label} test` : "Choose a topic"}
                </Button>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-5">
          {historyQuery.isLoading ? (
            <div className="h-40 animate-pulse rounded-xl border border-border bg-card" />
          ) : history.length === 0 ? (
            <EmptyState
              icon={History}
              title="No attempts yet"
              description="Your submitted assessments and scores will appear here."
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Topic</th>
                    <th className="px-4 py-3 font-medium">Score</th>
                    <th className="hidden px-4 py-3 font-medium sm:table-cell">Correct</th>
                    <th className="hidden px-4 py-3 font-medium sm:table-cell">Time</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {history.map((r) => (
                    <tr key={r.id} className="bg-card">
                      <td className="px-4 py-3 font-medium text-foreground">{r.topicLabel}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                            r.passed ? "bg-accent/10 text-accent" : "bg-muted text-muted-foreground",
                          )}
                        >
                          {r.passed && <BadgeCheck className="h-3 w-3" />}
                          {r.score}%
                        </span>
                      </td>
                      <td className="hidden px-4 py-3 tabular-nums text-muted-foreground sm:table-cell">
                        {r.correctCount}/{r.totalQuestions}
                      </td>
                      <td className="hidden px-4 py-3 tabular-nums text-muted-foreground sm:table-cell">
                        {formatClock(r.timeSpentSeconds)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(r.submittedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SkillEvaluation;
