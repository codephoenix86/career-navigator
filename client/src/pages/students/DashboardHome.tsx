import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import { Eye, ListTodo, Mic, Search, Target } from "lucide-react";
import StatsCard from "@/components/StatsCard";
import ProfileSummaryCard from "@/components/student/ProfileSummaryCard";
import ApplicationPipeline from "@/components/student/ApplicationPipeline";
import SkillsInDemand from "@/components/student/SkillsInDemand";
import SkillGapWidget from "@/components/student/SkillGapWidget";
import { Button } from "@/components/ui/button";
import {
  studentProfileService,
  type StudentApplication,
  type StudentDashboardStats,
  type StudentProfile,
} from "@/services/studentProfile.service";
import { useToast } from "@/hooks/use-toast";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const greeting = (): string => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

const DashboardSkeleton = () => (
  <div className="space-y-6">
    <div className="h-12 w-72 animate-pulse rounded-lg bg-muted" />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-xl border border-border bg-card" />
      ))}
    </div>
    <div className="h-56 animate-pulse rounded-xl border border-border bg-card" />
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
      <div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
    </div>
  </div>
);

const DashboardHome = () => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [stats, setStats] = useState<StudentDashboardStats | null>(null);
  const [applications, setApplications] = useState<StudentApplication[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    const load = async (): Promise<void> => {
      try {
        const [profileData, statsData, appList] = await Promise.all([
          studentProfileService.getProfile(),
          studentProfileService.getDashboardStats(),
          studentProfileService.getApplications(),
        ]);
        setProfile(profileData);
        setStats(statsData);
        setApplications(appList);
      } catch (error) {
        console.error("Failed to load dashboard data:", error);
        setLoadError(true);
      }
    };
    void load();
  }, []);

  const onResumeSelected = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      const result = await studentProfileService.uploadResume(file);
      setProfile((prev) => (prev ? { ...prev, resumeUrl: result.url } : prev));
      toast({ title: "Resume uploaded", description: "Your profile now has your latest resume." });
    } catch (error) {
      console.error("Resume upload failed:", error);
      toast({
        title: "Resume upload failed",
        description: "Use a PDF or Word file under 5 MB and try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  };

  if (loadError) {
    return (
      <div className="glass-card mx-auto max-w-md rounded-xl p-8 text-center">
        <p className="font-medium text-foreground">We couldn't load your dashboard</p>
        <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
        <Button className="mt-4" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!profile || !stats) return <DashboardSkeleton />;

  const now = Date.now();
  const thisWeek = applications.filter((a) => now - new Date(a.date).getTime() <= WEEK_MS).length;
  const firstName = profile.name.trim().split(/\s+/)[0] ?? profile.name;
  const { matchScore, profileViews, applicationsSubmitted, interviewsScheduled } = stats.student;

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx"
        className="hidden"
        onChange={(e) => void onResumeSelected(e)}
      />

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            {greeting()}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here's where your internship search stands today.
          </p>
        </div>
        <Button asChild>
          <Link to="/student/search">
            <Search className="mr-2 h-4 w-4" />
            Find internships
          </Link>
        </Button>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Applications"
          value={applicationsSubmitted}
          icon={<ListTodo className="h-4 w-4" />}
          trend={thisWeek > 0 ? `${thisWeek} sent this week` : "None sent this week"}
        />
        <StatsCard
          title="Interviews"
          value={interviewsScheduled}
          icon={<Mic className="h-4 w-4" />}
          trend={interviewsScheduled > 0 ? "At interview stage" : "No interviews yet"}
        />
        <StatsCard
          title="Profile views"
          value={profileViews}
          icon={<Eye className="h-4 w-4" />}
          trend="By recruiters, mentors and peers"
        />
        <StatsCard
          title="Average match"
          value={matchScore === null ? "—" : `${matchScore}%`}
          icon={<Target className="h-4 w-4" />}
          trend={
            matchScore === null
              ? "Apply to see how you fit"
              : "Your skills vs. jobs you applied to"
          }
        />
      </div>

      <ProfileSummaryCard
        profile={profile}
        onUploadResume={() => fileInputRef.current?.click()}
        isUploading={isUploading}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <ApplicationPipeline applications={applications} />
        <SkillsInDemand studentSkills={profile.studentSkills} />
      </div>

      <SkillGapWidget />
    </div>
  );
};

export default DashboardHome;
