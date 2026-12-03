import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import { ArrowLeft, Briefcase, CheckCircle2, Circle, Lock, PartyPopper, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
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
import CourseModuleViewer, { MODULE_TYPE_META } from "@/components/student/CourseModuleViewer";
import CourseQuizzes from "@/components/student/CourseQuizzes";
import { studentCoursesService, type PlatformCourseModule } from "@/services/studentCourses.service";
import { combinedInternshipsService } from "@/services/combinedInternships.service";
import { useToast } from "@/hooks/use-toast";
import { countJobsMatchingCourseSkills } from "@/lib/skill-overlap";
import { cn } from "@/lib/utils";

type CourseData = Awaited<ReturnType<typeof studentCoursesService.getCourse>>;

const CourseDetail = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const key = ["student", "course", courseId] as const;

  const { data, isLoading, isError } = useQuery({
    queryKey: key,
    queryFn: () => studentCoursesService.getCourse(courseId),
    enabled: Boolean(courseId),
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busy, setBusy] = useState(false);

  const modules = useMemo(
    () => [...(data?.course.modules ?? [])].sort((a, b) => a.order - b.order),
    [data?.course.modules],
  );
  const enrolled = Boolean(data?.enrolled);
  const enrollment = data?.enrollment ?? null;

  // Open on the first unfinished lesson (or the first lesson).
  useEffect(() => {
    if (selectedId || modules.length === 0) return;
    const next = modules.find((m) => !m.completed && !m.locked) ?? modules[0];
    setSelectedId(next?.id ?? null);
  }, [modules, selectedId]);

  const selectedIndex = Math.max(0, modules.findIndex((m) => m.id === selectedId));
  const selected = modules[selectedIndex];

  const openRoles = useQuery({
    queryKey: ["internships", "combined", ""],
    queryFn: () => combinedInternshipsService.list({ limit: 160 }),
    enabled: Boolean(data?.course.skills.length),
    staleTime: 2 * 60_000,
    select: (res) => countJobsMatchingCourseSkills(data?.course.skills ?? [], res.items),
  });

  const toggle = useMutation({
    mutationFn: (m: PlatformCourseModule) =>
      studentCoursesService.setModuleCompletion(courseId, m.id!, !m.completed),
    onMutate: async (m) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<CourseData>(key);
      if (previous?.enrollment) {
        const done = previous.course.modules.filter((x) => (x.id === m.id ? !m.completed : x.completed)).length;
        const total = previous.course.modules.length;
        queryClient.setQueryData<CourseData>(key, {
          ...previous,
          course: {
            ...previous.course,
            modules: previous.course.modules.map((x) => (x.id === m.id ? { ...x, completed: !m.completed } : x)),
          },
          enrollment: {
            ...previous.enrollment,
            completedModules: done,
            progress: total ? Math.round((done / total) * 100) : 0,
          },
        });
      }
      return { previous };
    },
    onSuccess: (result) => {
      queryClient.setQueryData<CourseData>(key, (old) =>
        old?.enrollment
          ? {
              ...old,
              enrollment: {
                ...old.enrollment,
                progress: result.progress,
                completedModules: result.completedModules,
                totalModules: result.totalModules,
                status: result.status,
              },
            }
          : old,
      );
      if (result.status === "completed" && result.completed) {
        toast({ title: "Course completed 🎉", description: "You finished every lesson." });
      }
      void queryClient.invalidateQueries({ queryKey: ["student", "enrollments"] });
    },
    onError: (error, _m, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      const message = (error as AxiosError<{ message?: string }>).response?.data?.message;
      toast({ title: "Couldn't update progress", description: message ?? "Please try again.", variant: "destructive" });
    },
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: key });

  const enroll = async () => {
    setBusy(true);
    try {
      await studentCoursesService.enroll(courseId);
      await refresh();
      void queryClient.invalidateQueries({ queryKey: ["student", "enrollments"] });
      toast({ title: "You're enrolled", description: "Every lesson is now unlocked." });
    } catch (error) {
      const message = (error as AxiosError<{ message?: string }>).response?.data?.message;
      toast({ title: "Could not enroll", description: message ?? "Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    setBusy(true);
    try {
      await studentCoursesService.unenroll(courseId);
      setConfirmLeave(false);
      await refresh();
      void queryClient.invalidateQueries({ queryKey: ["student", "enrollments"] });
      toast({ title: "You left this course." });
    } catch (error) {
      const message = (error as AxiosError<{ message?: string }>).response?.data?.message;
      toast({ title: "Could not leave course", description: message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-10 w-2/3 max-w-xl" />
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="glass-card mx-auto max-w-md rounded-xl p-8 text-center">
        <p className="font-medium text-foreground">This course is unavailable</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/student/courses">Back to catalog</Link>
        </Button>
      </div>
    );
  }

  const { course } = data;
  const priceLabel =
    course.pricing.amount === 0 ? "Free" : `${course.pricing.currency} ${course.pricing.discountedAmount}`;
  const isComplete = enrollment?.status === "completed";

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
        <Link to="/student/courses">
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back to catalog
        </Link>
      </Button>

      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-3xl space-y-2">
          <div className="flex flex-wrap gap-2 text-xs">
            {[course.category, course.level, course.duration].filter(Boolean).map((t) => (
              <span key={t} className="rounded-full bg-muted px-2.5 py-0.5 font-medium text-muted-foreground">
                {t}
              </span>
            ))}
          </div>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">{course.title}</h2>
          <p className="text-sm text-muted-foreground">
            By <span className="font-medium text-foreground">{course.mentorName}</span> · {modules.length} lessons ·{" "}
            {priceLabel}
          </p>
        </div>
        <div className="flex gap-2">
          {!enrolled ? (
            <Button size="lg" onClick={() => void enroll()} disabled={busy}>
              {busy ? "Enrolling…" : "Enroll"}
            </Button>
          ) : enrollment?.status === "active" ? (
            <Button variant="outline" onClick={() => setConfirmLeave(true)} disabled={busy}>
              Leave course
            </Button>
          ) : null}
        </div>
      </header>

      {/* Progress */}
      {enrolled && enrollment && (
        <section
          className={cn(
            "rounded-xl border p-4",
            isComplete ? "border-accent/30 bg-accent/[0.06]" : "border-border bg-card",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="inline-flex items-center gap-2 font-medium text-foreground">
              {isComplete && <PartyPopper className="h-4 w-4 text-accent" />}
              {isComplete
                ? "Course completed"
                : `${enrollment.completedModules} of ${enrollment.totalModules} lessons completed`}
            </span>
            <span className="font-semibold tabular-nums text-foreground">{enrollment.progress}%</span>
          </div>
          <Progress value={enrollment.progress} className="mt-2 h-2" />
        </section>
      )}

      {/* Player */}
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="glass-card h-fit overflow-hidden rounded-xl lg:sticky lg:top-4">
          <p className="border-b border-border px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Lessons
          </p>
          <ol className="max-h-[60vh] divide-y divide-border overflow-y-auto">
            {modules.map((m, i) => {
              const Icon = MODULE_TYPE_META[m.contentType]?.icon ?? PlayCircle;
              const active = m.id === selected?.id;
              return (
                <li key={m.id ?? i}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(m.id ?? null)}
                    aria-current={active}
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors",
                      active ? "bg-primary/[0.07]" : "hover:bg-muted/50",
                    )}
                  >
                    {m.locked ? (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-label="Locked" />
                    ) : m.completed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-label="Completed" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60" aria-label="Not completed" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-sm", active ? "font-medium text-foreground" : "text-foreground")}>
                        {i + 1}. {m.title}
                      </span>
                      <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                        <Icon className="h-3 w-3" />
                        {m.duration}
                        {m.isFree && !enrolled && <span className="font-medium text-primary">Free preview</span>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>

        <div className="min-w-0 space-y-6">
          {selected ? (
            <CourseModuleViewer
              module={selected}
              index={selectedIndex}
              total={modules.length}
              enrolled={enrolled}
              isUpdating={toggle.isPending}
              onToggleComplete={() => toggle.mutate(selected)}
              onNext={
                selectedIndex < modules.length - 1
                  ? () => setSelectedId(modules[selectedIndex + 1]?.id ?? null)
                  : null
              }
              onEnroll={() => void enroll()}
            />
          ) : (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              This course has no lessons yet.
            </p>
          )}

          {enrolled && <CourseQuizzes courseId={courseId} />}

          <section className="space-y-3">
            <h3 className="font-display font-semibold text-foreground">About this course</h3>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{course.description}</p>
            {course.skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {course.skills.map((s) => (
                  <span key={s} className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    {s}
                  </span>
                ))}
              </div>
            )}
            {openRoles.data != null && (
              <p className="flex items-center gap-2 text-sm text-foreground">
                <Briefcase className="h-4 w-4 shrink-0 text-primary" />
                <span>
                  <span className="font-semibold">{openRoles.data}</span> open internships ask for at least one of
                  these skills.{" "}
                  <Link to="/student/search" className="font-medium text-primary hover:underline">
                    Browse them
                  </Link>
                </span>
              </p>
            )}
          </section>
        </div>
      </div>

      <AlertDialog open={confirmLeave} onOpenChange={(o) => !busy && setConfirmLeave(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave this course?</AlertDialogTitle>
            <AlertDialogDescription>
              Lessons will lock again. If you re-enroll later, your completed lessons are kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Stay enrolled</AlertDialogCancel>
            <AlertDialogAction onClick={() => void leave()} disabled={busy}>
              Leave course
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default CourseDetail;
