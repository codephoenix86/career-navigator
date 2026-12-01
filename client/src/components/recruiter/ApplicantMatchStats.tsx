import { SemanticMatchBadge } from "./SemanticMatchBadge";

interface ApplicantMatchStatsProps {
  matchScore: number;
  semanticMatchScore?: number;
  skillMatch?: number;
  matchedSkills?: string[];
  missingSkills?: string[];
  matchExplanation?: string | null;
  matchSource?: "ai" | "fallback" | null;
}

export function ApplicantMatchStats({
  matchScore,
  semanticMatchScore,
  skillMatch,
  matchedSkills = [],
  missingSkills = [],
  matchExplanation,
  matchSource,
}: ApplicantMatchStatsProps) {
  const effectiveSemantic = semanticMatchScore ?? matchScore;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <SemanticMatchBadge
          semanticMatchScore={effectiveSemantic}
          matchExplanation={matchExplanation}
          matchedSkills={matchedSkills}
          missingSkills={missingSkills}
          matchSource={matchSource}
        />
        {typeof skillMatch === "number" && (
          <span className="text-xs text-muted-foreground">
            Exact Skill Overlap:{" "}
            <strong className="text-foreground">{skillMatch}%</strong>
          </span>
        )}
      </div>
    </div>
  );
}

export default ApplicantMatchStats;
