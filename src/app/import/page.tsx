import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ScheduleImportPage from "@/components/ScheduleImportPage";
import { getPublicMaintenanceMode } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Review shared plan — TU Class Check",
  description: "Safely preview and import a TU Class Check study plan.",
};

export default async function ImportPage() {
  const maintenance = await getPublicMaintenanceMode();
  if (maintenance.enabled) redirect("/under-update");
  return <ScheduleImportPage />;
}
