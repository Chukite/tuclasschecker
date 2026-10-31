// @vitest-environment node
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

type SetupWrite = { path: string; method: string; permissions?: string[]; rowSecurity?: boolean; max?: number; kind?: string };
type SetupResult = { writes: SetupWrite[]; schedule: { $permissions: string[]; rowSecurity: boolean }; yearMax: number };

function runSetup(args: string[], scenario: { missingSchedule?: boolean; unsafeSecurity?: boolean } = {}) {
  const preload = `
    const scenario = ${JSON.stringify(scenario)};
    const writes = [];
    const base = '/v1/tablesdb/database/tables';
    const schedulePath = base + '/user_schedules';
    const securityPath = base + '/security_state';
    let schedule = { name: 'User schedules', $permissions: ['create("users")'], rowSecurity: true, enabled: true };
    let security = scenario.unsafeSecurity ? { name: 'Security state', $permissions: ['read("any")'], rowSecurity: true, enabled: true } : null;
    const columns = new Set();
    let indexed = false;
    let yearMax = 4;
    const missing = type => Response.json({type}, {status:404});
    globalThis.fetch = async (input, init = {}) => {
      const url = new URL(input);
      if (url.origin !== 'https://appwrite.test') throw new Error('Unexpected external request.');
      const path = url.pathname;
      const method = init.method || 'GET';
      const body = init.body ? JSON.parse(init.body) : {};
      if (method !== 'GET') writes.push({path,method,permissions:body.permissions,rowSecurity:body.rowSecurity,max:body.max,kind:body.data?.kind});
      if (path === schedulePath) {
        if (scenario.missingSchedule) return missing('table_not_found');
        if (method === 'PUT') schedule = {...schedule,...body,$permissions:body.permissions ?? schedule.$permissions};
        return Response.json(schedule);
      }
      if (path === securityPath) return security ? Response.json(security) : missing('table_not_found');
      if (path === base && method === 'POST') { security = {...body,$permissions:body.permissions}; return Response.json(security); }
      if (path.startsWith(securityPath + '/columns/')) {
        if (method === 'POST') columns.add(body.key);
        return method === 'POST' || columns.has(path.split('/').at(-1)) ? Response.json({status:'available'}) : missing('column_not_found');
      }
      if (path.startsWith(securityPath + '/indexes')) {
        if (method === 'POST') indexed = true;
        return indexed ? Response.json({status:'available'}) : missing('index_not_found');
      }
      if (path.startsWith(securityPath + '/rows')) return method === 'POST' ? Response.json({$id:body.rowId,...body.data}) : missing('row_not_found');
      if (path.startsWith(schedulePath + '/columns/')) {
        if (method === 'PATCH') yearMax = body.max;
        return Response.json({status:'available',required:true,min:1,max:yearMax});
      }
      throw new Error('Unexpected Appwrite operation: ' + method + ' ' + path);
    };
    process.on('exit', () => console.log('SETUP_RESULT=' + JSON.stringify({writes,schedule,yearMax})));
  `;
  const result = spawnSync(process.execPath, [
    "--import", `data:text/javascript,${encodeURIComponent(preload)}`,
    resolve("scripts/setup-security.mjs"), ...args,
  ], {
    encoding: "utf8",
    timeout: 8_000,
    env: {
      ...process.env,
      APPWRITE_ENDPOINT: "https://appwrite.test/v1",
      APPWRITE_PROJECT_ID: "test-project",
      APPWRITE_API_KEY: "test-key",
      APPWRITE_DATABASE_ID: "database",
      APPWRITE_SCHEDULE_TABLE_ID: "user_schedules",
      APPWRITE_SECURITY_TABLE_ID: "security_state",
    },
  });
  const summary = result.stdout.split(/\r?\n/).find((line) => line.startsWith("SETUP_RESULT="));
  if (!summary) throw new Error(result.stderr || "Security setup did not finish.");
  return { status: result.status, stderr: result.stderr, summary: JSON.parse(summary.slice("SETUP_RESULT=".length)) as SetupResult };
}

describe("security rollout modes", () => {
  it("keeps the default review read-only", () => {
    const result = runSetup([]);
    expect(result.status).toBe(0);
    expect(result.summary.writes).toEqual([]);
  });

  it("prepares shared state without cutting off the older production schedule client", () => {
    const result = runSetup(["--prepare"]);
    expect(result.status).toBe(0);
    expect(result.summary.schedule).toMatchObject({ $permissions: ['create("users")'], rowSecurity: true });
    expect(result.summary.yearMax).toBe(20);
    expect(result.summary.writes).toContainEqual(expect.objectContaining({ path: "/v1/tablesdb/database/tables", method: "POST", permissions: [], rowSecurity: false }));
    expect(result.summary.writes.filter((write) => write.kind === "realtime-slot")).toHaveLength(250);
    expect(result.summary.writes.filter((write) => write.path.includes("/user_schedules/rows") || write.path.endsWith("/user_schedules"))).toEqual([]);
  });

  it("still requires the explicit full cutover to disable browser schedule access", () => {
    const result = runSetup(["--apply"]);
    expect(result.status).toBe(0);
    expect(result.summary.schedule).toMatchObject({ $permissions: [], rowSecurity: false });
    expect(result.summary.writes.some((write) => write.path.includes("/user_schedules/rows"))).toBe(false);
  });

  it.each([
    { missingSchedule: true },
    { unsafeSecurity: true },
  ])("rejects an unexpected shared database before preparing anything: %s", (scenario) => {
    const result = runSetup(["--prepare"], scenario);
    expect(result.status).not.toBe(0);
    expect(result.summary.writes).toEqual([]);
  });
});
