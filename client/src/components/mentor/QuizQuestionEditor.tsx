import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { QuizQuestion } from "@/services/quiz.service";
import { cn } from "@/lib/utils";
import { ArrowDown, ArrowUp, CheckCircle2, Circle, Plus, Trash2, X } from "lucide-react";

interface QuizQuestionEditorProps {
  question: QuizQuestion;
  index: number;
  total: number;
  readOnly: boolean;
  error?: string | undefined;
  onChange: (q: QuizQuestion) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}

const MAX_OPTIONS = 6;

const QuizQuestionEditor = ({ question: q, index, total, readOnly, error, onChange, onMove, onRemove }: QuizQuestionEditorProps) => {
  const set = (patch: Partial<QuizQuestion>) => onChange({ ...q, ...patch });

  const removeOption = (i: number) => {
    const options = q.options.filter((_, j) => j !== i);
    const correctIndex = q.correctIndex == null ? null : q.correctIndex === i ? null : q.correctIndex > i ? q.correctIndex - 1 : q.correctIndex;
    set({ options, correctIndex });
  };

  return (
    <div className={cn("space-y-4 rounded-xl border bg-card p-5 shadow-card", error ? "border-destructive/60" : "border-border")}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">
          Question {index + 1}
          <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            {q.type === "mcq" ? "Multiple choice · auto-graded" : "Short answer · you grade"}
          </span>
        </p>
        {!readOnly && (
          <div className="flex items-center gap-1">
            <Button type="button" size="icon" variant="ghost" className="h-8 w-8" disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move up">
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="h-8 w-8" disabled={index === total - 1} onClick={() => onMove(1)} aria-label="Move down">
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={onRemove} aria-label="Delete question">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      <Textarea
        value={q.text}
        onChange={(e) => set({ text: e.target.value })}
        placeholder="Ask something specific…"
        rows={2}
        maxLength={2000}
        disabled={readOnly}
        aria-label={`Question ${index + 1} text`}
      />

      {q.type === "mcq" ? (
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Options — click the circle to mark the correct one</Label>
          {q.options.map((opt, i) => {
            const correct = q.correctIndex === i;
            return (
              <div key={i} className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => set({ correctIndex: i })}
                  className={cn("shrink-0 rounded-full", correct ? "text-emerald-600" : "text-muted-foreground/50 hover:text-muted-foreground")}
                  aria-label={`Mark option ${i + 1} correct`}
                  aria-pressed={correct}
                >
                  {correct ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                </button>
                <Input
                  value={opt}
                  onChange={(e) => set({ options: q.options.map((o, j) => (j === i ? e.target.value : o)) })}
                  placeholder={`Option ${i + 1}`}
                  maxLength={500}
                  disabled={readOnly}
                  className={cn(correct && "border-emerald-500/50")}
                />
                {!readOnly && q.options.length > 2 && (
                  <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => removeOption(i)} aria-label={`Remove option ${i + 1}`}>
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            );
          })}
          {!readOnly && q.options.length < MAX_OPTIONS && (
            <Button type="button" size="sm" variant="ghost" onClick={() => set({ options: [...q.options, ""] })}>
              <Plus className="mr-1 h-4 w-4" /> Add option
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Reference answer (only you see this while grading)</Label>
          <Textarea
            value={q.sampleAnswer}
            onChange={(e) => set({ sampleAnswer: e.target.value })}
            rows={2}
            maxLength={2000}
            disabled={readOnly}
            placeholder="What a full-marks answer should cover"
          />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Explanation (shown after the student passes or runs out of attempts)</Label>
          <Input value={q.explanation} onChange={(e) => set({ explanation: e.target.value })} maxLength={2000} disabled={readOnly} placeholder="Optional" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Points</Label>
          <Input
            type="number"
            min={1}
            max={100}
            value={q.points}
            disabled={readOnly}
            onChange={(e) => set({ points: Math.max(1, Math.min(100, Number(e.target.value) || 1)) })}
          />
        </div>
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
};

export default QuizQuestionEditor;
