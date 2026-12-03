import ListingCard from "@/components/recruiter/ListingCard";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { recruiterPortalService, type ListingFilter } from "@/services/recruiterPortal.service";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error";
import { ChevronLeft, ChevronRight, Loader2, Plus } from "lucide-react";

const FILTERS: { key: ListingFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Live" },
  { key: "draft", label: "Drafts" },
  { key: "expired", label: "Expired" },
  { key: "closed", label: "Closed" },
  { key: "archived", label: "Archived" },
];

const PAGE_SIZE = 8;

const MyListings = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<ListingFilter>("all");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["recruiter", "jobs", filter, page],
    queryFn: () => recruiterPortalService.listJobs({ page, limit: PAGE_SIZE, status: filter }),
    placeholderData: keepPreviousData,
  });

  const run = async (id: string, action: () => Promise<string>) => {
    try {
      setBusyId(id);
      const title = await action();
      toast({ title });
      await queryClient.invalidateQueries({ queryKey: ["recruiter"] });
    } catch (e) {
      toast({ title: "Action failed", description: getApiErrorMessage(e, "Please try again."), variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const jobs = data?.jobs ?? [];
  const pagination = data?.pagination;
  const counts = data?.counts;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setFilter(f.key);
                setPage(1);
              }}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                filter === f.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label}
              {counts && <span className="ml-1.5 opacity-70">{counts[f.key]}</span>}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => navigate("/recruiter/post")}>
          <Plus className="mr-1 h-4 w-4" /> New listing
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading listings…
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm">
          <p className="text-muted-foreground">Couldn't load your listings.</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <p className="font-medium text-foreground">
            {filter === "all" ? "You haven't posted any internships yet" : "No listings in this view"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {filter === "all" ? "Post your first internship to start receiving applicants." : "Try another filter."}
          </p>
          {filter === "all" && (
            <Button size="sm" className="mt-4" onClick={() => navigate("/recruiter/post")}>
              Post an internship
            </Button>
          )}
        </div>
      ) : (
        <div className={`space-y-3 transition-opacity ${isFetching ? "opacity-70" : ""}`}>
          {jobs.map((job) => (
            <ListingCard
              key={job.id}
              job={job}
              busy={busyId === job.id}
              onEdit={(id) => navigate(`/recruiter/post?edit=${encodeURIComponent(id)}`)}
              onViewApplicants={(id) => navigate(`/recruiter/applicants?jobId=${encodeURIComponent(id)}`)}
              onClose={(id) =>
                void run(id, async () => {
                  await recruiterPortalService.closeJob(id);
                  return "Listing closed";
                })
              }
              onPublish={(id) =>
                void run(id, async () => {
                  await recruiterPortalService.updateJob(id, { status: "active" });
                  return job.status === "draft" ? "Listing published" : "Listing reopened";
                })
              }
              onDelete={(id) =>
                void run(id, async () => {
                  const r = await recruiterPortalService.deleteJob(id);
                  return r.outcome === "deleted" ? "Listing deleted" : "Listing archived";
                })
              }
            />
          ))}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4 text-sm">
          <span className="text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages} · {pagination.total} listings
          </span>
          <div className="flex gap-1">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
              .filter((n) => Math.abs(n - page) <= 2 || n === 1 || n === pagination.totalPages)
              .map((n, i, arr) => (
                <span key={n} className="flex items-center gap-1">
                  {i > 0 && n - arr[i - 1]! > 1 && <span className="px-1 text-muted-foreground">…</span>}
                  <Button size="sm" variant={n === page ? "default" : "outline"} onClick={() => setPage(n)}>
                    {n}
                  </Button>
                </span>
              ))}
            <Button
              size="sm"
              variant="outline"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyListings;
