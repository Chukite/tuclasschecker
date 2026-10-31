import type { Metadata } from "next";
import UpdatePage from "@/components/UpdatePage";
import { updates } from "@/data/updates";
import { createUpdateDemoData } from "@/lib/update-demo-data";

const pageTitle = "What's new in TU Class Check";
const pageDescription = "Explore study planning, curriculum progress, and shareable plans in TU Class Check.";

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: "/update" },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: "/update",
    type: "website",
    locale: "th_TH",
    images: [{ url: "/og-image.jpg", width: 1216, height: 633, alt: "TU Class Check study planner" }],
  },
};

export default function UpdateRoute() {
  return <UpdatePage demo={createUpdateDemoData()} update={updates[0]} />;
}
