import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const maintenance = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/content-store", () => ({ getPublicMaintenanceMode: maintenance.get }));

import { GET } from "./route";

const ORIGINAL_ENV = { ...process.env };

function appwriteResponse() {
  return new Response(JSON.stringify({
    rows: [{
      $id: "course-1",
      academic_year: 2569,
      semester: 1,
      campus_id: 3,
      campus_name: "ศูนย์ลำปาง",
      course_code: "CS101",
      class_name_th: "วิทยาการคอมพิวเตอร์เบื้องต้น",
      class_name_en: "Introduction to Computer Science",
      section: "100001",
      credits: "3",
      level_name: "ปริญญาตรี โครงการปกติ",
      course_details: "Course details",
    }],
  }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("course API caching", () => {
  beforeEach(() => {
    maintenance.get.mockReset().mockResolvedValue({ enabled: false });
    process.env.APPWRITE_ENDPOINT = "https://example.appwrite.test/v1";
    process.env.APPWRITE_PROJECT_ID = "project";
    process.env.APPWRITE_API_KEY = "server-secret";
    delete process.env.APPWRITE_COURSE_CACHE_TTL_SECONDS;
    delete process.env.COURSE_API_CACHE_TTL_SECONDS;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(appwriteResponse()));
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses the maximum Appwrite cache and a week-long shared data cache by default", async () => {
    const response = await GET(new NextRequest("https://tucc.test/api/courses?q=CS101&year=2569&semester=1"));

    expect(response.status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, options] = vi.mocked(fetch).mock.calls[0];
    expect(String(url)).toContain("ttl=86400");
    expect(options).toMatchObject({
      cache: "force-cache",
      next: { revalidate: 604800, tags: ["course-rows"] },
    });
  });

  it("sets separate browser and shared CDN cache policies", async () => {
    const response = await GET(new NextRequest("https://tucc.test/api/courses?q=CS101&year=2569&semester=1"));

    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=86400, stale-if-error=2592000",
    );
    expect(response.headers.get("CDN-Cache-Control")).toBe(
      "public, max-age=604800, stale-while-revalidate=2592000, stale-if-error=2592000",
    );
    expect(response.headers.get("Vercel-CDN-Cache-Control")).toBe(
      "public, max-age=604800, stale-while-revalidate=2592000, stale-if-error=2592000",
    );
  });

  it("honors bounded cache configuration", async () => {
    process.env.APPWRITE_COURSE_CACHE_TTL_SECONDS = "999999";
    process.env.COURSE_API_CACHE_TTL_SECONDS = "120";

    const response = await GET(new NextRequest("https://tucc.test/api/courses?q=CS101&year=2569&semester=1"));
    const [url, options] = vi.mocked(fetch).mock.calls[0];

    expect(String(url)).toContain("ttl=86400");
    expect(options).toMatchObject({ next: { revalidate: 300 } });
    expect(response.headers.get("Cache-Control")).toContain("max-age=300");
  });

  it("filters Appwrite rows by campus and exposes the expanded course metadata", async () => {
    const response = await GET(new NextRequest("https://tucc.test/api/courses?q=CS101&year=2569&semester=1&campusId=3"));
    const [url] = vi.mocked(fetch).mock.calls[0];
    const queries = new URL(String(url)).searchParams.getAll("queries[]").map((query) => JSON.parse(query));
    const payload = await response.json();

    expect(queries).toContainEqual({ method: "equal", attribute: "campus_id", values: [3] });
    expect(payload.courses[0]).toMatchObject({
      campusId: 3,
      campus: "ศูนย์ลำปาง",
      levelName: "ปริญญาตรี โครงการปกติ",
      courseDetails: "Course details",
    });
  });

  it("blocks course data while update mode is on", async () => {
    maintenance.get.mockResolvedValueOnce({ enabled: true });

    const response = await GET(new NextRequest("https://tucc.test/api/courses?q=CS101&year=2569&semester=1"));

    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-TUCC-Maintenance")).toBe("1");
    expect(await response.json()).toMatchObject({ code: "maintenance" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uses one prefix lookup for typeahead suggestions instead of exact-then-prefix reads", async () => {
    const response = await GET(new NextRequest("https://tucc.test/api/courses?q=CS&year=2569&semester=1&suggest=1"));
    const [url] = vi.mocked(fetch).mock.calls[0];
    const queries = new URL(String(url)).searchParams.getAll("queries[]").map((query) => JSON.parse(query));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(queries).toContainEqual({ method: "startsWith", attribute: "course_code", values: ["CS"] });
    expect(queries).not.toContainEqual({ method: "equal", attribute: "course_code", values: ["CS"] });
    expect(queries).toContainEqual({ method: "limit", values: [20] });
    expect(queries.find((query) => query.method === "select").values).toHaveLength(8);
    expect(payload.courses[0]).toMatchObject({ code: "CS101", section: "100001" });
    expect(payload.courses[0]).not.toHaveProperty("capacity");
  });

  it("uses one prefix lookup for alphabetic department searches", async () => {
    await GET(new NextRequest("https://tucc.test/api/courses?q=CS&year=2569&semester=1"));
    const [url] = vi.mocked(fetch).mock.calls[0];
    const queries = new URL(String(url)).searchParams.getAll("queries[]").map((query) => JSON.parse(query));

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(queries).toContainEqual({ method: "startsWith", attribute: "course_code", values: ["CS"] });
    expect(queries).toContainEqual({ method: "limit", values: [80] });
  });

  it("serves repeated production searches without rate-limit writes or 429s", async () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      for (let attempt = 0; attempt < 150; attempt++) {
        vi.mocked(fetch).mockResolvedValueOnce(appwriteResponse());
        const response = await GET(new NextRequest("https://tucc.test/api/courses?q=CS101&year=2569&semester=1"));
        expect(response.status).toBe(200);
      }
      // One course read per search; nothing touches the security table.
      expect(fetch).toHaveBeenCalledTimes(150);
      for (const [url] of vi.mocked(fetch).mock.calls) expect(String(url)).not.toContain("security_state");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it.each(["CS 101", "cs-101"])("treats a separated course code (%s) as a code lookup", async (term) => {
    const response = await GET(new NextRequest(`https://tucc.test/api/courses?q=${encodeURIComponent(term)}&year=2569&semester=1`));
    const [url] = vi.mocked(fetch).mock.calls[0];
    const queries = new URL(String(url)).searchParams.getAll("queries[]").map((query) => JSON.parse(query));

    expect(response.status).toBe(200);
    expect(queries).toContainEqual({ method: "equal", attribute: "course_code", values: ["CS101"] });
    expect(JSON.stringify(queries)).not.toContain("\"contains\"");
  });

  it.each([
    "year=not-a-year&semester=1",
    "year=2400&semester=1",
    "year=2569&semester=4",
    "year=2569&semester=1&campusId=999",
  ])("rejects invalid bounded search parameters: %s", async (parameters) => {
    const response = await GET(new NextRequest(`https://tucc.test/api/courses?q=CS101&${parameters}`));

    expect(response.status).toBe(400);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not disclose upstream Appwrite error messages", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({
      message: "Secret table class_sections and project internals",
    }), { status: 500, headers: { "Content-Type": "application/json" } }));

    const response = await GET(new NextRequest("https://tucc.test/api/courses?q=CS101&year=2569&semester=1"));
    const payload = await response.json();

    expect(response.status).toBe(502);
    expect(payload.error).toBe("Course search is temporarily unavailable.");
    expect(JSON.stringify(payload)).not.toContain("class_sections");
  });
});
