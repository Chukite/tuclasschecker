import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AiConnection from "@/components/AiConnection";
import { getMcpConfig } from "@/lib/mcp/config";

export const metadata: Metadata = {
  title: "Connect to AI — TU Class Check",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function AiConnectionPage() {
  const config = getMcpConfig();
  if (!config) notFound();
  return <AiConnection resource={config.resource} />;
}
