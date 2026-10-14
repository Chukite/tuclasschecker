import "server-only";
import { readLimitedText, RequestSecurityError } from "./request-security";

export type VerifiedUser = { $id: string; email: string; emailVerification: true };

export async function requireVerifiedUser(jwt: string): Promise<VerifiedUser> {
  const endpoint = process.env.APPWRITE_ENDPOINT;
  const project = process.env.APPWRITE_PROJECT_ID;
  if (!jwt || jwt.length > 8_192 || /[\r\n]/.test(jwt)) throw new RequestSecurityError(401);
  if (!endpoint || !project) throw new RequestSecurityError(503);
  let response: Response;
  try {
    response = await fetch(`${endpoint.replace(/\/$/, "")}/account`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
      headers: { "X-Appwrite-Project": project, "X-Appwrite-JWT": jwt },
    });
  } catch { throw new RequestSecurityError(503); }
  if (response.status === 401 || response.status === 403) throw new RequestSecurityError(401);
  if (!response.ok) throw new RequestSecurityError(503);
  let user;
  try { user = JSON.parse(await readLimitedText(response.body, 131_072)); }
  catch { throw new RequestSecurityError(503); }
  if (typeof user?.$id !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(user.$id)
    || typeof user.email !== "string" || user.emailVerification !== true || user.status === false) {
    throw new RequestSecurityError(403);
  }
  return user;
}
