import { Link } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import AuthLogo from "@/components/auth/AuthLogo";
import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import AuthAlternatives from "@/components/auth/AuthAlternatives";
import SignedInNotice from "@/components/auth/SignedInNotice";
import LoginForm from "@/components/auth/LoginForm";
import { useAuth } from "@/contexts/AuthContext";

const Login = () => {
  const { isAuthenticated, user, isLoading } = useAuth();
  const signedIn = !isLoading && isAuthenticated && Boolean(user);

  return (
    <div className="min-h-screen flex">
      {/* Left — Form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <AuthLogo />

          <h1 className="font-display text-2xl font-bold text-foreground mb-1">
            {signedIn ? "Already signed in" : "Welcome back"}
          </h1>
          <p className="text-muted-foreground mb-6">
            {signedIn ? "Continue, or log out to use a different account." : "Sign in to your account"}
          </p>

          {signedIn ? (
            <SignedInNotice purpose="login" />
          ) : (
            <>
              <LoginForm />
              <AuthAlternatives />

              {/* Clear path for first-time visitors */}
              <div className="mt-8">
                <div className="relative mb-4 text-center">
                  <span className="absolute inset-x-0 top-1/2 h-px bg-border" aria-hidden />
                  <span className="relative bg-background px-3 text-sm text-muted-foreground">
                    New to Career Navigator?
                  </span>
                </div>
                <Button asChild variant="outline" className="w-full">
                  <Link to="/register">
                    <UserPlus className="mr-2 h-4 w-4" />
                    Create your account
                  </Link>
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right — Branding */}
      <AuthBrandPanel
        title="Start Your Career Journey"
        description="Internship matching, skill assessments, and real-time application tracking."
      />
    </div>
  );
};

export default Login;
