import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ListTodo } from "lucide-react";
import KanbanBoard from "@/components/KanbanBoard";
import EmptyState from "@/components/EmptyState";
import ApplicationDetailDialog from "@/components/student/ApplicationDetailDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { studentProfileService, type StudentApplication } from "@/services/studentProfile.service";
import { formatDay } from "@/lib/application-status";

const APPLICATIONS_KEY = ["student", "applications"] as const;

const Applications = () => {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: APPLICATIONS_KEY,
    queryFn: studentProfileService.getApplications,
  });
  const applications = useMemo(() => data ?? [], [data]);

  const active = applications.filter((a) => a.status !== "Withdrawn");
  const withdrawn = applications.filter((a) => a.status === "Withdrawn");
  const inProgress = active.filter((a) => a.status !== "Rejected" && a.status !== "Offer").length;
  const offers = active.filter((a) => a.status === "Offer").length;

  // Look up from fresh data so the dialog reflects updates (e.g. after withdrawing).
  const selected: StudentApplication | null =
    applications.find((a) => a.id === selectedId) ?? null;

  const onWithdrawn = () => {
    void queryClient.invalidateQueries({ queryKey: APPLICATIONS_KEY });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-foreground">Application tracker</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Click any application to see its full timeline.
          </p>
        </div>
        {applications.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {active.length} active · {inProgress} in progress · {offers} offer{offers === 1 ? "" : "s"}
          </p>
        )}
      </div>

      {isLoading ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="min-w-[180px] flex-1 space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Could not load your applications.{" "}
          <button type="button" className="font-medium underline" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      ) : applications.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title="No applications yet"
          description="Start exploring internships and submit your first application to see your pipeline here."
          action={{ label: "Search internships", to: "/student/search" }}
        />
      ) : (
        <>
          <KanbanBoard applications={active} onSelect={(a) => setSelectedId(a.id)} />

          {withdrawn.length > 0 && (
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="group -ml-2 text-muted-foreground">
                  <ChevronDown className="mr-1.5 h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
                  Withdrawn ({withdrawn.length})
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                  {withdrawn.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(a.id)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{a.internship}</p>
                          <p className="truncate text-xs text-muted-foreground">{a.company}</p>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          Withdrawn {formatDay(a.timeline.at(-1)?.changedAt ?? a.updatedAt)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </CollapsibleContent>
            </Collapsible>
          )}
        </>
      )}

      <ApplicationDetailDialog
        application={selected}
        onOpenChange={(open) => !open && setSelectedId(null)}
        onWithdrawn={onWithdrawn}
      />
    </div>
  );
};

export default Applications;
