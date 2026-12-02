import { useState } from "react";
import { Link } from "react-router-dom";
import AuthLogo from "@/components/auth/AuthLogo";
import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import AuthAlternatives from "@/components/auth/AuthAlternatives";
import SignedInNotice from "@/components/auth/SignedInNotice";
import RegisterForm from "@/components/auth/RegisterForm";
import { useAuth } from "@/contexts/AuthContext";
import type { UserRole } from "@/types/auth.types";
import { APP_DISPLAY_NAME } from "@/constants/brand";

const Register = () => {
  const { isAuthenticated, user, isLoading } = useAuth();
  const [selectedRole, setSelectedRole] = useState<UserRole>("student");
  const signedIn = !isLoading && isAuthenticated && Boolean(user);

  return (
    <div className="min-h-screen flex">
      {/* Left — Branding */}
      <AuthBrandPanel
        title={`Join ${APP_DISPLAY_NAME}`}
        description="Whether you're seeking an internship, hiring talent, or mentoring students, we've got you covered."
      />

      {/* Right — Form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <AuthLogo />

          <h1 className="font-display text-2xl font-bold text-foreground mb-1">
            {signedIn ? "You're already signed in" : "Create an account"}
          </h1>
          <p className="text-muted-foreground mb-6">
            {signedIn
              ? "Log out first to create a new account of your own."
              : "Choose your role to get started — it's free."}
          </p>

          {signedIn ? (
            <SignedInNotice purpose="register" />
          ) : (
            <>
              <RegisterForm onRoleChange={setSelectedRole} />
              <AuthAlternatives role={selectedRole} />
              <p className="text-center text-sm text-muted-foreground mt-6">
                Already have an account?{" "}
                <Link to="/login" className="text-primary font-medium hover:underline">
                  Sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Register;
