import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, Mail, Lock, Loader2, Eye, EyeOff, Check, Circle } from "lucide-react";
import RoleSelector from "./RoleSelector";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { AxiosError } from "axios";
import type { UserRole } from "@/types/auth.types";
import { APP_DISPLAY_NAME } from "@/constants/brand";

interface RegisterFormProps {
  onRoleChange?: (role: UserRole) => void;
}
const RegisterForm = ({ onRoleChange }: RegisterFormProps) => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const { toast } = useToast();

  const [role, setRole] = useState<UserRole>("student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Mirrors the server rules so users see what is missing before submitting.
  const passwordRules = [
    { label: "At least 8 characters", ok: password.length >= 8 },
    { label: "One uppercase letter", ok: /[A-Z]/.test(password) },
    { label: "One lowercase letter", ok: /[a-z]/.test(password) },
    { label: "One number", ok: /\d/.test(password) },
  ];
  const passwordValid = passwordRules.every((r) => r.ok);

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
    onRoleChange?.(newRole);
  };

  const getRoleRedirect = (r: UserRole): string => {
    switch (r) {
      case "student":
        return "/student";
      case "mentor":
        return "/mentor";
      case "recruiter":
        return "/recruiter";
    }
  };

  const getRoleLabel = (r: UserRole): string => {
    const labels: Record<UserRole, string> = {
      student: "Student",
      recruiter: "Recruiter",
      mentor: "Mentor",
    };
    return labels[r];
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordValid) return;
    setIsLoading(true);

    try {
      await register({ name: name.trim(), email: email.trim().toLowerCase(), password, role });

      toast({
        title: "Account Created! 🎉",
        description: `Welcome to ${APP_DISPLAY_NAME}, ${name}!`,
      });

      navigate(getRoleRedirect(role), { replace: true });
    } catch (error) {
      const axiosError = error as AxiosError<{
        message: string;
        errors?: Record<string, string[]>;
      }>;

      const serverErrors = axiosError.response?.data?.errors;

      if (serverErrors) {
        // Show validation errors
        const errorMessages = Object.values(serverErrors).flat().join(" ");

        toast({
          title: "Please check your details",
          description: errorMessages,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Registration Failed",
          description:
            axiosError.response?.data?.message || "Something went wrong",
          variant: "destructive",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Role Selector */}
      <RoleSelector selected={role} onChange={handleRoleChange} />

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Name */}
        <div>
          <Label htmlFor="name">Full Name</Label>
          <div className="relative mt-1">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="name"
              placeholder="John Doe"
              className="pl-10"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>
        </div>

        {/* Email */}
        <div>
          <Label htmlFor="email">Email</Label>
          <div className="relative mt-1">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              placeholder="you@email.com"
              className="pl-10"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>
        </div>

        {/* Password */}
        <div>
          <Label htmlFor="password">Password</Label>
          <div className="relative mt-1">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              aria-describedby="password-rules"
              placeholder="••••••••"
              className="pl-10 pr-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
              required
              minLength={8}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <ul id="password-rules" className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
            {passwordRules.map((rule) => (
              <li
                key={rule.label}
                className={`flex items-center gap-1.5 text-xs ${rule.ok ? "text-accent" : "text-muted-foreground"}`}
              >
                {rule.ok ? <Check className="h-3.5 w-3.5" /> : <Circle className="h-3 w-3" />}
                {rule.label}
              </li>
            ))}
          </ul>
        </div>

        <Button
          type="submit"
          className="w-full gradient-primary text-primary-foreground border-0"
          disabled={isLoading || !passwordValid}
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Creating Account...
            </>
          ) : (
            `Create ${getRoleLabel(role)} Account`
          )}
        </Button>
      </form>
    </>
  );
};

export default RegisterForm;
