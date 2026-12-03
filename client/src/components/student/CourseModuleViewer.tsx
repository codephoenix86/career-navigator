import { BookOpenText, CheckCircle2, ChevronRight, Clock, ExternalLink, FileText, Lock, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PlatformCourseModule } from "@/services/studentCourses.service";
import { hostnameOf, resolveFileUrl, youTubeEmbedUrl } from "@/lib/url";

export const MODULE_TYPE_META: Record<
  PlatformCourseModule["contentType"],
  { label: string; icon: typeof PlayCircle }
> = {
  video: { label: "Video", icon: PlayCircle },
  pdf: { label: "PDF", icon: FileText },
  notes: { label: "Reading", icon: BookOpenText },
  link: { label: "Lesson", icon: ExternalLink },
};

interface CourseModuleViewerProps {
  module: PlatformCourseModule;
  index: number;
  total: number;
  enrolled: boolean;
  isUpdating: boolean;
  onToggleComplete: () => void;
  onNext: (() => void) | null;
  onEnroll: () => void;
}

/** Renders one lesson's content plus completion and navigation controls (STU-17). */
const CourseModuleViewer = ({
  module,
  index,
  total,
  enrolled,
  isUpdating,
  onToggleComplete,
  onNext,
  onEnroll,
}: CourseModuleViewerProps) => {
  const meta = MODULE_TYPE_META[module.contentType] ?? MODULE_TYPE_META.notes;
  const Icon = meta.icon;
  const url = resolveFileUrl(module.contentUrl);
  const embed = module.contentType === "video" && url ? youTubeEmbedUrl(url) : null;

  return (
    <article className="glass-card overflow-hidden rounded-xl">
      <header className="border-b border-border px-5 py-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Lesson {index + 1} of {total}
        </p>
        <h3 className="mt-1 text-lg font-semibold text-foreground">{module.title}</h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Icon className="h-3.5 w-3.5" />
            {meta.label}
          </span>
          {module.duration && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {module.duration}
            </span>
          )}
          {module.completed && (
            <span className="inline-flex items-center gap-1.5 font-medium text-accent">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Completed
            </span>
          )}
        </div>
      </header>

      <div className="space-y-4 p-5">
        {module.locked ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
            <Lock className="h-6 w-6 text-muted-foreground" />
            <p className="font-medium text-foreground">Enroll to unlock this lesson</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              The first lesson is a free preview. Enroll to access every lesson and track your progress.
            </p>
            <Button onClick={onEnroll}>Enroll in course</Button>
          </div>
        ) : (
          <>
            {module.contentType === "video" && url ? (
              embed ? (
                <div className="aspect-video overflow-hidden rounded-lg bg-black">
                  <iframe
                    src={embed}
                    title={module.title}
                    className="h-full w-full"
                    allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <video src={url} controls className="aspect-video w-full rounded-lg bg-black" />
              )
            ) : module.contentType === "pdf" && url ? (
              <div className="space-y-2">
                <iframe src={url} title={module.title} className="h-[70vh] w-full rounded-lg border border-border" />
                <a href={url} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary hover:underline">
                  Open PDF in a new tab
                </a>
              </div>
            ) : module.contentType === "link" && url ? (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center justify-between gap-4 rounded-lg border border-border bg-muted/30 p-4 transition-colors hover:border-primary/40"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground group-hover:text-primary">Open lesson</p>
                  <p className="truncate text-sm text-muted-foreground">{hostnameOf(url)}</p>
                </div>
                <ExternalLink className="h-5 w-5 shrink-0 text-muted-foreground group-hover:text-primary" />
              </a>
            ) : null}

            {module.description && (
              <div className="whitespace-pre-line text-sm leading-relaxed text-foreground">{module.description}</div>
            )}

            {module.body && (
              <article className="whitespace-pre-line rounded-lg border border-border bg-muted/20 p-4 text-sm leading-relaxed text-foreground">
                {module.body}
              </article>
            )}

            {module.isRequired === false && (
              <p className="text-xs text-muted-foreground">Optional lesson: it doesn't count toward course completion.</p>
            )}

            {!url && !module.description && !module.body && (
              <p className="text-sm text-muted-foreground">The instructor hasn't added content for this lesson yet.</p>
            )}
          </>
        )}
      </div>

      {enrolled && !module.locked && (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-5 py-3">
          <Button
            variant={module.completed ? "outline" : "default"}
            onClick={onToggleComplete}
            disabled={isUpdating || !module.id}
          >
            <CheckCircle2 className="mr-2 h-4 w-4" />
            {module.completed ? "Mark as incomplete" : "Mark as complete"}
          </Button>
          {onNext && (
            <Button variant="ghost" onClick={onNext}>
              Next lesson <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          )}
        </footer>
      )}
    </article>
  );
};

export default CourseModuleViewer;
