import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser, TimetableStyle } from "@/lib/appwrite";
import type { CampusId } from "@/lib/campus";

const appwrite = vi.hoisted(() => ({
  getLinkedGoogleIdentity: vi.fn(),
  readCourseGroupAssignments: vi.fn(() => ({})),
  readAcademicProfile: vi.fn(() => ({ facultyId: null, majorId: null, pathwayId: null, currentPlanYear: 1, currentPlanTerm: 1 })),
  readCourseProgress: vi.fn(() => ({})),
  saveAcademicProfilePreference: vi.fn(),
  saveCourseGroupAssignmentsPreference: vi.fn(),
  saveCourseProgressPreference: vi.fn(),
  saveCampusPreference: vi.fn(),
  saveRealtimeSyncPreference: vi.fn(),
  saveTimetableStyle: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  signUp: vi.fn(),
  signInWithGoogleIdToken: vi.fn(),
  unlinkGoogleIdentity: vi.fn(),
  requestPasswordRecovery: vi.fn(),
  resendEmailOtp: vi.fn(),
  verifyEmailOtp: vi.fn(),
  getAuthenticationErrorKind: vi.fn(() => "server"),
  getPasswordRecoveryErrorKind: vi.fn(() => "server"),
}));

vi.mock("@/lib/appwrite", () => ({
  isAppwriteConfigured: true,
  DEFAULT_TIMETABLE_STYLE: "classic",
  MIN_PASSWORD_LENGTH: 8,
  getLinkedGoogleIdentity: appwrite.getLinkedGoogleIdentity,
  readAcademicProfile: appwrite.readAcademicProfile,
  readCourseGroupAssignments: appwrite.readCourseGroupAssignments,
  readCourseProgress: appwrite.readCourseProgress,
  saveAcademicProfilePreference: appwrite.saveAcademicProfilePreference,
  saveCourseGroupAssignmentsPreference: appwrite.saveCourseGroupAssignmentsPreference,
  saveCourseProgressPreference: appwrite.saveCourseProgressPreference,
  saveCampusPreference: appwrite.saveCampusPreference,
  saveRealtimeSyncPreference: appwrite.saveRealtimeSyncPreference,
  saveTimetableStyle: appwrite.saveTimetableStyle,
  signIn: appwrite.signIn,
  signOut: appwrite.signOut,
  signUp: appwrite.signUp,
  signInWithGoogleIdToken: appwrite.signInWithGoogleIdToken,
  unlinkGoogleIdentity: appwrite.unlinkGoogleIdentity,
  requestPasswordRecovery: appwrite.requestPasswordRecovery,
  resendEmailOtp: appwrite.resendEmailOtp,
  verifyEmailOtp: appwrite.verifyEmailOtp,
  getAuthenticationErrorKind: appwrite.getAuthenticationErrorKind,
  getPasswordRecoveryErrorKind: appwrite.getPasswordRecoveryErrorKind,
}));

import AuthMenu from "@/components/AuthMenu";

vi.mock("@/lib/curriculum-client", async () => {
  const { CURRICULUM_FACULTIES, CURRICULUM_PROGRAMS } = await import("@/lib/curriculum");
  return {
    loadCurriculumCatalog: async () => ({ faculties: CURRICULUM_FACULTIES, programs: CURRICULUM_PROGRAMS }),
    loadCurriculumProgram: async (id: string) => CURRICULUM_PROGRAMS.find((program) => program.id === id) ?? null,
  };
});

vi.mock("@/components/GoogleSignInButton", () => ({
  default: (props: { label: string; disabled: boolean; onCredential: (token: string, nonce: string) => Promise<void> }) => (
    <button disabled={props.disabled} onClick={() => void props.onCredential("google-id-token", "google-nonce")} type="button">{props.label}</button>
  ),
}));

const user = {
  $id: "account-a",
  email: "a@example.test",
  passwordUpdate: "2026-09-01T00:00:00.000+00:00",
  prefs: { campusId: 2 },
} as unknown as AuthUser;

function renderMenu(
  campusId: CampusId | null = 2,
  timetableStyle: TimetableStyle = "classic",
  accountUser: AuthUser = user,
  realtimeSync = false,
  language: "en" | "th" = "th",
) {
  const onCampusChange = vi.fn<(campusId: CampusId | null) => void>();
  const onTimetableStyleChange = vi.fn<(style: TimetableStyle) => void>();
  const onRealtimeSyncChange = vi.fn<(enabled: boolean) => void>();
  const onUserUpdated = vi.fn<(updated: AuthUser) => void>();
  const view = render(
    <AuthMenu
      campusId={campusId}
      isLoading={false}
      language={language}      onAuthenticated={vi.fn()}
      onCampusChange={onCampusChange}      onSignedOut={vi.fn()}
      onTimetableStyleChange={onTimetableStyleChange}
      onUserUpdated={onUserUpdated}
      timetableStyle={timetableStyle}
      realtimeSync={realtimeSync}
      onRealtimeSyncChange={onRealtimeSyncChange}
      user={accountUser}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: accountUser.email }));
  return { ...view, onCampusChange, onTimetableStyleChange, onRealtimeSyncChange, onUserUpdated };
}

function renderLoggedOut(language: "en" | "th" = "th") {
  const onAuthenticated = vi.fn();
  const view = render(
    <AuthMenu
      campusId={null}
      isLoading={false}
      language={language}      onAuthenticated={onAuthenticated}
      onCampusChange={vi.fn()}      onSignedOut={vi.fn()}
      onTimetableStyleChange={vi.fn()}
      onUserUpdated={vi.fn()}
      timetableStyle="classic"
      user={null}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: language === "th" ? "เข้าสู่ระบบ" : "Log in" }));
  return { ...view, dialog: within(screen.getByRole("dialog")), onAuthenticated };
}

async function openEmailOtp(language: "en" | "th" = "en") {
  appwrite.signIn.mockResolvedValueOnce({
    kind: "email-verification-required", userId: user.$id, email: user.email,
  });
  const menu = renderLoggedOut(language);
  fireEvent.change(menu.dialog.getByLabelText(language === "th" ? "อีเมล" : "Email"), { target: { value: user.email } });
  fireEvent.change(menu.dialog.getByLabelText(language === "th" ? "รหัสผ่าน" : "Password"), { target: { value: "test-password" } });
  fireEvent.submit(menu.dialog.getByLabelText(language === "th" ? "รหัสผ่าน" : "Password").closest("form")!);
  const input = await menu.dialog.findByRole("textbox", { name: language === "th" ? "รหัสยืนยันอีเมล" : "Email verification code" });
  return { ...menu, input };
}

function campusSelect() {
  return screen.getByRole("combobox", { name: "ศูนย์การศึกษาของฉัน" });
}

function timetableSelect() {
  return screen.getByRole("combobox", { name: "รูปแบบตารางเรียน" });
}

describe("AuthMenu account settings", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    document.documentElement.dataset.theme = "light";
    appwrite.getLinkedGoogleIdentity.mockReset().mockResolvedValue(null);
    appwrite.saveCampusPreference.mockReset().mockResolvedValue(user);
    appwrite.saveTimetableStyle.mockReset().mockResolvedValue(user);
    appwrite.signIn.mockReset();
    appwrite.signOut.mockReset();
    appwrite.signUp.mockReset();
    appwrite.signInWithGoogleIdToken.mockReset().mockResolvedValue(user);
    appwrite.unlinkGoogleIdentity.mockReset().mockResolvedValue(undefined);
    appwrite.requestPasswordRecovery.mockReset().mockResolvedValue(undefined);
    appwrite.resendEmailOtp.mockReset().mockResolvedValue(undefined);
    appwrite.verifyEmailOtp.mockReset().mockResolvedValue(user);
    appwrite.getAuthenticationErrorKind.mockReset().mockReturnValue("server");
    appwrite.getPasswordRecoveryErrorKind.mockReset().mockReturnValue("server");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("waits for the real OTP result, then shows confirmation before completing login", async () => {
    let finishVerification!: (verifiedUser: AuthUser) => void;
    appwrite.verifyEmailOtp.mockImplementationOnce(() => new Promise<AuthUser>((resolve) => { finishVerification = resolve; }));
    const { dialog, input, onAuthenticated } = await openEmailOtp();
    vi.useFakeTimers();

    fireEvent.change(input, { target: { value: "12 34-56" } });
    expect(input).toHaveValue("123456");
    fireEvent.click(dialog.getByRole("button", { name: "Verify email" }));
    expect(appwrite.verifyEmailOtp).toHaveBeenCalledWith(user.$id, "123456");
    expect(dialog.getByRole("status")).toHaveTextContent("Verifying...");
    expect(input).toHaveAttribute("readonly");
    expect(onAuthenticated).not.toHaveBeenCalled();

    await act(async () => { finishVerification(user); });
    expect(dialog.getByRole("status")).toHaveTextContent("Verified");
    expect(onAuthenticated).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    expect(onAuthenticated).toHaveBeenCalledExactlyOnceWith(user);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps a rejected code editable and resets confirmation when resending", async () => {
    appwrite.verifyEmailOtp.mockRejectedValueOnce(new Error("invalid code"));
    appwrite.getAuthenticationErrorKind.mockReturnValueOnce("invalid-credentials");
    const { dialog, input, onAuthenticated } = await openEmailOtp();
    fireEvent.change(input, { target: { value: "123456" } });
    fireEvent.click(dialog.getByRole("button", { name: "Verify email" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent("incorrect or expired");
    expect(input).toHaveValue("123456");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).not.toHaveAttribute("readonly");
    expect(dialog.getByRole("status")).toBeEmptyDOMElement();
    expect(onAuthenticated).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "654321" } });
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-invalid");
    fireEvent.click(dialog.getByRole("button", { name: "Resend code" }));
    await waitFor(() => expect(input).toHaveValue(""));
    expect(appwrite.resendEmailOtp).toHaveBeenCalledWith({
      kind: "email-verification-required", userId: user.$id, email: user.email,
    });
    expect(dialog.getByText(/A new code was sent/)).toBeInTheDocument();
  });

  it("uses Thai confirmation and skips the animation pause for reduced motion", async () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
    const { dialog, input, onAuthenticated } = await openEmailOtp("th");
    vi.useFakeTimers();
    fireEvent.change(input, { target: { value: "123456" } });
    fireEvent.click(dialog.getByRole("button", { name: "ยืนยันอีเมล" }));
    await act(async () => {});
    expect(dialog.getByRole("status")).toHaveTextContent("ยืนยันแล้ว");
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(onAuthenticated).toHaveBeenCalledExactlyOnceWith(user);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("cancels pending confirmation when the OTP screen unmounts", async () => {
    const { dialog, input, onAuthenticated, unmount } = await openEmailOtp();
    vi.useFakeTimers();
    fireEvent.change(input, { target: { value: "123456" } });
    fireEvent.click(dialog.getByRole("button", { name: "Verify email" }));
    await act(async () => {});
    expect(dialog.getByRole("status")).toHaveTextContent("Verified");
    unmount();
    await act(async () => { await vi.runAllTimersAsync(); });
    expect(onAuthenticated).not.toHaveBeenCalled();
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

  it("clears the preference when the user picks no campus", async () => {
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
    expect(await screen.findByRole("alert")).toHaveTextContent("บันทึกการตั้งค่าไม่สำเร็จ");
  });

  it("defaults the timetable to the hourly layout and saves a switch to periods", async () => {
    const { onTimetableStyleChange } = renderMenu(2);

    expect(timetableSelect()).toHaveValue("classic");

    fireEvent.change(timetableSelect(), { target: { value: "period" } });

    expect(onTimetableStyleChange).toHaveBeenCalledWith("period");
    await waitFor(() => expect(appwrite.saveTimetableStyle).toHaveBeenCalledWith(user, "period"));
  });

  it("puts the old timetable back and explains when the save fails", async () => {
    appwrite.saveTimetableStyle.mockRejectedValue(new Error("offline"));
    const { onTimetableStyleChange } = renderMenu(2);

    fireEvent.change(timetableSelect(), { target: { value: "period" } });

    expect(onTimetableStyleChange).toHaveBeenNthCalledWith(1, "period");
    await waitFor(() => expect(onTimetableStyleChange).toHaveBeenNthCalledWith(2, "classic"));
    expect(await screen.findByRole("alert")).toHaveTextContent("บันทึกการตั้งค่าไม่สำเร็จ");
  });

  it("omits Liquid Glass even when an older account has the preference enabled", () => {
    renderMenu(2, "classic", { ...user, prefs: { ...user.prefs, liquidGlass: true } } as AuthUser);
    expect(screen.queryByRole("switch", { name: "Liquid Glass" })).not.toBeInTheDocument();
  });

  // Every prefs write replaces the whole object and is rebuilt from user.prefs,
  // so a stale user here would silently drop the setting saved just before.
  it("hands the refreshed user back so one setting cannot clobber another", async () => {
    const savedUser = { ...user, prefs: { campusId: 3 } } as unknown as AuthUser;
    appwrite.saveCampusPreference.mockResolvedValue(savedUser);
    const { onUserUpdated } = renderMenu(2);

    fireEvent.change(campusSelect(), { target: { value: "3" } });

    await waitFor(() => expect(onUserUpdated).toHaveBeenCalledWith(savedUser));
  });

  it("does not offer the settings before sign-in", () => {
    render(
      <AuthMenu
        campusId={null}
        isLoading={false}
        language="th"        onAuthenticated={vi.fn()}
        onCampusChange={vi.fn()}        onSignedOut={vi.fn()}
        onTimetableStyleChange={vi.fn()}
        onUserUpdated={vi.fn()}
        timetableStyle="classic"
        user={null}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "เข้าสู่ระบบ" }));

    expect(screen.queryByRole("combobox", { name: "ศูนย์การศึกษาของฉัน" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "รูปแบบตารางเรียน" })).not.toBeInTheDocument();
    expect(screen.queryByText("ข้อมูลการศึกษา")).not.toBeInTheDocument();
  });

  it("offers Google for both login and registration through the same safe account flow", async () => {
    const { dialog, onAuthenticated } = renderLoggedOut("en");

    expect(dialog.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "New here? Create an account" }));
    fireEvent.click(dialog.getByRole("button", { name: "Continue with Google" }));

    expect(appwrite.signInWithGoogleIdToken).toHaveBeenCalledWith("google-id-token", "google-nonce");
    expect(dialog.getByText(/matches an existing account/)).toBeInTheDocument();
    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledWith(user));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lets a signed-in user link Google to the current account", async () => {
    const { onUserUpdated } = renderMenu();

    fireEvent.click(await screen.findByRole("button", { name: "เชื่อมบัญชี Google" }));

    expect(appwrite.signInWithGoogleIdToken).toHaveBeenCalledWith("google-id-token", "google-nonce");
    await waitFor(() => expect(onUserUpdated).toHaveBeenCalledWith(user));
    expect(screen.getByRole("button", { name: "ออกจากระบบ" })).toBeInTheDocument();
  });

  it("keeps the dialog open and never authenticates when Google session creation fails", async () => {
    appwrite.signInWithGoogleIdToken.mockRejectedValueOnce(new Error("private provider token"));
    const { dialog, onAuthenticated } = renderLoggedOut("en");
    fireEvent.click(dialog.getByRole("button", { name: "Continue with Google" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("temporarily unavailable");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(onAuthenticated).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain("private provider token");
  });

  it("shows the connected Google identity without exposing provider tokens", async () => {
    appwrite.getLinkedGoogleIdentity.mockResolvedValueOnce({ id: "identity-a", email: "google@example.test" });
    renderMenu();

    expect(await screen.findByText(/google@example.test/)).toBeInTheDocument();
    expect(screen.getByText("เชื่อมแล้ว")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "เชื่อมบัญชี Google" })).not.toBeInTheDocument();
  });

  it("does not blame an email password when Google rejects an ID token", async () => {
    appwrite.signInWithGoogleIdToken.mockRejectedValueOnce(new Error("private token detail"));
    appwrite.getAuthenticationErrorKind.mockReturnValueOnce("invalid-credentials");
    const { dialog, onAuthenticated } = renderLoggedOut("en");
    fireEvent.click(dialog.getByRole("button", { name: "Continue with Google" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Google sign-in or linking did not complete");
    expect(onAuthenticated).not.toHaveBeenCalled();
  });

  it("requires confirmation and unlinks Google without deleting the account", async () => {
    appwrite.getLinkedGoogleIdentity.mockResolvedValueOnce({ id: "identity-a", email: "google@example.test" });
    renderMenu();

    fireEvent.click(await screen.findByRole("button", { name: "ยกเลิกการเชื่อม Google" }));

    expect(appwrite.unlinkGoogleIdentity).not.toHaveBeenCalled();
    expect(screen.getByText("ยืนยันยกเลิกการเชื่อม Google")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ยืนยันยกเลิกการเชื่อม" }));

    await waitFor(() => expect(appwrite.unlinkGoogleIdentity).toHaveBeenCalledWith("identity-a"));
    expect(await screen.findByRole("status")).toHaveTextContent("ยกเลิกการเชื่อม Google แล้ว");
    expect(screen.getByRole("button", { name: "เชื่อมบัญชี Google" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ออกจากระบบ" })).toBeInTheDocument();
  });

  it("keeps Google linked and shows a safe error when unlinking fails", async () => {
    appwrite.getLinkedGoogleIdentity.mockResolvedValueOnce({ id: "identity-a", email: "google@example.test" });
    appwrite.unlinkGoogleIdentity.mockRejectedValueOnce(new Error("private provider detail"));
    appwrite.getAuthenticationErrorKind.mockReturnValueOnce("rate-limit");
    renderMenu();

    fireEvent.click(await screen.findByRole("button", { name: "ยกเลิกการเชื่อม Google" }));
    fireEvent.click(screen.getByRole("button", { name: "ยืนยันยกเลิกการเชื่อม" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("ส่งคำขอถี่เกินไป");
    expect(screen.getByText("เชื่อมแล้ว")).toBeInTheDocument();
    expect(screen.queryByText("private provider detail")).not.toBeInTheDocument();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("blocks unlinking for a Google-only account and offers password setup", async () => {
    const googleOnlyUser = { ...user, passwordUpdate: "" } as AuthUser;
    appwrite.getLinkedGoogleIdentity.mockResolvedValueOnce({ id: "identity-a", email: "google@example.test" });
    renderMenu(2, "classic", googleOnlyUser);

    expect(await screen.findByText(/ต้องตั้งรหัสผ่านก่อน/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "ยกเลิกการเชื่อม Google" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ส่งลิงก์ตั้งรหัสผ่าน" }));

    await waitFor(() => expect(appwrite.requestPasswordRecovery).toHaveBeenCalledWith("a@example.test"));
    expect(await screen.findByRole("status")).toHaveTextContent("ส่งลิงก์ตั้งรหัสผ่านแล้ว");
    expect(appwrite.unlinkGoogleIdentity).not.toHaveBeenCalled();
  });

  it("explains a cancelled Google callback without exposing provider details", async () => {
    window.history.replaceState({}, "", "/?oauth=google-login-failure&error=access_denied&error_description=private");
    render(
      <AuthMenu
        campusId={null}
        isLoading={false}
        language="en"        onAuthenticated={vi.fn()}
        onCampusChange={vi.fn()}        onSignedOut={vi.fn()}
        onTimetableStyleChange={vi.fn()}
        onUserUpdated={vi.fn()}
        timetableStyle="classic"
        user={null}
      />,
    );

    const callbackDialog = await screen.findByRole("dialog");
    expect(within(callbackDialog).getByRole("alert")).toHaveTextContent("Google sign-in was cancelled or permission was denied");
    expect(within(callbackDialog).getByRole("alert")).not.toHaveTextContent("private");
    expect(window.location.search).toBe("");

    fireEvent.click(within(callbackDialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("explains when a Google identity is already linked to another account", async () => {
    const upstreamError = encodeURIComponent(JSON.stringify({
      code: 409,
      message: "private Appwrite detail",
      type: "user_already_exists",
    }));
    window.history.replaceState({}, "", `/?oauth=google-link-failure&error=${upstreamError}`);
    renderMenu();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("บัญชี Google นี้ถูกเชื่อมกับบัญชี TU Class Check อื่นอยู่แล้ว");
    expect(alert).not.toHaveTextContent("private Appwrite detail");
    expect(window.location.search).toBe("");
  });

  it("shows invalid credentials as a normal form error without a console error", async () => {
    appwrite.signIn.mockRejectedValueOnce(new Error("invalid credentials"));
    appwrite.getAuthenticationErrorKind.mockReturnValueOnce("invalid-credentials");
    const { dialog } = renderLoggedOut();

    fireEvent.change(dialog.getByLabelText("อีเมล"), { target: { value: "student@example.test" } });
    fireEvent.change(dialog.getByLabelText("รหัสผ่าน"), { target: { value: "wrong-password" } });
    fireEvent.click(dialog.getByRole("button", { name: "เข้าสู่ระบบ" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
    expect(console.error).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("explains when signup uses an email that already has an account", async () => {
    appwrite.signUp.mockRejectedValueOnce(new Error("account exists"));
    appwrite.getAuthenticationErrorKind.mockReturnValueOnce("already-exists");
    const { dialog } = renderLoggedOut("en");
    fireEvent.click(dialog.getByRole("button", { name: "New here? Create an account" }));

    fireEvent.change(dialog.getByLabelText("Email"), { target: { value: "student@example.test" } });
    fireEvent.change(dialog.getByLabelText("Password"), { target: { value: "valid-password" } });
    fireEvent.change(dialog.getByLabelText("Confirm password"), { target: { value: "valid-password" } });
    fireEvent.click(dialog.getByRole("button", { name: "Create account" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent("An account already uses this email");
    expect(console.error).not.toHaveBeenCalled();
  });

  it("requires matching passwords before creating an account and keeps feedback current", async () => {
    appwrite.signUp.mockResolvedValueOnce({ kind: "email-verification-required", userId: user.$id, email: user.email });
    const { dialog } = renderLoggedOut("en");
    fireEvent.click(dialog.getByRole("button", { name: "New here? Create an account" }));
    const password = dialog.getByLabelText("Password");
    const confirmation = dialog.getByLabelText("Confirm password");
    fireEvent.change(dialog.getByLabelText("Email"), { target: { value: user.email } });
    fireEvent.change(password, { target: { value: "RiverMeadow9!" } });
    fireEvent.change(confirmation, { target: { value: "RiverMeadow8!" } });
    expect(confirmation).not.toHaveAttribute("aria-invalid");
    fireEvent.submit(password.closest("form")!);
    expect(appwrite.signUp).not.toHaveBeenCalled();
    expect(dialog.getByRole("alert")).toHaveTextContent("Passwords do not match");
    expect(confirmation).toHaveAttribute("aria-invalid", "true");
    expect(confirmation).toHaveFocus();

    fireEvent.change(confirmation, { target: { value: "RiverMeadow9!" } });
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument();
    expect(dialog.getByRole("status")).toHaveTextContent("Passwords match");
    fireEvent.change(password, { target: { value: "RiverMeadow7!" } });
    expect(confirmation).toHaveAttribute("aria-invalid", "true");
    fireEvent.change(confirmation, { target: { value: "RiverMeadow7!" } });
    fireEvent.click(dialog.getByRole("button", { name: "Create account" }));
    expect(appwrite.signUp).toHaveBeenCalledExactlyOnceWith(user.email, "RiverMeadow7!");
    expect(await dialog.findByRole("textbox", { name: "Email verification code" })).toHaveValue("");
    expect(dialog.queryByLabelText("Confirm password")).not.toBeInTheDocument();
  });

  it("shows password strength only during registration and supports visibility controls", () => {
    const { dialog } = renderLoggedOut("en");
    expect(dialog.queryByRole("meter")).not.toBeInTheDocument();
    expect(dialog.queryByLabelText("Confirm password")).not.toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "New here? Create an account" }));
    const password = dialog.getByLabelText("Password");
    const confirmation = dialog.getByLabelText("Confirm password");
    expect(dialog.getByRole("meter", { name: "Password strength" })).toHaveAttribute("aria-valuenow", "0");
    fireEvent.change(password, { target: { value: "password123!" } });
    expect(dialog.getByRole("meter")).toHaveAttribute("aria-valuetext", "Weak");
    fireEvent.change(password, { target: { value: "RiverMeadow9!" } });
    expect(dialog.getByRole("meter")).toHaveAttribute("aria-valuetext", "Strong");
    fireEvent.click(dialog.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
    expect(confirmation).toHaveAttribute("type", "password");
    fireEvent.click(dialog.getByRole("button", { name: "Show confirmed password" }));
    expect(confirmation).toHaveAttribute("type", "text");
    fireEvent.click(dialog.getByRole("button", { name: "Hide password" }));
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveAttribute("autocomplete", "new-password");
    expect(confirmation).toHaveAttribute("autocomplete", "new-password");

    fireEvent.click(dialog.getByRole("button", { name: "Already have an account? Log in" }));
    expect(dialog.queryByRole("meter")).not.toBeInTheDocument();
    expect(dialog.getByLabelText("Password")).toHaveValue("");
    fireEvent.click(dialog.getByRole("button", { name: "New here? Create an account" }));
    expect(dialog.getByLabelText("Confirm password")).toHaveValue("");
  });

  it("explains password strength and confirmation errors in Thai", () => {
    const { dialog } = renderLoggedOut("th");
    fireEvent.click(dialog.getByRole("button", { name: "ยังไม่มีบัญชี? สร้างบัญชี" }));
    fireEvent.change(dialog.getByLabelText("รหัสผ่าน"), { target: { value: "RiverMeadow9!" } });
    expect(dialog.getByRole("meter", { name: "ความแข็งแรงของรหัสผ่าน" })).toHaveAttribute("aria-valuetext", "แข็งแรง");
    const confirmation = dialog.getByLabelText("ยืนยันรหัสผ่าน");
    fireEvent.change(confirmation, { target: { value: "another-password" } });
    fireEvent.blur(confirmation);
    expect(dialog.getByRole("alert")).toHaveTextContent("รหัสผ่านไม่ตรงกัน");
  });

  it("keeps the same form, email, password, and Google control through repeated mode changes", () => {
    const { dialog } = renderLoggedOut("en");
    const email = dialog.getByLabelText("Email");
    const password = dialog.getByLabelText("Password");
    const form = password.closest("form");
    const googleButton = dialog.getByRole("button", { name: "Continue with Google" });
    fireEvent.change(email, { target: { value: user.email } });
    fireEvent.change(password, { target: { value: "sample-password" } });
    fireEvent.click(dialog.getByRole("button", { name: "Show password" }));

    for (let index = 0; index < 3; index++) {
      fireEvent.click(dialog.getByRole("button", { name: "New here? Create an account" }));
      expect(dialog.getByLabelText("Email")).toBe(email);
      expect(dialog.getByLabelText("Password")).toBe(password);
      expect(password.closest("form")).toBe(form);
      expect(password).toHaveAttribute("type", "password");
      expect(dialog.getByLabelText("Confirm password")).toBeInTheDocument();
      fireEvent.click(dialog.getByRole("button", { name: "Already have an account? Log in" }));
      expect(dialog.getByLabelText("Password")).toBe(password);
      expect(dialog.queryByLabelText("Confirm password")).not.toBeInTheDocument();
      expect(dialog.getByRole("button", { name: "Continue with Google" })).toBe(googleButton);
    }
    expect(email).toHaveValue(user.email);
    expect(password).toHaveValue("");
  });
  it("switches modes immediately with reduced motion and keeps Google sign-in mounted", () => {
    const original = Object.getOwnPropertyDescriptor(document, "startViewTransition");
    const startTransition = vi.fn();
    Object.defineProperty(document, "startViewTransition", { configurable: true, value: startTransition });
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
    try {
      const { dialog } = renderLoggedOut("en");
      const googleButton = dialog.getByRole("button", { name: "Continue with Google" });
      fireEvent.click(dialog.getByRole("button", { name: "New here? Create an account" }));
      expect(dialog.getByLabelText("Confirm password")).toBeInTheDocument();
      fireEvent.click(dialog.getByRole("button", { name: "Already have an account? Log in" }));
      expect(dialog.queryByLabelText("Confirm password")).not.toBeInTheDocument();
      expect(startTransition).not.toHaveBeenCalled();
      expect(dialog.getByRole("button", { name: "Continue with Google" })).toBe(googleButton);
    } finally {
      if (original) Object.defineProperty(document, "startViewTransition", original);
      else Reflect.deleteProperty(document, "startViewTransition");
    }
  });

  it("morphs to recovery and back without replacing the form, email, or submit button", () => {
    const { dialog } = renderLoggedOut("en");
    const email = dialog.getByLabelText("Email");
    const form = email.closest("form");
    const submitButton = dialog.getByRole("button", { name: "Log in" });
    const googleButton = dialog.getByRole("button", { name: "Continue with Google" });
    fireEvent.change(email, { target: { value: user.email } });

    for (let index = 0; index < 3; index++) {
      fireEvent.change(dialog.getByLabelText("Password"), { target: { value: "old-password" } });
      fireEvent.click(dialog.getByRole("button", { name: "Forgot password" }));
      expect(dialog.getByRole("heading", { name: "Forgot password" })).toBeInTheDocument();
      expect(dialog.getByLabelText("Email")).toBe(email);
      expect(email.closest("form")).toBe(form);
      expect(email).toHaveValue(user.email);
      expect(dialog.getByRole("button", { name: "Send reset link" })).toBe(submitButton);
      expect(dialog.getByRole("button", { name: "Continue with Google" })).toBe(googleButton);
      expect(dialog.queryByLabelText("Password")).not.toBeInTheDocument();

      fireEvent.click(dialog.getByRole("button", { name: "Back to login" }));
      expect(dialog.getByRole("button", { name: "Log in" })).toBe(submitButton);
      expect(dialog.getByLabelText("Email")).toBe(email);
      expect(dialog.getByLabelText("Password")).toHaveValue("");
      expect(dialog.getByLabelText("Password")).toBeEnabled();
    }
  });

  it("allows recovery during the password exit animation and prevents duplicate requests", async () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(120);
    vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
    let finishRecovery!: () => void;
    appwrite.requestPasswordRecovery.mockImplementationOnce(() => new Promise<void>((resolve) => { finishRecovery = resolve; }));
    const { dialog, onAuthenticated } = renderLoggedOut("en");
    const email = dialog.getByLabelText("Email");
    const password = dialog.getByLabelText("Password");
    const form = email.closest("form")!;
    fireEvent.change(email, { target: { value: user.email } });
    fireEvent.click(dialog.getByRole("button", { name: "Forgot password" }));

    expect(password).toBeInTheDocument();
    expect(password).toBeDisabled();
    expect(password.closest("[inert]")).not.toBeNull();
    expect(form.checkValidity()).toBe(true);
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(appwrite.requestPasswordRecovery).toHaveBeenCalledExactlyOnceWith(user.email);
    expect(dialog.getByRole("button", { name: "Sending..." })).toBeDisabled();
    expect(dialog.getByRole("button", { name: "Back to login" })).toBeDisabled();

    await act(async () => { finishRecovery(); });
    expect(dialog.getByRole("status")).toHaveTextContent("If an account exists");
    expect(dialog.getByRole("button", { name: "Check your email" })).toBeDisabled();
    fireEvent.submit(form);
    expect(appwrite.requestPasswordRecovery).toHaveBeenCalledTimes(1);
    expect(appwrite.signIn).not.toHaveBeenCalled();
    expect(appwrite.signUp).not.toHaveBeenCalled();
    expect(onAuthenticated).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Back to login" }));
    expect(dialog.getByLabelText("Email")).toBe(email);
    expect(email).toBeEnabled();
    expect(dialog.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  it("keeps recovery editable after a network failure and shows the same success for an unknown email", async () => {
    appwrite.requestPasswordRecovery.mockRejectedValueOnce(new Error("offline"));
    appwrite.getPasswordRecoveryErrorKind.mockReturnValueOnce("network");
    const { dialog } = renderLoggedOut("en");
    const email = dialog.getByLabelText("Email");
    fireEvent.change(email, { target: { value: user.email } });
    fireEvent.click(dialog.getByRole("button", { name: "Forgot password" }));
    fireEvent.click(dialog.getByRole("button", { name: "Send reset link" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("Check your connection");
    expect(email).toBeEnabled();
    appwrite.requestPasswordRecovery.mockRejectedValueOnce(new Error("missing account"));
    appwrite.getPasswordRecoveryErrorKind.mockReturnValueOnce("not-found");
    fireEvent.click(dialog.getByRole("button", { name: "Send reset link" }));
    expect(await dialog.findByRole("status")).toHaveTextContent("If an account exists");
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument();
    await waitFor(() => expect(dialog.getByRole("button", { name: "Back to login" })).toHaveFocus());
  });

  it("hides realtime sync and skips its status request while the feature is switched off", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    vi.stubGlobal("fetch", fetchMock);
    renderMenu();
    await screen.findByRole("switch", { name: /ซิงก์ตารางแบบเรียลไทม์/i }).then(
      () => { throw new Error("realtime switch should be hidden"); },
      () => undefined,
    );
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/api/realtime-sync/session"))).toBe(false);
  });

  it("keeps realtime sync off by default and saves it when toggled", async () => {

    vi.stubEnv("NEXT_PUBLIC_REALTIME_SYNC_ENABLED", "true");
    appwrite.saveRealtimeSyncPreference.mockResolvedValueOnce({
      ...user,
      prefs: { ...user.prefs, realtimeScheduleSync: true },
    });
    const { onRealtimeSyncChange, onUserUpdated } = renderMenu();

    const realtimeSwitch = screen.getByRole("switch", { name: /ซิงก์ตารางแบบเรียลไทม์/i });
    expect(realtimeSwitch).toHaveAttribute("aria-checked", "false");

    fireEvent.click(realtimeSwitch);

    expect(onRealtimeSyncChange).toHaveBeenCalledWith(true);
    expect(appwrite.saveRealtimeSyncPreference).toHaveBeenCalledWith(user, true);
    await waitFor(() => expect(onUserUpdated).toHaveBeenCalled());
  });

  it("describes realtime sync without requiring a page refresh in both languages", () => {


    vi.stubEnv("NEXT_PUBLIC_REALTIME_SYNC_ENABLED", "true");
    const thaiMenu = renderMenu();
    expect(screen.getByText("ซิงก์ตารางระหว่าง 2 อุปกรณ์ทันทีแบบไม่ต้องรีหน้าเว็บ")).toBeInTheDocument();

    thaiMenu.unmount();
    renderMenu(2, "classic", user, false, "en");
    expect(screen.getByText("Sync schedules instantly between 2 devices without refreshing the webpage")).toBeInTheDocument();
  });

  it("displays realtime active capacity when session status resolves", async () => {


    vi.stubEnv("NEXT_PUBLIC_REALTIME_SYNC_ENABLED", "true");
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockImplementation((url) => {
      if (typeof url === "string" && url.includes("/api/realtime-sync/session")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ activeUsers: 120, maxUsers: 250, userActive: false, deviceCount: 0, maxDevices: 2 }),
        });
      }
      return Promise.reject(new Error("Unknown url"));
    });

    try {
      renderMenu();
      expect(await screen.findByText(/120\/250/)).toBeInTheDocument();
    } finally {
      global.fetch = originalFetch;
    }
  });
});
