import AdminAutoAuth from "@/components/admin/AdminAutoAuth";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { requireAdmin } from "@/lib/admin-auth";
import { listAdminDonorShoutouts, listAdminNotifications } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  try {
    await requireAdmin();
  } catch {
    return <AdminAutoAuth />;
  }

  let notifications: Awaited<ReturnType<typeof listAdminNotifications>> = [];
  let donors: Awaited<ReturnType<typeof listAdminDonorShoutouts>> = [];
  let initialError = "";
  try {
    [notifications, donors] = await Promise.all([
      listAdminNotifications(),
      listAdminDonorShoutouts(),
    ]);
  } catch {
    initialError = "Unable to load content.";
  }
  return <AdminDashboard initialDonors={donors} initialError={initialError} initialNotifications={notifications} />;
}
