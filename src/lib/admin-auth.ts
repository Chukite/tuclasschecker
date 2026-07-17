import "server-only";

import { cookies } from "next/headers";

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
  const endpoint = process.env.APPWRITE_ENDPOINT;
  const projectId = process.env.APPWRITE_PROJECT_ID;
  if (!endpoint || !projectId || !jwt || jwt.length > 8_192) throw new AdminAuthorizationError();
  let response: Response;
  try {
    response = await fetch(`${endpoint.replace(/\/$/, "")}/account`, {
      cache: "no-store",
      headers: {
        "X-Appwrite-Project": projectId,
        "X-Appwrite-JWT": jwt,
      },
    });
  } catch {
    throw new AdminAuthorizationError();
  }
  if (!response.ok) throw new AdminAuthorizationError();
  const value = await response.json() as Partial<VerifiedAdminUser>;
  if (typeof value.$id !== "string" || typeof value.email !== "string" || typeof value.emailVerification !== "boolean") {
    throw new AdminAuthorizationError();
  }
  return value as VerifiedAdminUser;
}

export async function requireAdmin() {
  const cookieStore = await cookies();
  const jwt = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!jwt) throw new AdminAuthorizationError();
  return authorizeAdminUser(await getAppwriteUserForJwt(jwt));
}
