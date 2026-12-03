import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { quizService } from "@/services/quiz.service";
import { BarChart3, ClipboardCheck, FilePenLine, Inbox, Loader2, Plus } from "lucide-react";

const MentorQuizzes = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [courseFilter, setCourseFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ courseId: "", title: "" });
  const [creating, setCreating] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["mentor", "quizzes"], queryFn: quizService.list });

  const quizzes = (data?.quizzes ?? []).filter((q) => courseFilter === "all" || q.courseId === courseFilter);
  const pending = (data?.quizzes ?? []).reduce((s, q) => s + q.stats.pendingReview, 0);

  const create = async () => {
    if (!form.courseId || !form.title.trim()) return;
    try {
      setCreating(true);
      const quiz = await quizService.create(form.courseId, { title: form.title.trim() });
      navigate(`/mentor/quizzes/${quiz.id}`);
    } catch (e) {
      toast({ title: "Could not create quiz", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Select value={courseFilter} onValueChange={setCourseFilter}>
            <SelectTrigger className="w-56" aria-label="Filter by course">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All courses</SelectItem>
              {(data?.courses ?? []).map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          onClick={() => {
            setForm({ courseId: courseFilter !== "all" ? courseFilter : (data?.courses[0]?.id ?? ""), title: "" });
            setCreateOpen(true);
          }}
          disabled={!data || data.courses.length === 0}
        >
          <Plus className="mr-1 h-4 w-4" /> New quiz
        </Button>
      </div>

      {pending > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/5 px-4 py-3 text-sm text-foreground">
          <Inbox className="h-4 w-4 text-sky-600" />
          {pending} submission{pending === 1 ? "" : "s"} waiting for you to grade short answers.
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading quizzes…
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm">
          <p className="text-muted-foreground">Couldn't load quizzes.</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      ) : quizzes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <ClipboardCheck className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
          <p className="font-medium text-foreground">No quizzes yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {data?.courses.length
              ? "Create a quiz to check what your students have learned. Multiple choice is graded automatically."
              : "Create a course first, then add quizzes to it."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {quizzes.map((q) => (
            <div key={q.id} className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-foreground">{q.title}</h3>
                  <p className="truncate text-xs text-muted-foreground">{q.courseTitle}</p>
                </div>
                <Badge variant={q.isPublished ? "default" : "secondary"} className="shrink-0">
                  {q.isPublished ? "Published" : "Draft"}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {q.questionCount} question{q.questionCount === 1 ? "" : "s"} · {q.totalPoints} pts · pass {q.passingScore}% ·{" "}
                {q.maxAttempts} attempt{q.maxAttempts === 1 ? "" : "s"}
              </p>

              <dl className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-3 text-center">
                <div>
                  <dt className="text-[11px] text-muted-foreground">Attempted</dt>
                  <dd className="text-sm font-semibold tabular-nums text-foreground">
                    {q.stats.students}/{q.enrolled}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">Avg. best</dt>
                  <dd className="text-sm font-semibold tabular-nums text-foreground">
                    {q.stats.averageBest == null ? "—" : `${q.stats.averageBest}%`}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">Pass rate</dt>
                  <dd className="text-sm font-semibold tabular-nums text-foreground">
                    {q.stats.passRate == null ? "—" : `${q.stats.passRate}%`}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex gap-2">
                <Button asChild size="sm" variant="outline" className="flex-1">
                  <Link to={`/mentor/quizzes/${q.id}`}>
                    <FilePenLine className="mr-1 h-4 w-4" /> Edit
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="flex-1">
                  <Link to={`/mentor/quizzes/${q.id}/results`}>
                    <BarChart3 className="mr-1 h-4 w-4" /> Results
                    {q.stats.pendingReview > 0 && (
                      <span className="ml-1.5 rounded-full bg-sky-500 px-1.5 text-[10px] font-semibold text-white">
                        {q.stats.pendingReview}
                      </span>
                    )}
                  </Link>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={(o) => !creating && setCreateOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">New quiz</DialogTitle>
            <DialogDescription>You'll add questions next. It stays a draft until you publish it.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void create();
            }}
          >
            <div className="space-y-1.5">
              <Label>Course</Label>
              <Select value={form.courseId} onValueChange={(v) => setForm((f) => ({ ...f, courseId: v }))}>
                <SelectTrigger aria-label="Course">
                  <SelectValue placeholder="Choose a course" />
                </SelectTrigger>
                <SelectContent>
                  {(data?.courses ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quiz-title">Title</Label>
              <Input
                id="quiz-title"
                value={form.title}
                maxLength={200}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Module 2 checkpoint"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating || !form.courseId || !form.title.trim()}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create & add questions
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MentorQuizzes;
