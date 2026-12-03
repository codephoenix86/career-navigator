import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { mentorPortalService } from "@/services/mentorPortal.service";
import { Bell, CheckCheck, Loader2, Search, Send } from "lucide-react";

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const MentorMessages = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"notes" | "inbox">("notes");
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const students = useQuery({ queryKey: ["mentor", "students", "all"], queryFn: () => mentorPortalService.listStudents() });
  const notes = useQuery({ queryKey: ["mentor", "notes"], queryFn: mentorPortalService.listNotes });
  const inbox = useQuery({
    queryKey: ["mentor", "notifications"],
    queryFn: () => mentorPortalService.listNotifications({ limit: 30 }),
    enabled: tab === "inbox",
  });

  // One row per student, with the courses they take with this mentor.
  const people = useMemo(() => {
    const map = new Map<string, { id: string; name: string; email: string; courses: string[]; atRisk: boolean }>();
    for (const r of students.data?.students ?? []) {
      const cur = map.get(r.studentId) ?? { id: r.studentId, name: r.name, email: r.email, courses: [], atRisk: false };
      cur.courses.push(r.courseTitle);
      cur.atRisk ||= r.atRisk;
      map.set(r.studentId, cur);
    }
    const q = search.trim().toLowerCase();
    return [...map.values()]
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q))
      .sort((a, b) => Number(b.atRisk) - Number(a.atRisk) || a.name.localeCompare(b.name));
  }, [students.data, search]);

  const active = people.find((p) => p.id === activeId) ?? people[0] ?? null;
  const thread = (notes.data ?? []).filter((n) => n.studentId === active?.id).reverse();

  const send = async () => {
    if (!active || !draft.trim()) return;
    try {
      setSending(true);
      await mentorPortalService.sendNote({ studentId: active.id, message: draft.trim() });
      setDraft("");
      toast({ title: `Note sent to ${active.name}` });
      await queryClient.invalidateQueries({ queryKey: ["mentor", "notes"] });
    } catch (e) {
      toast({ title: "Could not send note", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5">
        {(
          [
            ["notes", "Student notes"],
            ["inbox", "Inbox"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              tab === key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
            {key === "inbox" && (inbox.data?.unreadCount ?? 0) > 0 && (
              <span className="ml-1.5 opacity-80">{inbox.data!.unreadCount}</span>
            )}
          </button>
        ))}
      </div>

      {tab === "inbox" ? (
        <div className="glass-card rounded-lg">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h3 className="font-semibold text-foreground">Notifications</h3>
            <Button
              size="sm"
              variant="ghost"
              disabled={(inbox.data?.unreadCount ?? 0) === 0}
              onClick={async () => {
                await mentorPortalService.markAllNotificationsRead();
                await queryClient.invalidateQueries({ queryKey: ["mentor", "notifications"] });
                await queryClient.invalidateQueries({ queryKey: ["notifications", "bell"] });
              }}
            >
              <CheckCheck className="mr-1 h-4 w-4" /> Mark all read
            </Button>
          </div>
          {inbox.isLoading ? (
            <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : (inbox.data?.notifications.length ?? 0) === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">No notifications yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {inbox.data!.notifications.map((n) => (
                <li key={n.id} className={`flex gap-3 px-4 py-3 ${n.read ? "" : "bg-primary/5"}`}>
                  <Bell className={`mt-0.5 h-4 w-4 shrink-0 ${n.read ? "text-muted-foreground" : "text-primary"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">{n.title}</p>
                    <p className="text-sm text-muted-foreground">{n.message}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{n.time}</p>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      className="self-start text-xs text-primary hover:underline"
                      onClick={async () => {
                        await mentorPortalService.markNotificationRead(n.id);
                        await queryClient.invalidateQueries({ queryKey: ["mentor", "notifications"] });
                        await queryClient.invalidateQueries({ queryKey: ["notifications", "bell"] });
                      }}
                    >
                      Mark read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : students.isLoading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading your students…
        </div>
      ) : people.length === 0 && !search ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Students enrolled in your courses will appear here so you can send them guidance notes.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-[280px_1fr]">
          <div className="glass-card flex max-h-[560px] flex-col rounded-lg">
            <div className="relative border-b border-border p-3">
              <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search students"
                className="pl-8"
                aria-label="Search students"
              />
            </div>
            <ul className="flex-1 overflow-y-auto">
              {people.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(p.id)}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/50 ${
                      active?.id === p.id ? "bg-muted" : ""
                    }`}
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                        {initials(p.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{p.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{p.courses.join(", ")}</p>
                    </div>
                    {p.atRisk && <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" title="Falling behind" />}
                  </button>
                </li>
              ))}
              {people.length === 0 && <li className="p-4 text-sm text-muted-foreground">No matches.</li>}
            </ul>
          </div>

          <div className="glass-card flex min-h-[420px] flex-col rounded-lg">
            {active ? (
              <>
                <div className="border-b border-border px-4 py-3">
                  <p className="font-semibold text-foreground">{active.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {active.email} · {active.courses.join(", ")}
                  </p>
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {thread.length === 0 ? (
                    <p className="py-10 text-center text-sm text-muted-foreground">
                      No notes yet. Students receive notes as notifications.
                    </p>
                  ) : (
                    thread.map((n) => (
                      <div key={n.id} className="ml-auto max-w-[85%] rounded-lg bg-primary/10 px-3 py-2">
                        <p className="whitespace-pre-line text-sm text-foreground">{n.message}</p>
                        <p className="mt-1 text-right text-[11px] text-muted-foreground">
                          {fmt(n.sentAt)} · {n.read ? "Read" : "Delivered"}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                <form
                  className="flex items-end gap-2 border-t border-border p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send();
                  }}
                >
                  <Textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Write a note to ${active.name.split(" ")[0]}…`}
                    rows={2}
                    maxLength={1000}
                    className="resize-none"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                  />
                  <Button type="submit" disabled={sending || !draft.trim()} aria-label="Send note">
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </form>
              </>
            ) : (
              <p className="m-auto text-sm text-muted-foreground">Select a student</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MentorMessages;
