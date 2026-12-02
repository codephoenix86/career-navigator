import { Link } from "react-router-dom";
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
              <p className="text-center text-sm text-muted-foreground mt-6">
                Don't have an account?{" "}
                <Link to="/register" className="text-primary font-medium hover:underline">
                  Sign up
                </Link>
              </p>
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
