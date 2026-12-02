import { Link } from "react-router-dom";
import {
  Bookmark,
  BookmarkX,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import EmptyState from "@/components/EmptyState";
import MatchScoreBadge from "@/components/MatchScoreBadge";
import { useSavedJobs } from "@/hooks/useSavedJobs";
import type { SavedJob } from "@/services/savedJobs.service";

const savedAgo = (iso: string): string => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "Saved today";
  if (days === 1) return "Saved yesterday";
  if (days < 30) return `Saved ${days} days ago`;
  return `Saved ${new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(iso))}`;
};

const SavedCard = ({ job, onRemove }: { job: SavedJob; onRemove: () => void }) => {
  const detailState = { internship: job };

  return (
    <article className="glass-card flex flex-col gap-4 rounded-xl p-5 sm:flex-row sm:items-start">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/internships/${job.id}`}
            state={detailState}
            className="font-display text-lg font-semibold text-foreground hover:text-primary"
          >
            {job.title}
          </Link>
          {job.isClosed && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              Closed
            </span>
          )}
          {job.hasApplied && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
              <CheckCircle2 className="h-3 w-3" /> Applied
            </span>
          )}
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5" />
            {job.company}
          </span>
          {job.location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              {job.location}
            </span>
          )}
          {job.duration && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {job.duration}
            </span>
          )}
          {job.stipend && <span className="font-medium text-foreground">{job.stipend}</span>}
        </div>

        {job.skills.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {job.skills.slice(0, 8).map((s) => (
              <span key={s} className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                {s}
              </span>
            ))}
          </div>
        )}

        <p className="mt-3 text-xs text-muted-foreground">
          {savedAgo(job.savedAt)}
          {job.source === "scraped" && " · From Internshala"}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
        {job.matchScore > 0 && <MatchScoreBadge score={job.matchScore} size="sm" />}
        <div className="flex gap-2">
          {job.applyUrl ? (
            <Button asChild size="sm">
              <a href={job.applyUrl} target="_blank" rel="noreferrer">
                Apply <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
              </a>
            </Button>
          ) : (
            <Button asChild size="sm" disabled={job.isClosed}>
              <Link to={`/internships/${job.id}`} state={detailState}>
                {job.hasApplied ? "View" : "Apply now"}
              </Link>
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onRemove} aria-label={`Remove ${job.title} from saved`}>
            <BookmarkX className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </article>
  );
};

const SavedInternships = () => {
  const { savedJobs, isLoading, isError, refetch, remove } = useSavedJobs();

  if (isLoading) {
    return (
      <div className="grid gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-36 animate-pulse rounded-xl border border-border bg-card" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        Could not load your saved internships.{" "}
        <button type="button" className="font-medium underline" onClick={() => void refetch()}>
          Try again
        </button>
      </div>
    );
  }

  if (savedJobs.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="No saved internships yet"
        description="Tap the bookmark on any internship to keep it here while you decide."
        action={{ label: "Search internships", to: "/student/search" }}
      />
    );
  }

  const open = savedJobs.filter((j) => !j.isClosed && !j.hasApplied).length;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {savedJobs.length} saved · {open} still open to apply
      </p>
      <div className="grid gap-4">
        {savedJobs.map((job) => (
          <SavedCard key={job.id} job={job} onRemove={() => remove(job)} />
        ))}
      </div>
    </div>
  );
};

export default SavedInternships;
