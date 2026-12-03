import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { BriefcaseBusiness, CalendarClock, Trash2, Users } from "lucide-react";
import type { RecruiterJob } from "@/services/recruiterPortal.service";

interface ListingCardProps {
  job: RecruiterJob;
  busy?: boolean;
  onEdit?: (id: string) => void;
  onViewApplicants?: (id: string) => void;
  onClose?: (id: string) => void;
  onPublish?: (id: string) => void;
  onDelete?: (id: string) => void;
}

const STATUS_STYLE: Record<RecruiterJob["status"], { label: string; className: string }> = {
  active: { label: "Live", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" },
  draft: { label: "Draft", className: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" },
  closed: { label: "Closed", className: "bg-muted text-muted-foreground border-border" },
  expired: { label: "Expired", className: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30" },
};

function deadlineLabel(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  const days = Math.ceil((date.getTime() - Date.now()) / 86_400_000);
  const pretty = date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  if (days < 0) return `Deadline passed (${pretty})`;
  if (days === 0) return `Closes today`;
  if (days <= 7) return `Closes in ${days} day${days === 1 ? "" : "s"} (${pretty})`;
  return `Apply by ${pretty}`;
}

const ListingCard = ({ job, busy = false, onEdit, onViewApplicants, onClose, onPublish, onDelete }: ListingCardProps) => {
  const style = STATUS_STYLE[job.status];
  const deadline = deadlineLabel(job.applicationDeadline);
  const willArchive = job.applicants > 0;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-card transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="truncate font-display font-semibold text-foreground">{job.title}</h4>
          {job.isArchived ? (
            <Badge variant="outline" className="text-[10px] uppercase">Archived</Badge>
          ) : (
            <Badge variant="outline" className={`text-[10px] uppercase ${style.className}`}>{style.label}</Badge>
          )}
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <button
            type="button"
            className="inline-flex items-center gap-1 hover:text-foreground disabled:pointer-events-none"
            disabled={!onViewApplicants || job.applicants === 0}
            onClick={() => onViewApplicants?.(job.id)}
          >
            <BriefcaseBusiness className="h-3.5 w-3.5 stroke-[1.65]" />
            {job.applicants} applicant{job.applicants === 1 ? "" : "s"}
          </button>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5 stroke-[1.65]" />
            {job.openingsCount} opening{job.openingsCount === 1 ? "" : "s"}
          </span>
          {deadline && (
            <span className={`inline-flex items-center gap-1 ${job.status === "expired" ? "text-rose-600 dark:text-rose-400" : ""}`}>
              <CalendarClock className="h-3.5 w-3.5 stroke-[1.65]" />
              {deadline}
            </span>
          )}
          <span>{job.status === "draft" ? "Created" : "Posted"} {job.postedDate}</span>
        </p>
      </div>

      {!job.isArchived && (
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onEdit?.(job.id)}>
            Edit
          </Button>
          {job.status === "draft" && (
            <Button size="sm" disabled={busy || !onPublish} onClick={() => onPublish?.(job.id)}>
              Publish
            </Button>
          )}
          {job.status === "closed" && (
            <Button size="sm" variant="outline" disabled={busy || !onPublish} onClick={() => onPublish?.(job.id)}>
              Reopen
            </Button>
          )}
          {(job.status === "active" || job.status === "expired") && (
            <Button size="sm" variant="outline" disabled={busy || !onClose} onClick={() => onClose?.(job.id)}>
              Close
            </Button>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="outline" className="text-destructive" disabled={busy || !onDelete} aria-label="Delete listing">
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{willArchive ? "Archive this listing?" : "Delete this listing?"}</AlertDialogTitle>
                <AlertDialogDescription>
                  {willArchive
                    ? `"${job.title}" has ${job.applicants} applicant${job.applicants === 1 ? "" : "s"}, so it will be closed and archived instead of deleted. Students keep their application history.`
                    : `"${job.title}" has no applicants and will be permanently deleted. This cannot be undone.`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => onDelete?.(job.id)}
                >
                  {willArchive ? "Archive" : "Delete"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </div>
  );
};

export default ListingCard;
