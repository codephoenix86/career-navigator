import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import StudentProgressDrawer from "@/components/mentor/StudentProgressDrawer";
import SendNoteDialog from "@/components/mentor/SendNoteDialog";
import { mentorPortalService } from "@/services/mentorPortal.service";
import { AlertTriangle, Loader2, MessageSquare, Search, UsersRound } from "lucide-react";

const ago = (iso: string | null) => {
  if (!iso) return "Not started";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
};

const MentorStudents = () => {
  const [params, setParams] = useSearchParams();
  const courseId = params.get("courseId") ?? "all";
  const atRisk = params.get("atRisk") === "true";
  const [search, setSearch] = useState("");
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<{ id: string; name: string } | null>(null);

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (!v || v === "all" || v === "false") next.delete(k);
    else next.set(k, v);
    setParams(next, { replace: true });
  };

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["mentor", "students", courseId, atRisk],
    queryFn: () =>
      mentorPortalService.listStudents({ ...(courseId !== "all" ? { courseId } : {}), atRisk }),
    placeholderData: keepPreviousData,
  });

  const q = search.trim().toLowerCase();
  const rows = (data?.students ?? []).filter(
    (r) => !q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q),
  );

  return (
    <div className="space-y-5">
      {data && (
        <div className="grid gap-4 sm:grid-cols-4">
          {[
            ["Students", data.summary.uniqueStudents],
            ["Enrollments", data.summary.enrollments],
            ["Avg. progress", `${data.summary.averageProgress}%`],
            ["At risk", data.summary.atRisk],
          ].map(([label, value]) => (
            <div key={label} className="glass-card rounded-lg p-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 font-display text-2xl font-semibold text-foreground">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-3 rounded-xl border border-border bg-card p-4 shadow-card md:grid-cols-[1fr_1fr_auto]">
        <Select value={courseId} onValueChange={(v) => setParam("courseId", v)}>
          <SelectTrigger aria-label="Filter by course">
            <SelectValue placeholder="All courses" />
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
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email" className="pl-9" />
        </div>
        <Button
          variant={atRisk ? "default" : "outline"}
          onClick={() => setParam("atRisk", atRisk ? null : "true")}
          className={atRisk ? "" : "text-amber-700 dark:text-amber-300"}
        >
          <AlertTriangle className="mr-1 h-4 w-4" /> At risk only
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading students…
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm">
          <p className="text-muted-foreground">Couldn't load students.</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <UsersRound className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
          <p className="font-medium text-foreground">
            {atRisk ? "Nobody is falling behind" : "No students enrolled yet"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {atRisk ? "Great — everyone is on track." : "Students appear here when they enroll in your courses."}
          </p>
        </div>
      ) : (
        <div className={`overflow-x-auto rounded-xl border border-border bg-card shadow-card ${isFetching ? "opacity-70" : ""}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Course</th>
                <th className="px-4 py-3 font-medium">Progress</th>
                <th className="px-4 py-3 font-medium">Last active</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.enrollmentId}
                  className="cursor-pointer border-b border-border/60 last:border-0 hover:bg-muted/40"
                  onClick={() => setDrawerId(r.studentId)}
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{r.email}</p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{r.courseTitle}</td>
                  <td className="px-4 py-3">
                    <div className="flex min-w-[160px] items-center gap-2">
                      <Progress value={r.progress} className="h-1.5 flex-1" />
                      <span className="w-9 text-right text-xs tabular-nums">{r.progress}%</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {r.completedModules}/{r.totalModules} modules
                      {r.atRisk && <span className="ml-1 text-amber-700 dark:text-amber-300">· {r.riskReasons[0]}</span>}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{ago(r.lastActiveAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNoteFor({ id: r.studentId, name: r.name });
                      }}
                      aria-label={`Message ${r.name}`}
                    >
                      <MessageSquare className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <StudentProgressDrawer
        studentId={drawerId}
        onOpenChange={(open) => !open && setDrawerId(null)}
        onSendNote={(s) => setNoteFor(s)}
      />
      <SendNoteDialog student={noteFor} onOpenChange={(open) => !open && setNoteFor(null)} />
    </div>
  );
};

export default MentorStudents;
