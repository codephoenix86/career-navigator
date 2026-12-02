import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  FileSearch,
  MapPin,
  RadioReceiver,
  Route,
  Search,
  Send,
  Sparkles,
  Telescope,
  UserRoundPen,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import { CountUp, Reveal, RotatingWord } from "@/components/motion/motion";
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

const steps = [
  {
    icon: UserRoundPen,
    title: "Build your profile",
    desc: "Add your skills, projects and resume. Your profile score shows exactly what to add next.",
  },
  {
    icon: Sparkles,
    title: "See where you fit",
    desc: "Every internship shows your match score, the skills you have and the ones to learn.",
  },
  {
    icon: Send,
    title: "Apply and grow",
    desc: "Track each application stage, take courses and earn verified skill badges recruiters trust.",
  },
];

const formatCount = (n: number): string => new Intl.NumberFormat("en-IN").format(n);

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

const Index = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [feed, setFeed] = useState<InternshipJob[] | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    platformStatsService.get().then(setStats).catch(() => setStats(null));
    jobService
      .getJobs({ limit: 120 })
      .then((res) => setFeed(res.data))
      .catch(() => setFeed([]));
  }, []);

  const { openings, companies, popularSkills } = useMemo(() => {
    const names = new Set<string>([...(stats?.companies ?? []), ...(feed ?? []).map((j) => j.company)]);
    names.delete("Unknown Company");
    // Most requested skills across live listings → quick search chips.
    const tally = new Map<string, number>();
    for (const job of feed ?? []) {
      for (const skill of job.skills) tally.set(skill, (tally.get(skill) ?? 0) + 1);
    }
    return {
      openings: (stats?.activeJobs ?? 0) + (feed?.length ?? 0),
      companies: [...names],
      popularSkills: [...tally.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([skill]) => skill),
    };
  }, [stats, feed]);

  const ready = stats !== null && feed !== null;
  const latest = (feed ?? []).slice(0, 6);
  const newest = feed?.[0];
  const half = Math.ceil(companies.length / 2);
  const companyRows = companies.length > 10 ? [companies.slice(0, half), companies.slice(half)] : [companies];

  const search = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/internships?q=${encodeURIComponent(q)}` : "/internships");
  };

  const statItems = [
    { icon: Briefcase, value: openings, label: "Open internships" },
    { icon: Building2, value: companies.length, label: "Companies hiring" },
    { icon: Users, value: stats?.students ?? 0, label: "Students" },
    { icon: BookOpen, value: stats?.publishedCourses ?? 0, label: "Courses" },
  ];

  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <Navbar />

      {/* ── Hero ── */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="landing-blob absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-primary/15 blur-3xl" />
          <div className="landing-blob-slow absolute -bottom-40 right-[-10rem] h-[30rem] w-[30rem] rounded-full bg-accent/15 blur-3xl" />
        </div>

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:px-8 lg:py-24">
          <div className="animate-fade-up space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
              <Telescope className="h-4 w-4" />
              Internships, skills and mentoring in one place
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.1] sm:text-5xl xl:text-6xl">
              Launch your career with{" "}
              <span className="block min-h-[1.15em]">
                <RotatingWord
                  className="gradient-text"
                  words={["smart matching", "verified skills", "expert mentors"]}
                />
              </span>
            </h1>

            <p className="max-w-xl text-lg text-muted-foreground">
              Discover internships, close your skill gaps, track every application and learn from mentors — all in
              one platform.
            </p>

            {/* Search straight into the listings */}
            <form onSubmit={search} className="max-w-xl" role="search">
              <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-1.5 shadow-card transition-shadow focus-within:border-primary/40 focus-within:shadow-card-hover">
                <Search className="ml-2 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search a role, skill or company"
                  aria-label="Search internships"
                  className="min-w-0 flex-1 bg-transparent py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
                <Button type="submit" className="gradient-primary border-0 text-primary-foreground">
                  Search
                </Button>
              </div>
              {popularSkills.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted-foreground">Popular:</span>
                  {popularSkills.map((skill) => (
                    <Link
                      key={skill}
                      to={`/internships?q=${encodeURIComponent(skill)}`}
                      className="rounded-full border border-border bg-card px-2.5 py-1 font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      {skill}
                    </Link>
                  ))}
                </div>
              )}
            </form>

            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="gradient-primary group border-0 px-7 text-primary-foreground">
                <Link to="/register">
                  Get started — it's free
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="px-7">
                <Link to="/internships">Explore internships</Link>
              </Button>
            </div>
          </div>

          {/* Visual with live data cards */}
          <div className="relative hidden h-[440px] md:block">
            <div className="group absolute inset-0 overflow-hidden rounded-3xl shadow-2xl ring-1 ring-border/60">
              <img
                src="/images/hero-1.png"
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                alt="Students collaborating on laptops"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-foreground/30 via-transparent to-transparent" />
            </div>

            {newest && (
              <Link
                to={`/internships/${newest.id}`}
                state={{ internship: newest }}
                className="landing-float absolute bottom-6 left-4 w-64 lg:-left-6 lg:bottom-10 rounded-2xl border border-border/70 bg-card/95 p-4 shadow-card-hover backdrop-blur transition-colors hover:border-primary/40"
              >
                <p className="flex items-center gap-2 text-xs font-medium text-accent">
                  <span className="landing-live-dot h-2 w-2 rounded-full bg-accent" />
                  Just posted
                </p>
                <p className="mt-1.5 line-clamp-1 font-semibold text-foreground">{newest.title}</p>
                <p className="line-clamp-1 text-sm text-muted-foreground">{newest.company}</p>
                <p className="mt-2 text-sm font-medium text-foreground">{newest.stipend}</p>
              </Link>
            )}

            {companies.length > 0 && (
              <div className="landing-float-delayed absolute right-4 top-6 rounded-2xl lg:-right-4 lg:top-8 border border-border/70 bg-card/95 p-4 shadow-card-hover backdrop-blur">
                <div className="flex -space-x-2">
                  {companies.slice(0, 4).map((c) => (
                    <span
                      key={c}
                      title={c}
                      className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-card bg-primary/10 text-[10px] font-semibold text-primary"
                    >
                      {initials(c)}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-sm font-semibold text-foreground">{formatCount(companies.length)} companies</p>
                <p className="text-xs text-muted-foreground">hiring interns right now</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Live platform numbers ── */}
      <section className="border-y border-border/60 bg-card">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-y-2 px-4 sm:px-6 lg:grid-cols-4 lg:divide-x lg:divide-border/60 lg:px-8">
          {statItems.map(({ icon: Icon, value, label }) => (
            <div key={label} className="group flex items-center gap-4 px-2 py-7 lg:justify-center lg:px-6">
              <div className="rounded-xl bg-primary/10 p-3 text-primary transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                {ready ? (
                  <p className="font-display text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
                    <CountUp value={value} format={formatCount} />
                  </p>
                ) : (
                  <div className="h-8 w-16 animate-pulse rounded bg-muted" />
                )}
                <p className="whitespace-nowrap text-sm text-muted-foreground">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <Reveal>
              <p className="text-sm font-semibold uppercase tracking-wide text-primary">How it works</p>
              <h2 className="mt-2 font-display text-3xl font-bold text-foreground">From first profile to first offer</h2>
              <p className="mt-3 max-w-lg text-muted-foreground">
                Three steps, one place — no spreadsheets, no guesswork about what recruiters want.
              </p>
            </Reveal>
            <ol className="relative mt-8 space-y-6 before:absolute before:bottom-6 before:left-6 before:top-6 before:w-px before:bg-gradient-to-b before:from-primary/40 before:to-accent/40">
              {steps.map(({ icon: Icon, title, desc }, i) => (
                <Reveal key={title} delay={i * 150}>
                  <li className="group relative flex gap-4">
                    <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-card transition-transform duration-300 group-hover:scale-110">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="pt-1">
                      <p className="text-xs font-semibold text-muted-foreground">Step {i + 1}</p>
                      <h3 className="font-semibold text-foreground">{title}</h3>
                      <p className="mt-1 max-w-md text-sm text-muted-foreground">{desc}</p>
                    </div>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>
          <Reveal delay={200} className="relative hidden lg:block">
            <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-primary/10 to-accent/10" />
            <img
              src="/images/hero-3.png"
              alt="A mentor walking students through a career plan"
              className="aspect-[4/3] w-full rounded-3xl object-cover shadow-xl ring-1 ring-border/60"
              loading="lazy"
            />
          </Reveal>
        </div>
      </section>

      {/* ── Hiring now ── */}
      <section className="bg-muted/30 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-bold text-foreground">Hiring now</h2>
              <p className="mt-2 text-muted-foreground">Fresh internship openings, updated live from the job feed.</p>
            </div>
            <Button asChild variant="outline" className="group">
              <Link to="/internships">
                View all internships <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </Button>
          </Reveal>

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
              {latest.map((job, i) => (
                <Reveal key={job.id} delay={(i % 3) * 100}>
                  <Link
                    to={`/internships/${job.id}`}
                    state={{ internship: job }}
                    className="glass-card group flex h-full flex-col rounded-xl p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-card-hover"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-semibold text-primary">
                          {initials(job.company)}
                        </span>
                        <p className="truncate text-sm font-medium text-muted-foreground">{job.company}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 -translate-x-1 text-primary opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                    </div>
                    <h3 className="mt-3 line-clamp-2 font-semibold text-foreground group-hover:text-primary">{job.title}</h3>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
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
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── Companies marquee ── */}
      {companies.length > 0 && (
        <section className="landing-marquee-group border-y border-border/60 py-12">
          <p className="mb-6 text-center text-sm font-medium uppercase tracking-wide text-muted-foreground">
            {formatCount(companies.length)} companies with open internships right now
          </p>
          <div className="relative space-y-3 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
            {companyRows.map((row, r) => (
              <div key={r} className="flex overflow-hidden">
                <div className={`flex shrink-0 gap-3 pr-3 ${r % 2 === 0 ? "landing-marquee" : "landing-marquee-reverse"}`}>
                  {/* Rendered twice so the loop is seamless. */}
                  {[...row, ...row].map((name, i) => (
                    <span
                      key={`${name}-${i}`}
                      aria-hidden={i >= row.length}
                      className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-3.5 py-1.5 text-sm text-foreground"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[9px] font-semibold text-primary">
                        {initials(name)}
                      </span>
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Features ── */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-12 text-center">
            <h2 className="mb-3 font-display text-3xl font-bold text-foreground">Why {APP_DISPLAY_NAME}?</h2>
            <p className="mx-auto max-w-xl text-muted-foreground">
              Built to take you from "where do I start?" to your first offer.
            </p>
          </Reveal>
          <div className="grid gap-6 md:grid-cols-3">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={i * 120}>
                <div className="glass-card group h-full rounded-xl p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover">
                  <div className="mb-4 inline-flex rounded-xl gradient-primary p-3 text-primary-foreground transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
                    {f.icon}
                  </div>
                  <h3 className="mb-2 text-lg font-semibold text-foreground">{f.title}</h3>
                  <p className="text-sm text-muted-foreground">{f.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Closing CTA ── */}
      <section className="pb-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="gradient-primary landing-gradient-shift relative overflow-hidden rounded-2xl px-8 py-14 text-center text-primary-foreground shadow-xl">
              <div aria-hidden className="landing-float absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
              <div aria-hidden className="landing-float-delayed absolute -bottom-12 -right-8 h-48 w-48 rounded-full bg-white/10" />
              <h2 className="relative font-display text-3xl font-bold">Ready to find your internship?</h2>
              <p className="relative mx-auto mt-3 max-w-xl opacity-90">
                Create a free account, add your skills, and see which openings fit you best.
              </p>
              <div className="relative mt-7 flex flex-wrap justify-center gap-3">
                <Button asChild size="lg" variant="secondary" className="group">
                  <Link to="/register">
                    Create free account
                    <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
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
          </Reveal>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-border/60 bg-card">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} {APP_DISPLAY_NAME}. Built for students, recruiters and mentors.
          </p>
          <nav className="flex flex-wrap justify-center gap-x-5 gap-y-2" aria-label="Footer">
            {[
              { to: "/internships", label: "Internships" },
              { to: "/students", label: "Students" },
              { to: "/recruiters", label: "Recruiters" },
              { to: "/mentors", label: "Mentors" },
              { to: "/about", label: "About" },
            ].map((l) => (
              <Link key={l.to} to={l.to} className="transition-colors hover:text-foreground">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
};

export default Index;
