import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { appwriteServerFetch } from "./appwrite-server";

const ORIGINAL_ENV = { ...process.env };

describe("Appwrite server fetch caching boundary", () => {
  beforeEach(() => {
    process.env.APPWRITE_ENDPOINT = "https://example.appwrite.test/v1";
    process.env.APPWRITE_PROJECT_ID = "project";
    process.env.APPWRITE_API_KEY = "secret";
    process.env.APPWRITE_DATABASE_ID = "database";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ rows: [] }), {
      headers: { "Content-Type": "application/json" },
    })));
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.unstubAllGlobals();
  });

  it("keeps authenticated and mutation calls uncached by default", async () => {
    await appwriteServerFetch("/rows");

    expect(vi.mocked(fetch).mock.calls[0][1]).toMatchObject({ cache: "no-store" });
  });

  it("allows an explicitly tagged public read to use the shared data cache", async () => {
    await appwriteServerFetch("/rows", {
      cache: "force-cache",
      next: { revalidate: 60, tags: ["public-content"] },
    });

    expect(vi.mocked(fetch).mock.calls[0][1]).toMatchObject({
      cache: "force-cache",
      next: { revalidate: 60, tags: ["public-content"] },
    });
  });
});
