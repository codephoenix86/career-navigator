import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  FileSearch,
  MapPin,
  RadioReceiver,
  Route,
  Telescope,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import { appIconLg } from "@/lib/app-icon-class";
import { APP_DISPLAY_NAME } from "@/constants/brand";
import { jobService, type InternshipJob } from "@/services/jobService";
import { platformStatsService, type PlatformStats } from "@/services/platformStats.service";

const features = [
  {
    icon: <FileSearch className={appIconLg()} />,
    title: "Resume-aware matching",
    desc: "Upload your resume and see exactly which required skills you already have — and which ones each internship still needs.",
  },
  {
    icon: <Route className={appIconLg()} />,
    title: "Skill roadmaps",
    desc: "Pick your target field, follow a step-by-step roadmap, and take timed skill assessments to prove what you know.",
  },
  {
    icon: <RadioReceiver className={appIconLg()} />,
    title: "Application tracking",
    desc: "Every application in one pipeline, with a notification the moment a recruiter moves you to the next stage.",
  },
];

const formatCount = (n: number): string => new Intl.NumberFormat("en-IN").format(n);

const Index = () => {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [feed, setFeed] = useState<InternshipJob[] | null>(null);

  useEffect(() => {
    platformStatsService.get().then(setStats).catch(() => setStats(null));
    jobService
      .getJobs({ limit: 120 })
      .then((res) => setFeed(res.data))
      .catch(() => setFeed([]));
  }, []);

  const { openings, companies } = useMemo(() => {
    const names = new Set<string>([...(stats?.companies ?? []), ...(feed ?? []).map((j) => j.company)]);
    names.delete("Unknown Company");
    return {
      openings: (stats?.activeJobs ?? 0) + (feed?.length ?? 0),
      companies: [...names],
    };
  }, [stats, feed]);

  const ready = stats !== null && feed !== null;
  const latest = (feed ?? []).slice(0, 6);

  const statItems = [
    { icon: Briefcase, value: openings, label: "Open internships" },
    { icon: Building2, value: companies.length, label: "Companies hiring" },
    { icon: Users, value: stats?.students ?? 0, label: "Students on the platform" },
    { icon: BookOpen, value: stats?.publishedCourses ?? 0, label: "Courses to learn from" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_hsl(var(--primary)/0.12),_transparent_55%),radial-gradient(circle_at_bottom_right,_hsl(var(--accent)/0.12),_transparent_55%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 sm:py-24 lg:grid-cols-2 lg:px-8">
          <div className="animate-fade-up space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
              <Telescope className="h-4 w-4" />
              Internships, skills and mentoring in one place
            </div>
            <h1 className="font-display text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
              Launch your career with
              <span className="gradient-text"> smart internship matching</span>
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              Discover internships, close your skill gaps, track every application and learn from
              mentors — all in one platform.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="gradient-primary border-0 px-8 text-primary-foreground">
                <Link to="/register">Get started — it's free</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="px-8">
                <Link to="/internships">Explore internships</Link>
              </Button>
            </div>
          </div>
          <div className="relative hidden h-[420px] lg:block">
            <div className="absolute inset-0 overflow-hidden rounded-2xl shadow-2xl">
              <img
                src="/images/hero-1.png"
                className="absolute inset-0 h-full w-full object-cover"
                alt="Students collaborating on laptops"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Live platform numbers */}
      <section className="border-y border-border/60 bg-card">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-border/60 px-4 sm:px-6 md:grid-cols-4 md:divide-x lg:px-8">
          {statItems.map(({ icon: Icon, value, label }) => (
            <div key={label} className="flex items-center gap-4 px-2 py-8 md:px-6">
              <div className="rounded-xl bg-primary/10 p-3 text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                {ready ? (
                  <p className="font-display text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
                    {formatCount(value)}
                  </p>
                ) : (
                  <div className="h-8 w-16 animate-pulse rounded bg-muted" />
                )}
                <p className="text-sm text-muted-foreground">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Hiring now */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-bold text-foreground">Hiring now</h2>
              <p className="mt-2 text-muted-foreground">
                Fresh internship openings, updated live from the job feed.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/internships">
                View all internships <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>

          {feed === null ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-44 animate-pulse rounded-xl border border-border bg-card" />
              ))}
            </div>
          ) : latest.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">
              No live openings could be loaded right now. Please check back shortly.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {latest.map((job) => (
                <Link
                  key={job.id}
                  to={`/internships/${job.id}`}
                  state={{ internship: job }}
                  className="glass-card group flex flex-col rounded-xl p-5 transition-colors hover:border-primary/40"
                >
                  <p className="truncate text-sm font-medium text-muted-foreground">{job.company}</p>
                  <h3 className="mt-1 line-clamp-2 font-semibold text-foreground group-hover:text-primary">
                    {job.title}
                  </h3>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex max-w-full items-center gap-1 truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{job.location}</span>
                    </span>
                    <span>{job.duration}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {job.skills.slice(0, 4).map((s) => (
                      <span key={s} className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        {s}
                      </span>
                    ))}
                  </div>
                  <p className="mt-auto pt-4 text-sm font-semibold text-foreground">{job.stipend}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Companies with open roles */}
      {companies.length > 0 && (
        <section className="border-y border-border/60 bg-muted/30 py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <p className="text-center text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Companies with open internships right now
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {companies.slice(0, 24).map((name) => (
                <span
                  key={name}
                  className="rounded-full border border-border bg-card px-3.5 py-1.5 text-sm text-foreground"
                >
                  {name}
                </span>
              ))}
              {companies.length > 24 && (
                <span className="rounded-full px-3.5 py-1.5 text-sm text-muted-foreground">
                  +{companies.length - 24} more
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Features */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center">
            <h2 className="mb-3 font-display text-3xl font-bold text-foreground">
              Why {APP_DISPLAY_NAME}?
            </h2>
            <p className="mx-auto max-w-xl text-muted-foreground">
              Built to take you from "where do I start?" to your first offer.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="glass-card rounded-xl p-6">
                <div className="mb-4 inline-flex rounded-xl gradient-primary p-3 text-primary-foreground">
                  {f.icon}
                </div>
                <h3 className="mb-2 text-lg font-semibold text-foreground">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="pb-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="gradient-primary rounded-2xl px-8 py-12 text-center text-primary-foreground shadow-xl">
            <h2 className="font-display text-3xl font-bold">Ready to find your internship?</h2>
            <p className="mx-auto mt-3 max-w-xl opacity-90">
              Create a free account, add your skills, and see which openings fit you best.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" variant="secondary">
                <Link to="/register">Create free account</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              >
                <Link to="/login">Sign in</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Index;
