import { Link } from "react-router-dom";
import { CheckCircle2, Circle, FileText, GraduationCap, MapPin, Upload } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { StudentProfile } from "@/services/studentProfile.service";

interface ProfileSummaryCardProps {
  profile: StudentProfile;
  onUploadResume: () => void;
  isUploading?: boolean;
}

const initialsFromName = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.length === 0 ? "ST" : parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
};

const filenameFromUrl = (url: string): string => {
  const name = decodeURIComponent(url.slice(url.lastIndexOf("/") + 1));
  return name || "resume";
};

/**
 * Profile at a glance: identity, completion with the concrete items still missing,
 * resume, and top skills. Every value comes from the student's saved profile.
 */
const ProfileSummaryCard = ({ profile, onUploadResume, isUploading }: ProfileSummaryCardProps) => {
  const items = profile.completionItems ?? [];
  // Biggest wins first so the student sees what moves the needle most.
  const nextSteps = items.filter((i) => !i.done).sort((a, b) => b.weight - a.weight);
  const doneItems = items.filter((i) => i.done);
  const topSkills = profile.studentSkills.slice(0, 8);

  return (
    <section className="glass-card rounded-xl p-5 sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <Avatar className="h-16 w-16 shrink-0">
          <AvatarImage src={profile.avatar ?? undefined} alt={profile.name} />
          <AvatarFallback className="bg-primary/10 text-base font-semibold text-primary">
            {initialsFromName(profile.name)}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold text-foreground">{profile.name}</h2>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {(profile.college || profile.branch) && (
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5" />
                    {[profile.college, profile.branch].filter(Boolean).join(" · ")}
                  </span>
                )}
                {profile.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {profile.location}
                  </span>
                )}
              </div>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link to="/student/profile">Edit profile</Link>
            </Button>
          </div>

          {profile.bio?.trim() && (
            <p className="mt-3 line-clamp-2 max-w-2xl text-sm text-muted-foreground">{profile.bio}</p>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Completion */}
        <div>
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-medium text-foreground">Profile completion</p>
            <span className="text-sm font-semibold tabular-nums text-primary">
              {profile.profileCompletion}%
            </span>
          </div>
          <Progress value={profile.profileCompletion} className="mt-2 h-2" />

          {nextSteps.length > 0 ? (
            <ul className="mt-4 space-y-1">
              {nextSteps.slice(0, 4).map((item) =>
                item.action === "resume" ? (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={onUploadResume}
                      disabled={isUploading}
                      className="group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/60 disabled:opacity-60"
                    >
                      <Circle className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
                      <span className="flex-1 text-foreground">{item.tip}</span>
                      <span className="text-xs font-semibold tabular-nums text-primary">+{item.weight}%</span>
                    </button>
                  </li>
                ) : (
                  <li key={item.key}>
                    <Link
                      to="/student/profile"
                      className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted/60"
                    >
                      <Circle className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
                      <span className="flex-1 text-foreground">{item.tip}</span>
                      <span className="text-xs font-semibold tabular-nums text-primary">+{item.weight}%</span>
                    </Link>
                  </li>
                ),
              )}
              {nextSteps.length > 4 && (
                <li className="px-2 pt-1 text-xs text-muted-foreground">
                  +{nextSteps.length - 4} more on your{" "}
                  <Link to="/student/profile" className="font-medium text-primary hover:underline">
                    profile page
                  </Link>
                </li>
              )}
            </ul>
          ) : (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-foreground">
              <CheckCircle2 className="h-4 w-4 text-accent" />
              Your profile is complete — recruiters see everything they need.
            </p>
          )}

          {doneItems.length > 0 && nextSteps.length > 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 px-2 text-xs text-muted-foreground">
              {doneItems.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-accent" />
                  {item.label}
                </span>
              ))}
            </p>
          )}
        </div>

        {/* Resume + skills */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              {profile.resumeUrl ? (
                <a
                  href={profile.resumeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate text-sm font-medium text-foreground hover:text-primary hover:underline"
                >
                  {filenameFromUrl(profile.resumeUrl)}
                </a>
              ) : (
                <span className="text-sm text-muted-foreground">No resume uploaded</span>
              )}
            </div>
            <Button size="sm" variant="ghost" onClick={onUploadResume} disabled={isUploading}>
              <Upload className="mr-1.5 h-3.5 w-3.5" />
              {isUploading ? "Uploading…" : profile.resumeUrl ? "Replace" : "Upload"}
            </Button>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Top skills
            </p>
            {topSkills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {topSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md border border-border bg-background px-2 py-0.5 text-xs font-medium text-foreground"
                  >
                    {skill}
                  </span>
                ))}
                {profile.studentSkills.length > topSkills.length && (
                  <Link
                    to="/student/profile"
                    className="px-1 py-0.5 text-xs font-medium text-primary hover:underline"
                  >
                    +{profile.studentSkills.length - topSkills.length} more
                  </Link>
                )}
              </div>
            ) : (
              <Link to="/student/profile" className="text-sm font-medium text-primary hover:underline">
                Add your skills
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ProfileSummaryCard;
