import { useEffect, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import ScheduleInterviewDialog from "./ScheduleInterviewDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import SkillTag from "@/components/SkillTag";
import MatchScoreBadge from "@/components/MatchScoreBadge";
import ApplicantMatchStats from "./ApplicantMatchStats";
import ApplicantStatusSelect from "./ApplicantStatusSelect";
import {
  applicationService,
  type RecruiterApplicantItem,
} from "@/services/applicationService";
import { toast } from "@/components/ui/use-toast";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { resolveFileUrl } from "@/lib/url";
import { Mail, BriefcaseBusiness, GraduationCap, BadgeCheck, CalendarClock, Video } from "lucide-react";
import { getApiErrorMessage } from "@/lib/api-error";

interface ApplicantCardProps {
  applicant: RecruiterApplicantItem;
  selected?: boolean;
  onSelectChange?: (selected: boolean) => void;
  onOpenProfile?: () => void;
  onStatusChanged?: () => void;
}

const statusBadgeClass = (status: string): string => {
  switch (status) {
    case "Shortlisted":
      return "border-primary/30 bg-primary/10 text-primary";
    case "Interview":
      return "border-chart-4/30 bg-chart-4/10 text-chart-4";
    case "Accepted":
      return "border-accent/30 bg-accent/15 text-accent-foreground";
    case "Rejected":
      return "border-destructive/30 bg-destructive/10 text-destructive";
    default:
      return "border-border bg-muted/50 text-muted-foreground";
  }
};

const initials = (name: string): string => {
  const p = name.trim().split(/\s+/);
  if (p.length === 0) return "?";
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return (p[0][0] + p[p.length - 1][0]).toUpperCase();
};

const ApplicantCard = ({ applicant, selected = false, onSelectChange, onOpenProfile, onStatusChanged }: ApplicantCardProps) => {
  const [status, setStatus] = useState(applicant.status);
  const [isSaving, setIsSaving] = useState(false);

  const [interview, setInterview] = useState(applicant.interview ?? null);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  useEffect(() => setStatus(applicant.status), [applicant.status]);
  useEffect(() => setInterview(applicant.interview ?? null), [applicant.interview]);

  const onStatusChange = async (nextStatus: string): Promise<void> => {
    // Moving to Interview goes through the scheduler so the student gets a time and link.
    if (nextStatus === "Interview") {
      setScheduleOpen(true);
      return;
    }
    const prev = status;
    setStatus(nextStatus as RecruiterApplicantItem["status"]);
    setIsSaving(true);
    try {
      await applicationService.updateStatus(
        applicant.applicationId,
        nextStatus as RecruiterApplicantItem["status"],
      );
      toast({ title: `${applicant.name} moved to ${nextStatus}` });
      onStatusChanged?.();
    } catch (e) {
      toast({ title: "Could not update status", description: getApiErrorMessage(e), variant: "destructive" });
      setStatus(prev);
    } finally {
      setIsSaving(false);
    }
  };

  const onViewResume = (): void => {
    if (!applicant.resumeUrl) {
      toast({
        title: "Resume not available",
        description: "This applicant has not uploaded a resume yet.",
      });
      return;
    }

    const w = window.open(resolveFileUrl(applicant.resumeUrl) ?? applicant.resumeUrl, "_blank", "noopener,noreferrer");
    if (!w) {
      toast({
        title: "Could not open resume",
        description:
          "Popup was blocked by the browser. Please allow popups and try again.",
      });
    }
  };

  return (
    <div
      className={cn(
        "rounded-xl border bg-card p-4 shadow-card transition-shadow hover:shadow-card-hover sm:p-5",
        selected ? "border-primary ring-1 ring-primary/40" : "border-border",
      )}
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 flex-1 gap-4">
          {onSelectChange && (
            <Checkbox
              className="mt-4"
              checked={selected}
              onCheckedChange={(v) => onSelectChange(v === true)}
              aria-label={`Select ${applicant.name}`}
            />
          )}
          <Avatar className="h-12 w-12 shrink-0 rounded-xl border border-border">
            <AvatarFallback className="rounded-xl bg-primary/10 font-display text-sm font-semibold text-primary">
              {initials(applicant.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenProfile}
                className="text-left font-display font-semibold text-foreground hover:text-primary hover:underline"
              >
                {applicant.name}
              </button>
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] font-semibold uppercase tracking-wide",
                  statusBadgeClass(status),
                )}
              >
                {status}
              </Badge>
            </div>
            <a
              href={`mailto:${applicant.email}`}
              className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"
            >
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{applicant.email}</span>
            </a>
            <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
              <BriefcaseBusiness className="mt-0.5 h-3.5 w-3.5 shrink-0 stroke-[1.65]" />
              <span>
                Applied for: {applicant.appliedFor}
                {applicant.appliedAt
                  ? ` · ${new Date(applicant.appliedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`
                  : ""}
              </span>
            </p>
            {(applicant.college || applicant.branch || applicant.cgpa) && (
              <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
                <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 stroke-[1.65]" />
                <span>
                  {[applicant.college, applicant.branch, applicant.cgpa ? `CGPA ${applicant.cgpa}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </p>
            )}
            {status === "Interview" && interview && (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-chart-4/30 bg-chart-4/10 px-3 py-2 text-sm">
                <CalendarClock className="h-4 w-4 text-chart-4" />
                <span className="font-medium text-foreground">
                  Interview{" "}
                  {new Date(interview.scheduledAt).toLocaleString(undefined, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
                <span className="text-muted-foreground">
                  · {interview.durationMinutes} min · {interview.meetingLabel}
                </span>
                {interview.meetingUrl && (
                  <a
                    href={interview.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    <Video className="h-3.5 w-3.5" /> Join
                  </a>
                )}
                <button type="button" className="text-xs text-muted-foreground hover:text-foreground hover:underline" onClick={() => setScheduleOpen(true)}>
                  Reschedule
                </button>
              </div>
            )}
            {status === "Interview" && !interview && (
              <button
                type="button"
                onClick={() => setScheduleOpen(true)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-chart-4/40 px-3 py-1.5 text-sm font-medium text-chart-4 hover:bg-chart-4/10"
              >
                <CalendarClock className="h-4 w-4" /> Schedule the interview
              </button>
            )}
            {(applicant.verifiedSkills?.length ?? 0) > 0 && (
              <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <BadgeCheck className="h-3.5 w-3.5" />
                Verified: {applicant.verifiedSkills!.join(", ")}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Match
              </span>
              <MatchScoreBadge score={applicant.matchScore} />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {applicant.skills.slice(0, 10).map((s) => (
                <SkillTag key={s} skill={s} />
              ))}
              {applicant.skills.length > 10 ? (
                <span className="self-center text-xs text-muted-foreground">
                  +{applicant.skills.length - 10}
                </span>
              ) : null}
            </div>
            <div className="mt-4 max-w-md">
              <ApplicantMatchStats
                matchScore={applicant.matchScore}
                semanticMatchScore={applicant.semanticMatchScore}
                skillMatch={applicant.skillMatch}
                matchedSkills={applicant.matchedSkills}
                missingSkills={applicant.missingSkills}
                matchExplanation={applicant.matchExplanation}
                matchSource={applicant.matchSource}
                breakdown={applicant.breakdown}
                candidateName={applicant.name}
                jobTitle={applicant.appliedFor}
              />
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap lg:w-44 lg:flex-col lg:border-0 lg:pt-0">
          <ApplicantStatusSelect
            value={status}
            onChange={onStatusChange}
            disabled={isSaving}
          />
          {onOpenProfile && (
            <Button size="sm" variant="outline" onClick={onOpenProfile}>
              View profile
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={onViewResume}>
            View resume
          </Button>
        </div>
      </div>
      <ScheduleInterviewDialog
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        applicationId={applicant.applicationId}
        candidateName={applicant.name}
        existing={interview}
        onScheduled={(iv) => {
          setStatus("Interview");
          setInterview(iv);
          onStatusChanged?.();
        }}
      />
    </div>
  );
};

export default ApplicantCard;
