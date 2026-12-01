import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface SemanticMatchBadgeProps {
  semanticMatchScore: number;
  matchExplanation?: string | null;
  matchedSkills?: string[];
  missingSkills?: string[];
  matchSource?: "ai" | "fallback" | null;
}

function getScoreBadgeStyles(score: number): string {
  if (score >= 75) {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  }
  if (score >= 50) {
    return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
  }
  return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300";
}

export function SemanticMatchBadge({
  semanticMatchScore,
  matchExplanation,
  matchedSkills = [],
  missingSkills = [],
  matchSource = "ai",
}: SemanticMatchBadgeProps) {
  const [expanded, setExpanded] = useState(false);
  const clampedScore = Math.max(
    0,
    Math.min(100, Math.round(semanticMatchScore)),
  );
  const hasDetails =
    Boolean(matchExplanation) ||
    matchedSkills.length > 0 ||
    missingSkills.length > 0;

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => hasDetails && setExpanded((prev) => !prev)}
        disabled={!hasDetails}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-opacity ${getScoreBadgeStyles(clampedScore)} ${hasDetails ? "cursor-pointer hover:opacity-85" : "cursor-default"}`}
        aria-expanded={expanded}
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span>{clampedScore}% Semantic Match</span>
        {hasDetails &&
          (expanded ? (
            <ChevronUp className="h-3.5 w-3.5 opacity-75" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 opacity-75" />
          ))}
      </button>

      {expanded && hasDetails && (
        <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-foreground">Match Analysis</span>
            <Badge variant="outline" className="text-[10px]">
              {matchSource === "fallback" ? "Skill Overlap" : "AI Semantic"}
            </Badge>
          </div>

          {matchExplanation && (
            <p className="text-muted-foreground leading-relaxed">
              {matchExplanation}
            </p>
          )}

          {matchedSkills.length > 0 && (
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                Matched Skills
              </span>
              <div className="flex flex-wrap gap-1">
                {matchedSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {missingSkills.length > 0 && (
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                Missing Skills
              </span>
              <div className="flex flex-wrap gap-1">
                {missingSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
                  >
                    <XCircle className="h-3 w-3" />
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
