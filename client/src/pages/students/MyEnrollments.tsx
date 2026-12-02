import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookmarkCheck, CheckCircle2, PlayCircle } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import { CourseCardSkeleton } from "@/components/ListingSkeletons";
import { Progress } from "@/components/ui/progress";
import { studentCoursesService, type PlatformEnrollmentRow } from "@/services/studentCourses.service";

const EnrollmentCard = ({ row }: { row: PlatformEnrollmentRow }) => {
  const done = row.status === "completed";
  return (
    <Link
      to={`/student/courses/${row.courseId}`}
      className="glass-card group flex flex-col rounded-xl p-5 transition-colors hover:border-primary/40"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{row.category}</p>
      <h3 className="mt-1 font-semibold leading-snug text-foreground group-hover:text-primary">{row.title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        {row.level} · {row.duration}
      </p>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-muted-foreground">
            {row.completedModules} of {row.totalModules} lessons
          </span>
          <span className="font-semibold tabular-nums text-foreground">{row.progress}%</span>
        </div>
        <Progress value={row.progress} className="h-2" />
      </div>

      <p className="mt-auto flex items-center justify-between gap-2 pt-4 text-sm">
        {done ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-accent">
            <CheckCircle2 className="h-4 w-4" /> Completed
          </span>
        ) : (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-foreground">
            <PlayCircle className="h-4 w-4 shrink-0 text-primary" />
            <span className="truncate">
              {row.progress === 0 ? "Start" : "Continue"}: {row.nextModuleTitle ?? "next lesson"}
            </span>
          </span>
        )}
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
      </p>
    </Link>
  );
};

const MyEnrollments = () => {
  const { data: rows = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["student", "enrollments"],
    queryFn: studentCoursesService.listMyEnrollments,
  });

  const inProgress = rows.filter((r) => r.status !== "completed");
  const completed = rows.filter((r) => r.status === "completed");

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-semibold text-foreground">My courses</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {rows.length > 0
            ? `${inProgress.length} in progress · ${completed.length} completed`
            : "Courses you are enrolled in on this platform."}
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <CourseCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Could not load your courses.{" "}
          <button type="button" className="font-medium underline" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={BookmarkCheck}
          title="No enrollments yet"
          description="Browse the catalog and enroll in a course to build skills employers are hiring for."
          action={{ label: "Open course catalog", to: "/student/courses" }}
        />
      ) : (
        <>
          {inProgress.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">In progress</h3>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {inProgress.map((r) => (
                  <EnrollmentCard key={r.id} row={r} />
                ))}
              </div>
            </section>
          )}
          {completed.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Completed</h3>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {completed.map((r) => (
                  <EnrollmentCard key={r.id} row={r} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default MyEnrollments;
