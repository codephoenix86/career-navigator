import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bot,
  CheckCircle2,
  History,
  Lightbulb,
  RotateCcw,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import {
  mockInterviewService,
  type InterviewEvaluationResult,
  type InterviewQuestionTurn,
} from "@/services/mockInterview.service";
import { useToast } from "@/hooks/use-toast";

export interface CompletedInterviewTurn {
  roundNumber: number;
  question: string;
  context: string;
  expectedTopics: string[];
  studentResponse: string;
  evaluation: InterviewEvaluationResult;
}

interface InterviewSessionChatProps {
  trackTitle: string;
  initialTurn: InterviewQuestionTurn;
  onReset: () => void;
}

export default function InterviewSessionChat({
  trackTitle,
  initialTurn,
  onReset,
}: InterviewSessionChatProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [currentTurn, setCurrentTurn] =
    useState<InterviewQuestionTurn>(initialTurn);
  const [history, setHistory] = useState<CompletedInterviewTurn[]>([]);
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const completedRounds = history.length;
  const totalRounds = currentTurn.totalRounds;
  const progressPct = Math.round((completedRounds / totalRounds) * 100);

  const averageScore =
    history.length > 0
      ? Number(
          (
            history.reduce((sum, item) => sum + item.evaluation.score, 0) /
            history.length
          ).toFixed(1),
        )
      : 0;

  const handleSubmitAnswer = async () => {
    const trimmed = answer.trim();
    if (!trimmed || submitting || currentTurn.isCompleted) return;

    try {
      setSubmitting(true);

      // Evaluate current response and advance to next round in parallel
      const [evaluation, nextTurn] = await Promise.all([
        mockInterviewService.evaluateInterview({
          sessionId: currentTurn.sessionId,
          question: currentTurn.question,
          studentResponse: trimmed,
          expectedTopics: currentTurn.expectedTopics,
          jobContext: trackTitle,
        }),
        mockInterviewService.respondInterview({
          sessionId: currentTurn.sessionId,
          studentResponse: trimmed,
        }),
      ]);

      setHistory((prev) => [
        ...prev,
        {
          roundNumber: currentTurn.roundNumber,
          question: currentTurn.question,
          context: currentTurn.context,
          expectedTopics: currentTurn.expectedTopics,
          studentResponse: trimmed,
          evaluation,
        },
      ]);
      setCurrentTurn(nextTurn);
      setAnswer("");
    } catch {
      toast({
        title: "Submission failed",
        description: "Could not evaluate your response. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="glass-card rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              {trackTitle}
            </h2>
            <p className="text-xs text-muted-foreground">
              {currentTurn.isCompleted
                ? `Completed all ${totalRounds} rounds`
                : `Round ${currentTurn.roundNumber} of ${totalRounds}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <Badge variant="outline">Avg Score: {averageScore}/10</Badge>
            )}
            <Button size="sm" variant="outline" onClick={onReset}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              New Interview
            </Button>
          </div>
        </div>
        <Progress value={progressPct} className="h-2" />
      </section>

      <div className="space-y-4">
        {history.map((turn) => (
          <div
            key={turn.roundNumber}
            className="glass-card rounded-xl p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Bot className="h-4 w-4" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Round {turn.roundNumber} Question
                  </span>
                </div>
                <p className="text-sm font-medium text-foreground">
                  {turn.question}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 pl-4 border-l-2 border-border">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
                <User className="h-3.5 w-3.5" />
              </div>
              <p className="text-sm text-foreground/90 whitespace-pre-wrap">
                {turn.studentResponse}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-background/60 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  Per-Turn Feedback
                </span>
                <Badge
                  variant={
                    turn.evaluation.score >= 7
                      ? "default"
                      : turn.evaluation.score >= 5
                        ? "secondary"
                        : "destructive"
                  }
                >
                  Score: {turn.evaluation.score}/10
                </Badge>
              </div>

              <p className="text-xs text-muted-foreground">
                {turn.evaluation.feedback}
              </p>

              <div className="grid gap-3 md:grid-cols-2 text-xs">
                {turn.evaluation.strongPoints.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-medium text-emerald-600 dark:text-emerald-400">
                      Strong Points
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
                      {turn.evaluation.strongPoints.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {turn.evaluation.improvementAreas.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-medium text-amber-600 dark:text-amber-400">
                      Areas to Improve
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
                      {turn.evaluation.improvementAreas.map((area, idx) => (
                        <li key={idx}>{area}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {turn.evaluation.suggestedAnswerOutline && (
                <div className="rounded-md bg-muted/60 p-2.5 text-xs text-muted-foreground flex items-start gap-2">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-foreground">Suggested outline:</strong>{" "}
                    {turn.evaluation.suggestedAnswerOutline}
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}

        {!currentTurn.isCompleted ? (
          <section className="glass-card rounded-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Bot className="h-4 w-4" />
              </div>
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">
                    Round {currentTurn.roundNumber} of {totalRounds}
                  </Badge>
                  {currentTurn.context && (
                    <span className="text-xs text-muted-foreground">
                      {currentTurn.context}
                    </span>
                  )}
                </div>
                <p className="text-base font-medium text-foreground">
                  {currentTurn.question}
                </p>
                {currentTurn.expectedTopics.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {currentTurn.expectedTopics.map((topic) => (
                      <Badge key={topic} variant="secondary" className="text-xs">
                        {topic}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <Textarea
                rows={5}
                placeholder="Type your interview response here... Include concrete examples, trade-offs, and technical details."
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                disabled={submitting}
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">
                  {answer.trim().split(/\s+/).filter(Boolean).length} words
                </span>
                <Button
                  onClick={() => void handleSubmitAnswer()}
                  disabled={!answer.trim() || submitting}
                >
                  <Send className="mr-2 h-4 w-4" />
                  {submitting ? "Evaluating response..." : "Submit Answer"}
                </Button>
              </div>
            </div>
          </section>
        ) : (
          <section className="glass-card rounded-xl p-6 space-y-4 border-primary/30">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-semibold text-foreground flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  Mock Interview Complete
                </h3>
                <p className="text-sm text-muted-foreground">
                  You completed {history.length} rounds for{" "}
                  <span className="font-medium text-foreground">{trackTitle}</span>.
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Overall Score</p>
                <p className="text-2xl font-bold text-primary">
                  {averageScore} / 10
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={onReset}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Practice Another Interview
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/student/interview/history")}
              >
                <History className="mr-2 h-4 w-4" />
                View Interview History
              </Button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
