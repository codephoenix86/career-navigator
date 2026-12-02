import { useNavigate } from "react-router-dom";
import { LogOut, Settings, UserRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

const LINKS: Record<string, { profile?: string; settings: string }> = {
  student: { profile: "/student/profile", settings: "/student/settings" },
  recruiter: { settings: "/recruiter/settings" },
  mentor: { settings: "/mentor/settings" },
};

/** Signed-in user's avatar menu in the dashboard header: who you are + log out. */
const AccountMenu = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  if (!user) return null;

  const links = LINKS[user.role] ?? LINKS.student!;

  const signOut = async () => {
    await logout();
    toast({ title: "Logged out", description: "See you soon!" });
    navigate("/login", { replace: true });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-label={`Account menu for ${user.name}`}
      >
        <Avatar className="h-8 w-8">
          <AvatarImage src={user.avatar ?? undefined} alt={user.name} />
          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
            {user.name.trim().slice(0, 1).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-medium text-foreground">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          <p className="mt-1 text-xs capitalize text-muted-foreground">{user.role} account</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {links.profile && (
          <DropdownMenuItem onSelect={() => navigate(links.profile!)}>
            <UserRound className="mr-2 h-4 w-4" /> Profile
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => navigate(links.settings)}>
          <Settings className="mr-2 h-4 w-4" /> Settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()} className="text-destructive focus:text-destructive">
          <LogOut className="mr-2 h-4 w-4" /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default AccountMenu;
