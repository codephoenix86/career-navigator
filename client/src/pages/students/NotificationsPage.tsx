import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellOff, BookOpen, Briefcase, CheckCheck, Info, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  notificationsService,
  type NotificationCategory,
  type StudentNotification,
} from "@/services/notifications.service";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 15;

const CATEGORIES: { value: NotificationCategory | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "applications", label: "Applications" },
  { value: "learning", label: "Courses & sessions" },
  { value: "network", label: "Network" },
  { value: "system", label: "System" },
];

const CATEGORY_ICON: Record<NotificationCategory, typeof Info> = {
  applications: Briefcase,
  learning: BookOpen,
  network: Users,
  system: Info,
};

export const NOTIFICATIONS_KEY = ["student", "notifications"] as const;

const NotificationsPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [category, setCategory] = useState<NotificationCategory | "all">("all");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);

  const params = { page, limit: PAGE_SIZE, unread: unreadOnly, category: category === "all" ? undefined : category };
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [...NOTIFICATIONS_KEY, params],
    queryFn: () => notificationsService.studentPage(params),
  });

  // Refresh this page and the header bell together so counts never disagree.
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    void queryClient.invalidateQueries({ queryKey: ["notifications", "bell"] });
  };

  const markRead = useMutation({
    mutationFn: notificationsService.markStudentRead,
    onSuccess: invalidate,
  });
  const markAll = useMutation({
    mutationFn: notificationsService.markAllStudentRead,
    onSuccess: () => {
      invalidate();
      toast({ title: "All notifications marked as read" });
    },
    onError: () => toast({ title: "Couldn't update notifications", variant: "destructive" }),
  });

  const open = (n: StudentNotification) => {
    if (!n.read) markRead.mutate(n.id);
    if (n.link) navigate(n.link);
  };

  const change = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const items = data?.items ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Notifications</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {data ? `${data.unreadCount} unread` : "Updates on your applications, courses and network."}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => markAll.mutate()}
          disabled={!data || data.unreadCount === 0 || markAll.isPending}
        >
          <CheckCheck className="mr-1.5 h-4 w-4" />
          Mark all as read
        </Button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={category === c.value}
              onClick={() => change(() => setCategory(c.value))}
              className={cn(
                "rounded-full border px-3 py-1 text-sm transition-colors",
                category === c.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:border-primary/40",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex rounded-lg border border-border p-0.5 text-sm" role="group" aria-label="Read state">
          {[false, true].map((u) => (
            <button
              key={String(u)}
              type="button"
              aria-pressed={unreadOnly === u}
              onClick={() => change(() => setUnreadOnly(u))}
              className={cn(
                "rounded-md px-3 py-1",
                unreadOnly === u ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {u ? "Unread" : "All"}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl border border-border bg-card" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Could not load notifications.{" "}
          <button type="button" className="font-medium underline" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-14 text-center">
          <BellOff className="h-8 w-8 text-muted-foreground/60" />
          <p className="mt-3 font-medium text-foreground">
            {unreadOnly ? "You're all caught up" : "No notifications here yet"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            We'll let you know when something changes.
          </p>
        </div>
      ) : (
        <ul className="glass-card divide-y divide-border overflow-hidden rounded-xl">
          {items.map((n) => {
            const Icon = CATEGORY_ICON[n.category] ?? Info;
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => open(n)}
                  className={cn(
                    "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50",
                    !n.read && "bg-primary/[0.04]",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                      n.read ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className={cn("text-sm", n.read ? "text-foreground" : "font-semibold text-foreground")}>
                        {n.title || n.body}
                      </span>
                      {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                    </span>
                    {n.title && <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span>}
                    <span className="mt-1 block text-xs text-muted-foreground">{n.time}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4">
          <span className="text-sm text-muted-foreground">
            Page {data.page} of {data.totalPages}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
