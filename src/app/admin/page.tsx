import { notFound } from "next/navigation";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  try {
    await requireAdmin();
  } catch {
    notFound();
  }
  return <AdminDashboard />;
}
