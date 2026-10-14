const DEFAULT_STATUS_PAGE_URL = "https://tuclasscheck.betteruptime.com";
const STATUS_HOSTS = new Set([
  "tuclasscheck.betteruptime.com",
  "status.tuclasscheck.chukite.me",
]);

/** Shared public configuration. Never put a credential in this URL. */
export function getStatusPageUrl() {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_STATUS_PAGE_URL || DEFAULT_STATUS_PAGE_URL);
    if (url.protocol !== "https:" || !STATUS_HOSTS.has(url.hostname)
      || url.username || url.password || url.port || url.search || url.hash
      || (url.pathname !== "/" && url.pathname !== "")) {
      return DEFAULT_STATUS_PAGE_URL;
    }
    return url.origin;
  } catch {
    return DEFAULT_STATUS_PAGE_URL;
  }
}
