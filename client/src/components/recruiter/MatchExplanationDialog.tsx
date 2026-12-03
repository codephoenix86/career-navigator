import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import type { CandidateBreakdown } from "@/services/applicationService";
import { BadgeCheck, Check, CircleAlert, GraduationCap, Lightbulb, X } from "lucide-react";

interface MatchExplanationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidateName: string;
  jobTitle: string;
  breakdown: CandidateBreakdown;
}

const WEIGHTS = { skills: 60, education: 20, experience: 20 };

const Row = ({ label, score, weight }: { label: string; score: number; weight: number }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-sm">
      <span className="font-medium text-foreground">{label}</span>
      <span className="text-muted-foreground">
        <strong className="text-foreground">{score}%</strong> · weight {weight}%
      </span>
    </div>
    <Progress value={score} className="h-2" />
  </div>
);

const Verdict = ({ ok, children }: { ok: boolean | null; children: React.ReactNode }) => (
  <p className="flex items-center gap-1.5 text-sm">
    {ok === null ? (
      <CircleAlert className="h-4 w-4 text-muted-foreground" />
    ) : ok ? (
      <Check className="h-4 w-4 text-emerald-600" />
    ) : (
      <X className="h-4 w-4 text-rose-600" />
    )}
    <span className="text-muted-foreground">{children}</span>
  </p>
);

const MatchExplanationDialog = ({ open, onOpenChange, candidateName, jobTitle, breakdown }: MatchExplanationDialogProps) => {
  const { skills, education, experience } = breakdown;
  const verified = new Set(skills.verifiedMatched.map((s) => s.toLowerCase()));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">
            {candidateName} · {breakdown.overall}% match
          </DialogTitle>
          <DialogDescription>How this score was calculated for {jobTitle}.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-4">
          <Row label="Skills" score={skills.score} weight={WEIGHTS.skills} />
          <Row label="Education" score={education.score} weight={WEIGHTS.education} />
          <Row label="Projects & experience" score={experience.score} weight={WEIGHTS.experience} />
        </div>

        <section className="space-y-2">
          <h4 className="text-sm font-semibold text-foreground">
            Required skills ({skills.matched.length}/{skills.matched.length + skills.missing.length})
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {skills.matched.map((s) =>
              verified.has(s.toLowerCase()) ? (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                  title="Verified through a skill assessment (counts 1.2×)"
                >
                  <BadgeCheck className="h-3.5 w-3.5" /> {s}
                </span>
              ) : (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
                >
                  <Check className="h-3.5 w-3.5" /> {s}
                </span>
              ),
            )}
            {skills.missing.map((s) => (
              <span
                key={s}
                className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300"
              >
                <X className="h-3.5 w-3.5" /> {s}
              </span>
            ))}
            {skills.matched.length + skills.missing.length === 0 && (
              <p className="text-sm text-muted-foreground">This listing has no required skills.</p>
            )}
          </div>
          {skills.verifiedMatched.length > 0 && (
            <p className="text-xs text-muted-foreground">Green skills are assessment-verified and count 1.2×.</p>
          )}
        </section>

        <section className="space-y-1.5">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <GraduationCap className="h-4 w-4" /> Academic check
          </h4>
          {education.minCgpa !== null ? (
            <Verdict ok={education.meetsCgpa}>
              CGPA {education.cgpa ?? "not provided"} vs minimum {education.minCgpa}
            </Verdict>
          ) : (
            <Verdict ok={education.cgpa !== null ? true : null}>
              CGPA {education.cgpa ?? "not provided"} (no minimum set)
            </Verdict>
          )}
          {education.allowedBranches.length > 0 ? (
            <Verdict ok={education.meetsBranch}>
              Branch {education.branch ?? "not provided"} · open to {education.allowedBranches.join(", ")}
            </Verdict>
          ) : (
            <Verdict ok={education.branch ? true : null}>Branch {education.branch ?? "not provided"} (any branch)</Verdict>
          )}
        </section>

        <section className="space-y-1.5">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Lightbulb className="h-4 w-4" /> Projects & experience
          </h4>
          {experience.matchedKeywords.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              Mentions {experience.matchedKeywords.length} of the listing's key terms:{" "}
              <span className="text-foreground">{experience.matchedKeywords.join(", ")}</span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              No projects or experience on the profile mention this listing's key terms.
            </p>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
};

export default MatchExplanationDialog;
