import { BadgeCheck } from "lucide-react";
import { normalizeSkill } from "@/lib/skill-overlap";
import { cn } from "@/lib/utils";

interface SkillListProps {
  skills: string[];
  /** Skill names verified through platform assessments. */
  verified?: string[];
  /** Show at most this many chips, then "+N". */
  limit?: number;
  className?: string;
  size?: "sm" | "md";
}

/**
 * Skill chips with assessment-verified skills first and marked with a badge, so
 * viewers can tell proven skills from self-reported ones (STU-15).
 */
const SkillList = ({ skills, verified = [], limit, className, size = "md" }: SkillListProps) => {
  const verifiedKeys = new Set(verified.map(normalizeSkill));
  // Verified skills the student removed from their list still count as theirs.
  const merged = [...skills];
  for (const v of verified) {
    if (!merged.some((s) => normalizeSkill(s) === normalizeSkill(v))) merged.push(v);
  }
  const ordered = merged
    .filter((s) => s.trim())
    .sort((a, b) => Number(verifiedKeys.has(normalizeSkill(b))) - Number(verifiedKeys.has(normalizeSkill(a))));
  const shown = limit ? ordered.slice(0, limit) : ordered;
  const hidden = ordered.length - shown.length;
  const chip = size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs";

  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {shown.map((skill) => {
        const isVerified = verifiedKeys.has(normalizeSkill(skill));
        return isVerified ? (
          <span
            key={skill}
            title={`${skill} — verified by a Career Navigator assessment`}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border border-accent/30 bg-accent/10 font-medium text-accent",
              chip,
            )}
          >
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
            {skill}
            <span className="sr-only">(verified)</span>
          </span>
        ) : (
          <span key={skill} className={cn("rounded-md border border-border bg-background font-medium text-foreground", chip)}>
            {skill}
          </span>
        );
      })}
      {hidden > 0 && <span className={cn("text-muted-foreground", chip)}>+{hidden}</span>}
    </div>
  );
};

export default SkillList;
