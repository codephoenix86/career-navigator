import { Link } from "react-router-dom";
import { ArrowUpRight, Inbox } from "lucide-react";
import type {
  StudentApplication,
  StudentApplicationStatus,
} from "@/services/studentProfile.service";
import { STATUS_PILL } from "@/lib/application-status";

const STAGES: { status: StudentApplicationStatus; dot: string; bar: string }[] = [
  { status: "Applied", dot: "bg-chart-1", bar: "bg-chart-1" },
  { status: "Screening", dot: "bg-chart-4", bar: "bg-chart-4" },
  { status: "Interview", dot: "bg-chart-3", bar: "bg-chart-3" },
  { status: "Offer", dot: "bg-chart-2", bar: "bg-chart-2" },
  { status: "Rejected", dot: "bg-chart-5", bar: "bg-chart-5" },
];


const formatDate = (value: string): string => {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(d);
};

interface ApplicationPipelineProps {
  applications: StudentApplication[];
}

const ApplicationPipeline = ({ applications }: ApplicationPipelineProps) => {
  // Withdrawn applications are no longer in the pipeline.
  const active = applications.filter((a) => a.status !== "Withdrawn");
  const withdrawn = applications.length - active.length;
  const total = active.length;
  const counts = new Map<StudentApplicationStatus, number>();
  for (const a of active) counts.set(a.status, (counts.get(a.status) ?? 0) + 1);

  const recent = [...applications]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 4);

  return (
    <section className="glass-card flex h-full flex-col rounded-xl p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-semibold text-foreground">Applications</h3>
        <Link
          to="/student/applications"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          View all <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {total === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <Inbox className="h-8 w-8 text-muted-foreground/60" />
          <p className="mt-3 text-sm font-medium text-foreground">No applications yet</p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            Apply to internships and track every stage here.
          </p>
          <Link
            to="/student/recommended"
            className="mt-4 text-sm font-medium text-primary hover:underline"
          >
            See internships that match you
          </Link>
        </div>
      ) : (
        <>
          {/* Stage distribution */}
          <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-muted">
            {STAGES.map(({ status, bar }) => {
              const n = counts.get(status) ?? 0;
              return n > 0 ? (
                <div
                  key={status}
                  className={bar}
                  style={{ width: `${(n / total) * 100}%` }}
                  title={`${status}: ${n}`}
                />
              ) : null;
            })}
          </div>
          <dl className="mt-3 grid grid-cols-5 gap-2">
            {STAGES.map(({ status, dot }) => (
              <div key={status} className="min-w-0">
                <dt className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
                  {status}
                </dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">
                  {counts.get(status) ?? 0}
                </dd>
              </div>
            ))}
          </dl>
          {withdrawn > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              {withdrawn} withdrawn application{withdrawn === 1 ? "" : "s"} not shown
            </p>
          )}

          <div className="mt-5 border-t border-border pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Recent
            </p>
            <ul className="divide-y divide-border">
              {recent.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{a.internship}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {a.company}
                      {formatDate(a.date) && ` · ${formatDate(a.date)}`}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_PILL[a.status]}`}
                  >
                    {a.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
};

export default ApplicationPipeline;
