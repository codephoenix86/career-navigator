import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import StatsCard from "@/components/StatsCard";
import ProfileCompletion from "@/components/mentor/ProfileCompletion";
import UpcomingClasses from "@/components/mentor/UpcomingClasses";
import TopStudents from "@/components/mentor/TopStudents";
import { Button } from "@/components/ui/button";
import { mentorPortalService } from "@/services/mentorPortal.service";
import { AlertTriangle, BookOpen, MonitorPlay, TrendingUp, UsersRound } from "lucide-react";

const MentorHome = () => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mentor", "dashboard"],
    queryFn: mentorPortalService.getDashboard,
  });

  const v = (n: number | undefined) => (isLoading ? "…" : (n ?? 0));
  const enrollTrend = (() => {
    if (!data) return undefined;
    const { newLast7, newPrev7 } = data.students;
    if (newPrev7 === 0) return `${newLast7} new enrollment${newLast7 === 1 ? "" : "s"} this week`;
    const pct = Math.round(((newLast7 - newPrev7) / newPrev7) * 100);
    return `${newLast7} new this week (${pct > 0 ? "+" : ""}${pct}% vs last week)`;
  })();

  if (isError) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-sm">
        <p className="text-muted-foreground">Couldn't load your dashboard.</p>
        <Button size="sm" variant="outline" className="mt-3" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <ProfileCompletion value={data?.profileCompletion ?? 0} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Students"
          value={v(data?.students.total)}
          icon={<UsersRound className="h-4 w-4 stroke-[1.65]" />}
          trend={enrollTrend}
        />
        <StatsCard
          title="Courses"
          value={v(data?.courses.total)}
          icon={<BookOpen className="h-4 w-4 stroke-[1.65]" />}
          trend={data ? `${data.courses.published} published` : undefined}
        />
        <StatsCard
          title="Live Classes"
          value={v(data?.sessions.total)}
          icon={<MonitorPlay className="h-4 w-4 stroke-[1.65]" />}
          trend={data ? `${data.sessions.upcoming} upcoming · ${data.sessions.totalAttendees} attendees` : undefined}
        />
        <StatsCard
          title="Avg. Completion"
          value={isLoading ? "…" : `${data?.completion.average ?? 0}%`}
          icon={<TrendingUp className="h-4 w-4 stroke-[1.65]" />}
          trend={data ? `${data.completion.completedEnrollments} of ${data.students.enrollments} enrollments finished` : undefined}
        />
      </div>

      {data && data.completion.atRisk > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4" />
            {data.completion.atRisk} student{data.completion.atRisk === 1 ? " is" : "s are"} falling behind in your courses.
          </p>
          <Button asChild size="sm" variant="outline">
            <Link to="/mentor/students?atRisk=true">Review at-risk students</Link>
          </Button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <UpcomingClasses />
        <TopStudents students={data?.topStudents ?? []} isLoading={isLoading} />
      </div>
    </div>
  );
};

export default MentorHome;
