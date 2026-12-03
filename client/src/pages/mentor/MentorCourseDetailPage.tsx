import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import ModuleList from "@/components/mentor/ModuleList";
import ModuleEditorDialog from "@/components/mentor/ModuleEditorDialog";
import {
  mentorCoursesService,
  type MentorCourseDetail,
  type MentorCourseModule,
} from "@/services/mentorCourses.service";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { Loader2, Plus, Users } from "lucide-react";

const MentorCourseDetailPage = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const { toast } = useToast();
  const [course, setCourse] = useState<MentorCourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<MentorCourseModule | null>(null);

  const load = async (): Promise<void> => {
    if (!courseId) return;
    try {
      const res = await mentorCoursesService.get(courseId);
      setCourse(res.course);
    } catch (e) {
      toast({ title: "Failed to load course", description: getApiErrorMessage(e), variant: "destructive" });
      setCourse(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const togglePublish = async (): Promise<void> => {
    if (!courseId || !course) return;
    if (!course.isPublished && course.modules.length === 0) {
      toast({ title: "Add at least one module before publishing", variant: "destructive" });
      return;
    }
    try {
      await mentorCoursesService.update(courseId, { isPublished: !course.isPublished });
      toast({ title: course.isPublished ? "Course unpublished" : "Course published" });
      await load();
    } catch (e) {
      toast({ title: "Update failed", description: getApiErrorMessage(e), variant: "destructive" });
    }
  };

  const reorder = async (ids: string[]) => {
    if (!courseId) return;
    try {
      setBusy(true);
      await mentorCoursesService.reorderModules(courseId, ids);
      await load();
    } catch (e) {
      toast({ title: "Could not reorder", description: getApiErrorMessage(e), variant: "destructive" });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const remove = async (m: MentorCourseModule) => {
    if (!courseId || !m.id) return;
    try {
      setBusy(true);
      await mentorCoursesService.deleteModule(courseId, m.id);
      toast({ title: "Module deleted" });
      await load();
    } catch (e) {
      toast({ title: "Could not delete module", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (loading || !courseId) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading…
      </div>
    );
  }

  if (!course) {
    return <p className="text-sm text-muted-foreground">Course not found.</p>;
  }

  const requiredCount = course.modules.filter((m) => m.isRequired !== false).length;

  return (
    <div className="max-w-3xl space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">{course.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {course.level} · {course.duration} · {course.category}
            {course.isPublished ? (
              <span className="ml-2 text-emerald-600 dark:text-emerald-400">Published</span>
            ) : (
              <span className="ml-2">Draft</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/mentor/courses/${courseId}/students`}>
              <Users className="h-4 w-4" />
              Enrolled students ({course.enrollmentCount})
            </Link>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void togglePublish()}>
            {course.isPublished ? "Unpublish" : "Publish"}
          </Button>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-medium">Modules</h3>
            <p className="text-xs text-muted-foreground">
              {course.modules.length} module{course.modules.length === 1 ? "" : "s"} · {requiredCount} count toward
              completion · drag to reorder
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setEditorOpen(true);
            }}
          >
            <Plus className="mr-1 h-4 w-4" /> Add module
          </Button>
        </div>
        <div className={busy ? "pointer-events-none opacity-70 transition-opacity" : "transition-opacity"}>
          <ModuleList
            modules={course.modules}
            enrolledCount={course.enrollmentCount}
            busy={busy}
            onReorder={(ids) => void reorder(ids)}
            onEdit={(m) => {
              setEditing(m);
              setEditorOpen(true);
            }}
            onDelete={(m) => void remove(m)}
          />
        </div>
      </section>

      <Button variant="ghost" asChild>
        <Link to="/mentor/courses">← Back to courses</Link>
      </Button>

      <ModuleEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        courseId={courseId}
        module={editing}
        onSaved={() => void load()}
      />
    </div>
  );
};

export default MentorCourseDetailPage;
