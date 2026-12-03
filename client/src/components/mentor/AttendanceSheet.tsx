import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { getSessionParticipants, markSessionAttendance } from "@/services/session.service";
import { Loader2, UsersRound } from "lucide-react";

interface AttendanceSheetProps {
  sessionId: string | null;
  onOpenChange: (open: boolean) => void;
}

/** Mentor marks who actually showed up to a live session (MEN-10). */
const AttendanceSheet = ({ sessionId, onOpenChange }: AttendanceSheetProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const key = ["mentor", "session-participants", sessionId];
  const { data, isLoading, isError } = useQuery({
    queryKey: key,
    queryFn: () => getSessionParticipants(sessionId!),
    enabled: !!sessionId,
  });
  const [present, setPresent] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setPresent(Object.fromEntries(data.participants.map((p) => [p.studentId, p.attended === true])));
  }, [data]);

  const count = Object.values(present).filter(Boolean).length;
  const total = data?.participants.length ?? 0;

  const save = async () => {
    if (!sessionId || !data) return;
    try {
      setSaving(true);
      const updated = await markSessionAttendance(
        sessionId,
        data.participants.map((p) => ({ studentId: p.studentId, attended: !!present[p.studentId] })),
      );
      queryClient.setQueryData(key, updated);
      void queryClient.invalidateQueries({ queryKey: ["mentor", "analytics"] });
      toast({ title: `Attendance saved — ${updated.summary.present} of ${total} present` });
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not save attendance", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={!!sessionId} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
        {isLoading ? (
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading participants…
          </div>
        ) : isError || !data ? (
          <p className="p-6 text-sm text-muted-foreground">Couldn't load participants.</p>
        ) : (
          <>
            <SheetHeader className="text-left">
              <SheetTitle className="font-display">Attendance</SheetTitle>
              <SheetDescription>
                {data.session.topic} · {data.session.date} at {data.session.time} · {data.session.registered}/{data.session.capacity} registered
              </SheetDescription>
            </SheetHeader>

            {total === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center text-sm text-muted-foreground">
                <UsersRound className="mb-2 h-8 w-8 text-muted-foreground/50" />
                No students registered for this session.
              </div>
            ) : (
              <>
                {!data.session.canMark && (
                  <p className="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                    You can mark attendance once the session has started.
                  </p>
                )}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    <span className="font-semibold text-foreground">{count}</span> of {total} present
                  </span>
                  {data.session.canMark && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setPresent(Object.fromEntries(data.participants.map((p) => [p.studentId, true])))}>
                        All present
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setPresent({})}>
                        Clear
                      </Button>
                    </div>
                  )}
                </div>
                <ul className="-mx-2 flex-1 space-y-1 overflow-y-auto">
                  {data.participants.map((p) => (
                    <li key={p.studentId}>
                      <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-muted/50">
                        <Checkbox
                          checked={!!present[p.studentId]}
                          disabled={!data.session.canMark}
                          onCheckedChange={(v) => setPresent((s) => ({ ...s, [p.studentId]: v === true }))}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{p.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{p.college ?? p.email}</span>
                        </span>
                        {p.attended == null && <span className="text-[10px] uppercase text-muted-foreground">not marked</span>}
                      </label>
                    </li>
                  ))}
                </ul>
                {data.session.canMark && (
                  <div className="flex justify-end gap-2 border-t border-border pt-3">
                    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
                      Cancel
                    </Button>
                    <Button onClick={() => void save()} disabled={saving}>
                      {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Save attendance
                    </Button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default AttendanceSheet;
