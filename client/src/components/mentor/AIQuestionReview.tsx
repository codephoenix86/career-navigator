import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Edit3,
  Loader2,
  PlusCircle,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  generateAIQuestions,
  type AIDraftQuestion,
} from "@/services/mentorAssessments.service";

export interface ApprovedAssessmentQuestion {
  question: string;
  options: [string, string, string, string];
  correctAnswer: string;
  correctIndex: number;
  explanation: string;
}

interface DraftItemState extends AIDraftQuestion {
  draftId: string;
  selected: boolean;
  isEditing: boolean;
}

interface AIQuestionReviewProps {
  defaultSkill?: string;
  onApproveQuestions: (questions: ApprovedAssessmentQuestion[]) => void;
}

export function AIQuestionReview({
  defaultSkill = "",
  onApproveQuestions,
}: AIQuestionReviewProps) {
  const { toast } = useToast();

  const [skill, setSkill] = useState(defaultSkill);
  const [difficulty, setDifficulty] = useState<
    "beginner" | "intermediate" | "advanced"
  >("intermediate");
  const [count, setCount] = useState<number>(5);

  const [isGenerating, setIsGenerating] = useState(false);
  const [drafts, setDrafts] = useState<DraftItemState[]>([]);
  const [filteredDuplicates, setFilteredDuplicates] = useState<number>(0);
  const [source, setSource] = useState<"ai" | "fallback" | null>(null);

  const handleGenerate = async () => {
    const trimmedSkill = skill.trim();
    if (!trimmedSkill) {
      toast({
        title: "Skill required",
        description:
          "Enter a target skill or topic before generating questions.",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsGenerating(true);
      const res = await generateAIQuestions({
        skill: trimmedSkill,
        difficulty,
        count,
      });

      const mapped: DraftItemState[] = res.questions.map((q, idx) => ({
        ...q,
        draftId: `${Date.now()}-${idx}`,
        selected: true,
        isEditing: false,
      }));

      setDrafts(mapped);
      setFilteredDuplicates(res.filteredDuplicates);
      setSource(res.source);

      toast({
        title: "Draft questions ready for review",
        description: `Generated ${mapped.length} draft MCQs${
          res.filteredDuplicates > 0
            ? ` (${res.filteredDuplicates} near-duplicates filtered)`
            : ""
        }. Review and approve before publishing.`,
      });
    } catch {
      toast({
        title: "Generation failed",
        description: "Could not generate draft questions. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleSelect = (draftId: string) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.draftId === draftId ? { ...d, selected: !d.selected } : d,
      ),
    );
  };

  const toggleEdit = (draftId: string) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.draftId === draftId ? { ...d, isEditing: !d.isEditing } : d,
      ),
    );
  };

  const rejectDraft = (draftId: string) => {
    setDrafts((prev) => prev.filter((d) => d.draftId !== draftId));
  };

  const updateQuestionText = (draftId: string, question: string) => {
    setDrafts((prev) =>
      prev.map((d) => (d.draftId === draftId ? { ...d, question } : d)),
    );
  };

  const updateExplanation = (draftId: string, explanation: string) => {
    setDrafts((prev) =>
      prev.map((d) => (d.draftId === draftId ? { ...d, explanation } : d)),
    );
  };

  const updateOption = (draftId: string, optIndex: number, value: string) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.draftId !== draftId) return d;
        const oldOption = d.options[optIndex];
        const nextOptions = [...d.options] as [string, string, string, string];
        nextOptions[optIndex] = value;
        const nextCorrect =
          d.correctAnswer === oldOption ? value : d.correctAnswer;
        return { ...d, options: nextOptions, correctAnswer: nextCorrect };
      }),
    );
  };

  const setCorrectOption = (draftId: string, optIndex: number) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.draftId === draftId
          ? { ...d, correctAnswer: d.options[optIndex] }
          : d,
      ),
    );
  };

  const handleApproveSelected = () => {
    const approved = drafts.filter((d) => d.selected);
    if (approved.length === 0) {
      toast({
        title: "No questions selected",
        description: "Select at least one reviewed question to approve.",
        variant: "destructive",
      });
      return;
    }

    const validItems: ApprovedAssessmentQuestion[] = [];
    for (const item of approved) {
      const cleanedOptions = item.options.map((o) => o.trim()) as [
        string,
        string,
        string,
        string,
      ];
      if (!item.question.trim() || cleanedOptions.some((o) => !o)) {
        toast({
          title: "Incomplete question",
          description:
            "Every approved question must have non-empty prompt text and 4 options.",
          variant: "destructive",
        });
        return;
      }

      const foundIdx = cleanedOptions.findIndex(
        (o) => o.toLowerCase() === item.correctAnswer.trim().toLowerCase(),
      );
      const correctIndex = foundIdx >= 0 ? foundIdx : 0;

      validItems.push({
        question: item.question.trim(),
        options: cleanedOptions,
        correctAnswer: cleanedOptions[correctIndex],
        correctIndex,
        explanation: item.explanation.trim(),
      });
    }

    onApproveQuestions(validItems);
    setDrafts((prev) => prev.filter((d) => !d.selected));

    toast({
      title: `${validItems.length} question${validItems.length === 1 ? "" : "s"} approved`,
      description: "Added to your assessment bank.",
    });
  };

  const selectedCount = drafts.filter((d) => d.selected).length;

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="h-5 w-5 text-primary" />
              AI Question Generator & Review Gate
            </CardTitle>
            <CardDescription>
              Generate draft MCQs with Gemini, edit or discard items, and
              approve verified questions into your assessment.
            </CardDescription>
          </div>
          {source && (
            <Badge variant="outline">
              {source === "ai" ? "Gemini Structured Output" : "Fallback Drafts"}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Generation Controls */}
        <div className="grid gap-4 sm:grid-cols-4 items-end">
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="ai-skill-input">Skill / Topic</Label>
            <Input
              id="ai-skill-input"
              placeholder="e.g., React Hooks, SQL Indexing, Node.js"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ai-difficulty-select">Difficulty</Label>
            <select
              id="ai-difficulty-select"
              value={difficulty}
              onChange={(e) =>
                setDifficulty(
                  e.target.value as "beginner" | "intermediate" | "advanced",
                )
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ai-count-input">Count (1–15)</Label>
            <Input
              id="ai-count-input"
              type="number"
              min={1}
              max={15}
              value={count}
              onChange={(e) =>
                setCount(Math.max(1, Math.min(15, Number(e.target.value) || 1)))
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={isGenerating}
          >
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating Drafts…
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Generate Draft Questions
              </>
            )}
          </Button>

          {filteredDuplicates > 0 && (
            <span className="text-xs text-muted-foreground">
              {filteredDuplicates} duplicate question
              {filteredDuplicates === 1 ? "" : "s"} automatically filtered by
              ChromaDB
            </span>
          )}
        </div>

        {/* Mentor Review Queue */}
        {drafts.length > 0 && (
          <div className="space-y-4 border-t pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-foreground">
                Draft Review Queue ({selectedCount} of {drafts.length} selected)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDrafts([])}
                >
                  Clear All
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleApproveSelected}
                  disabled={selectedCount === 0}
                >
                  <PlusCircle className="mr-1.5 h-4 w-4" />
                  Approve Selected ({selectedCount})
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              {drafts.map((item, idx) => (
                <div
                  key={item.draftId}
                  className={`rounded-lg border p-4 space-y-3 transition-colors ${
                    item.selected
                      ? "border-primary/40 bg-primary/[0.02]"
                      : "border-border bg-muted/20 opacity-75"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={() => toggleSelect(item.draftId)}
                        className="h-4 w-4 rounded border-input"
                      />
                      Draft #{idx + 1}
                    </label>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => toggleEdit(item.draftId)}
                      >
                        {item.isEditing ? (
                          <>
                            <Check className="mr-1 h-3.5 w-3.5" /> Done
                          </>
                        ) : (
                          <>
                            <Edit3 className="mr-1 h-3.5 w-3.5" /> Edit
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => rejectDraft(item.draftId)}
                        className="text-destructive hover:text-destructive"
                        title="Reject draft"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {item.isEditing ? (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Question Prompt</Label>
                        <Textarea
                          rows={2}
                          value={item.question}
                          onChange={(e) =>
                            updateQuestionText(item.draftId, e.target.value)
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <Label className="text-xs">
                          Options (select radio button for correct answer)
                        </Label>
                        {item.options.map((opt, optIdx) => {
                          const isCorrect =
                            opt.trim().toLowerCase() ===
                            item.correctAnswer.trim().toLowerCase();
                          return (
                            <div
                              key={optIdx}
                              className="flex items-center gap-2"
                            >
                              <input
                                type="radio"
                                name={`correct-${item.draftId}`}
                                checked={isCorrect}
                                onChange={() =>
                                  setCorrectOption(item.draftId, optIdx)
                                }
                              />
                              <Input
                                value={opt}
                                onChange={(e) =>
                                  updateOption(
                                    item.draftId,
                                    optIdx,
                                    e.target.value,
                                  )
                                }
                              />
                            </div>
                          );
                        })}
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs">Explanation</Label>
                        <Textarea
                          rows={2}
                          value={item.explanation}
                          onChange={(e) =>
                            updateExplanation(item.draftId, e.target.value)
                          }
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm font-medium text-foreground">
                        {item.question}
                      </p>

                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {item.options.map((opt, optIdx) => {
                          const isCorrect =
                            opt.trim().toLowerCase() ===
                            item.correctAnswer.trim().toLowerCase();
                          return (
                            <div
                              key={optIdx}
                              className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs ${
                                isCorrect
                                  ? "border-emerald-500/40 bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-300"
                                  : "border-border bg-background text-muted-foreground"
                              }`}
                            >
                              {isCorrect ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              ) : (
                                <X className="h-3.5 w-3.5 shrink-0 opacity-30" />
                              )}
                              <span>{opt}</span>
                            </div>
                          );
                        })}
                      </div>

                      {item.explanation && (
                        <p className="text-xs text-muted-foreground bg-muted/40 rounded-md px-3 py-2">
                          <strong className="text-foreground">
                            Explanation:
                          </strong>{" "}
                          {item.explanation}
                        </p>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default AIQuestionReview;
