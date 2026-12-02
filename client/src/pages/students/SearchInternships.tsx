import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Binoculars, Bookmark, Search, SlidersHorizontal, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import InternshipCard from "@/components/InternshipCard";
import EmptyState from "@/components/EmptyState";
import { InternshipCardSkeleton } from "@/components/ListingSkeletons";
import { combinedInternshipsService, type CombinedInternship } from "@/services/combinedInternships.service";
import { studentCoursesService } from "@/services/studentCourses.service";
import { studentProfileService } from "@/services/studentProfile.service";
import { useAuth } from "@/contexts/AuthContext";
import { useSavedJobs } from "@/hooks/useSavedJobs";
import {
  computeSkillMatch,
  enrolledSkillsFromRows,
  jobHasEnrolledSkillOverlap,
} from "@/lib/skill-overlap";
import {
  applyInternshipFilters,
  DURATION_BUCKETS,
  MIN_STIPEND_OPTIONS,
  WORK_TYPES,
  type DurationBucket,
  type WorkType,
} from "@/lib/internship-filters";
import { cn } from "@/lib/utils";

type SortKey = "match" | "newest";

const SearchInternships = () => {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const { savedJobs } = useSavedJobs();
  const [params, setParams] = useSearchParams();

  // Filters live in the URL so a search can be reloaded or shared.
  const keyword = params.get("q") ?? "";
  const workTypes = (params.get("type")?.split(",") ?? []).filter((t): t is WorkType =>
    WORK_TYPES.includes(t as WorkType),
  );
  const duration = (params.get("duration") as DurationBucket | null) ?? "any";
  const minStipend = Number(params.get("stipend") ?? 0) || 0;
  const sort: SortKey = params.get("sort") === "newest" ? "newest" : "match";

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null || value === "" || value === "any" || value === "0") next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const [keywordInput, setKeywordInput] = useState(keyword);
  useEffect(() => {
    const t = setTimeout(() => {
      if (keywordInput.trim() !== keyword) setParam("q", keywordInput.trim() || null);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keywordInput]);

  const feed = useQuery({
    queryKey: ["internships", "combined", keyword],
    queryFn: () =>
      combinedInternshipsService.list({
        keyword: keyword || undefined,
        limit: keyword ? 80 : 160,
      }),
    staleTime: 2 * 60_000,
  });

  const profile = useQuery({
    queryKey: ["student", "profile"],
    queryFn: studentProfileService.getProfile,
    enabled: isStudent,
    staleTime: 60_000,
  });

  const enrollments = useQuery({
    queryKey: ["student", "enrollments"],
    queryFn: studentCoursesService.listMyEnrollments,
    enabled: isStudent,
    staleTime: 60_000,
  });
  const enrolledSkillSet = useMemo(
    () => enrolledSkillsFromRows((enrollments.data ?? []).map((r) => r.skills)),
    [enrollments.data],
  );

  const all: CombinedInternship[] = useMemo(() => {
    const items = feed.data?.items ?? [];
    const skills = profile.data?.studentSkills;
    if (!skills) return items;
    // Same formula for every listing, so recruiter and scraped jobs rank fairly.
    return items.map((job) => ({ ...job, matchScore: computeSkillMatch(skills, job.skills).score }));
  }, [feed.data, profile.data]);

  const results = useMemo(() => {
    const filtered = applyInternshipFilters(all, { workTypes, duration, minStipend });
    if (sort === "match" && profile.data) {
      return [...filtered].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
    }
    return filtered; // feed order is newest first
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, workTypes.join(","), duration, minStipend, sort, profile.data]);

  const activeFilters = workTypes.length + (duration !== "any" ? 1 : 0) + (minStipend > 0 ? 1 : 0);

  const toggleWorkType = (type: WorkType) => {
    const next = workTypes.includes(type) ? workTypes.filter((t) => t !== type) : [...workTypes, type];
    setParam("type", next.length ? next.join(",") : null);
  };

  const clearFilters = () => {
    const next = new URLSearchParams();
    if (keyword) next.set("q", keyword);
    if (sort !== "match") next.set("sort", sort);
    setParams(next, { replace: true });
  };

  return (
    <div className="space-y-5">
      {/* Search + sort */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-xl flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by title, company, or skill"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            className="h-11 pl-9"
            aria-label="Search internships"
          />
        </div>
        {isStudent && (
          <Select value={sort} onValueChange={(v) => setParam("sort", v === "match" ? null : v)}>
            <SelectTrigger className="h-11 sm:w-48" aria-label="Sort internships">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="match">Best match first</SelectItem>
              <SelectItem value="newest">Newest first</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Facets */}
      <div className="glass-card flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl px-4 py-3">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
          <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
          Filters
        </span>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Work type">
          {WORK_TYPES.map((type) => {
            const on = workTypes.includes(type);
            return (
              <button
                key={type}
                type="button"
                aria-pressed={on}
                onClick={() => toggleWorkType(type)}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm transition-colors",
                  on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:border-primary/40",
                )}
              >
                {type}
              </button>
            );
          })}
        </div>

        <Select value={duration} onValueChange={(v) => setParam("duration", v)}>
          <SelectTrigger className="h-9 w-[170px]" aria-label="Duration">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DURATION_BUCKETS.map((b) => (
              <SelectItem key={b.value} value={b.value}>
                {b.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={String(minStipend)} onValueChange={(v) => setParam("stipend", v)}>
          <SelectTrigger className="h-9 w-[170px]" aria-label="Minimum stipend">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MIN_STIPEND_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={String(o.value)}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {activeFilters > 0 && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
            <X className="mr-1 h-3.5 w-3.5" />
            Clear filters
          </Button>
        )}
      </div>

      {/* Result summary */}
      {!feed.isLoading && !feed.isError && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <p>
            {activeFilters > 0 || keyword
              ? `${results.length} of ${all.length} internships match`
              : `${all.length} open internships`}
          </p>
          {isStudent && savedJobs.length > 0 && (
            <p className="inline-flex items-center gap-1.5">
              <Bookmark className="h-3.5 w-3.5" />
              {savedJobs.length} saved
            </p>
          )}
        </div>
      )}

      {feed.isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Could not load internships right now.{" "}
          <button type="button" className="font-medium underline" onClick={() => void feed.refetch()}>
            Try again
          </button>
        </div>
      ) : feed.isLoading ? (
        <div className="grid gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <InternshipCardSkeleton key={i} />
          ))}
        </div>
      ) : results.length === 0 ? (
        <EmptyState
          icon={Binoculars}
          title="No internships match"
          description={
            activeFilters > 0
              ? "Try removing a filter or broadening your search."
              : "Try a broader keyword."
          }
          actionNode={
            activeFilters > 0 ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4">
          {results.map((i) => (
            <InternshipCard
              key={i.id}
              {...i}
              hasRelatedCourseCoverage={isStudent && jobHasEnrolledSkillOverlap(i.skills, enrolledSkillSet)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default SearchInternships;
