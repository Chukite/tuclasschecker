import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/appwrite";
import type { CurriculumProgram } from "@/lib/curriculum";
import type { GraduationProgressProps } from "./GraduationProgress";

const requests = vi.hoisted(() => ({ catalog: vi.fn(), program: vi.fn() }));

vi.mock("@/lib/curriculum-client", () => ({
  loadCurriculumCatalog: requests.catalog,
  loadCurriculumProgram: requests.program,
}));
vi.mock("@/lib/appwrite", () => ({
  readAcademicProfile: (user: AuthUser | null) => ({ majorId: user?.prefs.majorId ?? null }),
}));
vi.mock("./GraduationProgress", () => ({
  default: ({ catalog, user }: GraduationProgressProps) => <div data-testid="report">
    {catalog.programs.find((program) => program.id === user?.prefs.majorId)?.sourceDocument ?? "No program"}
  </div>,
}));

import GraduationProgressLoader from "./GraduationProgressLoader";

const user = (majorId: string) => ({ $id: "student", prefs: { majorId } }) as AuthUser;
const summary = (id: string) => ({ id, sourceDocument: "summary" }) as CurriculumProgram;
const detail = (id: string) => ({ id, sourceDocument: `${id} details` }) as CurriculumProgram;
const props = { courses: [], language: "en" as const, onUserUpdated: vi.fn(), user: user("first") };

describe("curriculum loading", () => {
  beforeEach(() => {
    requests.catalog.mockReset().mockResolvedValue({ faculties: [], programs: [summary("first"), summary("second")] });
    requests.program.mockReset().mockImplementation(async (id: string) => detail(id));
  });

  it("loads profile choices without downloading course lists in account settings", async () => {
    render(<GraduationProgressLoader {...props} mode="settings" />);
    expect(await screen.findByTestId("report")).toHaveTextContent("summary");
    expect(requests.program).not.toHaveBeenCalled();
  });

  it("loads only the selected program for the report", async () => {
    render(<GraduationProgressLoader {...props} />);
    expect(await screen.findByTestId("report")).toHaveTextContent("first details");
    expect(requests.program).toHaveBeenCalledExactlyOnceWith("first");
  });

  it("does not let an older program request replace a newly selected program", async () => {
    let resolveFirst!: (program: CurriculumProgram) => void;
    requests.program.mockImplementation((id: string) => id === "first"
      ? new Promise<CurriculumProgram>((resolve) => { resolveFirst = resolve; })
      : Promise.resolve(detail(id)));
    const view = render(<GraduationProgressLoader {...props} />);
    await waitFor(() => expect(requests.program).toHaveBeenCalledWith("first"));
    view.rerender(<GraduationProgressLoader {...props} user={user("second")} />);
    expect(await screen.findByTestId("report")).toHaveTextContent("second details");
    await act(async () => resolveFirst(detail("first")));
    expect(screen.getByTestId("report")).toHaveTextContent("second details");
  });

  it("offers a working retry after a failed program download", async () => {
    requests.program.mockRejectedValueOnce(new Error("Offline"));
    render(<GraduationProgressLoader {...props} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load curriculum");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("report")).toHaveTextContent("first details");
    expect(requests.program).toHaveBeenCalledTimes(2);
  });
});
