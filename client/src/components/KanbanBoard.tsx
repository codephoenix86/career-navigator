import type { StudentApplication } from "@/services/studentProfile.service";
import { BOARD_STAGES, formatDay, STATUS_DOT } from "@/lib/application-status";
import { cn } from "@/lib/utils";

interface KanbanBoardProps {
  applications: StudentApplication[];
  onSelect: (application: StudentApplication) => void;
}

const KanbanBoard = ({ applications, onSelect }: KanbanBoardProps) => (
  <div className="-mx-1 overflow-x-auto pb-2">
    <div className="flex min-w-[min(100%,920px)] gap-4 px-1 md:grid md:min-w-0 md:grid-cols-3 lg:grid-cols-5 lg:gap-3">
      {BOARD_STAGES.map((stage) => {
        const items = applications.filter((a) => a.status === stage);
        return (
          <section
            key={stage}
            aria-label={`${stage} (${items.length})`}
            className="flex w-[min(100%,240px)] shrink-0 flex-col md:w-auto"
          >
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <span className={cn("h-2 w-2 rounded-full", STATUS_DOT[stage])} />
                {stage}
              </h3>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                {items.length}
              </span>
            </div>
            <div className="flex min-h-[140px] flex-1 flex-col gap-2 rounded-xl bg-muted/40 p-2">
              {items.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => onSelect(app)}
                  className="rounded-lg border border-border/70 bg-card p-3 text-left shadow-sm transition-all hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <p className="text-sm font-medium leading-snug text-foreground">{app.internship}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{app.company}</p>
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>Applied {formatDay(app.date)}</span>
                    {app.matchScore > 0 && <span className="tabular-nums">{app.matchScore}% match</span>}
                  </div>
                </button>
              ))}
              {items.length === 0 && (
                <p className="flex flex-1 items-center justify-center px-2 py-8 text-center text-xs text-muted-foreground">
                  Nothing here yet
                </p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  </div>
);

export default KanbanBoard;
