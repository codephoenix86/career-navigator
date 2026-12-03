import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { mentorCoursesService, type MentorCourseModule } from "@/services/mentorCourses.service";
import { FileText, Link2, Loader2, NotebookPen, PlayCircle } from "lucide-react";

type ContentType = "video" | "pdf" | "notes" | "link";

interface ModuleEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: string;
  module: MentorCourseModule | null;
  onSaved: () => void;
}

const TYPES: { value: ContentType; label: string; icon: typeof PlayCircle; hint: string }[] = [
  { value: "video", label: "Video", icon: PlayCircle, hint: "Upload an MP4/WebM or paste a video link" },
  { value: "pdf", label: "PDF", icon: FileText, hint: "Upload a PDF handout" },
  { value: "notes", label: "Reading", icon: NotebookPen, hint: "Write the lesson text" },
  { value: "link", label: "Link", icon: Link2, hint: "Point to an external resource" },
];

const ModuleEditorDialog = ({ open, onOpenChange, courseId, module, onSaved }: ModuleEditorDialogProps) => {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [contentType, setContentType] = useState<ContentType>("video");
  const [duration, setDuration] = useState("");
  const [url, setUrl] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isFree, setIsFree] = useState(false);
  const [isRequired, setIsRequired] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(module?.title ?? "");
    setDescription(module?.description ?? "");
    setContentType((module?.contentType as ContentType) ?? "video");
    setDuration(module?.duration ?? "");
    setUrl(module?.contentUrl ?? "");
    setBody(module?.body ?? "");
    setFile(null);
    setIsFree(module?.isFree ?? false);
    setIsRequired(module?.isRequired ?? true);
  }, [open, module]);

  const canUpload = contentType === "video" || contentType === "pdf";
  const needsUrl = contentType === "link";

  const save = async () => {
    if (!title.trim()) {
      toast({ title: "Give the module a title", variant: "destructive" });
      return;
    }
    const trimmedUrl = url.trim();
    if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl) && !trimmedUrl.startsWith("/uploads/")) {
      toast({ title: "Links must start with http:// or https://", variant: "destructive" });
      return;
    }
    if (needsUrl && !trimmedUrl) {
      toast({ title: "Add the link for this module", variant: "destructive" });
      return;
    }
    if (contentType === "notes" && !body.trim() && !description.trim()) {
      toast({ title: "Write the lesson text", variant: "destructive" });
      return;
    }
    try {
      setSaving(true);
      const payload = {
        title: title.trim(),
        description: description.trim(),
        contentType,
        duration: duration.trim(),
        isFree,
        isRequired,
        body: contentType === "notes" ? body : "",
      };
      let moduleId = module?.id;
      if (moduleId) {
        await mentorCoursesService.updateModule(courseId, moduleId, {
          ...payload,
          contentUrl: contentType === "notes" ? null : trimmedUrl || (file ? module?.contentUrl ?? null : null),
        });
      } else {
        const r = await mentorCoursesService.addModule(courseId, {
          ...payload,
          ...(trimmedUrl && contentType !== "notes" ? { contentUrl: trimmedUrl } : {}),
        });
        moduleId = r.moduleId;
      }
      if (file && moduleId && canUpload) {
        await mentorCoursesService.uploadModuleFile(courseId, moduleId, file);
      }
      toast({ title: module ? "Module updated" : "Module added" });
      onSaved();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not save module", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">{module ? "Edit module" : "Add module"}</DialogTitle>
          <DialogDescription>Students see modules in the order you arrange them.</DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div>
            <Label htmlFor="mod-title">Title</Label>
            <Input
              id="mod-title"
              className="mt-1"
              value={title}
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Components and props"
            />
          </div>

          <div>
            <Label>Content type</Label>
            <div className="mt-1 grid grid-cols-4 gap-2">
              {TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setContentType(t.value)}
                  className={`flex flex-col items-center gap-1 rounded-lg border-2 p-2 text-xs font-medium transition-colors ${
                    contentType === t.value
                      ? "border-primary bg-primary/5 text-foreground"
                      : "border-border text-muted-foreground hover:border-primary/30"
                  }`}
                >
                  <t.icon className="h-4 w-4" />
                  {t.label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{TYPES.find((t) => t.value === contentType)?.hint}</p>
          </div>

          {contentType === "notes" ? (
            <div>
              <Label htmlFor="mod-body">Lesson text</Label>
              <Textarea
                id="mod-body"
                className="mt-1 font-mono text-sm"
                rows={10}
                maxLength={20000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={"## What you'll learn\n\nExplain the concept, add examples and a short exercise."}
              />
              <p className="mt-1 text-right text-[11px] text-muted-foreground">{body.length}/20000</p>
            </div>
          ) : (
            <>
              <div>
                <Label htmlFor="mod-url">{needsUrl ? "Link" : "Link (optional)"}</Label>
                <Input
                  id="mod-url"
                  className="mt-1"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://"
                />
              </div>
              {canUpload && (
                <div>
                  <Label htmlFor="mod-file">{module?.contentUrl ? "Replace file" : "Or upload a file"}</Label>
                  <Input
                    id="mod-file"
                    className="mt-1"
                    type="file"
                    accept={contentType === "pdf" ? ".pdf" : "video/mp4,video/webm"}
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </div>
              )}
            </>
          )}

          <div>
            <Label htmlFor="mod-desc">Summary (optional)</Label>
            <Textarea
              id="mod-desc"
              className="mt-1"
              rows={2}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="mod-dur">Duration</Label>
              <Input
                id="mod-dur"
                className="mt-1"
                value={duration}
                maxLength={80}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 20 min"
              />
            </div>
            <div className="space-y-2 pt-6">
              <label className="flex items-center justify-between gap-2 text-sm">
                Required
                <Switch checked={isRequired} onCheckedChange={setIsRequired} />
              </label>
              <label className="flex items-center justify-between gap-2 text-sm">
                Free preview
                <Switch checked={isFree} onCheckedChange={setIsFree} />
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {module ? "Save changes" : "Add module"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ModuleEditorDialog;
