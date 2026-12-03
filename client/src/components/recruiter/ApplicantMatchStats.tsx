import { useState } from "react";
import { SemanticMatchBadge } from "./SemanticMatchBadge";
import MatchExplanationDialog from "./MatchExplanationDialog";
import type { CandidateBreakdown } from "@/services/applicationService";
import { Info } from "lucide-react";

interface ApplicantMatchStatsProps {
  matchScore: number;
  semanticMatchScore?: number;
  skillMatch?: number;
  matchedSkills?: string[];
  missingSkills?: string[];
  matchExplanation?: string | null;
  matchSource?: "ai" | "fallback" | null;
  breakdown?: CandidateBreakdown;
  candidateName?: string;
  jobTitle?: string;
}

const chipTone = (score: number) =>
  score >= 75
    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
    : score >= 40
      ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
      : "border-border bg-muted/50 text-muted-foreground";

export function ApplicantMatchStats({
  matchScore,
  semanticMatchScore,
  matchedSkills = [],
  missingSkills = [],
  matchExplanation,
  matchSource,
  breakdown,
  candidateName = "Candidate",
  jobTitle = "this listing",
}: ApplicantMatchStatsProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {matchSource === "ai" && (
          <SemanticMatchBadge
            semanticMatchScore={semanticMatchScore ?? matchScore}
            matchExplanation={matchExplanation}
            matchedSkills={matchedSkills}
            missingSkills={missingSkills}
            matchSource={matchSource}
          />
        )}
        {breakdown &&
          (
            [
              ["Skills", breakdown.skills.score],
              ["Education", breakdown.education.score],
              ["Experience", breakdown.experience.score],
            ] as const
          ).map(([label, score]) => (
            <button
              key={label}
              type="button"
              onClick={() => setOpen(true)}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors hover:brightness-95 ${chipTone(score)}`}
              title="See how this score was calculated"
            >
              {label} {score}%
            </button>
          ))}
        {breakdown && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
          >
            <Info className="h-3.5 w-3.5" /> Why?
          </button>
        )}
      </div>
      {breakdown && (
        <MatchExplanationDialog
          open={open}
          onOpenChange={setOpen}
          candidateName={candidateName}
          jobTitle={jobTitle}
          breakdown={breakdown}
        />
      )}
    </div>
  );
}

export default ApplicantMatchStats;
