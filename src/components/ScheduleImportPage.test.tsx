import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createScheduleSeed } from "@/lib/schedule-seed";
import type { PlannedCourse } from "@/lib/types";

const persistence = vi.hoisted(() => ({
  loadImportScheduleContext: vi.fn(),
  persistConfirmedScheduleImport: vi.fn(),
}));

vi.mock("@/lib/schedule-import-persistence", () => ({
  loadImportScheduleContext: persistence.loadImportScheduleContext,
  persistConfirmedScheduleImport: persistence.persistConfirmedScheduleImport,
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={String(href)} {...props}>{children}</a>,
}));

import ScheduleImportPage from "./ScheduleImportPage";

function course(): PlannedCourse {
  return {
    id: "el105-910001",
    academicYear: 2569,
    semester: 1,
    code: "EL105",
    nameTh: "ภาษาอังกฤษพื้นฐาน",
    nameEn: "Foundation English",
    section: "910001",
    credits: "3",
    studyTime: "MON 09:00-10:00 SC101",
    testTime: "",
    campus: "RANGSIT",
    instructor: "Instructor",
    capacity: 30,
    enrolled: 20,
    available: 10,
    note: "",
    planYear: 1,
    planTerm: 1,
  };
}

describe("ScheduleImportPage confirmation flow", () => {
  beforeEach(() => {
    localStorage.clear();
    const sharedCourse = course();
    window.history.replaceState(null, "", `/import#${createScheduleSeed([sharedCourse])}`);
    persistence.loadImportScheduleContext.mockReset().mockResolvedValue({
      user: null,
      schedule: { courses: [], activePlanYear: 1, activePlanTerm: 1, language: "en", updatedAt: 0 },
      cloudStatus: "guest",
    });
    persistence.persistConfirmedScheduleImport.mockReset().mockResolvedValue({ localSaved: true, cloudStatus: "not-requested" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ courses: [sharedCourse] }),
    }));
  });

  afterEach(() => vi.unstubAllGlobals());

  it.each([1, 2] as const)("previews version %i without importing until explicit confirmation", async (version) => {
    window.history.replaceState(null, "", `/import#${createScheduleSeed([course()], { version })}`);
    render(<ScheduleImportPage />);

    await screen.findByRole("heading", { name: "Import manifest" });
    expect(screen.getByText("EL105")).toBeInTheDocument();
    expect(persistence.persistConfirmedScheduleImport).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirm and merge plan" }));

    await waitFor(() => expect(persistence.persistConfirmedScheduleImport).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("heading", { name: "Plan imported" })).toBeInTheDocument();
    expect(window.location.hash).toBe("");
  });

  it("requires a second explicit confirmation for full replacement", async () => {
    render(<ScheduleImportPage />);
    await screen.findByRole("heading", { name: "Import manifest" });

    fireEvent.click(screen.getByRole("radio", { name: /Replace my entire plan/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue to full replacement" }));

    expect(persistence.persistConfirmedScheduleImport).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Yes, replace my entire plan" }));
    await waitFor(() => expect(persistence.persistConfirmedScheduleImport).toHaveBeenCalledTimes(1));
  });
});
