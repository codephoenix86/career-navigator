import InlineCode from "@/components/student/InlineCode";
import type { AssessmentQuestionType } from "@/services/assessment.service";
import { cn } from "@/lib/utils";

const TYPE_LABEL: Record<AssessmentQuestionType, string> = {
  concept: "Concept",
  code: "Code",
  debug: "Debugging",
  scenario: "Scenario",
};

interface QuizQuestionProps {
  question: string;
  options: string[];
  questionType: AssessmentQuestionType;
  current: number;
  total: number;
  selectedAnswer: number | null;
  onSelectAnswer: (idx: number) => void;
}

const QuizQuestion = ({
  question,
  options,
  questionType,
  current,
  total,
  selectedAnswer,
  onSelectAnswer,
}: QuizQuestionProps) => (
  <section className="glass-card rounded-xl p-6" aria-label={`Question ${current + 1} of ${total}`}>
    <div className="mb-4 flex items-center justify-between text-xs">
      <span className="font-medium text-muted-foreground">
        Question {current + 1} of {total}
      </span>
      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-medium text-primary">
        {TYPE_LABEL[questionType]}
      </span>
    </div>

    <h3 className="mb-5 text-base font-semibold leading-relaxed text-foreground">
      <InlineCode text={question} />
    </h3>

    <div className="space-y-2" role="radiogroup" aria-label="Answer options">
      {options.map((opt, i) => {
        const selected = selectedAnswer === i;
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelectAnswer(i)}
            className={cn(
              "flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "border-primary bg-primary/[0.07] text-foreground"
                : "border-border text-foreground hover:border-primary/50 hover:bg-muted/40",
            )}
          >
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold",
                selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              )}
            >
              {String.fromCharCode(65 + i)}
            </span>
            <span className="pt-0.5">
              <InlineCode text={opt} />
            </span>
          </button>
        );
      })}
    </div>
  </section>
);

export default QuizQuestion;
