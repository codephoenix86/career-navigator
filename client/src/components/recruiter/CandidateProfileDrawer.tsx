import { useQuery } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import SkillTag from "@/components/SkillTag";
import { applicationService } from "@/services/applicationService";
import { resolveFileUrl } from "@/lib/url";
import {
  Award,
  BadgeCheck,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  Phone,
  FolderGit2,
  ShieldCheck,
} from "lucide-react";

interface CandidateProfileDrawerProps {
  applicationId: string | null;
  onOpenChange: (open: boolean) => void;
}

const PROFILE_LABELS: Record<string, string> = {
  github: "GitHub",
  linkedin: "LinkedIn",
  leetcode: "LeetCode",
  codeforces: "Codeforces",
  codechef: "CodeChef",
  portfolio: "Portfolio",
};

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const Section = ({ title, icon: Icon, children }: { title: string; icon: typeof Award; children: React.ReactNode }) => (
  <section className="space-y-2">
    <h4 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
      <Icon className="h-4 w-4 text-muted-foreground" /> {title}
    </h4>
    {children}
  </section>
);

const CandidateProfileDrawer = ({ applicationId, onOpenChange }: CandidateProfileDrawerProps) => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["recruiter", "candidate", applicationId],
    queryFn: () => applicationService.getCandidate(applicationId!),
    enabled: !!applicationId,
  });

  const c = data?.candidate;
  const resumeHref = resolveFileUrl(c?.resumeUrl ?? null);
  const isPdf = !!resumeHref && /\.pdf($|\?)/i.test(resumeHref);
  const verified = new Set((c?.verifiedSkills ?? []).map((v) => v.skill.toLowerCase()));
  const profiles = Object.entries(c?.codingProfiles ?? {}).filter(([, v]) => !!v) as [string, string][];

  return (
    <Sheet open={!!applicationId} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
        {isLoading || !applicationId ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading candidate…
          </div>
        ) : isError || !c || !data ? (
          <div className="p-6 text-sm text-muted-foreground">Couldn't load this candidate.</div>
        ) : (
          <div className="space-y-6">
            <SheetHeader className="text-left">
              <div className="flex items-start gap-4">
                <Avatar className="h-14 w-14 rounded-xl border border-border">
                  {c.avatar && <AvatarImage src={resolveFileUrl(c.avatar) ?? c.avatar} alt={c.name} />}
                  <AvatarFallback className="rounded-xl bg-primary/10 font-display font-semibold text-primary">
                    {initials(c.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <SheetTitle className="font-display">{c.name}</SheetTitle>
                  <SheetDescription>
                    Applied for {data.jobTitle}
                    {data.appliedAt ? ` · ${fmtDate(data.appliedAt)}` : ""}
                  </SheetDescription>
                  <Badge variant="outline" className="mt-2 text-[10px] uppercase">
                    {data.status}
                  </Badge>
                </div>
              </div>
            </SheetHeader>

            <div className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
              <a href={`mailto:${c.email}`} className="flex items-center gap-1.5 hover:text-primary">
                <Mail className="h-4 w-4" /> <span className="truncate">{c.email}</span>
              </a>
              {c.phone && (
                <a href={`tel:${c.phone}`} className="flex items-center gap-1.5 hover:text-primary">
                  <Phone className="h-4 w-4" /> {c.phone}
                </a>
              )}
              {c.location && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" /> {c.location}
                </span>
              )}
            </div>

            {c.bio && <p className="text-sm text-muted-foreground">{c.bio}</p>}

            <Section title="Academics" icon={GraduationCap}>
              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/20 p-3 text-sm">
                {[
                  ["College", c.college],
                  ["Branch", c.branch],
                  ["CGPA", c.cgpa],
                  ["Semester", c.semester],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="font-medium text-foreground">{value || "—"}</dd>
                  </div>
                ))}
              </dl>
            </Section>

            {c.verifiedSkills.length > 0 && (
              <Section title="Verified skills" icon={BadgeCheck}>
                <div className="flex flex-wrap gap-1.5">
                  {c.verifiedSkills.map((v) => (
                    <span
                      key={v.skill}
                      title={`Scored ${v.score}% on ${fmtDate(v.verifiedAt)}`}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                    >
                      <BadgeCheck className="h-3.5 w-3.5" /> {v.skill} · {v.score}%
                    </span>
                  ))}
                </div>
              </Section>
            )}

            {c.skills.length > 0 && (
              <Section title="Skills" icon={Award}>
                <div className="flex flex-wrap gap-1.5">
                  {c.skills
                    .filter((s) => !verified.has(s.toLowerCase()))
                    .map((s) => (
                      <SkillTag key={s} skill={s} />
                    ))}
                </div>
              </Section>
            )}

            {c.experienceSummary && (
              <Section title="Experience" icon={FileText}>
                <p className="whitespace-pre-line text-sm text-muted-foreground">{c.experienceSummary}</p>
              </Section>
            )}

            {c.projects.length > 0 && (
              <Section title="Projects" icon={FolderGit2}>
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {c.projects.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </Section>
            )}

            {c.achievements.length > 0 && (
              <Section title="Achievements" icon={Award}>
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {c.achievements.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </Section>
            )}

            {profiles.length > 0 && (
              <Section title="Profiles" icon={ExternalLink}>
                <div className="flex flex-wrap gap-2">
                  {profiles.map(([key, url]) => (
                    <Button key={key} asChild size="sm" variant="outline">
                      <a href={/^https?:\/\//i.test(url) ? url : `https://${url}`} target="_blank" rel="noopener noreferrer">
                        {PROFILE_LABELS[key] ?? key} <ExternalLink className="ml-1 h-3.5 w-3.5" />
                      </a>
                    </Button>
                  ))}
                </div>
              </Section>
            )}

            <Section title="Resume" icon={FileText}>
              {resumeHref ? (
                <div className="space-y-2">
                  {isPdf && (
                    <iframe
                      title={`${c.name} resume`}
                      src={resumeHref}
                      className="h-[480px] w-full rounded-lg border border-border bg-muted"
                    />
                  )}
                  <div className="flex gap-2">
                    <Button asChild size="sm" variant="outline">
                      <a href={resumeHref} target="_blank" rel="noopener noreferrer">
                        Open <ExternalLink className="ml-1 h-3.5 w-3.5" />
                      </a>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <a href={resumeHref} download>
                        Download <Download className="ml-1 h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No resume uploaded yet.</p>
              )}
            </Section>

            <Section title="Recruiter activity log" icon={ShieldCheck}>
              {data.audit.length === 0 ? (
                <p className="text-sm text-muted-foreground">No recruiter decisions recorded yet.</p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border text-sm">
                  {data.audit.map((e) => (
                    <li key={e.id} className="flex flex-col gap-0.5 px-3 py-2">
                      <span className="text-foreground">
                        <span className="font-medium">{e.by?.name ?? "A recruiter"}</span>{" "}
                        {e.action === "status_change"
                          ? `moved ${e.previousStatus} → ${e.newStatus}`
                          : e.action === "interview_rescheduled"
                            ? "rescheduled the interview"
                            : `scheduled an interview (${e.previousStatus} → Interview)`}
                        {e.bulk && <span className="ml-1 text-xs text-muted-foreground">(bulk)</span>}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(e.at).toLocaleString(undefined, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                        {e.notes && e.action !== "status_change" ? ` · ${e.notes.split(",").slice(0, 2).join(",")}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            {data.timeline.length > 0 && (
              <Section title="Application history" icon={FileText}>
                <ol className="space-y-2 border-l border-border pl-4 text-sm">
                  {data.timeline.map((t, i) => (
                    <li key={i} className="relative">
                      <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                      <span className="font-medium text-foreground">{t.status}</span>
                      <span className="text-muted-foreground"> · {fmtDate(t.changedAt)} · by {t.actor}</span>
                    </li>
                  ))}
                </ol>
              </Section>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default CandidateProfileDrawer;
