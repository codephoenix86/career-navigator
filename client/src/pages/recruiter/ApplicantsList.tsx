import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import ApplicantCard from "@/components/recruiter/ApplicantCard";
import CandidateProfileDrawer from "@/components/recruiter/CandidateProfileDrawer";
import { ApplicantCardSkeleton } from "@/components/ListingSkeletons";
import EmptyState from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { APPLICANT_STATUS_FILTERS, type ApplicantStatusFilter } from "@/constants/recruiter.constants";
import { applicationService, type RecruiterApplicantStatus } from "@/services/applicationService";
import { recruiterPortalService } from "@/services/recruiterPortal.service";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { ChevronLeft, ChevronRight, Download, Loader2, Search, UserSearch, X } from "lucide-react";

const PAGE_SIZE = 15;
const SCORE_OPTIONS = [0, 50, 75, 90];
const BULK_ACTIONS: { status: RecruiterApplicantStatus; label: string; destructive?: boolean }[] = [
  { status: "Shortlisted", label: "Shortlist" },
  { status: "Interview", label: "Move to interview" },
  { status: "Rejected", label: "Reject", destructive: true },
];

const ApplicantsList = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const jobId = searchParams.get("jobId") ?? "all";
  const status = (searchParams.get("status") as ApplicantStatusFilter | null) ?? "all";
  const minScore = Number(searchParams.get("minScore") ?? 0) || 0;
  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const qParam = searchParams.get("q") ?? "";

  const [search, setSearch] = useState(qParam);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [profileId, setProfileId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const setParam = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "" || v === "all" || v === "0") next.delete(k);
      else next.set(k, v);
    }
    if (resetPage) next.delete("page");
    setSearchParams(next, { replace: true });
  };

  // Debounce the search box into the URL.
  useEffect(() => {
    const t = setTimeout(() => {
      if (search.trim() !== qParam) setParam({ q: search.trim() || null });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const { data: jobsPage } = useQuery({
    queryKey: ["recruiter", "jobs", "selector"],
    queryFn: () => recruiterPortalService.listJobs({ limit: 50, status: "all" }),
  });

  const query = { jobId: jobId === "all" ? undefined : jobId, status, q: qParam, minScore, page, limit: PAGE_SIZE };
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["recruiter", "applicants", query],
    queryFn: () => applicationService.getApplicants(query),
    placeholderData: keepPreviousData,
  });

  const applicants = useMemo(() => data?.applicants ?? [], [data]);
  const pagination = data?.pagination;

  // Drop selections that are no longer visible.
  useEffect(() => {
    setSelected((prev) => {
      const visible = new Set(applicants.map((a) => a.applicationId));
      const next = new Set([...prev].filter((id) => visible.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [applicants]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["recruiter"] });

  const allSelected = applicants.length > 0 && applicants.every((a) => selected.has(a.applicationId));

  const runBulk = async (next: RecruiterApplicantStatus) => {
    try {
      setBulkBusy(true);
      const r = await applicationService.bulkUpdateStatus([...selected], next);
      const parts = [`${r.updated} moved to ${next}`];
      if (r.unchanged) parts.push(`${r.unchanged} already ${next}`);
      if (r.skipped) parts.push(`${r.skipped} skipped`);
      toast({ title: parts.join(" · ") });
      setSelected(new Set());
      await refresh();
    } catch (e) {
      toast({ title: "Bulk update failed", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setBulkBusy(false);
    }
  };

  const exportCsv = async () => {
    try {
      setExporting(true);
      await applicationService.exportApplicantsCsv(query);
    } catch (e) {
      toast({ title: "Export failed", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  const hasFilters = jobId !== "all" || status !== "all" || minScore > 0 || !!qParam;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-xl border border-border bg-card p-4 shadow-card md:grid-cols-[1.4fr_1fr_auto]">
        <Select value={jobId} onValueChange={(v) => setParam({ jobId: v })}>
          <SelectTrigger aria-label="Filter by listing">
            <SelectValue placeholder="All job postings" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All job postings</SelectItem>
            {(jobsPage?.jobs ?? []).map((j) => (
              <SelectItem key={j.id} value={j.id}>
                {j.title} · {j.applicants}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email or skill"
            className="pl-9"
            aria-label="Search applicants"
          />
        </div>
        <Select value={String(minScore)} onValueChange={(v) => setParam({ minScore: v })}>
          <SelectTrigger className="md:w-40" aria-label="Minimum match score">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SCORE_OPTIONS.map((s) => (
              <SelectItem key={s} value={String(s)}>
                {s === 0 ? "Any match" : `Match ≥ ${s}%`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {APPLICANT_STATUS_FILTERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setParam({ status: s })}
              className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors ${
                status === s
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {s}
              {data?.counts && <span className="ml-1.5 opacity-70">{data.counts[s]}</span>}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {hasFilters && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearch("");
                setSearchParams(new URLSearchParams(), { replace: true });
              }}
            >
              <X className="mr-1 h-4 w-4" /> Clear filters
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={exporting || (pagination?.total ?? 0) === 0}
            onClick={() => void exportCsv()}
            title="Download the applicants in this view as CSV"
          >
            {exporting ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />}
            Export CSV
          </Button>
        </div>
      </div>

      {applicants.length > 0 && (
        <div className="sticky top-2 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/95 px-4 py-2.5 shadow-card backdrop-blur">
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <Checkbox
              checked={allSelected}
              onCheckedChange={(v) =>
                setSelected(v === true ? new Set(applicants.map((a) => a.applicationId)) : new Set())
              }
              aria-label="Select all on this page"
            />
            {selected.size > 0 ? `${selected.size} selected` : "Select all"}
          </label>
          {selected.size > 0 && (
            <div className="flex flex-wrap gap-2">
              {BULK_ACTIONS.map((a) => (
                <Button
                  key={a.status}
                  size="sm"
                  variant="outline"
                  className={a.destructive ? "text-destructive" : ""}
                  disabled={bulkBusy}
                  onClick={() => void runBulk(a.status)}
                >
                  {a.label}
                </Button>
              ))}
              {bulkBusy && <Loader2 className="h-4 w-4 animate-spin self-center text-muted-foreground" />}
            </div>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <ApplicantCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Could not load applicants right now.{" "}
          <button type="button" className="underline" onClick={() => void refetch()}>
            Retry
          </button>
        </div>
      ) : applicants.length === 0 ? (
        <EmptyState
          icon={UserSearch}
          title={hasFilters ? "No applicants match these filters" : "No applicants yet"}
          description={
            hasFilters
              ? "Try clearing a filter or lowering the minimum match score."
              : "Share your listings to start receiving applications."
          }
          action={{ label: "My listings", to: "/recruiter/listings" }}
        />
      ) : (
        <div className={`space-y-4 transition-opacity ${isFetching ? "opacity-70" : ""}`}>
          {applicants.map((a) => (
            <ApplicantCard
              key={a.applicationId}
              applicant={a}
              selected={selected.has(a.applicationId)}
              onSelectChange={(on) =>
                setSelected((prev) => {
                  const next = new Set(prev);
                  if (on) next.add(a.applicationId);
                  else next.delete(a.applicationId);
                  return next;
                })
              }
              onOpenProfile={() => setProfileId(a.applicationId)}
              onStatusChanged={() => void refresh()}
            />
          ))}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4 text-sm">
          <span className="text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages} · {pagination.total} applicants
          </span>
          <div className="flex gap-1">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setParam({ page: String(page - 1) }, false)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= pagination.totalPages}
              onClick={() => setParam({ page: String(page + 1) }, false)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <CandidateProfileDrawer applicationId={profileId} onOpenChange={(open) => !open && setProfileId(null)} />
    </div>
  );
};

export default ApplicantsList;
