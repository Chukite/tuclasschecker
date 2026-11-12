// @vitest-environment node
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as metadata } from "@/app/.well-known/oauth-protected-resource/api/mcp/route";
import { resetApiRateLimitsForTests } from "@/lib/api-rate-limit";
import type { CurriculumProgram } from "@/lib/curriculum";
import { GET, POST } from "./route";

vi.mock("@/lib/curriculum-data-server", () => {
  const program = {
    id: "test-major", facultyId: "test-faculty", nameTh: "หลักสูตรทดสอบ", nameEn: "Example program",
    sourceLanguage: "en", sourceUrl: "https://example.edu/program", curriculumYear: 2568,
    totalCredits: 12, dataStatus: "detailed", sourceDocument: "Example curriculum", pathways: [],
    useExplicitRequirementGroupsOnly: true,
    requirements: [{
      id: "core", groupId: "core", nameTh: "วิชาบังคับ", nameEn: "Core courses", type: "courses",
      requiredCourses: 3, courseCodes: ["TU100", "TU101", "TU102"],
    }],
    requirementGroups: [{
      id: "core", nameTh: "วิชาบังคับ", nameEn: "Core courses",
      requiredCredits: 9, courseCodes: ["TU100", "TU101", "TU102"],
    }],
  } satisfies CurriculumProgram;
  return { publicCurriculumPrograms: new Map([[program.id, program]]) };
});

const resource = "https://study.example/api/mcp";
const issuer = "https://auth.example/v1/oauth2/example-project";
const scope = "tucc.schedule.read";
const token = "fake.access.token";
const activeClaims = () => ({
  active: true, token_use: "access_token", iss: issuer, aud: [resource],
  exp: Math.floor(Date.now() / 1000) + 3600, scope, sub: "student-one",
});

function jsonRpc(method: string, params?: unknown, accessToken: string | null = token, headers: Record<string, string> = {}) {
  return new Request(resource, {
    method: "POST",
    headers: {
      accept: "application/json, text/event-stream", "content-type": "application/json",
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}), ...headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
}

const savedCourse = {
  id: "tu100-1", code: "TU100", section: "01", credits: "3", academicYear: 2569, semester: 2,
  nameEn: "Saved course", nameTh: "วิชาในแผน", planYear: 2, planTerm: 2, campusId: 2,
  studyTime: "MON 09:30-11:00", testTime: "FINAL 01/03/2570 09:00-12:00",
  capacity: 50, enrolled: 49, available: 1,
};

const row = (code: string, section: string, studyTime: string, examTime: string) => ({
  $id: `${code}-${section}`, course_code: code, section, academic_year: 2569, semester: 2,
  class_name_en: `Course ${code}`, credits: "3", study_time: studyTime, test_time: examTime, campus_id: 2,
  class_note: "Faculty quota; verify with registrar", available: 19, capacity: 20, enrolled: 1,
});
const sampleRows = [
  row("TU101", "01", "MON 10:00-11:30", ""),
  row("TU101", "02", "WED 10:00-11:30", "FINAL 01/03/2570 11:00-14:00"),
  row("TU101", "03", "THU 13:30-15:00", "FINAL 02/03/2570 09:00-12:00"),
  row("TU102", "01", "MON 10:00-11:30", ""),
];

const seen: { path: string; method: string; queries: Record<string, unknown>[] }[] = [];
let introspection: Partial<ReturnType<typeof activeClaims>>;
let verified: boolean;

function fixtureFetch(input: string | URL | Request, init?: RequestInit) {
  const url = new URL(input instanceof Request ? input.url : input.toString());
  seen.push({ path: url.pathname, method: init?.method ?? "GET", queries: url.searchParams.getAll("queries[]").map((query) => JSON.parse(query)) });
  if (url.pathname.endsWith("/introspect")) {
    expect(new Headers(init?.headers).get("x-appwrite-key")).toBe("introspection-test-key");
    expect(init?.cache).toBe("no-store");
    expect(JSON.parse(String(init?.body))).toEqual({ token, token_type_hint: "access_token" });
    return Promise.resolve(Response.json({ ...activeClaims(), ...introspection }));
  }
  if (url.pathname === "/v1/users/student-one" || url.pathname === "/v1/users/student-two") {
    return Promise.resolve(Response.json({
      $id: url.pathname.split("/").at(-1), status: true, emailVerification: verified,
      email: "student@example.com",
      prefs: { facultyId: "test-faculty", majorId: "test-major", campusId: 2 },
    }));
  }
  if (url.pathname.endsWith("/tables/user_schedules")) {
    return Promise.resolve(Response.json({ $permissions: [], rowSecurity: false }));
  }
  if (url.pathname.endsWith("/user_schedules/rows/student-one")) {
    return Promise.resolve(Response.json({
      $id: "student-one", $updatedAt: "2026-11-12T08:00:00.000Z", active_plan_year: 2, active_plan_term: 2, language: "en",
      schedule: JSON.stringify({ courses: [savedCourse], internalField: "should-never-be-returned" }),
    }));
  }
  if (url.pathname.endsWith("/user_schedules/rows/student-two") || url.pathname.endsWith("/rows/maintenance")) {
    return Promise.resolve(Response.json({ type: "row_not_found" }, { status: 404 }));
  }
  if (url.pathname.endsWith("/class_sections/rows")) {
    const filter = seen.at(-1)?.queries.find((query) => query.attribute === "course_code");
    const codes = Array.isArray(filter?.values) ? filter.values : [];
    return Promise.resolve(Response.json({ rows: sampleRows.filter((course) => codes.includes(course.course_code)) }));
  }
  throw new Error("Unexpected upstream request: " + url.pathname);
}

beforeEach(() => {
  resetApiRateLimitsForTests();
  seen.length = 0;
  introspection = {};
  verified = true;
  vi.stubGlobal("fetch", vi.fn(fixtureFetch));
  for (const [key, value] of Object.entries({
    APPWRITE_ENDPOINT: "https://auth.example/v1", APPWRITE_PROJECT_ID: "example-project",
    APPWRITE_API_KEY: "runtime-test-key", APPWRITE_DATABASE_ID: "tu_classes", APPWRITE_TABLE_ID: "class_sections",
    APPWRITE_SCHEDULE_TABLE_ID: "user_schedules", APPWRITE_SITE_SETTINGS_TABLE_ID: "site_settings",
    TUCC_MCP_URL: resource, TUCC_MCP_ISSUER: issuer, TUCC_MCP_INTROSPECTION_KEY: "introspection-test-key",
  })) vi.stubEnv(key, value);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("TU Class Check MCP", () => {
  it("does not expose metadata or start an upstream read until explicitly enabled", async () => {
    vi.stubEnv("TUCC_MCP_URL", "");
    expect(metadata().status).toBe(404);
    expect((await POST(jsonRpc("tools/list"))).status).toBe(404);
    expect(seen).toEqual([]);
  });

  it("challenges anonymous clients with exact resource metadata and rejects an unrelated browser origin", async () => {
    const denied = await POST(jsonRpc("tools/list", undefined, null));
    expect(denied.status).toBe(401);
    expect(denied.headers.get("www-authenticate")).toContain(
      'resource_metadata="https://study.example/.well-known/oauth-protected-resource/api/mcp"',
    );
    await expect(metadata().json()).resolves.toMatchObject({
      resource, authorization_servers: [issuer], scopes_supported: [scope],
    });
    expect((await POST(jsonRpc("tools/list", undefined, token, { origin: "https://foreign.example" }))).status).toBe(403);
    expect(seen).toEqual([]);
  });

  it.each([
    ["revoked token", { active: false }, 401],
    ["refresh token", { token_use: "refresh_token" }, 401],
    ["other issuer", { iss: "https://other.example/v1/oauth2/example-project" }, 401],
    ["project-wide audience", { aud: ["https://auth.example/v1/example-project"] }, 401],
    ["expired token", { exp: 1 }, 401],
    ["missing scope", { scope: "openid" }, 403],
  ] as const)("does not expose private reads with a %s", async (_label, claims, status) => {
    introspection = { ...claims, ...("aud" in claims ? { aud: [...claims.aud] } : {}) } as typeof introspection;
    expect((await POST(jsonRpc("tools/call", { name: "get_saved_timetable", arguments: {} }))).status).toBe(status);
    expect(seen.map((request) => request.path)).toEqual(["/v1/oauth2/example-project/introspect"]);
  });

  it("rejects account selection in arguments and denies disabled or unverified accounts before a plan read", async () => {
    const attemptedOverride = await POST(jsonRpc("tools/call", { name: "get_saved_timetable", arguments: { userId: "student-two" } }));
    expect((await attemptedOverride.json()).result.isError).toBe(true);
    expect(seen).toHaveLength(1);
    verified = false;
    const unverified = await POST(jsonRpc("tools/call", { name: "get_saved_timetable", arguments: {} }));
    expect((await unverified.json()).result.isError).toBe(true);
    expect(seen.map((request) => request.path)).toContain("/v1/users/student-one");
    expect(seen.some(({ path }) => path.includes("/user_schedules"))).toBe(false);
  });

  it("negotiates Streamable HTTP, projects timetable data, and filters term suggestions by both conflicts", async () => {
    const client = new Client({ name: "advisor-integration-test", version: "1.0.0" });
    await client.connect(new StreamableHTTPClientTransport(new URL(resource), {
      requestInit: { headers: { authorization: `Bearer ${token}` } },
      fetch: async (input, init) => {
        const request = new Request(input, init);
        return request.method === "GET" ? GET(request) : POST(request);
      },
    }));
    try {
      const { tools } = await client.listTools();
      expect(tools.map(({ name }) => name)).toEqual(["lookup_course", "get_saved_timetable", "get_study_progress", "suggest_courses"]);
      expect(tools.every(({ annotations }) => annotations?.readOnlyHint)).toBe(true);
      const timetable = await client.callTool({ name: "get_saved_timetable", arguments: {} });
      expect(timetable.structuredContent).toMatchObject({
        slot: { planYear: 2, planTerm: 2 }, knownCreditsInSlot: 3, courses: [{ code: "TU100" }],
      });
      expect(JSON.stringify(timetable)).not.toMatch(/student-one|student@example|internalField|capacity|enrolled|"available"/);
      const degree = await client.callTool({ name: "get_study_progress", arguments: {} });
      expect(degree.structuredContent).toMatchObject({ credits: { degreeTarget: 12, planned: 3, stillToPlan: 9 } });

      const suggestion = await client.callTool({ name: "suggest_courses", arguments: { academicYear: 2569, semester: 2, maxAdditionalCredits: 3 } });
      expect(suggestion.structuredContent).toMatchObject({
        checkedCourseCodes: ["TU101", "TU102"], comparableSavedSections: 1,
        options: [{ code: "TU101", priority: "required", section: { section: "03", quotaOrPermissionNote: true } }],
      });
      const lookup = await client.callTool({ name: "lookup_course", arguments: { query: "TU 101", academicYear: 2569, semester: 2 } });
      expect(lookup.structuredContent).toMatchObject({ sections: [{ section: "01" }, { section: "02" }, { section: "03" }] });
      expect(JSON.stringify(lookup)).not.toMatch(/"capacity"|"enrolled"|"available"/);

      introspection = { sub: "student-two" };
      const other = await client.callTool({ name: "get_saved_timetable", arguments: {} });
      expect(other.structuredContent).toMatchObject({ status: "no-synced-plan", courses: [] });
      introspection = { active: false };
      await expect(client.callTool({ name: "get_saved_timetable", arguments: {} })).rejects.toThrow();
    } finally {
      await client.close();
    }

    const catalogRequests = seen.filter(({ path }) => path.endsWith("/class_sections/rows"));
    expect(catalogRequests).toHaveLength(2);
    expect(catalogRequests.map(({ queries }) => queries.find(({ method }) => method === "limit")?.values)).toEqual([[49], [21]]);
    expect(catalogRequests[0].queries).toContainEqual({ method: "equal", attribute: "campus_id", values: [2] });
    expect(catalogRequests[0].queries).toContainEqual({ method: "equal", attribute: "course_code", values: ["TU101", "TU102"] });
  });
});
