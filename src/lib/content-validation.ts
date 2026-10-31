import {
  NOTIFICATION_PLACEMENTS,
  NOTIFICATION_SEVERITIES,
  sanitizePlainText,
  type AdminDonorShoutout,
  type AdminSiteNotification,
} from "./content-types";

export class ContentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentValidationError";
  }
}

function requiredText(value: unknown, label: string, maxLength: number) {
  const text = sanitizePlainText(value, maxLength + 1);
  if (!text) throw new ContentValidationError(`${label} is required.`);
  if (text.length > maxLength) throw new ContentValidationError(`${label} must be ${maxLength} characters or fewer.`);
  return text;
}

function optionalText(value: unknown, label: string, maxLength: number) {
  const text = sanitizePlainText(value, maxLength + 1);
  if (text.length > maxLength) throw new ContentValidationError(`${label} must be ${maxLength} characters or fewer.`);
  return text || undefined;
}

function optionalDate(value: unknown, label: string) {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new ContentValidationError(`${label} must be a valid date and time.`);
  }
  return new Date(value).toISOString();
}

function requiredBoolean(value: unknown, label: string) {
  if (typeof value !== "boolean") throw new ContentValidationError(`${label} must be true or false.`);
  return value;
}

function optionalMoney(value: unknown, label: string) {
  if (value === undefined || value === null || value === "") return undefined;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000 || Math.round(amount * 100) !== amount * 100) {
    throw new ContentValidationError(`${label} must be between 0 and 10,000,000 with no more than two decimal places.`);
  }
  return amount;
}

export type NotificationInput = Omit<AdminSiteNotification, "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy">;
export type DonorShoutoutInput = Omit<AdminDonorShoutout, "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy">;
export type MaintenanceModeInput = { enabled: boolean; message?: string };

export function validateNotificationInput(input: unknown): NotificationInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ContentValidationError("Invalid notification data.");
  }
  const value = input as Record<string, unknown>;
  const severity = value.severity;
  const placement = value.placement;
  if (typeof severity !== "string" || !NOTIFICATION_SEVERITIES.includes(severity as never)) {
    throw new ContentValidationError("Select a valid severity.");
  }
  if (typeof placement !== "string" || !NOTIFICATION_PLACEMENTS.includes(placement as never)) {
    throw new ContentValidationError("Select a valid placement.");
  }
  const startsAt = optionalDate(value.startsAt, "Start time");
  const endsAt = optionalDate(value.endsAt, "End time");
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    throw new ContentValidationError("End time must be later than start time.");
  }
  const showInBanner = value.showInBanner === undefined ? placement === "banner" : requiredBoolean(value.showInBanner, "Show in banner");
  const showInNotificationCenter = value.showInNotificationCenter === undefined ? placement === "notification-center" : requiredBoolean(value.showInNotificationCenter, "Show in notification center");
  if (!showInBanner && !showInNotificationCenter) {
    throw new ContentValidationError("Select at least one notification placement.");
  }
  return {
    titleTh: requiredText(value.titleTh, "Thai title", 160),
    titleEn: optionalText(value.titleEn, "English title", 160),
    bodyTh: requiredText(value.bodyTh, "Thai body", 4_000),
    bodyEn: optionalText(value.bodyEn, "English body", 4_000),
    severity: severity as NotificationInput["severity"],
    placement: placement as NotificationInput["placement"],
    showInBanner,
    showInNotificationCenter,
    isPublished: requiredBoolean(value.isPublished, "Published"),
    isDismissible: requiredBoolean(value.isDismissible, "Dismissible"),
    startsAt,
    endsAt,
  };
}

export function validateDonorShoutoutInput(input: unknown): DonorShoutoutInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ContentValidationError("Invalid donor shout-out data.");
  }
  const value = input as Record<string, unknown>;
  const displayOrder = Number(value.displayOrder);
  if (!Number.isSafeInteger(displayOrder) || displayOrder < -10_000 || displayOrder > 10_000) {
    throw new ContentValidationError("Display order must be a whole number between -10000 and 10000.");
  }
  return {
    displayName: requiredText(value.displayName, "Display name", 100),
    message: optionalText(value.message, "Message", 1_000),
    donationLabel: optionalText(value.donationLabel, "Donation label", 100),
    donationAmount: optionalMoney(value.donationAmount, "Donation amount"),
    donatedAt: optionalDate(value.donatedAt, "Donation date"),
    isAnonymous: requiredBoolean(value.isAnonymous, "Anonymous"),
    isPublished: requiredBoolean(value.isPublished, "Published"),
    displayOrder,
  };
}

export function validateMaintenanceModeInput(input: unknown): MaintenanceModeInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ContentValidationError("Invalid update mode data.");
  }
  const value = input as Record<string, unknown>;
  const enabled = requiredBoolean(value.enabled, "Update mode");
  if (value.message === undefined) return { enabled };
  if (typeof value.message !== "string") throw new ContentValidationError("Update message must be text.");
  const message = sanitizePlainText(value.message, 501);
  if (message.length > 500) throw new ContentValidationError("Update message must be 500 characters or fewer.");
  return { enabled, message };
}
