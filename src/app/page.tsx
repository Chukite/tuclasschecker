import { redirect } from "next/navigation";
import Planner from "@/components/Planner";
import { getPublicMaintenanceMode } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const maintenance = await getPublicMaintenanceMode();
  if (maintenance.enabled) redirect("/under-update");
  return <Planner />;
}
