import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, CheckCheck } from "lucide-react";
import { notificationsService } from "@/services/notifications.service";
import { mentorPortalService } from "@/services/mentorPortal.service";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

type BellItem = { id: string; message: string; time: string; read: boolean; link: string | null };

const BELL_KEY = ["notifications", "bell"] as const;

const NotificationBell = () => {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const role = user?.role;
  const supported = isAuthenticated && (role === "student" || role === "recruiter" || role === "mentor");

  // Loads on mount (not only when opened) so the unread badge is accurate.
  const { data, isLoading } = useQuery({
    queryKey: [...BELL_KEY, role],
    enabled: supported,
    refetchInterval: 60_000,
    queryFn: async (): Promise<{ items: BellItem[]; unreadCount: number }> => {
      if (role === "student") {
        const page = await notificationsService.studentPage({ limit: 8 });
        return {
          unreadCount: page.unreadCount,
          items: page.items.map((n) => ({ id: n.id, message: n.message, time: n.time, read: n.read, link: n.link })),
        };
      }
      if (role === "mentor") {
        const res = await mentorPortalService.listNotifications({ limit: 8 });
        return {
          unreadCount: res.unreadCount,
          items: res.notifications.map((n) => ({
            id: n.id,
            message: `${n.title}: ${n.message}`,
            time: n.time,
            read: n.read,
            link: null,
          })),
        };
      }
      const res = await notificationsService.listRecruiter({ limit: 8 });
      return { unreadCount: res.unreadCount, items: res.items.map((n) => ({ ...n, link: null })) };
    },
  });

  const items = data?.items ?? [];
  const unread = data?.unreadCount ?? 0;
  const viewAllTo =
    role === "recruiter" ? "/recruiter/notifications" : role === "mentor" ? "/mentor/messages" : "/student/notifications";

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: BELL_KEY });
    void queryClient.invalidateQueries({ queryKey: ["student", "notifications"] });
    void queryClient.invalidateQueries({ queryKey: ["mentor", "notifications"] });
  };

  const openItem = async (n: BellItem) => {
    setOpen(false);
    if (!n.read) {
      try {
        if (role === "student") await notificationsService.markStudentRead(n.id);
        else if (role === "mentor") await mentorPortalService.markNotificationRead(n.id);
        else await notificationsService.markRecruiterRead(n.id);
      } finally {
        refresh();
      }
    }
    if (n.link) navigate(n.link);
  };

  const markAll = async () => {
    if (role === "mentor") await mentorPortalService.markAllNotificationsRead();
    else if (role === "student") await notificationsService.markAllStudentRead();
    else return;
    refresh();
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg p-2 transition-colors hover:bg-muted"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
      >
        <BellRing className="h-5 w-5 stroke-[1.55] text-muted-foreground" />
        {supported && unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-2 w-[22rem] animate-fade-in overflow-hidden rounded-xl border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h3 className="text-sm font-semibold text-foreground">
                Notifications{unread > 0 ? ` · ${unread} unread` : ""}
              </h3>
              {(role === "student" || role === "mentor") && unread > 0 && (
                <button
                  type="button"
                  onClick={() => void markAll()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto">
              {!isAuthenticated ? (
                <p className="p-4 text-sm text-muted-foreground">Log in to see notifications.</p>
              ) : !supported ? (
                <p className="p-4 text-sm text-muted-foreground">No notifications yet.</p>
              ) : isLoading ? (
                <p className="p-4 text-sm text-muted-foreground">Loading…</p>
              ) : items.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">You're all caught up.</p>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => void openItem(n)}
                    className={cn(
                      "flex w-full gap-2.5 border-b border-border/60 px-4 py-3 text-left text-sm transition-colors last:border-0 hover:bg-muted/50",
                      !n.read && "bg-primary/[0.04]",
                    )}
                  >
                    <span
                      className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")}
                      aria-hidden
                    />
                    <span className="min-w-0">
                      <span className={cn("line-clamp-2 text-foreground", !n.read && "font-medium")}>{n.message}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{n.time}</span>
                    </span>
                  </button>
                ))
              )}
            </div>

            {supported && (
              <Link
                to={viewAllTo}
                onClick={() => setOpen(false)}
                className="block border-t border-border px-4 py-2.5 text-center text-sm font-medium text-primary hover:bg-muted/50"
              >
                View all notifications
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default NotificationBell;
