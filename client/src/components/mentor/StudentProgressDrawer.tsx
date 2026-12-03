import { useQuery } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { mentorPortalService } from "@/services/mentorPortal.service";
import { AlertTriangle, BadgeCheck, CheckCircle2, Circle, Loader2, MessageSquare, Video } from "lucide-react";

interface StudentProgressDrawerProps {
  studentId: string | null;
  onOpenChange: (open: boolean) => void;
  onSendNote: (student: { id: string; name: string }) => void;
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const StudentProgressDrawer = ({ studentId, onOpenChange, onSendNote }: StudentProgressDrawerProps) => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["mentor", "student-progress", studentId],
    queryFn: () => mentorPortalService.getStudentProgress(studentId!),
    enabled: !!studentId,
  });

  return (
    <Sheet open={!!studentId} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        {isLoading || !studentId ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading progress…
          </div>
        ) : isError || !data ? (
          <p className="p-6 text-sm text-muted-foreground">Couldn't load this student.</p>
        ) : (
          <div className="space-y-6">
            <SheetHeader className="text-left">
              <SheetTitle className="font-display">{data.student.name}</SheetTitle>
              <SheetDescription>
                {[data.student.college, data.student.branch, data.student.cgpa ? `CGPA ${data.student.cgpa}` : null]
                  .filter(Boolean)
                  .join(" · ") || data.student.email}
              </SheetDescription>
              <div className="pt-2">
                <Button size="sm" onClick={() => onSendNote({ id: data.student.id, name: data.student.name })}>
                  <MessageSquare className="mr-1 h-4 w-4" /> Send guidance
                </Button>
                <span className="ml-3 text-xs text-muted-foreground">{data.notesSent} note{data.notesSent === 1 ? "" : "s"} sent so far</span>
              </div>
            </SheetHeader>

            {data.student.verifiedSkills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {data.student.verifiedSkills.map((v) => (
                  <span
                    key={v.skill}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                  >
                    <BadgeCheck className="h-3.5 w-3.5" /> {v.skill} · {v.score}%
                  </span>
                ))}
              </div>
            )}

            {data.courses.map((c) => (
              <section key={c.courseId} className="space-y-3 rounded-lg border border-border p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-foreground">{c.courseTitle}</h4>
                    <p className="text-xs text-muted-foreground">
                      Enrolled {fmt(c.enrolledAt)} · {c.lastActiveAt ? `last active ${fmt(c.lastActiveAt)}` : "not started yet"}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-[10px] uppercase">{c.status}</Badge>
                </div>
                <div className="flex items-center gap-3">
                  <Progress value={c.progress} className="h-2 flex-1" />
                  <span className="text-sm font-medium tabular-nums">{c.progress}%</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {c.completedModules} of {c.totalModules} required modules done
                </p>
                {c.atRisk && (
                  <p className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" /> {c.riskReasons.join(" · ")}
                  </p>
                )}
                <ol className="space-y-1.5 text-sm">
                  {c.modules.map((m, i) => (
                    <li key={m.id} className="flex items-center gap-2">
                      {m.completed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-muted-foreground/50" />
                      )}
                      <span className={m.completed ? "text-foreground" : "text-muted-foreground"}>
                        {i + 1}. {m.title}
                        {!m.isRequired && <span className="ml-1 text-xs">(optional)</span>}
                      </span>
                      {m.completedAt && <span className="ml-auto text-xs text-muted-foreground">{fmt(m.completedAt)}</span>}
                    </li>
                  ))}
                </ol>
              </section>
            ))}

            {data.sessionsAttended.length > 0 && (
              <section className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Video className="h-4 w-4" /> Live sessions attended ({data.sessionsAttended.length})
                </h4>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  {data.sessionsAttended.map((s) => (
                    <li key={s.id}>
                      {s.topic} · {fmt(s.scheduledAt)}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default StudentProgressDrawer;
