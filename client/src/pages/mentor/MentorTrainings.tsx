import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import ScheduleSessionDialog from "@/components/mentor/ScheduleSessionDialog";
import {
  getMentorSessions,
  SESSION_CATEGORY_LABELS,
  type LiveSession,
  type SessionCategory,
} from "@/services/session.service";
import { CalendarDays, Clock, Loader2, PlayCircle, Users, Video } from "lucide-react";

type Filter = "all" | SessionCategory;

const STATUS_STYLE: Record<LiveSession["status"], string> = {
  scheduled: "border-primary/30 bg-primary/10 text-primary",
  live: "border-rose-500/30 bg-rose-500/10 text-rose-600",
  completed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  cancelled: "border-border bg-muted text-muted-foreground",
};

const MentorTrainings = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mentor", "trainings"],
    queryFn: () => getMentorSessions({ page: 1, limit: 50, status: "all" }),
  });

  const sessions = useMemo(() => data?.data.sessions ?? [], [data]);
  const categoryOf = (s: LiveSession): SessionCategory => s.category ?? "lecture";

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: sessions.length, lecture: 0, workshop: 0, demo: 0, qa: 0 };
    for (const s of sessions) c[categoryOf(s)] += 1;
    return c;
  }, [sessions]);

  const visible = filter === "all" ? sessions : sessions.filter((s) => categoryOf(s) === filter);
  const completed = sessions.filter((s) => s.status === "completed");
  const avgFill = completed.length
    ? Math.round(
        completed.reduce((sum, s) => sum + (s.maxAttendees ? s.attendeeCount / s.maxAttendees : 0), 0) /
          completed.length *
          100,
      )
    : 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Trainings run", completed.length],
          ["Total attendees", sessions.reduce((s, x) => s + x.attendeeCount, 0)],
          ["Avg. seats filled", `${avgFill}%`],
        ].map(([label, value]) => (
          <div key={label} className="glass-card rounded-lg p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-foreground">{isLoading ? "…" : value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "lecture", "workshop", "demo", "qa"] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                filter === f
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {f === "all" ? "All" : SESSION_CATEGORY_LABELS[f]}
              <span className="ml-1.5 opacity-70">{counts[f]}</span>
            </button>
          ))}
        </div>
        <ScheduleSessionDialog onSessionCreated={() => void queryClient.invalidateQueries({ queryKey: ["mentor"] })} />
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading trainings…
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm">
          <p className="text-muted-foreground">Couldn't load your trainings.</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <Video className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
          <p className="font-medium text-foreground">No trainings here yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Schedule a lecture, workshop, demo or Q&A session.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((s) => {
            const fill = s.maxAttendees ? Math.round((s.attendeeCount / s.maxAttendees) * 100) : 0;
            return (
              <div key={s._id} className="glass-card flex flex-col rounded-lg p-5">
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="outline" className="text-[10px] uppercase">
                    {SESSION_CATEGORY_LABELS[categoryOf(s)]}
                  </Badge>
                  <Badge variant="outline" className={`text-[10px] uppercase ${STATUS_STYLE[s.status]}`}>
                    {s.status}
                  </Badge>
                </div>
                <h3 className="mt-3 font-semibold text-foreground">{s.topic}</h3>
                {s.courseId && <p className="text-xs text-muted-foreground">{s.courseId.title}</p>}
                {s.description && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{s.description}</p>}
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {new Date(s.scheduledAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {s.time} · {s.duration} min
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {s.attendeeCount}/{s.maxAttendees}
                  </span>
                </div>
                <div className="mt-3">
                  <Progress value={fill} className="h-1.5" />
                  <p className="mt-1 text-[11px] text-muted-foreground">{fill}% of seats taken</p>
                </div>
                <div className="mt-auto flex gap-2 pt-4">
                  {s.recordingUrl && (
                    <Button asChild size="sm" variant="outline">
                      <a href={s.recordingUrl} target="_blank" rel="noopener noreferrer">
                        <PlayCircle className="mr-1 h-4 w-4" /> Recording
                      </a>
                    </Button>
                  )}
                  <Button asChild size="sm" variant="ghost">
                    <Link to="/mentor/classes">Manage</Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MentorTrainings;
