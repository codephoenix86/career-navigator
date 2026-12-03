import { useEffect, useState } from "react";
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
import type { MentorCourseModule } from "@/services/mentorCourses.service";
import { cn } from "@/lib/utils";
import { ArrowDown, ArrowUp, FileText, GripVertical, Link2, NotebookPen, Pencil, PlayCircle, Trash2 } from "lucide-react";

const ICONS: Record<string, typeof PlayCircle> = { video: PlayCircle, pdf: FileText, notes: NotebookPen, link: Link2 };

interface ModuleListProps {
  modules: MentorCourseModule[];
  enrolledCount: number;
  busy?: boolean;
  onReorder: (orderedIds: string[]) => void;
  onEdit: (module: MentorCourseModule) => void;
  onDelete: (module: MentorCourseModule) => void;
}

/** Ordered module list with drag-and-drop (and keyboard-friendly arrow buttons) reordering. */
const ModuleList = ({ modules, enrolledCount, busy, onReorder, onEdit, onDelete }: ModuleListProps) => {
  const [items, setItems] = useState(modules);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  useEffect(() => setItems([...modules].sort((a, b) => a.order - b.order)), [modules]);

  const commit = (next: MentorCourseModule[]) => {
    setItems(next);
    onReorder(next.map((m) => m.id!).filter(Boolean));
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m!);
    commit(next);
  };

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No modules yet. Add your first lesson to start building the course.
      </div>
    );
  }

  return (
    <ol className="divide-y divide-border rounded-lg border border-border">
      {items.map((m, i) => {
        const Icon = ICONS[m.contentType] ?? PlayCircle;
        const hasContent = !!m.contentUrl || !!m.body?.trim();
        return (
          <li
            key={m.id ?? i}
            draggable={!busy}
            onDragStart={(e) => {
              setDragId(m.id ?? null);
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setOverId(m.id ?? null);
            }}
            onDragLeave={() => setOverId((cur) => (cur === m.id ? null : cur))}
            onDrop={(e) => {
              e.preventDefault();
              const from = items.findIndex((x) => x.id === dragId);
              setDragId(null);
              setOverId(null);
              if (from >= 0) move(from, i);
            }}
            onDragEnd={() => {
              setDragId(null);
              setOverId(null);
            }}
            className={cn(
              "flex items-center gap-3 bg-card px-3 py-3 transition-colors",
              dragId === m.id && "opacity-50",
              overId === m.id && dragId !== m.id && "bg-primary/5 ring-1 ring-inset ring-primary/40",
            )}
          >
            <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground" aria-hidden />
            <span className="w-6 shrink-0 text-center text-sm font-medium text-muted-foreground">{i + 1}</span>
            <Icon className="h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-foreground">{m.title}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                {m.duration && <span>{m.duration}</span>}
                {m.isFree && <Badge variant="outline" className="h-4 px-1.5 text-[10px]">Preview</Badge>}
                {m.isRequired === false && <Badge variant="outline" className="h-4 px-1.5 text-[10px]">Optional</Badge>}
                {!hasContent && <span className="text-amber-600 dark:text-amber-400">No content yet</span>}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button size="icon" variant="ghost" className="h-8 w-8" disabled={busy || i === 0} onClick={() => move(i, i - 1)} aria-label={`Move ${m.title} up`}>
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" className="h-8 w-8" disabled={busy || i === items.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move ${m.title} down`}>
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" className="h-8 w-8" disabled={busy} onClick={() => onEdit(m)} aria-label={`Edit ${m.title}`}>
                <Pencil className="h-4 w-4" />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" disabled={busy} aria-label={`Delete ${m.title}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete "{m.title}"?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently removes the module.
                      {enrolledCount > 0
                        ? ` Progress for your ${enrolledCount} enrolled student${enrolledCount === 1 ? "" : "s"} will be recalculated without it.`
                        : ""}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      onClick={() => onDelete(m)}
                    >
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </li>
        );
      })}
    </ol>
  );
};

export default ModuleList;
