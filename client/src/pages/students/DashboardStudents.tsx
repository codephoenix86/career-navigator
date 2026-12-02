import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { AxiosError } from "axios";
import { Check, Clock, Inbox, Search, Send, UserPlus, Users, X } from "lucide-react";
import SkillList from "@/components/SkillList";
import FriendButton from "@/components/student/FriendButton";
import EmptyState from "@/components/EmptyState";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  publicStudentsService,
  type PublicStudentCard,
  type PublicStudentsListResponse,
} from "@/services/publicStudents.service";
import {
  connectionService,
  type FriendStatusMap,
  type PendingRequestItem,
} from "@/services/connection.service";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

type View = "discover" | "friends" | "requests";

const initials = (name?: string) => (name ?? "S").trim().slice(0, 1).toUpperCase();

const timeAgo = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
};

const StudentTile = ({
  s,
  isSelf,
  status,
  onStatusChange,
}: {
  s: PublicStudentCard;
  isSelf: boolean;
  status?: FriendStatusMap[string];
  onStatusChange: (status: FriendStatusMap[string]) => void;
}) => (
  <article className="glass-card flex flex-col gap-3 rounded-xl p-5">
    <div className="flex items-start justify-between gap-3">
      <Link to={`/students/${s.id}`} className="group flex min-w-0 items-center gap-3">
        <Avatar className="h-11 w-11">
          <AvatarImage src={s.avatar} alt={s.name} />
          <AvatarFallback className="bg-primary/10 font-semibold text-primary">{initials(s.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate font-semibold text-foreground group-hover:text-primary">
            {s.name}
            {isSelf && <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span>}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {[s.college, s.branch].filter(Boolean).join(" · ") || "Student"}
          </p>
        </div>
      </Link>
      {!isSelf && (
        <FriendButton
          targetUserId={s.id}
          targetName={s.name}
          initialStatus={status?.status ?? "none"}
          connectionId={status?.connectionId}
          onStatusChange={(newStatus, connectionId) => onStatusChange({ status: newStatus, connectionId })}
        />
      )}
    </div>
    {s.bio && <p className="line-clamp-2 text-sm text-muted-foreground">{s.bio}</p>}
    {(s.studentSkills.length > 0 || (s.verifiedSkills?.length ?? 0) > 0) && (
      <SkillList skills={s.studentSkills} verified={s.verifiedSkills} limit={6} size="sm" />
    )}
  </article>
);

const DashboardStudents = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const myId = user?._id;

  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [view, setView] = useState<View>(
    initialTab === "friends" || initialTab === "requests" ? initialTab : "discover",
  );
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [page, setPage] = useState(1);
  const [students, setStudents] = useState<PublicStudentCard[]>([]);
  const [meta, setMeta] = useState<Omit<PublicStudentsListResponse, "items">>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [friendStatuses, setFriendStatuses] = useState<FriendStatusMap>({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [received, setReceived] = useState<PendingRequestItem[]>([]);
  const [sent, setSent] = useState<PendingRequestItem[]>([]);
  const [friendCount, setFriendCount] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    try {
      const [r, s, f] = await Promise.all([
        connectionService.listPendingRequests({ limit: 50 }),
        connectionService.listSentRequests({ limit: 50 }),
        connectionService.listFriends({ limit: 1 }),
      ]);
      setReceived(r.items);
      setSent(s.items);
      setFriendCount(f.total);
    } catch (err) {
      console.error("Failed to load friend requests:", err);
    }
  }, []);

  const loadStudents = useCallback(async () => {
    if (view === "requests") return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      if (view === "friends") {
        const data = await connectionService.listFriends({ page, limit: 12, q: debouncedQ.trim() || undefined });
        const items: PublicStudentCard[] = data.items.map((f) => ({
          id: f.id,
          name: f.name,
          avatar: f.avatar ?? undefined,
          college: f.college ?? undefined,
          branch: f.branch ?? undefined,
          location: f.location ?? undefined,
          bio: f.bio ?? undefined,
          studentSkills: f.studentSkills ?? [],
          studentProjects: [],
          achievements: [],
          profileCompletion: 0,
          updatedAt: "",
        }));
        setFriendStatuses(Object.fromEntries(items.map((i) => [i.id, { status: "accepted" as const }])));
        setStudents(items);
        setMeta({ page: data.page, limit: data.limit, total: data.total, totalPages: data.totalPages });
      } else {
        const data = await publicStudentsService.list({
          page,
          limit: 12,
          q: debouncedQ.trim() || undefined,
          sort: "updatedAt",
          order: "desc",
        });
        // Load statuses before showing cards so buttons render correctly the first time.
        const ids = data.items.map((s) => s.id).filter((id) => id !== myId);
        const statuses = ids.length > 0 ? await connectionService.getBulkFriendStatuses(ids) : {};
        setFriendStatuses(statuses);
        setStudents(data.items);
        setMeta({ page: data.page, limit: data.limit, total: data.total, totalPages: data.totalPages });
      }
    } catch (error) {
      console.error("Failed to load students:", error);
      setErrorMessage("Could not load students. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [view, page, debouncedQ, myId]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q), 300);
    return () => window.clearTimeout(t);
  }, [q]);

  useEffect(() => setPage(1), [debouncedQ, view]);

  const respond = async (req: PendingRequestItem, action: "accept" | "reject") => {
    setBusyId(req.connectionId);
    try {
      await connectionService.respondFriendRequest(req.connectionId, action);
      setReceived((prev) => prev.filter((r) => r.connectionId !== req.connectionId));
      if (action === "accept") setFriendCount((c) => (c ?? 0) + 1);
      toast({ title: action === "accept" ? `You and ${req.name} are now friends` : "Request declined" });
    } catch (err) {
      toast({
        title: "Couldn't update request",
        description: (err as AxiosError<{ message?: string }>).response?.data?.message,
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const cancel = async (req: PendingRequestItem) => {
    setBusyId(req.connectionId);
    try {
      await connectionService.cancelFriendRequest(req.id);
      setSent((prev) => prev.filter((r) => r.connectionId !== req.connectionId));
      toast({ title: "Request cancelled" });
    } catch (err) {
      toast({
        title: "Couldn't cancel request",
        description: (err as AxiosError<{ message?: string }>).response?.data?.message,
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const onTileStatusChange = (id: string, next: FriendStatusMap[string]) => {
    setFriendStatuses((prev) => ({ ...prev, [id]: next }));
    // Keep request lists and counts honest after actions taken from a card.
    void loadRequests();
  };

  const RequestRow = ({ req, kind }: { req: PendingRequestItem; kind: "received" | "sent" }) => (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <Link to={`/students/${req.id}`} className="group flex min-w-0 items-center gap-3">
        <Avatar className="h-10 w-10">
          <AvatarImage src={req.avatar ?? undefined} />
          <AvatarFallback className="bg-primary/10 font-semibold text-primary">{initials(req.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground group-hover:text-primary">{req.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {[req.college, req.branch].filter(Boolean).join(" · ")}
            {req.college || req.branch ? " · " : ""}
            {kind === "received" ? "sent" : "requested"} {timeAgo(req.sentAt)}
          </p>
        </div>
      </Link>
      {kind === "received" ? (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => void respond(req, "accept")} disabled={busyId === req.connectionId}>
            <Check className="mr-1.5 h-3.5 w-3.5" /> Accept
          </Button>
          <Button size="sm" variant="outline" onClick={() => void respond(req, "reject")} disabled={busyId === req.connectionId}>
            <X className="mr-1.5 h-3.5 w-3.5" /> Decline
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="outline" onClick={() => void cancel(req)} disabled={busyId === req.connectionId}>
          Cancel request
        </Button>
      )}
    </li>
  );

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-semibold text-foreground">Students</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect with classmates and peers to grow your network.
        </p>
      </header>

      <Tabs value={view} onValueChange={(v) => setView(v as View)}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="discover">
              <Users className="mr-1.5 h-4 w-4" /> Discover
            </TabsTrigger>
            <TabsTrigger value="friends">
              <UserPlus className="mr-1.5 h-4 w-4" /> Friends{friendCount !== null ? ` (${friendCount})` : ""}
            </TabsTrigger>
            <TabsTrigger value="requests">
              <Inbox className="mr-1.5 h-4 w-4" /> Requests
              {received.length > 0 && (
                <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-[11px] font-semibold text-destructive-foreground">
                  {received.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
          {view !== "requests" && (
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={view === "friends" ? "Search your friends" : "Search students by name"}
                className="pl-9"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search students"
              />
            </div>
          )}
        </div>

        {(["discover", "friends"] as const).map((tab) => (
          <TabsContent key={tab} value={tab} className="mt-5 space-y-5">
            {errorMessage && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                {errorMessage}
              </div>
            )}
            {isLoading ? (
              <div className="grid gap-4 md:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-36 animate-pulse rounded-xl border border-border bg-card" />
                ))}
              </div>
            ) : students.length === 0 ? (
              <EmptyState
                icon={Users}
                title={tab === "friends" ? "No friends yet" : "No students found"}
                description={
                  tab === "friends"
                    ? "Send friend requests from the Discover tab."
                    : "Try a different name."
                }
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {students.map((s) => (
                  <StudentTile
                    key={s.id}
                    s={s}
                    isSelf={s.id === myId}
                    status={friendStatuses[s.id]}
                    onStatusChange={(next) => onTileStatusChange(s.id, next)}
                  />
                ))}
              </div>
            )}

            {!isLoading && meta.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border pt-4">
                <span className="text-sm text-muted-foreground">
                  Page {meta.page} of {meta.totalPages}
                </span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
                    Previous
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= meta.totalPages}>
                    Next
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>
        ))}

        <TabsContent value="requests" className="mt-5 space-y-6">
          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              <Inbox className="h-4 w-4" /> Received ({received.length})
            </h3>
            {received.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No pending friend requests.
              </p>
            ) : (
              <ul className="glass-card divide-y divide-border rounded-xl">
                {received.map((r) => (
                  <RequestRow key={r.connectionId} req={r} kind="received" />
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              <Send className="h-4 w-4" /> Sent ({sent.length})
            </h3>
            {sent.length === 0 ? (
              <p className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" /> No requests waiting for a reply.
              </p>
            ) : (
              <ul className="glass-card divide-y divide-border rounded-xl">
                {sent.map((r) => (
                  <RequestRow key={r.connectionId} req={r} kind="sent" />
                ))}
              </ul>
            )}
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default DashboardStudents;
