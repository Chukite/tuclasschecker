import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/appwrite";
import type { CampusId } from "@/lib/campus";

const appwrite = vi.hoisted(() => ({
  saveCampusPreference: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  signUp: vi.fn(),
  requestPasswordRecovery: vi.fn(),
  getPasswordRecoveryErrorKind: vi.fn(() => "server"),
}));

vi.mock("@/lib/appwrite", () => ({
  isAppwriteConfigured: true,
  saveCampusPreference: appwrite.saveCampusPreference,
  signIn: appwrite.signIn,
  signOut: appwrite.signOut,
  signUp: appwrite.signUp,
  requestPasswordRecovery: appwrite.requestPasswordRecovery,
  getPasswordRecoveryErrorKind: appwrite.getPasswordRecoveryErrorKind,
}));

import AuthMenu from "@/components/AuthMenu";

const user = { $id: "account-a", email: "a@example.test", prefs: { campusId: 2 } } as unknown as AuthUser;

function renderMenu(campusId: CampusId | null = 2, onCampusChange = vi.fn()) {
  const view = render(
    <AuthMenu
      campusId={campusId}
      isLoading={false}
      language="th"
      onAuthenticated={vi.fn()}
      onCampusChange={onCampusChange}
      onSignedOut={vi.fn()}
      user={user}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /a@example.test/ }));
  return { ...view, onCampusChange };
}

function campusSelect() {
  return screen.getByRole("combobox", { name: "ศูนย์การศึกษาของฉัน" });
}

describe("AuthMenu campus setting", () => {
  beforeEach(() => {
    appwrite.saveCampusPreference.mockReset().mockResolvedValue(user);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the saved campus for a signed-in user", () => {
    renderMenu(2);

    expect(campusSelect()).toHaveValue("2");
  });

  it("saves a newly picked campus and moves the planner filter with it", async () => {
    const { onCampusChange } = renderMenu(2);

    fireEvent.change(campusSelect(), { target: { value: "3" } });

    expect(onCampusChange).toHaveBeenCalledWith(3);
    await waitFor(() => expect(appwrite.saveCampusPreference).toHaveBeenCalledWith(user, 3));
  });

  it("clears the preference when the user picks every campus", async () => {
    const { onCampusChange } = renderMenu(2);

    fireEvent.change(campusSelect(), { target: { value: "all" } });

    expect(onCampusChange).toHaveBeenCalledWith(null);
    await waitFor(() => expect(appwrite.saveCampusPreference).toHaveBeenCalledWith(user, null));
  });

  it("puts the old campus back and explains when the save fails", async () => {
    appwrite.saveCampusPreference.mockRejectedValue(new Error("offline"));
    const { onCampusChange } = renderMenu(2);

    fireEvent.change(campusSelect(), { target: { value: "3" } });

    expect(onCampusChange).toHaveBeenNthCalledWith(1, 3);
    await waitFor(() => expect(onCampusChange).toHaveBeenNthCalledWith(2, 2));
    expect(await screen.findByRole("alert")).toHaveTextContent("บันทึกศูนย์การศึกษาไม่สำเร็จ");
  });

  it("does not offer the setting before sign-in", () => {
    render(
      <AuthMenu
        campusId={null}
        isLoading={false}
        language="th"
        onAuthenticated={vi.fn()}
        onCampusChange={vi.fn()}
        onSignedOut={vi.fn()}
        user={null}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "เข้าสู่ระบบ" }));

    expect(screen.queryByRole("combobox", { name: "ศูนย์การศึกษาของฉัน" })).not.toBeInTheDocument();
  });
});
