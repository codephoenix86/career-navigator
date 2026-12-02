import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, TrendingUp } from "lucide-react";
import { combinedInternshipsService } from "@/services/combinedInternships.service";
import { normalizeSkill } from "@/lib/skill-overlap";

interface SkillsInDemandProps {
  studentSkills: string[];
}

interface DemandRow {
  label: string;
  count: number;
}

const TOP_N = 6;

/**
 * How often the student's skills (and the skills they lack) appear in open
 * internships right now — counted from the live feed: recruiter jobs + scraped listings.
 */
const SkillsInDemand = ({ studentSkills }: SkillsInDemandProps) => {
  const [jobs, setJobs] = useState<{ skills: string[] }[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    combinedInternshipsService
      .list({ limit: 200 })
      .then((res) => {
        if (!cancelled) setJobs(res.items);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const { yours, gaps, total } = useMemo(() => {
    if (!jobs) return { yours: [] as DemandRow[], gaps: [] as DemandRow[], total: 0 };

    // key → { label, count }: each job counts a skill at most once.
    const tally = new Map<string, DemandRow>();
    for (const job of jobs) {
      const seen = new Set<string>();
      for (const skill of job.skills) {
        const key = normalizeSkill(skill);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        const row = tally.get(key);
        if (row) row.count += 1;
        else tally.set(key, { label: skill.trim(), count: 1 });
      }
    }

    const mine = new Map(studentSkills.map((s) => [normalizeSkill(s), s.trim()] as const));
    const yoursRows = [...mine.entries()]
      .map(([key, label]) => ({ label, count: tally.get(key)?.count ?? 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, TOP_N);
    const gapRows = [...tally.entries()]
      .filter(([key]) => !mine.has(key))
      .map(([, row]) => row)
      .sort((a, b) => b.count - a.count)
      .slice(0, TOP_N);

    return { yours: yoursRows, gaps: gapRows, total: jobs.length };
  }, [jobs, studentSkills]);

  const max = Math.max(1, ...yours.map((r) => r.count), ...gaps.map((r) => r.count));

  return (
    <section className="glass-card rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 font-display font-semibold text-foreground">
            <TrendingUp className="h-4 w-4 text-primary" />
            Your skills in demand
          </h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {jobs
              ? `How many of ${total} open internships ask for each skill`
              : "Counting skills across open internships…"}
          </p>
        </div>
        <Link
          to="/student/search"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          Browse internships <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {error ? (
        <p className="mt-6 text-sm text-muted-foreground">
          Couldn't load the internship feed right now. Try again in a moment.
        </p>
      ) : !jobs ? (
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          {[0, 1].map((col) => (
            <div key={col} className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-6 animate-pulse rounded bg-muted" />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-5 grid gap-x-8 gap-y-6 md:grid-cols-2">
          <DemandList
            title="Skills you have"
            rows={yours}
            max={max}
            barClass="bg-primary"
            empty={
              <>
                Add skills to your{" "}
                <Link to="/student/profile" className="font-medium text-primary hover:underline">
                  profile
                </Link>{" "}
                to see how in-demand they are.
              </>
            }
          />
          <DemandList
            title="Most requested skills you don't have yet"
            rows={gaps}
            max={max}
            barClass="bg-chart-4"
            empty="You already cover every skill these listings ask for."
          />
        </div>
      )}
    </section>
  );
};

interface DemandListProps {
  title: string;
  rows: DemandRow[];
  max: number;
  barClass: string;
  empty: React.ReactNode;
}

const DemandList = ({ title, rows, max, barClass, empty }: DemandListProps) => (
  <div>
    <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {title}
    </p>
    {rows.length === 0 ? (
      <p className="text-sm text-muted-foreground">{empty}</p>
    ) : (
      <ul className="space-y-2.5">
        {rows.map((row) => (
          <li key={row.label} className="grid grid-cols-[minmax(0,7.5rem)_1fr_2.5rem] items-center gap-3">
            <span className="truncate text-sm text-foreground" title={row.label}>
              {row.label}
            </span>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full ${barClass}`}
                style={{ width: `${row.count === 0 ? 0 : Math.max(4, (row.count / max) * 100)}%` }}
              />
            </div>
            <span className="text-right text-sm tabular-nums text-muted-foreground">{row.count}</span>
          </li>
        ))}
      </ul>
    )}
  </div>
);

export default SkillsInDemand;
