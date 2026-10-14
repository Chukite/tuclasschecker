import "server-only";

import { cookies, headers } from "next/headers";
import { requireVerifiedUser } from "./user-auth";
import { enforceRequestRateLimit } from "./api-rate-limit";

export const ADMIN_SESSION_COOKIE = process.env.NODE_ENV === "production"
  ? "__Host-tu-class-check-admin-session"
  : "tu-class-check-admin-session";

export type VerifiedAdminUser = {
  $id: string;
  email: string;
  emailVerification: boolean;
};

export class AdminAuthorizationError extends Error {
  constructor() {
    super("Not found");
    this.name = "AdminAuthorizationError";
  }
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function authorizeAdminUser(user: VerifiedAdminUser): VerifiedAdminUser {
  const expectedEmail = process.env.ADMIN_EMAIL;
  const expectedUserId = process.env.ADMIN_USER_ID?.trim();
  if (!expectedEmail || normalizeEmail(user.email) !== normalizeEmail(expectedEmail)) {
    throw new AdminAuthorizationError();
  }
  if (user.emailVerification !== true) throw new AdminAuthorizationError();
  if (expectedUserId && user.$id !== expectedUserId) throw new AdminAuthorizationError();
  return user;
}

export async function getAppwriteUserForJwt(jwt: string): Promise<VerifiedAdminUser> {
  try {
    return await requireVerifiedUser(jwt);
  } catch {
    throw new AdminAuthorizationError();
  }
}

export async function requireAdmin() {
  const cookieStore = await cookies();
  const jwt = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!jwt) throw new AdminAuthorizationError();
  try {
    await enforceRequestRateLimit(new Request("https://admin-request.invalid", { headers: await headers() }), "admin-auth", 60, 1_000);
  } catch { throw new AdminAuthorizationError(); }
  return authorizeAdminUser(await getAppwriteUserForJwt(jwt));
}
