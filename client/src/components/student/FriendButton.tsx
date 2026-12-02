import { useEffect, useState } from "react";
import type { AxiosError } from "axios";
import { ChevronDown, Clock, Loader2, UserCheck, UserMinus, UserPlus, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { connectionService, type FriendStatus } from "@/services/connection.service";
import { useToast } from "@/components/ui/use-toast";

interface FriendButtonProps {
  targetUserId: string;
  targetName?: string;
  initialStatus: FriendStatus;
  connectionId?: string;
  onStatusChange?: (newStatus: FriendStatus, connectionId?: string) => void;
}

const errorMessage = (err: unknown, fallback: string) =>
  (err as AxiosError<{ message?: string }>)?.response?.data?.message ?? fallback;

const FriendButton = ({
  targetUserId,
  targetName,
  initialStatus,
  connectionId: initialConnectionId,
  onStatusChange,
}: FriendButtonProps) => {
  const { toast } = useToast();
  const [status, setStatus] = useState<FriendStatus>(initialStatus);
  const [connId, setConnId] = useState<string | undefined>(initialConnectionId);
  const [loading, setLoading] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Statuses often arrive after the card renders — stay in sync with the parent.
  useEffect(() => {
    setStatus(initialStatus);
    setConnId(initialConnectionId);
  }, [initialStatus, initialConnectionId]);

  const run = async (
    action: () => Promise<unknown>,
    next: FriendStatus,
    success: string,
    failure: string,
  ) => {
    setLoading(true);
    try {
      await action();
      setStatus(next);
      if (next === "none") setConnId(undefined);
      onStatusChange?.(next, next === "none" ? undefined : connId);
      toast({ title: success });
    } catch (err) {
      toast({ title: failure, description: errorMessage(err, "Please try again."), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const who = targetName ?? "this student";

  if (loading) {
    return (
      <Button size="sm" variant="outline" disabled aria-busy>
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      </Button>
    );
  }

  switch (status) {
    case "none":
      return (
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void run(
              () => connectionService.sendFriendRequest(targetUserId),
              "pending_sent",
              `Friend request sent to ${who}`,
              "Couldn't send request",
            )
          }
        >
          <UserPlus className="mr-1.5 h-3.5 w-3.5" />
          Add friend
        </Button>
      );

    case "pending_sent":
      return (
        <Button
          size="sm"
          variant="secondary"
          title="Click to cancel your request"
          onClick={() =>
            void run(
              () => connectionService.cancelFriendRequest(targetUserId),
              "none",
              "Request cancelled",
              "Couldn't cancel request",
            )
          }
        >
          <Clock className="mr-1.5 h-3.5 w-3.5" />
          Requested · Cancel
        </Button>
      );

    case "pending_received":
      return (
        <div className="flex gap-1.5">
          <Button
            size="sm"
            disabled={!connId}
            onClick={() =>
              connId &&
              void run(
                () => connectionService.respondFriendRequest(connId, "accept"),
                "accepted",
                `You and ${who} are now friends`,
                "Couldn't accept request",
              )
            }
          >
            <UserCheck className="mr-1.5 h-3.5 w-3.5" />
            Accept
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!connId}
            aria-label={`Decline request from ${who}`}
            onClick={() =>
              connId &&
              void run(
                () => connectionService.respondFriendRequest(connId, "reject"),
                "none",
                "Request declined",
                "Couldn't decline request",
              )
            }
          >
            <UserX className="h-3.5 w-3.5" />
          </Button>
        </div>
      );

    case "accepted":
      return (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="secondary">
                <UserCheck className="mr-1.5 h-3.5 w-3.5 text-accent" />
                Friends
                <ChevronDown className="ml-1 h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setConfirmRemove(true)}>
                <UserMinus className="mr-2 h-4 w-4" />
                Remove friend
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove {who} from your friends?</AlertDialogTitle>
                <AlertDialogDescription>You can send a new friend request later.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep friend</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() =>
                    void run(
                      () => connectionService.removeFriend(targetUserId),
                      "none",
                      "Friend removed",
                      "Couldn't remove friend",
                    )
                  }
                >
                  Remove
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      );

    default:
      return null;
  }
};

export default FriendButton;
