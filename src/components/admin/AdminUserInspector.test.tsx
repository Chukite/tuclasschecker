import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AdminUserInspection } from "@/lib/admin-user-types";
import AdminUserDirectory from "./AdminUserDirectory";
import AdminUserInspector from "./AdminUserInspector";

const inspection: AdminUserInspection = {
  schedule: { userId: "student-1", email: "student@example.com", name: "Student", courses: [], activePlanYear: 1, activePlanTerm: 1, language: "en", createdAt: "", updatedAt: "", hasCloudSchedule: false },
  account: { status: "ready", data: { phone: "+66123456789", emailVerification: false, password: "[redacted]" } },
  preferences: { facultyId: "science", currentPlanYear: 2, courseProgress: { CS101: "completed" }, academicHistory: [{ id: "history-1", name: "Transferred mathematics", credits: 3 }], realtimeScheduleSync: false, customFuturePreference: { value: 0 } },
  cloudSchedule: { status: "missing", data: null, message: "No cloud schedule has been saved." },
  fetchedAt: "2026-11-01T00:00:00.000Z",
};
afterEach(() => vi.unstubAllGlobals());

describe("full user inspector", () => {
  it("shows faculty and major names immediately with campus, study position and explicit missing selections", () => {
    const notProvided = { id: null, nameTh: null, nameEn: null };
    render(<AdminUserInspector inspection={{ ...inspection, academicProfile: {
      faculty: { id: "science", nameTh: "คณะวิทยาศาสตร์และเทคโนโลยี", nameEn: "Faculty of Science and Technology" },
      major: { id: "science-cs", nameTh: "วิทยาการคอมพิวเตอร์", nameEn: "Computer Science" },
      campus: { id: "2", nameTh: "ศูนย์รังสิต", nameEn: "Rangsit Campus" },
      pathway: notProvided, focus: { id: "retired-focus", nameTh: null, nameEn: null }, studyYear: 2, term: 3,
    } }} onBack={vi.fn()} onRefresh={vi.fn()} refreshing={false} />);
    const profile = within(screen.getByRole("region", { name: "Academic profile" }));
    expect(profile.getByText("คณะวิทยาศาสตร์และเทคโนโลยี")).toBeVisible();
    expect(profile.getByText("Faculty of Science and Technology")).toBeVisible();
    expect(profile.getByText("Computer Science")).toBeVisible();
    expect(profile.getByText("Rangsit Campus")).toBeVisible();
    expect(profile.getByText("Summer (3)")).toBeVisible();
    expect(profile.getByText("Not provided")).toBeVisible();
    expect(profile.getByText("retired-focus")).toBeVisible();
    expect(profile.getByText("Saved selection is not in the current catalog")).toBeVisible();
  });

  it("shows account data and academic preferences for users without a cloud plan", () => {
    render(<AdminUserInspector inspection={inspection} onBack={vi.fn()} onRefresh={vi.fn()} refreshing={false} />);
    expect(screen.getByText("+66123456789")).toBeVisible();
    expect(screen.getByText("[redacted]")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Academics & preferences" }));
    expect(screen.getByText("science")).toBeVisible();
    fireEvent.click(screen.getAllByText("1 fields")[0]);
    expect(screen.getByText("completed")).toBeVisible();
    expect(screen.getByText("custom Future Preference")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cloud plan" }));
    expect(screen.getByText("No cloud schedule has been saved.")).toBeVisible();
  });

  it("loads user-specific resource pages on demand and exposes pagination", async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => new Response(JSON.stringify({ status: "ready", records: url.includes("offset=25") ? [{ $id: "identity-26", provider: "google" }] : Array.from({ length: 25 }, (_, index) => ({ $id: `identity-${index + 1}`, providerEmail: `user-${index + 1}@example.com` })), total: 26, offset: url.includes("offset=25") ? 25 : 0, hasMore: !url.includes("offset=25") }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AdminUserInspector inspection={inspection} onBack={vi.fn()} onRefresh={vi.fn()} refreshing={false} />);
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Linked identities" }));
    expect(await screen.findByText(/Showing 1–25/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Next records" }));
    await waitFor(() => expect(fetchMock).toHaveBeenLastCalledWith(expect.stringContaining("/student-1?resource=identities&offset=25"), expect.any(Object)));
    expect((await screen.findAllByText("identity-26"))[0]).toBeVisible();
    expect(screen.getByRole("button", { name: "Next records" })).toBeDisabled();
  });

  it("does not misrepresent unavailable account preferences as empty", () => {
    render(<AdminUserInspector inspection={{ ...inspection, account: { status: "unavailable", data: null, message: "Read permission is missing." } }} onBack={vi.fn()} onRefresh={vi.fn()} refreshing={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Academics & preferences" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Read permission is missing.");
    expect(screen.queryByText("No saved fields.")).not.toBeInTheDocument();
  });

  it("lets the administrator inspect accounts with no saved plan and browse beyond the first page", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string) => new Response(JSON.stringify({ users: [{ userId: url.includes("offset=25") ? "student-26" : "student-1", name: "Student", email: "student@example.com", status: true, emailVerification: false, labels: [] }], total: 26, offset: url.includes("offset=25") ? 25 : 0, hasMore: !url.includes("offset=25") }), { status: 200 })));
    const inspect = vi.fn();
    render(<AdminUserDirectory onInspect={inspect} inspectingUserId={null} />);
    fireEvent.click(await screen.findByRole("button", { name: "Inspect user" }));
    expect(inspect).toHaveBeenCalledWith("student-1");
    expect(screen.getByRole("button", { name: "Next users" })).toBeEnabled();
    fireEvent.change(screen.getByRole("textbox", { name: "Search users" }), { target: { value: "student@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(fetch).toHaveBeenLastCalledWith(expect.stringContaining("search=student%40example.com&offset=0"), expect.any(Object)));
  });
});
