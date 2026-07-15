import type { Metadata } from "next";
import ScheduleImportPage from "@/components/ScheduleImportPage";

export const metadata: Metadata = {
  title: "Review shared plan — TU Class Check",
  description: "Safely preview and import a TU Class Check study plan.",
};

export default function ImportPage() {
  return <ScheduleImportPage />;
}
