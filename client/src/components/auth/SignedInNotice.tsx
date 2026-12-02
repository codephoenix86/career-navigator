import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, LogOut } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

const HOME: Record<string, string> = { student: "/student", mentor: "/mentor", recruiter: "/recruiter" };

/**
 * Shown on the login / sign-up pages when someone is already signed in, so they
 * can switch accounts instead of being silently redirected.
 */
const SignedInNotice = ({ purpose }: { purpose: "login" | "register" }) => {
  const { user, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const signOut = async () => {
    setBusy(true);
    try {
      await logout();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4">
        <Avatar className="h-11 w-11">
          <AvatarImage src={user.avatar ?? undefined} alt={user.name} />
          <AvatarFallback className="bg-primary/10 font-semibold text-primary">
            {user.name.trim().slice(0, 1).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">You're signed in as</p>
          <p className="truncate font-medium text-foreground">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {user.email} · <span className="capitalize">{user.role}</span>
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button asChild className="flex-1">
          <Link to={HOME[user.role] ?? "/student"}>Continue as {user.name.split(" ")[0]}</Link>
        </Button>
        <Button variant="outline" className="flex-1" onClick={() => void signOut()} disabled={busy}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}
          {purpose === "register" ? "Log out to create an account" : "Log out to switch account"}
        </Button>
      </div>
    </div>
  );
};

export default SignedInNotice;
