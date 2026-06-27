import AdminGuard from "@/components/AdminGuard";
import DashboardLayout from "@/components/DashboardLayout";

export default function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <AdminGuard>
      <DashboardLayout>{children}</DashboardLayout>
    </AdminGuard>
  );
}
