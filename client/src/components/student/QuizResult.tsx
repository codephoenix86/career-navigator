import { useState } from "react";
import { BadgeCheck, CheckCircle2, ChevronDown, MinusCircle, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import InlineCode from "@/components/student/InlineCode";
import type { AssessmentOutcome } from "@/services/assessment.service";
import { cn } from "@/lib/utils";

interface QuizResultProps {
  outcome: AssessmentOutcome;
  onRetake: () => void;
}

const formatDuration = (s: number) => `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;

const QuizResult = ({ outcome, onRetake }: QuizResultProps) => {
  const [filter, setFilter] = useState<"all" | "wrong">("wrong");
  const wrong = outcome.review.filter((r) => r.selected !== r.correct);
  const skipped = outcome.review.filter((r) => r.selected === null).length;
  const items = filter === "wrong" ? wrong : outcome.review;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Score */}
      <section className="glass-card rounded-xl p-6 sm:p-8">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          <div
            className="relative grid h-28 w-28 shrink-0 place-items-center rounded-full"
            style={{
              background: `conic-gradient(hsl(var(--${outcome.passed ? "accent" : "chart-4"})) ${outcome.score * 3.6}deg, hsl(var(--muted)) 0deg)`,
            }}
            aria-label={`Score ${outcome.score} percent`}
          >
            <div className="grid h-[5.5rem] w-[5.5rem] place-items-center rounded-full bg-card">
              <span className="font-display text-3xl font-bold tabular-nums text-foreground">
                {outcome.score}%
              </span>
            </div>
          </div>
          <div className="flex-1 text-center sm:text-left">
            <p className="text-sm text-muted-foreground">{outcome.topic.label} assessment</p>
            <h2 className="mt-1 text-2xl font-semibold text-foreground">
              {outcome.passed ? "You passed" : "Not quite yet"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {outcome.correctCount} of {outcome.totalQuestions} correct · pass mark {outcome.passMark}% ·{" "}
              {formatDuration(outcome.timeSpentSeconds)}
            </p>
          </div>
        </div>

        {outcome.newlyVerified.length > 0 ? (
          <div className="mt-6 flex items-start gap-3 rounded-lg border border-accent/30 bg-accent/[0.06] p-4">
            <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <div>
              <p className="font-medium text-foreground">
                {outcome.newlyVerified.join(" & ")} verified on your profile
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Recruiters and peers now see a verified badge next to{" "}
                {outcome.newlyVerified.length > 1 ? "these skills" : "this skill"}.
              </p>
            </div>
          </div>
        ) : outcome.passed ? (
          <p className="mt-6 rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
            Already verified — your badge keeps your best score.
          </p>
        ) : (
          <p className="mt-6 rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
            Score {outcome.passMark}% or more to earn a verified {outcome.topic.label} badge. Review the
            explanations below and try again.
          </p>
        )}

        <div className="mt-6 grid grid-cols-3 gap-3 text-center text-sm">
          <div className="rounded-lg bg-accent/[0.08] p-3">
            <p className="text-lg font-semibold tabular-nums text-foreground">{outcome.correctCount}</p>
            <p className="text-xs text-muted-foreground">Correct</p>
          </div>
          <div className="rounded-lg bg-destructive/[0.06] p-3">
            <p className="text-lg font-semibold tabular-nums text-foreground">{wrong.length - skipped}</p>
            <p className="text-xs text-muted-foreground">Wrong</p>
          </div>
          <div className="rounded-lg bg-muted/60 p-3">
            <p className="text-lg font-semibold tabular-nums text-foreground">{skipped}</p>
            <p className="text-xs text-muted-foreground">Skipped</p>
          </div>
        </div>

        <div className="mt-6 flex justify-center sm:justify-start">
          <Button onClick={onRetake} variant="outline">
            <RotateCcw className="mr-2 h-4 w-4" />
            Take another assessment
          </Button>
        </div>
      </section>

      {/* Review */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-semibold text-foreground">Review answers</h3>
          <div className="flex rounded-lg border border-border p-0.5 text-sm" role="group" aria-label="Filter review">
            {(["wrong", "all"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-md px-3 py-1",
                  filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f === "wrong" ? `Missed (${wrong.length})` : `All (${outcome.review.length})`}
              </button>
            ))}
          </div>
        </div>

        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Perfect score — nothing to review.
          </p>
        ) : (
          items.map((item) => {
            const isCorrect = item.selected === item.correct;
            return (
              <Collapsible key={item.index} defaultOpen={!isCorrect} className="glass-card rounded-xl">
                <CollapsibleTrigger className="group flex w-full items-start gap-3 p-4 text-left">
                  {isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                  ) : item.selected === null ? (
                    <MinusCircle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                  )}
                  <span className="flex-1 text-sm font-medium text-foreground">
                    <span className="text-muted-foreground">{item.index + 1}. </span>
                    <InlineCode text={item.question} />
                  </span>
                  <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-2 px-4 pb-4 pl-12">
                  {item.options.map((opt, i) => (
                    <div
                      key={i}
                      className={cn(
                        "rounded-md border px-3 py-2 text-sm",
                        i === item.correct
                          ? "border-accent/40 bg-accent/[0.07] text-foreground"
                          : i === item.selected
                            ? "border-destructive/40 bg-destructive/[0.05] text-foreground"
                            : "border-transparent text-muted-foreground",
                      )}
                    >
                      <span className="mr-2 font-medium">{String.fromCharCode(65 + i)}.</span>
                      <InlineCode text={opt} />
                      {i === item.correct && <span className="ml-2 text-xs font-medium text-accent">Correct</span>}
                      {i === item.selected && i !== item.correct && (
                        <span className="ml-2 text-xs font-medium text-destructive">Your answer</span>
                      )}
                    </div>
                  ))}
                  {item.explanation && (
                    <p className="pt-1 text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">Why: </span>
                      <InlineCode text={item.explanation} />
                    </p>
                  )}
                </CollapsibleContent>
              </Collapsible>
            );
          })
        )}
      </section>
    </div>
  );
};

export default QuizResult;
