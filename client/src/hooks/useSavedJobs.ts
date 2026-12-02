import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import type { InternshipJob } from "@/services/jobService";
import { savedJobsService, type SavedJob } from "@/services/savedJobs.service";

export const SAVED_JOBS_KEY = ["student", "saved-jobs"] as const;

/**
 * Shared bookmark state for students. Every card reads the same cached list, and
 * toggling updates it optimistically so the icon responds instantly.
 */
export function useSavedJobs() {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const query = useQuery({
    queryKey: SAVED_JOBS_KEY,
    queryFn: savedJobsService.list,
    enabled: isStudent,
    staleTime: 60_000,
  });

  const savedIds = new Set((query.data ?? []).map((j) => j.id));

  const mutation = useMutation({
    mutationFn: async ({ job, save }: { job: InternshipJob; save: boolean }) => {
      if (save) await savedJobsService.save(job);
      else await savedJobsService.unsave(job.id);
    },
    onMutate: async ({ job, save }) => {
      await queryClient.cancelQueries({ queryKey: SAVED_JOBS_KEY });
      const previous = queryClient.getQueryData<SavedJob[]>(SAVED_JOBS_KEY);
      queryClient.setQueryData<SavedJob[]>(SAVED_JOBS_KEY, (old = []) =>
        save
          ? [
              {
                ...job,
                matchScore: job.matchScore ?? 0,
                source: /^[0-9a-f]{24}$/i.test(job.id) ? "recruiter" : "scraped",
                savedAt: new Date().toISOString(),
                isClosed: false,
                hasApplied: false,
              },
              ...old.filter((j) => j.id !== job.id),
            ]
          : old.filter((j) => j.id !== job.id),
      );
      return { previous };
    },
    onError: (error, { save }, context) => {
      if (context?.previous) queryClient.setQueryData(SAVED_JOBS_KEY, context.previous);
      const status = (error as AxiosError).response?.status;
      // 409 / 404 mean the server already has the state we wanted — just resync.
      if (status === 409 || status === 404) return;
      const message = (error as AxiosError<{ message?: string }>).response?.data?.message;
      toast({
        title: save ? "Couldn't save internship" : "Couldn't remove internship",
        description: message ?? "Please try again.",
        variant: "destructive",
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: SAVED_JOBS_KEY });
    },
  });

  return {
    isStudent,
    savedJobs: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    isSaved: (id: string) => savedIds.has(id),
    toggle: (job: InternshipJob) => mutation.mutate({ job, save: !savedIds.has(job.id) }),
    remove: (job: InternshipJob) => mutation.mutate({ job, save: false }),
  };
}
