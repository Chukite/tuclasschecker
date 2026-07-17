import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, proxy } from "./proxy";

describe("security proxy", () => {
  it.each(["/verify-email", "/reset-password"])(
    "moves %s query credentials to a fragment before rendering",
    (path) => {
      const response = proxy(new NextRequest(
        `https://tucc.test${path}?userId=user-123&secret=0123456789abcdef0123456789abcdef&tracking=drop-me`,
      ));
      const location = response.headers.get("Location");

      expect(response.status).toBe(303);
      expect(location).toBe(
        `https://tucc.test${path}#userId=user-123&secret=0123456789abcdef0123456789abcdef`,
      );
      expect(response.headers.get("Cache-Control")).toContain("no-store");
      expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
      expect(response.headers.get("X-Robots-Tag")).toContain("noindex");
    },
  );

  it("sets a nonce-based CSP on rendered pages", () => {
    const response = proxy(new NextRequest("https://tucc.test/"));
    const policy = response.headers.get("Content-Security-Policy");

    expect(policy).toContain("default-src 'self'");
    expect(policy).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
  });

  it("does not permit arbitrary script hosts", () => {
    expect(contentSecurityPolicy("known-nonce")).not.toContain("script-src 'self' 'unsafe-inline'");
  });
});
