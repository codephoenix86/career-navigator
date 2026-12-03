import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import QuizQuestionEditor from "@/components/mentor/QuizQuestionEditor";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { quizService, type MentorQuiz, type QuizQuestion } from "@/services/quiz.service";
import { ArrowLeft, BarChart3, ListChecks, Loader2, Lock, PenLine, Save, Trash2 } from "lucide-react";

type Settings = { title: string; description: string; maxAttempts: number; passingScore: number };

const blank = (type: QuizQuestion["type"]): QuizQuestion => ({
  text: "",
  type,
  options: type === "mcq" ? ["", ""] : [],
  correctIndex: null,
  sampleAnswer: "",
  explanation: "",
  points: type === "mcq" ? 1 : 3,
});

const settingsOf = (q: MentorQuiz): Settings => ({
  title: q.title,
  description: q.description,
  maxAttempts: q.maxAttempts,
  passingScore: q.passingScore,
});

const validate = (qs: QuizQuestion[]) => {
  const errors: Record<number, string> = {};
  qs.forEach((q, i) => {
    if (!q.text.trim()) errors[i] = "Write the question.";
    else if (q.type === "mcq") {
      const filled = q.options.filter((o) => o.trim());
      if (filled.length !== q.options.length) errors[i] = "Fill in or remove empty options.";
      else if (q.options.length < 2) errors[i] = "Add at least two options.";
      else if (q.correctIndex == null) errors[i] = "Mark the correct option.";
    }
  });
  return errors;
};

const MentorQuizBuilderPage = () => {
  const { quizId = "" } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["mentor", "quiz", quizId],
    queryFn: () => quizService.get(quizId),
    enabled: !!quizId,
  });

  const [settings, setSettings] = useState<Settings | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!data) return;
    setSettings(settingsOf(data));
    setQuestions(data.questions);
  }, [data]);

  const errors = useMemo(() => validate(questions), [questions]);
  const dirty = useMemo(() => {
    if (!data || !settings) return false;
    return JSON.stringify(settingsOf(data)) !== JSON.stringify(settings) || JSON.stringify(data.questions) !== JSON.stringify(questions);
  }, [data, settings, questions]);
  const totalPoints = questions.reduce((s, q) => s + q.points, 0);

  if (isLoading || (!settings && !isError)) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading quiz…
      </div>
    );
  }
  if (isError || !data || !settings) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Quiz not found.{" "}
        <Link to="/mentor/quizzes" className="font-medium text-primary hover:underline">
          Back to quizzes
        </Link>
      </div>
    );
  }

  const locked = data.locked;

  const save = async (publish?: boolean) => {
    if (!settings.title.trim()) {
      toast({ title: "Give the quiz a title", variant: "destructive" });
      return;
    }
    if (!locked && Object.keys(errors).length > 0) {
      setShowErrors(true);
      toast({ title: "Fix the highlighted questions first", variant: "destructive" });
      return;
    }
    try {
      setSaving(true);
      const updated = await quizService.update(quizId, {
        ...settings,
        title: settings.title.trim(),
        ...(locked ? {} : { questions }),
        ...(publish != null ? { isPublished: publish } : {}),
      });
      queryClient.setQueryData(["mentor", "quiz", quizId], updated);
      void queryClient.invalidateQueries({ queryKey: ["mentor", "quizzes"] });
      setShowErrors(false);
      toast({
        title: publish === true ? "Quiz published — enrolled students were notified" : publish === false ? "Quiz moved back to draft" : "Quiz saved",
      });
    } catch (e) {
      toast({ title: "Could not save quiz", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      setSaving(true);
      await quizService.remove(quizId);
      void queryClient.invalidateQueries({ queryKey: ["mentor", "quizzes"] });
      toast({ title: "Quiz deleted" });
      navigate("/mentor/quizzes");
    } catch (e) {
      toast({ title: "Could not delete quiz", description: getApiErrorMessage(e), variant: "destructive" });
      setSaving(false);
    }
  };

  const move = (i: number, dir: -1 | 1) =>
    setQuestions((qs) => {
      const next = [...qs];
      const [q] = next.splice(i, 1);
      next.splice(i + dir, 0, q!);
      return next;
    });

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/mentor/quizzes">
            <ArrowLeft className="mr-1 h-4 w-4" /> All quizzes
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant={data.isPublished ? "default" : "secondary"}>{data.isPublished ? "Published" : "Draft"}</Badge>
          <Button asChild size="sm" variant="outline">
            <Link to={`/mentor/quizzes/${quizId}/results`}>
              <BarChart3 className="mr-1 h-4 w-4" /> Results
            </Link>
          </Button>
        </div>
      </div>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-card">
        <p className="text-xs text-muted-foreground">{data.courseTitle}</p>
        <div className="space-y-1.5">
          <Label htmlFor="qt">Title</Label>
          <Input id="qt" value={settings.title} maxLength={200} onChange={(e) => setSettings({ ...settings, title: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="qd">Instructions</Label>
          <Textarea
            id="qd"
            rows={2}
            maxLength={2000}
            value={settings.description}
            onChange={(e) => setSettings({ ...settings, description: e.target.value })}
            placeholder="Optional — what this quiz covers"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="qa">Attempts allowed</Label>
            <Input
              id="qa"
              type="number"
              min={1}
              max={10}
              value={settings.maxAttempts}
              onChange={(e) => setSettings({ ...settings, maxAttempts: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qp">Pass mark (%)</Label>
            <Input
              id="qp"
              type="number"
              min={0}
              max={100}
              value={settings.passingScore}
              onChange={(e) => setSettings({ ...settings, passingScore: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
            />
          </div>
        </div>
      </section>

      {locked && (
        <p className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" /> Students have already attempted this quiz, so its questions are locked to keep grades fair. You can still
          change the title, attempts and pass mark.
        </p>
      )}

      <div className="flex items-center justify-between">
        <h3 className="font-display font-semibold text-foreground">
          Questions <span className="text-sm font-normal text-muted-foreground">· {questions.length} · {totalPoints} pts</span>
        </h3>
      </div>

      {questions.length === 0 && (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No questions yet. Add a multiple-choice or short-answer question below.
        </div>
      )}

      <div className="space-y-4">
        {questions.map((q, i) => (
          <QuizQuestionEditor
            key={q.id ?? `new-${i}`}
            question={q}
            index={i}
            total={questions.length}
            readOnly={locked}
            error={showErrors ? errors[i] : undefined}
            onChange={(nq) => setQuestions((qs) => qs.map((x, j) => (j === i ? nq : x)))}
            onMove={(dir) => move(i, dir)}
            onRemove={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
          />
        ))}
      </div>

      {!locked && questions.length < 50 && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setQuestions((qs) => [...qs, blank("mcq")])}>
            <ListChecks className="mr-1 h-4 w-4" /> Add multiple choice
          </Button>
          <Button type="button" variant="outline" onClick={() => setQuestions((qs) => [...qs, blank("short_answer")])}>
            <PenLine className="mr-1 h-4 w-4" /> Add short answer
          </Button>
        </div>
      )}

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur">
        <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)} disabled={saving}>
          <Trash2 className="mr-1 h-4 w-4" /> Delete
        </Button>
        <div className="flex items-center gap-2">
          {dirty && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
          <Button type="button" variant="outline" onClick={() => void save()} disabled={saving || !dirty}>
            <Save className="mr-1 h-4 w-4" /> Save
          </Button>
          <Button type="button" onClick={() => void save(!data.isPublished)} disabled={saving || (!data.isPublished && questions.length === 0)}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {data.isPublished ? "Unpublish" : dirty ? "Save & publish" : "Publish"}
          </Button>
        </div>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={(o) => !saving && setConfirmDelete(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{data.title}"?</AlertDialogTitle>
            <AlertDialogDescription>
              The quiz and every student attempt on it will be removed. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Keep quiz</AlertDialogCancel>
            <AlertDialogAction onClick={() => void remove()} disabled={saving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete quiz
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default MentorQuizBuilderPage;
