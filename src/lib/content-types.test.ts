import { describe, expect, it } from "vitest";
import { isNotificationActive, localizedNotification, notificationDismissalKey, type SiteNotification } from "./content-types";

const notification: SiteNotification = {
  id: "notice",
  titleTh: "หัวข้อไทย",
  bodyTh: "เนื้อหาไทย",
  severity: "info",
  placement: "banner",
  showInBanner: true,
  showInNotificationCenter: false,
  isPublished: true,
  isDismissible: true,
  createdAt: "2026-07-15T00:00:00.000Z",
  updatedAt: "2026-07-15T01:00:00.000Z",
};

describe("notification public behavior", () => {
  it("falls back to Thai when English content is unavailable", () => {
    expect(localizedNotification(notification, "en")).toEqual({ title: "หัวข้อไทย", body: "เนื้อหาไทย" });
    expect(localizedNotification({ ...notification, titleEn: "English", bodyEn: "Body" }, "en")).toEqual({ title: "English", body: "Body" });
  });

  it("evaluates draft, scheduled, active, and expired windows", () => {
    const now = new Date("2026-07-16T00:00:00.000Z");
    expect(isNotificationActive(notification, now)).toBe(true);
    expect(isNotificationActive({ ...notification, isPublished: false }, now)).toBe(false);
    expect(isNotificationActive({ ...notification, startsAt: "2026-07-17T00:00:00.000Z" }, now)).toBe(false);
    expect(isNotificationActive({ ...notification, endsAt: "2026-07-15T00:00:00.000Z" }, now)).toBe(false);
  });

  it("versions dismissal keys by updatedAt", () => {
    expect(notificationDismissalKey(notification)).not.toBe(notificationDismissalKey({ ...notification, updatedAt: "2026-07-16T01:00:00.000Z" }));
  });
});
