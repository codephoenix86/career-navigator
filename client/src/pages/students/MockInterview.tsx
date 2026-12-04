import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Briefcase, Code2, History, Mic, Play, Sparkles } from "lucide-react";
import InterviewSessionChat from "@/components/student/InterviewSessionChat";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  mockInterviewService,
  type InterviewQuestionTurn,
} from "@/services/mockInterview.service";
import {
  studentPortalService,
  type StudentJobCard,
} from "@/services/studentPortal.service";
import { useToast } from "@/hooks/use-toast";

interface SkillTrackPreset {
  id: string;
  title: string;
  description: string;
  skills: string[];
}

const SKILL_TRACK_PRESETS: SkillTrackPreset[] = [
  {
    id: "fullstack",
    title: "Full Stack Developer Intern",
    description:
      "React, TypeScript, Node.js, REST APIs, and database design.",
    skills: ["React", "TypeScript", "Node.js", "Express.js", "MongoDB"],
  },
  {
    id: "frontend",
    title: "Frontend React Developer Intern",
    description:
      "Component architecture, state management, performance, and accessibility.",
    skills: ["React", "TypeScript", "JavaScript", "Tailwind CSS", "CSS"],
  },
  {
    id: "backend",
    title: "Backend & API Engineering Intern",
    description:
      "API design, authentication, caching, SQL/NoSQL, and system scalability.",
    skills: ["Node.js", "Python", "FastAPI", "PostgreSQL", "Redis"],
  },
  {
    id: "aiml",
    title: "AI / ML Engineering Intern",
    description:
      "Python, LLMs, embeddings, RAG pipelines, and model evaluation.",
    skills: ["Python", "Machine Learning", "LangChain", "LLMs", "NLP"],
  },
];

export default function MockInterview() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [jobs, setJobs] = useState<StudentJobCard[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [selectedMode, setSelectedMode] = useState<"track" | "job">("track");
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    SKILL_TRACK_PRESETS[0].id,
  );
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const [starting, setStarting] = useState(false);

  const [activeSession, setActiveSession] = useState<{
    trackTitle: string;
    initialTurn: InterviewQuestionTurn;
  } | null>(null);

  useEffect(() => {
    const loadJobs = async () => {
      try {
        setLoadingJobs(true);
        const list = await studentPortalService.getJobs({ sort: "match" });
        setJobs(list.slice(0, 8));
        if (list.length > 0) {
          setSelectedJobId(list[0].id);
        }
      } catch {
        setJobs([]);
      } finally {
        setLoadingJobs(false);
      }
    };

    void loadJobs();
  }, []);

  const handleStartInterview = async () => {
    try {
      setStarting(true);

      if (selectedMode === "job") {
        const job = jobs.find((j) => j.id === selectedJobId);
        if (!job) {
          toast({
            title: "Select an internship",
            description: "Please pick an internship or switch to a skill track.",
            variant: "destructive",
          });
          return;
        }

        const initialTurn = await mockInterviewService.startInterview({
          jobId: job.id,
          jobTitle: `${job.title} at ${job.company}`,
          jobDescription: job.description,
          requiredSkills: job.skills,
          totalRounds: 5,
        });

        setActiveSession({
          trackTitle: `${job.title} — ${job.company}`,
          initialTurn,
        });
      } else {
        const track =
          SKILL_TRACK_PRESETS.find((t) => t.id === selectedTrackId) ??
          SKILL_TRACK_PRESETS[0];

        const initialTurn = await mockInterviewService.startInterview({
          jobTitle: track.title,
          jobDescription: track.description,
          requiredSkills: track.skills,
          totalRounds: 5,
        });

        setActiveSession({
          trackTitle: track.title,
          initialTurn,
        });
      }
    } catch {
      toast({
        title: "Failed to start interview",
        description: "Please try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setStarting(false);
    }
  };

  if (activeSession) {
    return (
      <InterviewSessionChat
        trackTitle={activeSession.trackTitle}
        initialTurn={activeSession.initialTurn}
        onReset={() => setActiveSession(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <section className="glass-card rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wide">
            <Sparkles className="h-4 w-4" />
            AI Career Readiness
          </div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            AI Mock Interview Studio
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Practice a 5-round technical interview tailored to a target internship
            or skill track, and receive instant per-turn scoring and improvement
            feedback.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => navigate("/student/interview/history")}
        >
          <History className="mr-2 h-4 w-4" />
          Interview History
        </Button>
      </section>

      <div className="flex gap-2">
        <Button
          variant={selectedMode === "track" ? "default" : "outline"}
          onClick={() => setSelectedMode("track")}
        >
          <Code2 className="mr-2 h-4 w-4" />
          Skill Track
        </Button>
        <Button
          variant={selectedMode === "job" ? "default" : "outline"}
          onClick={() => setSelectedMode("job")}
        >
          <Briefcase className="mr-2 h-4 w-4" />
          Target Internship
        </Button>
      </div>

      {selectedMode === "track" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {SKILL_TRACK_PRESETS.map((track) => {
            const isSelected = selectedTrackId === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => setSelectedTrackId(track.id)}
                className={`text-left rounded-xl border p-5 transition-colors space-y-3 ${
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card hover:border-primary/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-foreground">
                    {track.title}
                  </h3>
                  {isSelected && <Badge>Selected</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">
                  {track.description}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {track.skills.map((skill) => (
                    <Badge key={skill} variant="secondary" className="text-xs">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {loadingJobs ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="h-32 animate-pulse rounded-xl bg-muted" />
              <div className="h-32 animate-pulse rounded-xl bg-muted" />
            </div>
          ) : jobs.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
              No active internships found right now. Try selecting a Skill Track
              above.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {jobs.map((job) => {
                const isSelected = selectedJobId === job.id;
                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => setSelectedJobId(job.id)}
                    className={`text-left rounded-xl border p-5 transition-colors space-y-2.5 ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border bg-card hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-foreground">
                          {job.title}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {job.company} • {job.location}
                        </p>
                      </div>
                      {isSelected && <Badge>Selected</Badge>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {job.skills.slice(0, 5).map((skill) => (
                        <Badge
                          key={skill}
                          variant="secondary"
                          className="text-xs"
                        >
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end">
        <Button
          size="lg"
          onClick={() => void handleStartInterview()}
          disabled={
            starting || (selectedMode === "job" && jobs.length === 0)
          }
        >
          {starting ? (
            <>
              <Mic className="mr-2 h-4 w-4 animate-pulse" />
              Preparing 5-Round Interview...
            </>
          ) : (
            <>
              <Play className="mr-2 h-4 w-4" />
              Start 5-Round Mock Interview
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
