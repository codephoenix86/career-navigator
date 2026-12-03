import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { useQueryClient } from "@tanstack/react-query";
import {
  recruiterPortalService,
  type CreateRecruiterJobPayload,
} from "@/services/recruiterPortal.service";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const splitCsv = (value: string): string[] =>
  value
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

const normalizeType = (
  value: string,
): CreateRecruiterJobPayload["type"] | "" => {
  if (value === "Remote" || value === "remote") return "remote";
  if (value === "On-site" || value === "onsite") return "onsite";
  if (value === "Hybrid" || value === "hybrid") return "hybrid";
  return "";
};

const BRANCH_OPTIONS = [
  "CSE",
  "IT",
  "ECE",
  "EEE",
  "Mechanical",
  "Civil",
  "Chemical",
  "AI & Data Science",
  "MBA",
  "Design",
];

/** yyyy-mm-dd for <input type="date"> in local time. */
const toDateInput = (iso: string | null): string => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const todayInput = (): string => toDateInput(new Date(Date.now() + 86_400_000).toISOString());

const PostInternshipForm = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editingJobId = searchParams.get("edit");
  const isEditMode = Boolean(editingJobId);

  const [form, setForm] = useState<{
    title: string;
    company: string;
    location: string;
    type: CreateRecruiterJobPayload["type"] | "";
    duration: string;
    stipend: string;
    skills: string;
    description: string;
    requirements: string;
    deadline: string;
    openings: string;
    minCgpa: string;
    branches: string[];
  }>({
    title: "",
    company: "",
    location: "",
    type: "",
    duration: "",
    stipend: "",
    skills: "",
    description: "",
    requirements: "",
    deadline: "",
    openings: "1",
    minCgpa: "",
    branches: [],
  });
  const [currentStatus, setCurrentStatus] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingJob, setIsLoadingJob] = useState(false);

  useEffect(() => {
    const loadExistingJob = async (): Promise<void> => {
      if (!editingJobId) return;

      try {
        setIsLoadingJob(true);
        const job = await recruiterPortalService.getJob(editingJobId);
        setForm({
          title: job.title ?? "",
          company: job.company ?? "",
          location: job.location ?? "",
          type: normalizeType(job.type),
          duration: job.duration ?? "",
          stipend: job.stipend ?? "",
          skills: Array.isArray(job.skills) ? job.skills.join(", ") : "",
          description: job.description ?? "",
          requirements: Array.isArray(job.requirements)
            ? job.requirements.join(", ")
            : "",
          deadline: toDateInput(job.applicationDeadline),
          openings: String(job.openingsCount ?? 1),
          minCgpa: job.eligibility?.minCgpa != null ? String(job.eligibility.minCgpa) : "",
          branches: job.eligibility?.allowedBranches ?? [],
        });
        setCurrentStatus(job.status);
      } catch (e) {
        console.error("Failed to load listing for edit:", e);
        toast({
          title: "Could not load listing",
          description: "Please try again.",
          variant: "destructive",
        });
        navigate("/recruiter/listings");
      } finally {
        setIsLoadingJob(false);
      }
    };

    void loadExistingJob();
  }, [editingJobId, navigate, toast]);

  const submitListing = async (mode: "publish" | "draft" | "save"): Promise<void> => {
    if (!form.type) {
      toast({
        title: "Select internship type",
        description: "Please choose Remote, On-site, or Hybrid.",
        variant: "destructive",
      });
      return;
    }

    const parsedSkills = splitCsv(form.skills);
    if (parsedSkills.length === 0) {
      toast({
        title: "Add at least one skill",
        description: "Skills are required to publish or update a listing.",
        variant: "destructive",
      });
      return;
    }

    const openings = Number.parseInt(form.openings, 10);
    if (!Number.isFinite(openings) || openings < 1) {
      toast({ title: "Openings must be at least 1", variant: "destructive" });
      return;
    }
    const minCgpa = form.minCgpa.trim() === "" ? null : Number.parseFloat(form.minCgpa);
    if (minCgpa !== null && (Number.isNaN(minCgpa) || minCgpa < 0 || minCgpa > 10)) {
      toast({ title: "Minimum CGPA must be between 0 and 10", variant: "destructive" });
      return;
    }
    // Deadline is the end of the chosen day, local time.
    const deadlineIso = form.deadline ? new Date(`${form.deadline}T23:59:59`).toISOString() : null;
    if (mode === "publish" && deadlineIso && new Date(deadlineIso) <= new Date()) {
      toast({ title: "Pick a future deadline", variant: "destructive" });
      return;
    }

    const payload: CreateRecruiterJobPayload = {
      title: form.title.trim(),
      company: form.company.trim(),
      location: form.location.trim(),
      type: form.type,
      duration: form.duration.trim(),
      stipend: form.stipend.trim(),
      skills: parsedSkills,
      description: form.description.trim(),
      requirements: form.requirements
        ? splitCsv(form.requirements)
        : undefined,
      applicationDeadline: deadlineIso,
      openingsCount: openings,
      eligibility: { minCgpa, allowedBranches: form.branches },
      ...(mode === "publish" ? { status: "active" as const } : mode === "draft" ? { status: "draft" as const } : {}),
    };

    try {
      setIsSubmitting(true);
      if (editingJobId) {
        await recruiterPortalService.updateJob(editingJobId, payload);
        toast({ title: mode === "publish" ? "Listing published" : mode === "draft" ? "Saved as draft" : "Listing updated" });
      } else {
        await recruiterPortalService.createJob(payload);
        toast({ title: mode === "draft" ? "Draft saved" : "Internship published" });
      }
      await queryClient.invalidateQueries({ queryKey: ["recruiter"] });
      navigate("/recruiter/listings");
    } catch (e) {
      toast({
        title: isEditMode ? "Update failed" : mode === "draft" ? "Could not save draft" : "Publish failed",
        description: getApiErrorMessage(e, "Please check your inputs and try again."),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      className="glass-card rounded-lg p-6 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submitListing(isEditMode && currentStatus !== "draft" ? "save" : "publish");
      }}
    >
      <h3 className="font-semibold text-foreground">
        {isEditMode ? "Edit Internship Listing" : "Post New Internship"}
      </h3>

      {isLoadingJob ? (
        <p className="text-sm text-muted-foreground">Loading listing details...</p>
      ) : null}

      {/* Grid Fields */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label>Title</Label>
          <Input
            placeholder="e.g. Frontend Developer Intern"
            className="mt-1"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
          />
        </div>

        <div>
          <Label>Company</Label>
          <Input
            placeholder="Your company name"
            className="mt-1"
            value={form.company}
            onChange={(e) =>
              setForm((p) => ({ ...p, company: e.target.value }))
            }
          />
        </div>

        <div>
          <Label>Location</Label>
          <Input
            placeholder="City, Country"
            className="mt-1"
            value={form.location}
            onChange={(e) =>
              setForm((p) => ({ ...p, location: e.target.value }))
            }
          />
        </div>

        <div>
          <Label>Type</Label>
          <Select
            value={form.type}
            onValueChange={(value) =>
              setForm((p) => ({
                ...p,
                type: value as CreateRecruiterJobPayload["type"],
              }))
            }
          >
            <SelectTrigger className="mt-1">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="remote">Remote</SelectItem>
              <SelectItem value="onsite">On-site</SelectItem>
              <SelectItem value="hybrid">Hybrid</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label>Duration</Label>
          <Input
            placeholder="e.g. 3 months"
            className="mt-1"
            value={form.duration}
            onChange={(e) =>
              setForm((p) => ({ ...p, duration: e.target.value }))
            }
          />
        </div>

        <div>
          <Label>Stipend</Label>
          <Input
            placeholder="e.g. ₹15,000/month"
            className="mt-1"
            value={form.stipend}
            onChange={(e) =>
              setForm((p) => ({ ...p, stipend: e.target.value }))
            }
          />
        </div>
      </div>

      {/* Full Width Fields */}
      <div>
        <Label>Required Skills (comma-separated)</Label>
        <Input
          placeholder="React, TypeScript, Node.js"
          className="mt-1"
          value={form.skills}
          onChange={(e) => setForm((p) => ({ ...p, skills: e.target.value }))}
        />
      </div>

      <div>
        <Label>Description</Label>
        <Textarea
          placeholder="Describe the internship role..."
          className="mt-1"
          rows={5}
          value={form.description}
          onChange={(e) =>
            setForm((p) => ({ ...p, description: e.target.value }))
          }
        />
      </div>

      <div>
        <Label>Requirements (comma-separated, optional)</Label>
        <Input
          placeholder="e.g. Knowledge of React, Git basics"
          className="mt-1"
          value={form.requirements}
          onChange={(e) =>
            setForm((p) => ({ ...p, requirements: e.target.value }))
          }
        />
      </div>

      <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-4">
        <div>
          <h4 className="text-sm font-semibold text-foreground">Hiring details</h4>
          <p className="text-xs text-muted-foreground">
            Deadline and eligibility are enforced when students apply.
          </p>
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <Label htmlFor="deadline">Application deadline (optional)</Label>
            <Input
              id="deadline"
              type="date"
              className="mt-1"
              min={todayInput()}
              value={form.deadline}
              onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="openings">Open positions</Label>
            <Input
              id="openings"
              type="number"
              min={1}
              max={1000}
              className="mt-1"
              value={form.openings}
              onChange={(e) => setForm((p) => ({ ...p, openings: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="minCgpa">Minimum CGPA (optional)</Label>
            <Input
              id="minCgpa"
              type="number"
              step="0.1"
              min={0}
              max={10}
              placeholder="e.g. 7.0"
              className="mt-1"
              value={form.minCgpa}
              onChange={(e) => setForm((p) => ({ ...p, minCgpa: e.target.value }))}
            />
          </div>
        </div>
        <div>
          <Label>Eligible branches (leave empty for all)</Label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {BRANCH_OPTIONS.map((b) => {
              const on = form.branches.includes(b);
              return (
                <button
                  key={b}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      branches: on ? p.branches.filter((x) => x !== b) : [...p.branches, b],
                    }))
                  }
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    on
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {b}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          className="gradient-primary text-primary-foreground border-0"
          disabled={isSubmitting || isLoadingJob}
        >
          {isSubmitting
            ? "Saving..."
            : isEditMode && currentStatus !== "draft"
              ? "Save Changes"
              : "Publish Internship"}
        </Button>
        {(!isEditMode || currentStatus === "draft") && (
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting || isLoadingJob}
            onClick={() => void submitListing("draft")}
          >
            Save as draft
          </Button>
        )}
      </div>
    </form>
  );
};

export default PostInternshipForm;
