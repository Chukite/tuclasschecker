// Realtime schedule sync is off unless NEXT_PUBLIC_REALTIME_SYNC_ENABLED is
// "true" when the app is built. In production its device leases and capacity
// slots are Appwrite rows: every 20-second heartbeat from every open tab
// rewrote several of them, which used up the Free plan's monthly write quota.
// While it is off, plans still sync when loaded and after every save.
export function isRealtimeSyncEnabled() {
  return process.env.NEXT_PUBLIC_REALTIME_SYNC_ENABLED === "true";
}
