import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { mentorPortalService } from "@/services/mentorPortal.service";
import { Loader2, Send } from "lucide-react";

interface SendNoteDialogProps {
  student: { id: string; name: string } | null;
  /** Pre-filled text, e.g. a nudge for an at-risk student. */
  suggestion?: string;
  onOpenChange: (open: boolean) => void;
}

const SendNoteDialog = ({ student, suggestion = "", onOpenChange }: SendNoteDialogProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (student) setMessage(suggestion);
  }, [student, suggestion]);

  const send = async () => {
    if (!student || !message.trim()) return;
    try {
      setSending(true);
      await mentorPortalService.sendNote({ studentId: student.id, message: message.trim() });
      toast({ title: `Note sent to ${student.name}` });
      await queryClient.invalidateQueries({ queryKey: ["mentor", "notes"] });
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not send note", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={!!student} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Send guidance to {student?.name}</DialogTitle>
          <DialogDescription>They'll get it as a notification.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="space-y-4"
        >
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
            maxLength={1000}
            placeholder="Write an encouraging, specific next step…"
            aria-label="Note"
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
              Cancel
            </Button>
            <Button type="submit" disabled={sending || !message.trim()}>
              {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Send note
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default SendNoteDialog;
