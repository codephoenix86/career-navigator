import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { mentorPortalService, type MentorStudentRow } from "@/services/mentorPortal.service";
import { AlertTriangle, BarChart3, Loader2 } from "lucide-react";

const BANDS = [
  { label: "Not started", test: (p: number) => p === 0, cls: "bg-muted-foreground/30" },
  { label: "1–49%", test: (p: number) => p > 0 && p < 50, cls: "bg-amber-500" },
  { label: "50–99%", test: (p: number) => p >= 50 && p < 100, cls: "bg-sky-500" },
  { label: "Completed", test: (p: number) => p >= 100, cls: "bg-emerald-500" },
] as const;

type CourseStats = {
  id: string;
  title: string;
  enrolled: number;
  average: number;
  atRisk: number;
  bands: number[];
};

const buildStats = (courses: Array<{ id: string; title: string }>, rows: MentorStudentRow[]): CourseStats[] =>
  courses
    .map((c) => {
      const mine = rows.filter((r) => r.courseId === c.id);
      return {
        id: c.id,
        title: c.title,
        enrolled: mine.length,
        average: mine.length ? Math.round(mine.reduce((s, r) => s + r.progress, 0) / mine.length) : 0,
        atRisk: mine.filter((r) => r.atRisk).length,
        bands: BANDS.map((b) => mine.filter((r) => b.test(r.progress)).length),
      };
    })
    .sort((a, b) => b.enrolled - a.enrolled);

/** Per-course progress overview for the mentor (MEN-06). */
const MentorProgress = () => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mentor", "students", "all", false],
    queryFn: () => mentorPortalService.listStudents({}),
  });

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading progress…
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-sm">
        <p className="text-muted-foreground">Couldn't load progress.</p>
        <Button size="sm" variant="outline" className="mt-3" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const stats = buildStats(data.courses, data.students);
  if (stats.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
        <BarChart3 className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
        <p className="font-medium text-foreground">No courses yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Create a course to start tracking student progress.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        {BANDS.map((b) => (
          <span key={b.label} className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-sm ${b.cls}`} /> {b.label}
          </span>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {stats.map((c) => (
          <div key={c.id} className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate font-semibold text-foreground">{c.title}</h3>
                <p className="text-xs text-muted-foreground">
                  {c.enrolled} student{c.enrolled === 1 ? "" : "s"} enrolled
                </p>
              </div>
              {c.atRisk > 0 && (
                <Link
                  to={`/mentor/students?courseId=${c.id}&atRisk=true`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
                >
                  <AlertTriangle className="h-3 w-3" /> {c.atRisk} at risk
                </Link>
              )}
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                <span>Average progress</span>
                <span className="font-medium tabular-nums text-foreground">{c.average}%</span>
              </div>
              <Progress value={c.average} className="h-2" />
            </div>

            {c.enrolled > 0 ? (
              <div>
                <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                  {c.bands.map((n, i) =>
                    n > 0 ? (
                      <div
                        key={BANDS[i].label}
                        className={BANDS[i].cls}
                        style={{ width: `${(n / c.enrolled) * 100}%` }}
                        title={`${BANDS[i].label}: ${n}`}
                      />
                    ) : null,
                  )}
                </div>
                <div className="mt-2 grid grid-cols-4 text-center text-[11px] text-muted-foreground">
                  {c.bands.map((n, i) => (
                    <span key={BANDS[i].label}>
                      <span className="block text-sm font-semibold tabular-nums text-foreground">{n}</span>
                      {BANDS[i].label}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No enrollments yet.</p>
            )}

            <Button asChild size="sm" variant="outline" className="w-full">
              <Link to={`/mentor/students?courseId=${c.id}`}>View students</Link>
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default MentorProgress;
