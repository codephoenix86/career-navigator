import { resolveFileUrl } from "@/lib/url";
import { useCallback, useEffect, useState } from "react";
import ResumeUpload from "@/components/ResumeUpload";
import { ResumeExtractionReview } from "@/components/student/ResumeExtractionReview";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  studentProfileService,
  type StudentProfile,
} from "@/services/studentProfile.service";
import type {
  EducationEntry,
  ExtractedSkill,
  ParsedResume,
  ProjectEntry,
} from "@/types/resume.types";

function normalizeParsedResume(
  raw: Record<string, unknown> | ParsedResume | null | undefined,
): ParsedResume | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const record = raw as Record<string, unknown>;

  const rawSkills = Array.isArray(record.skills) ? record.skills : [];
  const skills: ExtractedSkill[] = rawSkills
    .map((item): ExtractedSkill | null => {
      if (typeof item === "string" && item.trim()) {
        return {
          canonical: item.trim(),
          rawMention: item.trim(),
          confidence: 0.8,
        };
      }
      if (item && typeof item === "object") {
        const skillObj = item as Record<string, unknown>;
        const canonical =
          typeof skillObj.canonical === "string"
            ? skillObj.canonical.trim()
            : "";
        if (!canonical) return null;
        return {
          canonical,
          rawMention:
            typeof skillObj.rawMention === "string"
              ? skillObj.rawMention
              : canonical,
          confidence:
            typeof skillObj.confidence === "number" ? skillObj.confidence : 0.8,
        };
      }
      return null;
    })
    .filter((s): s is ExtractedSkill => s !== null);

  const rawEducation = Array.isArray(record.education) ? record.education : [];
  const education: EducationEntry[] = rawEducation
    .filter(
      (e): e is Record<string, unknown> => Boolean(e) && typeof e === "object",
    )
    .map((e) => ({
      degree: typeof e.degree === "string" ? e.degree : "",
      institution: typeof e.institution === "string" ? e.institution : "",
      year: typeof e.year === "string" ? e.year : "",
      cgpa: typeof e.cgpa === "string" ? e.cgpa : null,
    }));

  const rawProjects = Array.isArray(record.projects) ? record.projects : [];
  const projects: ProjectEntry[] = rawProjects
    .filter(
      (p): p is Record<string, unknown> => Boolean(p) && typeof p === "object",
    )
    .map((p) => ({
      title: typeof p.title === "string" ? p.title : "Project",
      description: typeof p.description === "string" ? p.description : "",
      technologies: Array.isArray(p.technologies)
        ? p.technologies.filter((t): t is string => typeof t === "string")
        : [],
    }));

  const links: Record<string, string> = {};
  if (record.links && typeof record.links === "object") {
    for (const [k, v] of Object.entries(
      record.links as Record<string, unknown>,
    )) {
      if (typeof v === "string" && v.trim()) {
        links[k] = v.trim();
      }
    }
  }

  return {
    rawText: typeof record.rawText === "string" ? record.rawText : "",
    skills,
    education,
    projects,
    experienceSummary:
      typeof record.experienceSummary === "string"
        ? record.experienceSummary
        : "",
    links,
    confidenceScore:
      typeof record.confidenceScore === "number" ? record.confidenceScore : 0,
    parsedAt: typeof record.parsedAt === "string" ? record.parsedAt : null,
    source: record.source === "fallback" ? "fallback" : "ai",
    note:
      typeof record.note === "string"
        ? record.note
        : typeof record._note === "string"
          ? record._note
          : undefined,
  };
}

const ResumePage = () => {
  const { toast } = useToast();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isReparsing, setIsReparsing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [uploadKey, setUploadKey] = useState(0);

  useEffect(() => {
    const loadProfile = async (): Promise<void> => {
      try {
        const data = await studentProfileService.getProfile();
        setProfile(data);
      } catch (error) {
        console.error("Failed to load profile:", error);
        toast({
          title: "Profile load failed",
          description: "Unable to fetch your profile right now.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    void loadProfile();
  }, [toast]);

  const handleUpload = useCallback(
    async (file: File) => {
      setIsUploading(true);
      try {
        const result = await studentProfileService.uploadResume(file);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                resumeUrl: result.url,
                parsedResume: result.parsedResume,
              }
            : prev,
        );
        setUploadKey((k) => k + 1);
        toast({
          title: "Resume uploaded & parsed",
          description:
            "Review your extracted skills and sync them with your profile.",
        });
      } catch (error) {
        console.error("Resume upload failed:", error);
        toast({
          title: "Upload failed",
          description: "Could not upload resume.",
          variant: "destructive",
        });
      } finally {
        setIsUploading(false);
      }
    },
    [toast],
  );

  const handleReparse = useCallback(async () => {
    if (!profile?.resumeUrl) return;
    setIsReparsing(true);
    try {
      const result = await studentProfileService.parseResume(profile.resumeUrl);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              resumeUrl: result.resumeUrl ?? prev.resumeUrl,
              parsedResume: result.parsedResume,
            }
          : prev,
      );
      toast({
        title: "Resume re-parsed",
        description: "Extracted resume fields have been refreshed.",
      });
    } catch (error) {
      console.error("Resume re-parse failed:", error);
      toast({
        title: "Re-parse failed",
        description: "Unable to re-parse your resume right now.",
        variant: "destructive",
      });
    } finally {
      setIsReparsing(false);
    }
  }, [profile?.resumeUrl, toast]);

  const handleSyncToProfile = useCallback(
    async ({
      selectedSkills,
      selectedLinks,
    }: {
      selectedSkills: string[];
      selectedLinks: Record<string, string>;
    }) => {
      if (!profile) return;
      setIsSyncing(true);
      try {
        const existingSkills = profile.studentSkills ?? [];
        const seen = new Set(existingSkills.map((s) => s.trim().toLowerCase()));
        const mergedSkills = [...existingSkills];

        for (const skill of selectedSkills) {
          const trimmed = skill.trim();
          if (trimmed && !seen.has(trimmed.toLowerCase())) {
            seen.add(trimmed.toLowerCase());
            mergedSkills.push(trimmed);
          }
        }

        const mergedCodingProfiles: StudentProfile["codingProfiles"] = {
          leetcode:
            selectedLinks.leetcode?.trim() || profile.codingProfiles.leetcode,
          codechef:
            selectedLinks.codechef?.trim() || profile.codingProfiles.codechef,
          codeforces:
            selectedLinks.codeforces?.trim() ||
            profile.codingProfiles.codeforces,
          github: selectedLinks.github?.trim() || profile.codingProfiles.github,
          linkedin:
            selectedLinks.linkedin?.trim() || profile.codingProfiles.linkedin,
          portfolio:
            selectedLinks.portfolio?.trim() || profile.codingProfiles.portfolio,
        };

        const updated = await studentProfileService.updateProfile({
          studentSkills: mergedSkills,
          codingProfiles: mergedCodingProfiles,
        });

        setProfile((prev) =>
          prev
            ? {
                ...prev,
                ...updated,
                studentSkills: mergedSkills,
                codingProfiles: mergedCodingProfiles,
              }
            : prev,
        );

        toast({
          title: "Profile synced",
          description:
            "Selected skills and links have been merged into your profile.",
        });
      } catch (error) {
        console.error("Profile sync failed:", error);
        toast({
          title: "Sync failed",
          description: "Could not sync extracted skills to your profile.",
          variant: "destructive",
        });
      } finally {
        setIsSyncing(false);
      }
    },
    [profile, toast],
  );

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading...</p>;
  }

  const parsedResume = normalizeParsedResume(
    profile?.parsedResume as Record<string, unknown> | ParsedResume | null,
  );

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-lg p-5 space-y-4">
        <h3 className="font-semibold text-foreground">Upload resume</h3>
        <ResumeUpload
          key={uploadKey}
          onUpload={(f) => void handleUpload(f)}
          disabled={isUploading}
        />
        {profile?.resumeUrl ? (
          <a href={resolveFileUrl(profile.resumeUrl) ?? undefined} target="_blank" rel="noreferrer">
            <Button type="button" variant="outline">
              View Resume
            </Button>
          </a>
        ) : null}
      </div>

      {!parsedResume ? (
        <div className="glass-card rounded-lg p-5">
          <h3 className="font-semibold text-foreground mb-2">
            Parsed Resume Data
          </h3>
          <p className="text-sm text-muted-foreground">
            Upload a resume to automatically extract your skills, education,
            projects, and profile links.
          </p>
        </div>
      ) : (
        <ResumeExtractionReview
          parsedResume={parsedResume}
          existingSkills={profile?.studentSkills ?? []}
          existingCodingProfiles={
            (profile?.codingProfiles ?? {}) as Record<string, string>
          }
          isSyncing={isSyncing}
          isReparsing={isReparsing}
          onReparse={
            profile?.resumeUrl ? () => void handleReparse() : undefined
          }
          onSync={(payload) => void handleSyncToProfile(payload)}
        />
      )}
    </div>
  );
};

export default ResumePage;
