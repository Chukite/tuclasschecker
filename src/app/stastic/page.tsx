import type { Metadata } from "next";
import AdminAutoAuth from "@/components/admin/AdminAutoAuth";
import StatisticsDashboard from "@/components/admin/StatisticsDashboard";
import { getPublicAnalyticsConfig } from "@/lib/cloudflare-analytics-config";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Website statistics | TU Class Check",
  description: "Private Cloudflare traffic, performance, cache, and origin statistics.",
  robots: {
    index: false,
    follow: false,
    noarchive: true,
    nosnippet: true,
  },
};

export default async function StatisticsPage() {
  try {
    await requireAdmin();
  } catch {
    return <AdminAutoAuth destination="/stastic" />;
  }

  const config = getPublicAnalyticsConfig();
  return (
    <StatisticsDashboard
      defaultHostname={config.defaultHostname}
      hostnames={config.hostnames}
    />
  );
}
