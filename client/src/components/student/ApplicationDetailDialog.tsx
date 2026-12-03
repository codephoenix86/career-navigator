import { useState } from "react";
import { Link } from "react-router-dom";
import type { AxiosError } from "axios";
import {
  Building2,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Undo2,
  XCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  studentProfileService,
  type StudentApplication,
} from "@/services/studentProfile.service";
import {
  formatDay,
  PIPELINE_STAGES,
  STATUS_DESCRIPTION,
  STATUS_PILL,
} from "@/lib/application-status";
import { cn } from "@/lib/utils";

interface ApplicationDetailDialogProps {
  application: StudentApplication | null;
  onOpenChange: (open: boolean) => void;
  /** Called after a successful withdrawal so the parent can refresh. */
  onWithdrawn: () => void;
}

type StepState = "done" | "current" | "upcoming" | "skipped";

const ApplicationDetailDialog = ({
  application,
  onOpenChange,
  onWithdrawn,
}: ApplicationDetailDialogProps) => {
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  const app = application;

  const withdraw = async (): Promise<void> => {
    if (!app) return;
    try {
      setIsWithdrawing(true);
      await studentProfileService.withdrawApplication(app.id, reason.trim() || undefined);
      toast({
        title: "Application withdrawn",
        description: `${app.company} has been notified.`,
      });
      setConfirmOpen(false);
      setReason("");
      onWithdrawn();
    } catch (error) {
      const message = (error as AxiosError<{ message?: string }>).response?.data?.message;
      toast({
        title: "Couldn't withdraw",
        description: message ?? "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsWithdrawing(false);
    }
  };

  // Map each pipeline stage to its first timeline date and visual state.
  const terminal = app && (app.status === "Rejected" || app.status === "Withdrawn") ? app.status : null;
  const reachedAt = new Map<string, string>();
  for (const entry of app?.timeline ?? []) {
    if (!reachedAt.has(entry.status)) reachedAt.set(entry.status, entry.changedAt);
  }
  const lastReachedIdx = Math.max(
    ...PIPELINE_STAGES.map((s, i) => (reachedAt.has(s) ? i : -1)),
  );
  const steps = PIPELINE_STAGES.map((stage, i): { stage: string; state: StepState; at?: string } => {
    const at = reachedAt.get(stage);
    if (at) {
      const isCurrent = !terminal && app?.status === stage;
      return { stage, state: isCurrent ? "current" : "done", at };
    }
    return { stage, state: terminal && i > lastReachedIdx ? "skipped" : "upcoming" };
  });
  const terminalEntry = terminal
    ? [...(app?.timeline ?? [])].reverse().find((e) => e.status === terminal)
    : undefined;

  return (
    <>
      <Dialog open={app !== null} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          {app && (
            <>
              <DialogHeader className="space-y-2 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-medium",
                      STATUS_PILL[app.status],
                    )}
                  >
                    {app.status}
                  </span>
                  {app.matchScore > 0 && (
                    <span className="text-xs text-muted-foreground">{app.matchScore}% skill match</span>
                  )}
                </div>
                <DialogTitle className="text-xl">{app.internship}</DialogTitle>
                <DialogDescription asChild>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5" />
                      {app.company}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      {app.location}
                      {app.workType && ` · ${app.workType}`}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {app.duration}
                    </span>
                    <span className="font-medium text-foreground">{app.stipend}</span>
                  </div>
                </DialogDescription>
              </DialogHeader>

              <p className="text-sm text-muted-foreground">{STATUS_DESCRIPTION[app.status]}</p>

              {/* Stage stepper */}
              <section aria-label="Application progress" className="rounded-xl border border-border p-4">
                <ol className="space-y-0">
                  {steps.map((step, i) => (
                    <li key={step.stage} className="relative flex gap-3 pb-5 last:pb-0">
                      {i < steps.length - 1 || terminal ? (
                        <span
                          aria-hidden
                          className={cn(
                            "absolute left-[9px] top-6 h-[calc(100%-1.25rem)] w-px",
                            step.state === "done" ? "bg-accent/60" : "bg-border",
                          )}
                        />
                      ) : null}
                      {step.state === "done" ? (
                        <CheckCircle2 className="relative z-10 mt-0.5 h-5 w-5 shrink-0 bg-background text-accent" />
                      ) : step.state === "current" ? (
                        <span className="relative z-10 mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-background">
                          <span className="h-2 w-2 rounded-full bg-primary" />
                        </span>
                      ) : (
                        <Circle
                          className={cn(
                            "relative z-10 mt-0.5 h-5 w-5 shrink-0 bg-background",
                            step.state === "skipped" ? "text-border" : "text-muted-foreground/50",
                          )}
                        />
                      )}
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "text-sm font-medium",
                            step.state === "upcoming" || step.state === "skipped"
                              ? "text-muted-foreground"
                              : "text-foreground",
                          )}
                        >
                          {step.stage}
                          {step.state === "current" && (
                            <span className="ml-2 text-xs font-normal text-primary">Current stage</span>
                          )}
                        </p>
                        {step.at && <p className="text-xs text-muted-foreground">{formatDay(step.at)}</p>}
                      </div>
                    </li>
                  ))}
                  {terminal && (
                    <li className="relative flex gap-3">
                      {terminal === "Rejected" ? (
                        <XCircle className="relative z-10 mt-0.5 h-5 w-5 shrink-0 bg-background text-chart-5" />
                      ) : (
                        <Undo2 className="relative z-10 mt-0.5 h-5 w-5 shrink-0 bg-background text-muted-foreground" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">{terminal}</p>
                        {terminalEntry && (
                          <p className="text-xs text-muted-foreground">{formatDay(terminalEntry.changedAt)}</p>
                        )}
                        {terminalEntry?.note && (
                          <p className="mt-1 text-sm text-muted-foreground">"{terminalEntry.note}"</p>
                        )}
                      </div>
                    </li>
                  )}
                </ol>
              </section>

              {/* Recruiter contact */}
              {app.recruiter && (
                <section className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Recruiter
                  </p>
                  <p className="text-sm text-foreground">
                    {app.recruiter.name}
                    {app.recruiter.companyName && (
                      <span className="text-muted-foreground"> · {app.recruiter.companyName}</span>
                    )}
                  </p>
                  {app.recruiter.companyEmail && (
                    <a
                      href={`mailto:${app.recruiter.companyEmail}`}
                      className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      {app.recruiter.companyEmail}
                    </a>
                  )}
                </section>
              )}

              {app.skills.length > 0 && (
                <section className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Skills for this role
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {app.skills.map((s) => (
                      <span key={s} className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        {s}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {app.status === "Interview" && app.interview && (
                <div className="rounded-xl border border-chart-4/30 bg-chart-4/10 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-chart-4">Interview scheduled</p>
                  <p className="mt-1 font-display text-base font-semibold text-foreground">
                    {new Date(app.interview.scheduledAt).toLocaleString(undefined, {
                      weekday: "long",
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {app.interview.durationMinutes} min · {app.interview.meetingLabel}
                    {app.interview.location ? ` · ${app.interview.location}` : ""}
                  </p>
                  {app.interview.notesToCandidate && (
                    <p className="mt-2 whitespace-pre-line text-sm text-foreground">{app.interview.notesToCandidate}</p>
                  )}
                  {app.interview.meetingUrl && (
                    <Button asChild size="sm" className="mt-3">
                      <a href={app.interview.meetingUrl} target="_blank" rel="noopener noreferrer">
                        Join meeting <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                      </a>
                    </Button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <p className="text-xs text-muted-foreground">Applied {formatDay(app.date)}</p>
                <div className="flex flex-wrap gap-2">
                  {app.jobIsActive && (
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/internships/${app.jobId}`}>
                        View internship <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  )}
                  {app.canWithdraw && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
                      onClick={() => setConfirmOpen(true)}
                    >
                      Withdraw application
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={(open) => !isWithdrawing && setConfirmOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Withdraw this application?</AlertDialogTitle>
            <AlertDialogDescription>
              {app?.company} will be notified and your application leaves their pipeline. You
              can't undo this or re-apply to the same internship.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="withdraw-reason">Reason (optional)</Label>
            <Textarea
              id="withdraw-reason"
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. I accepted another offer"
              rows={3}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isWithdrawing}>Keep application</AlertDialogCancel>
            <AlertDialogAction
              disabled={isWithdrawing}
              onClick={(e) => {
                e.preventDefault();
                void withdraw();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isWithdrawing ? "Withdrawing…" : "Withdraw"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default ApplicationDetailDialog;
