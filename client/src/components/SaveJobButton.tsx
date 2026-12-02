import { Bookmark, BookmarkCheck } from "lucide-react";
import { useSavedJobs } from "@/hooks/useSavedJobs";
import type { InternshipJob } from "@/services/jobService";
import { cn } from "@/lib/utils";

interface SaveJobButtonProps {
  job: InternshipJob;
  className?: string;
}

/** Bookmark toggle for an internship. Renders nothing for non-students. */
const SaveJobButton = ({ job, className }: SaveJobButtonProps) => {
  const { isStudent, isSaved, toggle } = useSavedJobs();
  if (!isStudent) return null;

  const saved = isSaved(job.id);
  const label = saved ? `Remove ${job.title} from saved` : `Save ${job.title}`;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(job);
      }}
      aria-pressed={saved}
      aria-label={label}
      title={saved ? "Saved — click to remove" : "Save for later"}
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        saved
          ? "border-primary/30 bg-primary/10 text-primary hover:bg-primary/15"
          : "border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-primary",
        className,
      )}
    >
      {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
    </button>
  );
};

export default SaveJobButton;
