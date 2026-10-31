import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("curriculum requests", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("shares catalog and program requests across simultaneous consumers", async () => {
    fetchMock.mockImplementation(async (path) => Response.json({ id: String(path) }));
    const { loadCurriculumCatalog, loadCurriculumProgram } = await import("./curriculum-client");
    const catalogs = [loadCurriculumCatalog(), loadCurriculumCatalog()];
    const programs = [loadCurriculumProgram("engineering"), loadCurriculumProgram("engineering")];
    expect(catalogs[0]).toBe(catalogs[1]);
    expect(programs[0]).toBe(programs[1]);
    await Promise.all([...catalogs, ...programs]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith("/api/curriculum/engineering");
  });

  it("allows retrying the catalog after a temporary failure", async () => {
    fetchMock.mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(Response.json({ faculties: [], programs: [] }));
    const { loadCurriculumCatalog } = await import("./curriculum-client");
    await expect(loadCurriculumCatalog()).rejects.toThrow("Offline");
    await expect(loadCurriculumCatalog()).resolves.toEqual({ faculties: [], programs: [] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("allows retrying a program without discarding other cached programs", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ id: "first" }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ id: "second" }));
    const { loadCurriculumProgram } = await import("./curriculum-client");
    await loadCurriculumProgram("first");
    await expect(loadCurriculumProgram("second")).rejects.toThrow("Unable to load");
    await expect(loadCurriculumProgram("second")).resolves.toEqual({ id: "second" });
    await expect(loadCurriculumProgram("first")).resolves.toEqual({ id: "first" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("treats a removed program as an unknown profile instead of a service failure", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));
    const { loadCurriculumProgram } = await import("./curriculum-client");
    await expect(loadCurriculumProgram("removed")).resolves.toBeNull();
  });

  it("encodes a stored program identifier as one path segment", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));
    const { loadCurriculumProgram } = await import("./curriculum-client");
    await loadCurriculumProgram("unknown/path?query=value");
    expect(fetchMock).toHaveBeenCalledWith("/api/curriculum/unknown%2Fpath%3Fquery%3Dvalue");
  });
});
