import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("./appwrite-server", async () => {
  const actual = await vi.importActual<typeof import("./appwrite-server")>("./appwrite-server");
  return { ...actual, appwriteServerFetch: mocks.fetch };
});
import { AppwriteServerError } from "./appwrite-server";
import { readUserSchedule, writeUserSchedule, resetScheduleBoundaryForTests } from "./cloud-schedule-store";

const input = { courses: [], activePlanYear: 1, activePlanTerm: 1, language: "en" };
const row = { schedule: "[]", active_plan_year: 1, active_plan_term: 1, language: "en", $updatedAt: "2026-10-03T00:00:00.000Z" };
beforeEach(() => {
  vi.stubEnv("APPWRITE_ENDPOINT", "https://appwrite.test/v1");
  vi.stubEnv("APPWRITE_PROJECT_ID", "project");
  vi.stubEnv("APPWRITE_API_KEY", "test-key");
  vi.stubEnv("APPWRITE_DATABASE_ID", "database");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("APPWRITE_LEGACY_SCHEDULE_COMPATIBILITY", "");
  resetScheduleBoundaryForTests();
  mocks.fetch.mockReset().mockImplementation(async (path: string, init?: RequestInit) => {
    if (path.endsWith("/tables/user_schedules")) return { $permissions: [], rowSecurity: false };
    if (init?.method === "PUT") return { $id: "existing-account", $updatedAt: row.$updatedAt };
    return row;
  });
});
afterEach(() => vi.unstubAllEnvs());

describe("cloud schedule server write protection", () => {
  it("only treats a missing row as a new schedule", async () => {
    mocks.fetch.mockImplementation(async (path: string) => {
      if (path.endsWith("/tables/user_schedules")) return { $permissions: [], rowSecurity: false };
      throw new AppwriteServerError(404, undefined, "row_not_found");
    });
    expect(await readUserSchedule("existing-account")).toBeNull();
  });

  it.each(["database_not_found", "table_not_found", "general_route_not_found"])(
    "does not upsert after a %s read failure", async (type) => {
      mocks.fetch.mockImplementation(async (path: string) => {
        if (path.endsWith("/tables/user_schedules")) return { $permissions: [], rowSecurity: false };
        throw new AppwriteServerError(404, undefined, type);
      });
      await expect(writeUserSchedule("existing-account", input)).rejects.toMatchObject({ type });
      expect(mocks.fetch.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(false);
    },
  );

  it("does not turn an unknown stored format into an empty cloud write", async () => {
    mocks.fetch.mockImplementation(async (path: string) => path.endsWith("/tables/user_schedules")
      ? { $permissions: [], rowSecurity: false }
      : { ...row, schedule: JSON.stringify({ unexpectedCourses: [{ id: "saved-course" }] }) });
    await expect(writeUserSchedule("existing-account", input)).rejects.toMatchObject({ status: 503 });
    expect(mocks.fetch.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(false);
  });

  it("loads legacy fields safely and keeps exempted courses on save", async () => {
    const planned = { id: "planned", code: "TU101", planYear: 1, planTerm: 1, semester: 1 };
    const exempted = { id: "exempted", code: "TU100" };
    mocks.fetch.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path.endsWith("/tables/user_schedules")) return { $permissions: [], rowSecurity: false };
      if (init?.method === "PUT") return { $id: "existing-account", $updatedAt: row.$updatedAt, secretMetadata: "exclude" };
      return { ...row, schedule: JSON.stringify({ courses: [planned], exemptedCourses: [exempted] }) };
    });
    expect((await readUserSchedule("existing-account"))?.courses[0]).toMatchObject(planned);
    const result = await writeUserSchedule("existing-account", input);
    const write = mocks.fetch.mock.calls.at(-1)![1] as { body: { permissions: string[]; data: { schedule: string } } };
    expect(JSON.parse(write.body.data.schedule).exemptedCourses[0]).toMatchObject(exempted);
    expect(write.body.permissions).toEqual([]);
    expect(result).toEqual({ $id: "existing-account", $updatedAt: row.$updatedAt });
  });

  it("still saves a deliberately cleared schedule after a successful read", async () => {
    await writeUserSchedule("existing-account", input);
    const write = mocks.fetch.mock.calls.at(-1)![1] as { body: { data: { schedule: string } } };
    expect(JSON.parse(write.body.data.schedule)).toEqual([]);
  });

  it.each([{ $permissions: ['create("users")'], rowSecurity: false }, { $permissions: [], rowSecurity: true }])(
    "fails closed until direct browser database access is disabled", async (table) => {
      mocks.fetch.mockResolvedValue(table);
      await expect(writeUserSchedule("existing-account", input)).rejects.toMatchObject({ status: 503 });
      expect(mocks.fetch).toHaveBeenCalledTimes(1);
    },
  );

  it("rejects malformed course fields before storing them", async () => {
    await expect(writeUserSchedule("existing-account", { ...input, courses: [{ id: "bad", studyTime: {}, planYear: 1, planTerm: 1 }] }))
      .rejects.toMatchObject({ status: 400 });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("loads and saves an existing owner's legacy row in development without changing live table permissions", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const permissions = ['read("user:existing-account")', 'update("user:existing-account")', 'delete("user:existing-account")'];
    mocks.fetch.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path.endsWith("/tables/user_schedules")) return { $permissions: ['create("users")'], rowSecurity: true };
      if (init?.method === "PUT") return { $id: "existing-account", $updatedAt: row.$updatedAt };
      return { ...row, $id: "existing-account", $permissions: permissions };
    });
    expect(await readUserSchedule("existing-account")).toMatchObject({ courses: [], activePlanYear: 1 });
    await writeUserSchedule("existing-account", input);
    expect(mocks.fetch.mock.calls.at(-1)?.[1]).toMatchObject({ body: { permissions } });
    expect(mocks.fetch.mock.calls.filter(([, init]) => init?.method)).toHaveLength(1);
  });

  it("creates a new development schedule with only its verified owner's legacy permissions", async () => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.fetch.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path.endsWith("/tables/user_schedules")) return { $permissions: ['create("users")'], rowSecurity: true };
      if (init?.method === "PUT") return { $id: "existing-account", $updatedAt: row.$updatedAt };
      throw new AppwriteServerError(404, undefined, "row_not_found");
    });
    await writeUserSchedule("existing-account", input);
    expect(mocks.fetch.mock.calls.at(-1)?.[1]).toMatchObject({ body: { permissions: [
      'read("user:existing-account")', 'update("user:existing-account")', 'delete("user:existing-account")',
    ] } });
  });

  it.each([
    { permissions: ['read("user:attacker")', 'update("user:attacker")'] },
    { permissions: ['read("user:existing-account")', 'read("any")'] },
    { permissions: ['read("user:existing-account")', 'update("user:attacker")'] },
    { permissions: [] },
    { permissions: undefined },
  ])("rejects a legacy row with foreign, public or missing owner permissions in development: $permissions", async ({ permissions }) => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.fetch.mockImplementation(async (path: string) => path.endsWith("/tables/user_schedules")
      ? { $permissions: ['create("users")'], rowSecurity: true }
      : { ...row, $id: "existing-account", $permissions: permissions });
    await expect(readUserSchedule("existing-account")).rejects.toMatchObject({ status: 503 });
    await expect(writeUserSchedule("existing-account", input)).rejects.toMatchObject({ status: 503 });
    expect(mocks.fetch.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(false);
  });

  it.each([
    { $permissions: ['read("any")'], rowSecurity: true },
    { $permissions: ['create("users")', 'update("users")'], rowSecurity: true },
    { $permissions: ['create("users")'], rowSecurity: false },
  ])("still rejects unsafe table-wide grants during development: %s", async (table) => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.fetch.mockResolvedValue(table);
    await expect(readUserSchedule("existing-account")).rejects.toMatchObject({ status: 503 });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });

  it("never uses the development compatibility path in production, including after a cached development read", async () => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.fetch.mockImplementation(async (path: string) => path.endsWith("/tables/user_schedules")
      ? { $permissions: ['create("users")'], rowSecurity: true }
      : { ...row, $id: "existing-account", $permissions: ['read("user:existing-account")'] });
    await readUserSchedule("existing-account");
    vi.stubEnv("NODE_ENV", "production");
    await expect(writeUserSchedule("existing-account", input)).rejects.toMatchObject({ status: 503 });
    expect(mocks.fetch.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(false);
  });

  it("preserves an existing owner's access during the explicitly enabled Vercel development rollout", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("APPWRITE_LEGACY_SCHEDULE_COMPATIBILITY", "true");
    const permissions = ['read("user:existing-account")', 'update("user:existing-account")', 'delete("user:existing-account")'];
    mocks.fetch.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path.endsWith("/tables/user_schedules")) return { $permissions: ['create("users")'], rowSecurity: true };
      if (init?.method === "PUT") return { $id: "existing-account", $updatedAt: row.$updatedAt };
      return { ...row, $id: "existing-account", $permissions: permissions };
    });
    expect(await readUserSchedule("existing-account")).toMatchObject({ courses: [] });
    await writeUserSchedule("existing-account", input);
    expect(mocks.fetch.mock.calls.at(-1)?.[1]).toMatchObject({ body: { permissions } });
    expect(mocks.fetch.mock.calls.filter(([, init]) => init?.method)).toHaveLength(1);

    vi.stubEnv("APPWRITE_LEGACY_SCHEDULE_COMPATIBILITY", "false");
    await expect(readUserSchedule("existing-account")).rejects.toMatchObject({ status: 503 });
  });

  it("gives a new Vercel development row only its verified owner's permissions", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("APPWRITE_LEGACY_SCHEDULE_COMPATIBILITY", "true");
    mocks.fetch.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path.endsWith("/tables/user_schedules")) return { $permissions: ['create("users")'], rowSecurity: true };
      if (init?.method === "PUT") return { $id: "existing-account", $updatedAt: row.$updatedAt };
      throw new AppwriteServerError(404, undefined, "row_not_found");
    });
    await writeUserSchedule("existing-account", input);
    expect(mocks.fetch.mock.calls.at(-1)?.[1]).toMatchObject({ body: { permissions: [
      'read("user:existing-account")', 'update("user:existing-account")', 'delete("user:existing-account")',
    ] } });
  });

  it.each([
    { permissions: ['read("user:attacker")'] },
    { permissions: ['read("user:existing-account")', 'read("any")'] },
    { permissions: [] },
  ])("rejects unsafe row permissions in the Vercel development bridge: $permissions", async ({ permissions }) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("APPWRITE_LEGACY_SCHEDULE_COMPATIBILITY", "true");
    mocks.fetch.mockImplementation(async (path: string) => path.endsWith("/tables/user_schedules")
      ? { $permissions: ['create("users")'], rowSecurity: true }
      : { ...row, $id: "existing-account", $permissions: permissions });
    await expect(writeUserSchedule("existing-account", input)).rejects.toMatchObject({ status: 503 });
    expect(mocks.fetch.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(false);
  });

  it.each([
    { vercel: "", compatibility: "true" },
    { vercel: "1", compatibility: "false" },
  ])("requires both the Vercel runtime and explicit development compatibility: %s", async ({ vercel, compatibility }) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", vercel);
    vi.stubEnv("APPWRITE_LEGACY_SCHEDULE_COMPATIBILITY", compatibility);
    mocks.fetch.mockResolvedValue({ $permissions: ['create("users")'], rowSecurity: true });
    await expect(readUserSchedule("existing-account")).rejects.toMatchObject({ status: 503 });
  });
});
