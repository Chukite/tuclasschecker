import type { Metadata } from "next";
import StudyReportPage from "@/components/StudyReportPage";
import { getPublicMaintenanceMode } from "@/lib/content-store";
import { getMcpConfig } from "@/lib/mcp/config";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Study progress report — TU Class Check",
  description: "View degree-credit and graduation-requirement progress from your TU Class Check plan.",
};

export default async function StudyReportRoute() {
  const maintenance = await getPublicMaintenanceMode();
  if (maintenance.enabled) redirect("/under-update");
  return <StudyReportPage aiConnectionEnabled={getMcpConfig() !== null} />;
}
