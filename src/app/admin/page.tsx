import AdminAutoAuth from "@/components/admin/AdminAutoAuth";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  let authorized = false;
  try {
    await requireAdmin();
    authorized = true;
  } catch {
    authorized = false;
  }
  return authorized ? <AdminDashboard /> : <AdminAutoAuth />;
}
