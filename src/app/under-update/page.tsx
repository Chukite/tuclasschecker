import type { Metadata } from "next";
import { redirect } from "next/navigation";
import UnderUpdatePage from "@/components/UnderUpdatePage";
import { getPublicMaintenanceMode } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "กำลังปรับปรุง — TU Class Check",
  description: "TU Class Check is temporarily unavailable while the service is being updated.",
  robots: { index: false, follow: false },
};

export default async function MaintenancePage() {
  const maintenance = await getPublicMaintenanceMode();
  if (!maintenance.enabled) redirect("/");
  return <UnderUpdatePage message={maintenance.message} />;
}
