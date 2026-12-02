import { useQuery } from "@tanstack/react-query";
import api from "@/lib/axios";
import AuthDivider from "@/components/auth/AuthDivider";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";
import type { UserRole } from "@/types/auth.types";

/**
 * "or continue with Google" — rendered only when the server has Google OAuth
 * configured, so users never hit a broken sign-in button.
 */
const AuthAlternatives = ({ role }: { role?: UserRole }) => {
  const { data } = useQuery({
    queryKey: ["auth", "providers"],
    queryFn: async () =>
      (await api.get<{ data: { password: boolean; google: boolean } }>("/auth/providers")).data.data,
    staleTime: 10 * 60_000,
  });

  if (!data?.google) return null;
  return (
    <>
      <AuthDivider />
      <GoogleAuthButton role={role} />
    </>
  );
};

export default AuthAlternatives;
