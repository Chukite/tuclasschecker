import "server-only";

const DEFAULT_PRODUCTION_HOSTNAME = "tuclasscheck.chukite.me";

function normalizeHostname(value: string): string | null {
  const hostname = value.trim().toLowerCase().replace(/\.$/, "");
  if (
    !hostname
    || hostname.length > 253
    || hostname.split(".").some((label) => (
      !label
      || label.length > 63
      || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)
    ))
  ) {
    return null;
  }
  return hostname;
}

function parseHostnames(value: string | undefined) {
  const candidates = (value || DEFAULT_PRODUCTION_HOSTNAME).split(",");
  return [...new Set(candidates.map(normalizeHostname).filter((item): item is string => Boolean(item)))];
}

function parseCloudflareId(value: string | undefined) {
  const normalized = value?.trim().toLowerCase() || "";
  return /^[a-f0-9]{32}$/.test(normalized) ? normalized : "";
}

function parseCacheTtl(value: string | undefined) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(300, Math.max(30, Math.floor(parsed))) : 60;
}

export type CloudflareAnalyticsConfig = {
  enabled: boolean;
  token: string;
  rumToken: string;
  zoneId: string;
  accountId: string;
  hostnames: string[];
  siteTag: string;
  siteHostname: string;
  cacheTtlSeconds: number;
};

export function getCloudflareAnalyticsConfig(): CloudflareAnalyticsConfig {
  const hostnames = parseHostnames(process.env.CLOUDFLARE_ANALYTICS_HOSTNAMES);
  const siteHostname = normalizeHostname(process.env.CLOUDFLARE_WEB_ANALYTICS_HOSTNAME || "") || "";
  const siteTagValue = process.env.CLOUDFLARE_WEB_ANALYTICS_SITE_TAG?.trim().toLowerCase() || "";
  const token = process.env.CLOUDFLARE_ANALYTICS_API_TOKEN?.trim() || "";

  return {
    enabled: process.env.CLOUDFLARE_ANALYTICS_ENABLED?.trim().toLowerCase() === "true",
    token,
    rumToken: process.env.CLOUDFLARE_WEB_ANALYTICS_API_TOKEN?.trim() || token,
    zoneId: parseCloudflareId(process.env.CLOUDFLARE_ZONE_ID),
    accountId: parseCloudflareId(process.env.CLOUDFLARE_ACCOUNT_ID),
    hostnames,
    siteTag: /^[a-f0-9]{32}$/.test(siteTagValue) ? siteTagValue : "",
    siteHostname,
    cacheTtlSeconds: parseCacheTtl(process.env.CLOUDFLARE_ANALYTICS_CACHE_TTL_SECONDS),
  };
}

export function getPublicAnalyticsConfig() {
  const hostnames = parseHostnames(process.env.CLOUDFLARE_ANALYTICS_HOSTNAMES);
  return {
    hostnames,
    defaultHostname: hostnames[0] || DEFAULT_PRODUCTION_HOSTNAME,
  };
}

export function isValidConfiguredHostname(hostname: string, allowlist: string[]) {
  return Boolean(normalizeHostname(hostname) && allowlist.includes(hostname));
}

export function normalizeAnalyticsHostname(value: string) {
  return normalizeHostname(value);
}
