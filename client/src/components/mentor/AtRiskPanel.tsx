import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import SendNoteDialog from "./SendNoteDialog";
import { mentorPortalService, type MentorStudentRow } from "@/services/mentorPortal.service";
import { AlertTriangle, MessageSquare } from "lucide-react";

const nudgeFor = (r: MentorStudentRow) =>
  `Hi ${r.name.split(" ")[0]}, I noticed you're ${r.progress}% through "${r.courseTitle}". ` +
  `Your next step is module ${Math.min(r.completedModules + 1, Math.max(r.totalModules, 1))}. ` +
  `If something is blocking you, reply in a session or ask me directly — happy to help.`;

/** Students falling behind in this mentor's courses, with one-click guidance (MEN-07). */
const AtRiskPanel = ({ limit = 5 }: { limit?: number }) => {
  const [target, setTarget] = useState<MentorStudentRow | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ["mentor", "students", "at-risk"],
    queryFn: () => mentorPortalService.listStudents({ atRisk: true }),
  });

  const rows = data?.students ?? [];
  if (isLoading || rows.length === 0) return null;

  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold text-foreground">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          At-risk students
          <span className="text-sm font-normal text-muted-foreground">({rows.length})</span>
        </h3>
        <Button asChild size="sm" variant="ghost">
          <Link to="/mentor/students?atRisk=true">See all</Link>
        </Button>
      </div>
      <ul className="divide-y divide-border/60">
        {rows.slice(0, limit).map((r) => (
          <li key={r.enrollmentId} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {r.name} <span className="font-normal text-muted-foreground">· {r.courseTitle}</span>
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-300">{r.riskReasons.join(" · ")}</p>
            </div>
            <div className="flex items-center gap-3 sm:w-64">
              <Progress value={r.progress} className="h-1.5 flex-1" />
              <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{r.progress}%</span>
              <Button size="sm" variant="outline" onClick={() => setTarget(r)}>
                <MessageSquare className="mr-1 h-3.5 w-3.5" /> Guide
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Flagged when inactive {data!.rules.inactiveDays}+ days, or under {data!.rules.slowStartProgress}% after{" "}
        {data!.rules.slowStartDays} days.
      </p>
      <SendNoteDialog
        student={target ? { id: target.studentId, name: target.name } : null}
        suggestion={target ? nudgeFor(target) : ""}
        onOpenChange={(open) => !open && setTarget(null)}
      />
    </div>
  );
};

export default AtRiskPanel;
