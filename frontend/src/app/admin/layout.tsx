import type { ReactNode } from "react";
import { AuthGuard } from "../../features/auth/components/auth-guard";

interface AdminLayoutProps {
  readonly children: ReactNode;
}

export default function AdminLayout({
  children,
}: AdminLayoutProps) {
  return (
    <AuthGuard allowedRoles={["admin"]}>
      {children}
    </AuthGuard>
  );
}