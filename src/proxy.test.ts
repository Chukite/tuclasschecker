import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import { config, contentSecurityPolicy, proxy } from "./proxy";

describe("security proxy", () => {
  it("limits the public development ingress to MCP and its discovery document", () => {
    const host = "tuclasscheck-mcp-dev.vercel.app";
    for (const path of ["/", "/connect/ai", "/api/mcp/consent", "/api/courses", "/api/schedule", "/_next/static/chunk.js", "/icon.png"]) {
      const url = `https://${host}${path}`;
      expect(unstable_doesMiddlewareMatch({ config, url, headers: { host } })).toBe(true);
      expect(proxy(new NextRequest(url)).status).toBe(404);
    }
    for (const path of ["/api/mcp", "/api/mcp/edit", "/.well-known/oauth-protected-resource/api/mcp", "/.well-known/oauth-protected-resource/api/mcp/edit"]) {
      const url = `https://${host}${path}`;
      expect(unstable_doesMiddlewareMatch({ config, url, headers: { host } })).toBe(true);
      expect(proxy(new NextRequest(url)).headers.get("x-middleware-next")).toBe("1");
    }
    expect(unstable_doesMiddlewareMatch({ config, url: "https://tucc.test/api/courses", headers: { host: "tucc.test" } })).toBe(false);
  });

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

  it("prevents Google OAuth callback results from being cached or indexed", () => {
    const response = proxy(new NextRequest(
      "https://tucc.test/?oauth=google-link-failure&error=provider-detail",
    ));

    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(response.headers.get("X-Robots-Tag")).toContain("noindex");
  });

  it("normalizes Appwrite OAuth errors before rendering the application", () => {
    const upstreamError = encodeURIComponent(JSON.stringify({
      code: 409,
      message: "private Appwrite detail",
      type: "user_already_exists",
    }));
    const response = proxy(new NextRequest(
      `https://tucc.test/auth/oauth/callback?oauth=google-link-failure&error=${upstreamError}&admin=login`,
    ));

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe(
      "https://tucc.test/?admin=login&oauth=google-link-failure&oauth_error=account-conflict",
    );
    expect(response.headers.get("Location")).not.toContain("private");
    expect(response.headers.get("Cache-Control")).toContain("no-store");
  });

  it("sends a successful admin OAuth callback directly to the admin page", () => {
    const response = proxy(new NextRequest(
      "https://tucc.test/auth/oauth/callback?oauth=google-login-success&admin=login",
    ));

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("https://tucc.test/admin");
  });

  it("does not permit arbitrary script hosts", () => {
    expect(contentSecurityPolicy("known-nonce")).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  it("permits Google Identity frames and requests without allowing arbitrary frames", () => {
    const policy = contentSecurityPolicy("known-nonce");
    expect(policy).toContain("frame-src https://accounts.google.com/gsi/;");
    expect(policy).toContain("style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style");
    expect(policy).toContain("https://accounts.google.com/gsi/");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain("frame-src *");
  });

  it("allows the configured same-site Appwrite API and Realtime endpoints", () => {
    const previousEndpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
    process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT = "https://appwrite.chukite.me/v1";

    try {
      expect(contentSecurityPolicy("known-nonce")).toContain(
        "connect-src 'self' https://appwrite.chukite.me wss://appwrite.chukite.me",
      );
    } finally {
      if (previousEndpoint === undefined) {
        delete process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
      } else {
        process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT = previousEndpoint;
      }
    }
  });
});
