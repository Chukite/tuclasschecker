import "server-only";

export class RequestSecurityError extends Error {
  constructor(public readonly status: number) {
    super("Invalid request.");
    this.name = "RequestSecurityError";
  }
}

export function requireSameOrigin(request: Request) {
  const site = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (site && site !== "same-origin" && site !== "none") throw new RequestSecurityError(403);
  const origin = request.headers.get("origin");
  if (!origin) return;
  const allowed = new Set([new URL(request.url).origin]);
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    try { allowed.add(new URL(process.env.NEXT_PUBLIC_SITE_URL).origin); } catch { /* Fail closed. */ }
  }
  if (!allowed.has(origin)) throw new RequestSecurityError(403);
}

/** Abort as soon as the byte budget is exceeded, even for chunked bodies. */
export async function readLimitedText(body: ReadableStream<Uint8Array> | null, maxBytes: number) {
  if (!body) return "";
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => undefined);
  }, 10_000);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (timedOut) throw new RequestSecurityError(408);
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        throw new RequestSecurityError(413);
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    clearTimeout(timeout);
    reader.releaseLock();
  }
}

export async function readRequestJson(request: Request, maxBytes: number): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    throw new RequestSecurityError(415);
  }
  const rawLength = request.headers.get("content-length");
  if (rawLength !== null && (!/^\d+$/.test(rawLength) || Number(rawLength) > maxBytes)) {
    throw new RequestSecurityError(413);
  }
  try {
    return JSON.parse(await readLimitedText(request.body, maxBytes));
  } catch (error) {
    if (error instanceof RequestSecurityError) throw error;
    throw new RequestSecurityError(400);
  }
}

export function readBearerToken(request: Request, bodyToken?: unknown) {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : bodyToken;
  if (typeof token !== "string" || !token || token.length > 8_192 || /[\r\n]/.test(token)) {
    throw new RequestSecurityError(401);
  }
  return token;
}
