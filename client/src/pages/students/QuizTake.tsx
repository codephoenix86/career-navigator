import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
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
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { quizService, type StudentQuiz } from "@/services/quiz.service";
import { cn } from "@/lib/utils";
import { ArrowLeft, CheckCircle2, Hourglass, Loader2, RotateCcw, XCircle } from "lucide-react";

type Answers = Record<string, { selectedIndex?: number; text?: string }>;

const AttemptReview = ({ quiz, attempt }: { quiz: StudentQuiz; attempt: StudentQuiz["attempts"][number] }) => (
  <ol className="space-y-3">
    {quiz.questions.map((q, i) => {
      const a = attempt.answers.find((x) => x.questionId === q.id);
      return (
        <li key={q.id} className="space-y-2 rounded-lg border border-border p-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-foreground">
              {i + 1}. {q.text}
            </p>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {a?.awardedPoints == null ? "—" : a.awardedPoints}/{q.points}
            </span>
          </div>
          {q.type === "mcq" ? (
            <ul className="space-y-1 text-sm">
              {q.options.map((o, j) => {
                const picked = a?.selectedIndex === j;
                const correct = quiz.revealAnswers && q.correctIndex === j;
                return (
                  <li
                    key={j}
                    className={cn(
                      "flex items-center gap-2 rounded px-2 py-1 text-muted-foreground",
                      correct && "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
                      picked && a?.correct === false && "bg-destructive/10 text-destructive",
                      picked && a?.correct === true && "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
                    )}
                  >
                    {picked ? a?.correct ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" /> : <span className="w-4" />}
                    {o}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="whitespace-pre-wrap rounded bg-muted/50 p-3 text-sm text-foreground">
              {a?.text || <span className="text-muted-foreground">Left blank</span>}
            </p>
          )}
          {quiz.revealAnswers && q.explanation && <p className="text-xs text-muted-foreground">💡 {q.explanation}</p>}
        </li>
      );
    })}
  </ol>
);

const QuizTake = () => {
  const { courseId = "", quizId = "" } = useParams<{ courseId: string; quizId: string }>();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const key = ["student", "quiz", quizId];
  const { data: quiz, isLoading, isError } = useQuery({ queryKey: key, queryFn: () => quizService.getForStudent(quizId), enabled: !!quizId });

  const [taking, setTaking] = useState(false);
  const [answers, setAnswers] = useState<Answers>({});
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading quiz…
      </div>
    );
  }
  if (isError || !quiz) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        This quiz isn't available. You may need to enroll in the course first.{" "}
        <Link to={`/student/courses/${courseId}`} className="font-medium text-primary hover:underline">
          Back to course
        </Link>
      </div>
    );
  }

  const latest = quiz.attempts[0];
  const used = quiz.attempts.length;
  const left = quiz.maxAttempts - used;
  const passed = quiz.attempts.some((a) => a.passed);
  const canAttempt = left > 0 && !passed;
  const answeredCount = quiz.questions.filter((q) =>
    q.type === "mcq" ? answers[q.id]?.selectedIndex != null : !!answers[q.id]?.text?.trim(),
  ).length;
  const showForm = taking || (used === 0 && canAttempt);

  const submit = async () => {
    try {
      setSubmitting(true);
      const result = await quizService.submit(
        quizId,
        quiz.questions.map((q) => ({
          questionId: q.id,
          ...(q.type === "mcq" ? { selectedIndex: answers[q.id]?.selectedIndex ?? null } : { text: answers[q.id]?.text ?? "" }),
        })),
      );
      queryClient.setQueryData(key, result);
      void queryClient.invalidateQueries({ queryKey: ["student", "course-quizzes", courseId] });
      setTaking(false);
      setAnswers({});
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast({ title: "Could not submit quiz", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setSubmitting(false);
      setConfirm(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to={`/student/courses/${courseId}`}>
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to course
          </Link>
        </Button>
        <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">{quiz.title}</h2>
        {quiz.description && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{quiz.description}</p>}
        <p className="mt-2 text-xs text-muted-foreground">
          {quiz.questions.length} questions · {quiz.totalPoints} pts · pass mark {quiz.passingScore}% · {left} of {quiz.maxAttempts} attempts left
        </p>
      </div>

      {!showForm && latest && (
        <section
          className={cn(
            "rounded-xl border p-5",
            latest.status === "pending_review"
              ? "border-sky-500/30 bg-sky-500/5"
              : latest.passed
                ? "border-emerald-500/30 bg-emerald-500/5"
                : "border-amber-500/30 bg-amber-500/5",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 font-semibold text-foreground">
                {latest.status === "pending_review" ? (
                  <>
                    <Hourglass className="h-4 w-4 text-sky-600" /> Submitted — your mentor will grade the written answers
                  </>
                ) : latest.passed ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Passed with {latest.percentage}%
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-amber-600" /> {latest.percentage}% — pass mark is {quiz.passingScore}%
                  </>
                )}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Attempt {latest.attemptNumber}: {latest.score}/{latest.maxScore} points
                {latest.status === "pending_review" && " so far"}
              </p>
              {latest.feedback && (
                <p className="mt-2 rounded bg-background/60 p-2 text-sm text-foreground">
                  <span className="font-medium">Mentor feedback:</span> {latest.feedback}
                </p>
              )}
            </div>
            {canAttempt && latest.status !== "pending_review" && (
              <Button onClick={() => setTaking(true)}>
                <RotateCcw className="mr-1 h-4 w-4" /> Try again
              </Button>
            )}
          </div>
          {!quiz.revealAnswers && latest.status === "graded" && !latest.passed && (
            <p className="mt-3 text-xs text-muted-foreground">Correct answers are shown once you pass or use all your attempts.</p>
          )}
        </section>
      )}

      {showForm ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setConfirm(true);
          }}
        >
          <div className="sticky top-2 z-10 rounded-lg border border-border bg-card/95 p-3 backdrop-blur">
            <div className="mb-1 flex justify-between text-xs text-muted-foreground">
              <span>
                Attempt {used + 1} of {quiz.maxAttempts}
              </span>
              <span>
                {answeredCount}/{quiz.questions.length} answered
              </span>
            </div>
            <Progress value={(answeredCount / Math.max(1, quiz.questions.length)) * 100} className="h-1.5" />
          </div>

          {quiz.questions.map((q, i) => (
            <fieldset key={q.id} className="space-y-3 rounded-xl border border-border bg-card p-5">
              <legend className="sr-only">Question {i + 1}</legend>
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-foreground">
                  {i + 1}. {q.text}
                </p>
                <span className="shrink-0 text-xs text-muted-foreground">{q.points} pts</span>
              </div>
              {q.type === "mcq" ? (
                <div className="space-y-2">
                  {q.options.map((o, j) => {
                    const checked = answers[q.id]?.selectedIndex === j;
                    return (
                      <label
                        key={j}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors",
                          checked ? "border-primary bg-primary/5 text-foreground" : "border-border text-muted-foreground hover:bg-muted/40",
                        )}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={checked}
                          onChange={() => setAnswers((a) => ({ ...a, [q.id]: { selectedIndex: j } }))}
                          className="accent-primary"
                        />
                        {o}
                      </label>
                    );
                  })}
                </div>
              ) : (
                <Textarea
                  rows={4}
                  maxLength={5000}
                  value={answers[q.id]?.text ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: { text: e.target.value } }))}
                  placeholder="Write your answer…"
                  aria-label={`Answer to question ${i + 1}`}
                />
              )}
            </fieldset>
          ))}

          <div className="flex justify-end gap-2">
            {used > 0 && (
              <Button type="button" variant="outline" onClick={() => setTaking(false)}>
                Cancel
              </Button>
            )}
            <Button type="submit" disabled={submitting}>
              Submit answers
            </Button>
          </div>
        </form>
      ) : (
        latest && (
          <section className="space-y-3">
            <h3 className="font-display font-semibold text-foreground">Your latest answers</h3>
            <AttemptReview quiz={quiz} attempt={latest} />
          </section>
        )
      )}

      <AlertDialog open={confirm} onOpenChange={(o) => !submitting && setConfirm(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit attempt {used + 1}?</AlertDialogTitle>
            <AlertDialogDescription>
              {answeredCount < quiz.questions.length
                ? `You've left ${quiz.questions.length - answeredCount} question(s) unanswered — they'll score zero. `
                : ""}
              This uses one of your {quiz.maxAttempts} attempts.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Keep working</AlertDialogCancel>
            <AlertDialogAction onClick={() => void submit()} disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default QuizTake;
