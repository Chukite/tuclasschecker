import AdminAutoAuth from "@/components/admin/AdminAutoAuth";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { requireAdmin } from "@/lib/admin-auth";
import { getAdminMaintenanceMode, listAdminDonorShoutouts, listAdminNotifications } from "@/lib/content-store";
import type { AdminMaintenanceMode } from "@/lib/content-types";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  try {
    await requireAdmin();
  } catch {
    return <AdminAutoAuth />;
  }

  let notifications: Awaited<ReturnType<typeof listAdminNotifications>> = [];
  let donors: Awaited<ReturnType<typeof listAdminDonorShoutouts>> = [];
  let maintenance: AdminMaintenanceMode = { enabled: false };
  let initialError = "";
  try {
    [notifications, donors, maintenance] = await Promise.all([
      listAdminNotifications(),
      listAdminDonorShoutouts(),
      getAdminMaintenanceMode(),
    ]);
  } catch {
    initialError = "Unable to load content.";
  }
  return <AdminDashboard initialDonors={donors} initialError={initialError} initialMaintenance={maintenance} initialNotifications={notifications} />;
}
