import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { applicationService } from "@/services/applicationService";
import type { InterviewDetails } from "@/services/studentProfile.service";
import { Loader2 } from "lucide-react";

interface ScheduleInterviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: string;
  candidateName: string;
  existing?: InterviewDetails | null;
  onScheduled: (interview: InterviewDetails) => void;
}

const DURATIONS = [15, 30, 45, 60, 90];
const MEETING_TYPES: { value: InterviewDetails["meetingType"]; label: string }[] = [
  { value: "google_meet", label: "Google Meet" },
  { value: "zoom", label: "Zoom" },
  { value: "teams", label: "Microsoft Teams" },
  { value: "phone", label: "Phone call" },
  { value: "in_person", label: "In person" },
];

const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

const ScheduleInterviewDialog = ({
  open,
  onOpenChange,
  applicationId,
  candidateName,
  existing,
  onScheduled,
}: ScheduleInterviewDialogProps) => {
  const { toast } = useToast();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("11:00");
  const [duration, setDuration] = useState("30");
  const [meetingType, setMeetingType] = useState<InterviewDetails["meetingType"]>("google_meet");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      const d = new Date(existing.scheduledAt);
      setDate(localDate(d));
      setTime(localTime(d));
      setDuration(String(existing.durationMinutes));
      setMeetingType(existing.meetingType);
      setMeetingUrl(existing.meetingUrl ?? "");
      setLocation(existing.location ?? "");
      setNotes(existing.notesToCandidate ?? "");
    } else {
      setDate(localDate(new Date(Date.now() + 86_400_000)));
      setTime("11:00");
      setDuration("30");
      setMeetingType("google_meet");
      setMeetingUrl("");
      setLocation("");
      setNotes("");
    }
  }, [open, existing]);

  const isVideo = meetingType === "google_meet" || meetingType === "zoom" || meetingType === "teams";

  const submit = async () => {
    const when = new Date(`${date}T${time}`);
    if (!date || !time || Number.isNaN(when.getTime())) {
      toast({ title: "Pick a date and time", variant: "destructive" });
      return;
    }
    if (when.getTime() <= Date.now()) {
      toast({ title: "Interview time must be in the future", variant: "destructive" });
      return;
    }
    if (isVideo && !/^https?:\/\/\S+$/i.test(meetingUrl.trim())) {
      toast({ title: "Add a valid meeting link (https://…)", variant: "destructive" });
      return;
    }
    if (meetingType === "in_person" && !location.trim()) {
      toast({ title: "Add the interview address", variant: "destructive" });
      return;
    }
    try {
      setSaving(true);
      const r = await applicationService.scheduleInterview(applicationId, {
        scheduledAt: when.toISOString(),
        durationMinutes: Number(duration),
        meetingType,
        meetingUrl: isVideo ? meetingUrl.trim() : null,
        location: isVideo ? null : location.trim() || null,
        notesToCandidate: notes.trim() || null,
      });
      toast({
        title: existing ? "Interview rescheduled" : "Interview scheduled",
        description: `${candidateName} has been notified.`,
      });
      onScheduled(r.interview);
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not schedule interview", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">{existing ? "Reschedule interview" : "Schedule interview"}</DialogTitle>
          <DialogDescription>
            {candidateName} will get a notification with these details.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="iv-date">Date</Label>
              <Input
                id="iv-date"
                type="date"
                className="mt-1"
                min={localDate(new Date())}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="iv-time">Time</Label>
              <Input id="iv-time" type="time" className="mt-1" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div>
              <Label>Duration</Label>
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DURATIONS.map((d) => (
                    <SelectItem key={d} value={String(d)}>
                      {d} min
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Format</Label>
              <Select value={meetingType} onValueChange={(v) => setMeetingType(v as InterviewDetails["meetingType"])}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MEETING_TYPES.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {isVideo ? (
            <div>
              <Label htmlFor="iv-url">Meeting link</Label>
              <Input
                id="iv-url"
                type="url"
                className="mt-1"
                placeholder="https://meet.google.com/abc-defg-hij"
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
              />
            </div>
          ) : (
            <div>
              <Label htmlFor="iv-loc">{meetingType === "phone" ? "Phone number (optional)" : "Address"}</Label>
              <Input
                id="iv-loc"
                className="mt-1"
                placeholder={meetingType === "phone" ? "We'll call you on your profile number" : "Office address"}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          )}

          <div>
            <Label htmlFor="iv-notes">Instructions (optional)</Label>
            <Textarea
              id="iv-notes"
              className="mt-1"
              rows={3}
              maxLength={1000}
              placeholder="What to prepare, who they'll meet…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {existing ? "Reschedule" : "Schedule & notify"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ScheduleInterviewDialog;
