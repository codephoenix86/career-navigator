import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { recruiterPortalService } from "@/services/recruiterPortal.service";
import LogoutButton from "@/components/auth/LogoutButton";
import LogoutAllButton from "@/components/auth/LogoutAllButton";
import { Loader2 } from "lucide-react";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RecruiterSettings = () => {
  const { refreshUser } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["recruiter", "profile"],
    queryFn: recruiterPortalService.getProfile,
  });

  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [companyEmail, setCompanyEmail] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setName(profile.name);
    setCompanyName(profile.companyName);
    setCompanyEmail(profile.companyEmail);
  }, [profile]);

  const dirty =
    !!profile &&
    (name.trim() !== profile.name ||
      companyName.trim() !== profile.companyName ||
      companyEmail.trim().toLowerCase() !== profile.companyEmail.toLowerCase());

  const save = async () => {
    if (!name.trim()) {
      toast({ title: "Your name can't be empty", variant: "destructive" });
      return;
    }
    if (companyEmail.trim() && !EMAIL_RE.test(companyEmail.trim())) {
      toast({ title: "Enter a valid contact email", variant: "destructive" });
      return;
    }
    try {
      setSaving(true);
      const updated = await recruiterPortalService.updateProfile({
        name: name.trim(),
        companyName: companyName.trim(),
        companyEmail: companyEmail.trim() || null,
      });
      queryClient.setQueryData(["recruiter", "profile"], updated);
      await refreshUser();
      toast({ title: "Settings saved" });
    } catch (e) {
      toast({ title: "Could not save settings", description: getApiErrorMessage(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-lg space-y-6">
      <form
        className="glass-card rounded-lg p-5 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div>
          <h3 className="font-semibold text-foreground">Company Settings</h3>
          <p className="text-xs text-muted-foreground">Shown to students on your listings and public profile.</p>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </div>
        ) : (
          <>
            <div>
              <Label htmlFor="rec-name">Your name</Label>
              <Input id="rec-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1" maxLength={100} />
            </div>
            <div>
              <Label htmlFor="rec-company">Company name</Label>
              <Input
                id="rec-company"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1"
                maxLength={120}
              />
            </div>
            <div>
              <Label htmlFor="rec-email">Contact email</Label>
              <Input
                id="rec-email"
                type="email"
                value={companyEmail}
                onChange={(e) => setCompanyEmail(e.target.value)}
                className="mt-1"
                maxLength={120}
              />
              {profile && <p className="mt-1 text-xs text-muted-foreground">Login email: {profile.email}</p>}
            </div>
            <Button type="submit" disabled={!dirty || saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </>
        )}
      </form>

      <div className="glass-card rounded-lg p-5 space-y-4">
        <h3 className="font-semibold text-foreground">Session Management</h3>
        <LogoutButton variant="outline" className="w-full" />
        <LogoutAllButton />
      </div>
    </div>
  );
};

export default RecruiterSettings;
