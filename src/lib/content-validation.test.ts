import { describe, expect, it } from "vitest";
import { ContentValidationError, validateDonorShoutoutInput, validateMaintenanceModeInput, validateNotificationInput } from "./content-validation";

describe("admin content validation", () => {
  it("requires notification end time to follow start time", () => {
    expect(() => validateNotificationInput({
      titleTh: "ประกาศ",
      bodyTh: "รายละเอียด",
      severity: "warning",
      placement: "banner",
      showInBanner: true,
      showInNotificationCenter: true,
      isPublished: false,
      isDismissible: true,
      startsAt: "2026-07-16T12:00:00.000Z",
      endsAt: "2026-07-16T11:00:00.000Z",
    })).toThrow(ContentValidationError);
  });

  it("allows optional donor message, label, and date to remain empty", () => {
    expect(validateDonorShoutoutInput({
      displayName: "Anonymous Supporter",
      message: "",
      donationLabel: "",
      donationAmount: "250.50",
      donatedAt: "",
      isAnonymous: true,
      isPublished: false,
      displayOrder: 0,
    })).toMatchObject({ message: undefined, donationLabel: undefined, donationAmount: 250.5, donatedAt: undefined });
  });

  it("accepts only an explicit boolean for update mode", () => {
    expect(validateMaintenanceModeInput({ enabled: true })).toEqual({ enabled: true });
    expect(() => validateMaintenanceModeInput({ enabled: "true" })).toThrow(ContentValidationError);
  });

  it("accepts a plain-text update message and allows clearing it", () => {
    expect(validateMaintenanceModeInput({ enabled: false, message: "  กลับมาเวลา 18:00  " })).toEqual({ enabled: false, message: "กลับมาเวลา 18:00" });
    expect(validateMaintenanceModeInput({ enabled: true, message: "   " })).toEqual({ enabled: true, message: "" });
    expect(() => validateMaintenanceModeInput({ enabled: true, message: 10 })).toThrow(ContentValidationError);
    expect(() => validateMaintenanceModeInput({ enabled: true, message: "x".repeat(501) })).toThrow(ContentValidationError);
  });
});
