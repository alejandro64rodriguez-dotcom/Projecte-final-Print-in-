import type { ReactNode } from "react";
import { AuthGuard } from "../../features/auth/components/auth-guard";

interface ProfileLayoutProps {
  readonly children: ReactNode;
}

export default function ProfileLayout({
  children,
}: ProfileLayoutProps) {
  return (
    <AuthGuard allowedRoles={["user", "admin"]}>
      {children}
    </AuthGuard>
  );
}