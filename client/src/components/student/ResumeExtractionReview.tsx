import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  GraduationCap,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ParsedResume } from "@/types/resume.types";

interface ResumeExtractionReviewProps {
  parsedResume: ParsedResume;
  existingSkills: string[];
  existingCodingProfiles?: Record<string, string>;
  isSyncing: boolean;
  isReparsing?: boolean;
  onReparse?: () => void;
  onSync: (payload: {
    selectedSkills: string[];
    selectedLinks: Record<string, string>;
  }) => void;
}

export function ResumeExtractionReview({
  parsedResume,
  existingSkills,
  existingCodingProfiles = {},
  isSyncing,
  isReparsing = false,
  onReparse,
  onSync,
}: ResumeExtractionReviewProps) {
  const existingSet = useMemo(
    () => new Set(existingSkills.map((s) => s.trim().toLowerCase())),
    [existingSkills],
  );

  const [selectedSkills, setSelectedSkills] = useState<Set<string>>(new Set());
  const [selectedLinks, setSelectedLinks] = useState<Record<string, boolean>>(
    {},
  );

  // Initialize selection whenever a new parsedResume arrives
  useEffect(() => {
    const initialSkills = new Set(parsedResume.skills.map((s) => s.canonical));
    setSelectedSkills(initialSkills);

    const initialLinks: Record<string, boolean> = {};
    for (const key of Object.keys(parsedResume.links || {})) {
      initialLinks[key] = true;
    }
    setSelectedLinks(initialLinks);
  }, [parsedResume]);

  const toggleSkill = (canonical: string) => {
    setSelectedSkills((prev) => {
      const next = new Set(prev);
      if (next.has(canonical)) {
        next.delete(canonical);
      } else {
        next.add(canonical);
      }
      return next;
    });
  };

  const toggleAllSkills = () => {
    if (selectedSkills.size === parsedResume.skills.length) {
      setSelectedSkills(new Set());
    } else {
      setSelectedSkills(new Set(parsedResume.skills.map((s) => s.canonical)));
    }
  };

  const handleSyncClick = () => {
    const linksToSync: Record<string, string> = {};
    for (const [platform, url] of Object.entries(parsedResume.links || {})) {
      if (selectedLinks[platform] && url) {
        linksToSync[platform] = url;
      }
    }
    onSync({
      selectedSkills: Array.from(selectedSkills),
      selectedLinks: linksToSync,
    });
  };

  const newSkillsSelectedCount = Array.from(selectedSkills).filter(
    (s) => !existingSet.has(s.toLowerCase()),
  ).length;

  const linkEntries = Object.entries(parsedResume.links || {});

  return (
    <div className="space-y-6">
      {/* Header & One-Click Sync Action */}
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <CardTitle>Extracted Resume Intelligence</CardTitle>
              <Badge
                variant={parsedResume.source === "ai" ? "default" : "secondary"}
              >
                {parsedResume.source === "ai"
                  ? "AI Parsed"
                  : "Keyword Fallback"}
              </Badge>
              {parsedResume.confidenceScore > 0 && (
                <Badge variant="outline">
                  {Math.round(parsedResume.confidenceScore * 100)}% confidence
                </Badge>
              )}
            </div>
            <CardDescription>
              Toggle the extracted skills and profile links you want to merge
              into your student profile.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onReparse && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onReparse}
                disabled={isReparsing || isSyncing}
              >
                {isReparsing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" />
                )}
                Re-parse
              </Button>
            )}
            <Button
              type="button"
              onClick={handleSyncClick}
              disabled={
                isSyncing ||
                (selectedSkills.size === 0 &&
                  !Object.values(selectedLinks).some(Boolean))
              }
            >
              {isSyncing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              Sync with Profile
              {newSkillsSelectedCount > 0
                ? ` (+${newSkillsSelectedCount} new)`
                : ""}
            </Button>
          </div>
        </CardHeader>

        {parsedResume.experienceSummary && (
          <CardContent className="pt-0">
            <div className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Summary: </span>
              {parsedResume.experienceSummary}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Skills Chip Selector */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base">
              Detected Skills ({parsedResume.skills.length})
            </CardTitle>
            <CardDescription>
              Click chips to accept or reject before syncing.
            </CardDescription>
          </div>
          {parsedResume.skills.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleAllSkills}
            >
              {selectedSkills.size === parsedResume.skills.length
                ? "Deselect All"
                : "Select All"}
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {parsedResume.skills.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No technical skills were detected in this document.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {parsedResume.skills.map((skill) => {
                const isSelected = selectedSkills.has(skill.canonical);
                const alreadyInProfile = existingSet.has(
                  skill.canonical.toLowerCase(),
                );

                return (
                  <button
                    key={skill.canonical}
                    type="button"
                    onClick={() => toggleSkill(skill.canonical)}
                    aria-pressed={isSelected}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {isSelected ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>{skill.canonical}</span>
                    {alreadyInProfile && (
                      <span
                        className={`ml-1 rounded px-1.5 py-0.5 text-[10px] ${
                          isSelected
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        In Profile
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detected Profile Links */}
      {linkEntries.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Detected Profile Links</CardTitle>
            <CardDescription>
              Select links to merge into your coding & social profiles.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {linkEntries.map(([platform, url]) => {
              const checked = Boolean(selectedLinks[platform]);
              const existingUrl = existingCodingProfiles[platform];
              return (
                <label
                  key={platform}
                  className="flex cursor-pointer items-center justify-between rounded-md border p-2.5 text-sm hover:bg-muted/40"
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedLinks((prev) => ({
                          ...prev,
                          [platform]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-gray-300"
                    />
                    <span className="font-medium capitalize">{platform}:</span>
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      {url}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  {existingUrl === url && (
                    <Badge variant="outline" className="text-xs">
                      Synced
                    </Badge>
                  )}
                </label>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Education & Projects Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">
                Education ({parsedResume.education.length})
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {parsedResume.education.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No education entries extracted.
              </p>
            ) : (
              parsedResume.education.map((edu, idx) => (
                <div key={idx} className="rounded-md border p-3 text-sm">
                  <p className="font-medium">{edu.degree || "Degree"}</p>
                  <p className="text-muted-foreground">{edu.institution}</p>
                  <div className="mt-1 flex gap-3 text-xs text-muted-foreground">
                    {edu.year && <span>Year: {edu.year}</span>}
                    {edu.cgpa && <span>CGPA: {edu.cgpa}</span>}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <FolderGit2 className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">
                Projects ({parsedResume.projects.length})
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {parsedResume.projects.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No project entries extracted.
              </p>
            ) : (
              parsedResume.projects.map((proj, idx) => (
                <div key={idx} className="rounded-md border p-3 text-sm">
                  <p className="font-medium">{proj.title}</p>
                  {proj.description && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {proj.description}
                    </p>
                  )}
                  {proj.technologies.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {proj.technologies.map((tech) => (
                        <Badge
                          key={tech}
                          variant="secondary"
                          className="text-[11px]"
                        >
                          {tech}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
