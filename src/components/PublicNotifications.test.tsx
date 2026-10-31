import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationBanners, NotificationCenter, usePublicNotifications } from "./PublicNotifications";
import { notificationDismissalKey, type SiteNotification } from "@/lib/content-types";

const notice: SiteNotification = {
  id: "maintenance",
  titleTh: "ปิดปรับปรุง",
  titleEn: "Maintenance",
  bodyTh: "รายละเอียด",
  bodyEn: "Course data refresh tonight",
  severity: "warning",
  placement: "banner",
  showInBanner: true,
  showInNotificationCenter: false,
  isPublished: true,
  isDismissible: true,
  createdAt: "2026-07-15T00:00:00.000Z",
  updatedAt: "2026-07-15T01:00:00.000Z",
};

function Harness({ language = "en" as const }) {
  const state = usePublicNotifications(globalThis.fetch);
  return <><NotificationCenter {...state} language={language} /><NotificationBanners {...state} language={language} /></>;
}

describe("public notification UI", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ notifications: [notice] }) }));
  });

  it("renders public text as text, never executable HTML", async () => {
    const malicious = { ...notice, titleEn: "<script>alert(1)</script>" };
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ notifications: [malicious] }) } as Response);
    const { container } = render(<Harness />);
    expect(await screen.findByText("<script>alert(1)</script>")).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
  });

  it("keeps a version dismissed on the device and shows an updated version again", async () => {
    const first = render(<Harness />);
    fireEvent.click(await screen.findByRole("button", { name: "Dismiss Maintenance" }));
    expect(localStorage.getItem(notificationDismissalKey(notice))).toBe("1");
    expect(screen.queryByText("Maintenance")).not.toBeInTheDocument();
    first.unmount();

    const second = render(<Harness />);
    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("Maintenance")).not.toBeInTheDocument();
    second.unmount();

    const updated = { ...notice, updatedAt: "2026-07-16T01:00:00.000Z" };
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ notifications: [updated] }) } as Response);
    render(<Harness />);
    expect(await screen.findByText("Maintenance")).toBeInTheDocument();
  });

  it("shows a compact unread count for notification-center items", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ notifications: [{ ...notice, placement: "notification-center", showInBanner: false, showInNotificationCenter: true }] }) } as Response);
    render(<Harness />);
    const trigger = await screen.findByRole("button", { name: "1 notifications" });
    fireEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: "Notification center" })).toBeInTheDocument();
    expect(screen.getByText("Course data refresh tonight")).toBeInTheDocument();
  });

  it("can show one notification in both the banner and notification center", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ notifications: [{ ...notice, showInBanner: true, showInNotificationCenter: true }] }) } as Response);
    render(<Harness />);
    expect(await screen.findByText("Maintenance")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "1 notifications" }));
    expect(screen.getAllByText("Course data refresh tonight")).toHaveLength(2);
  });

  it("does not overlap refreshes when focus returns during a slow request", async () => {
    let finish!: (value: Response) => void;
    vi.mocked(fetch).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    const now = vi.spyOn(Date, "now").mockReturnValue(2_000);
    try {
      render(<Harness />);
      expect(fetch).toHaveBeenCalledOnce();
      now.mockReturnValue(4_000);
      fireEvent(window, new Event("focus"));
      expect(fetch).toHaveBeenCalledOnce();
      await act(async () => finish({ ok: true, json: async () => ({ notifications: [notice] }) } as Response));
      now.mockReturnValue(6_000);
      fireEvent(window, new Event("focus"));
      await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    } finally {
      now.mockRestore();
    }
  });
});
