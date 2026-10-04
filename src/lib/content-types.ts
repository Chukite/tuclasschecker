export const NOTIFICATION_SEVERITIES = ["info", "success", "warning", "critical"] as const;
export const NOTIFICATION_PLACEMENTS = ["banner", "notification-center"] as const;
export const FEEDBACK_CATEGORIES = ["bug", "suggestion", "course-data", "other"] as const;

export type NotificationSeverity = (typeof NOTIFICATION_SEVERITIES)[number];
export type NotificationPlacement = (typeof NOTIFICATION_PLACEMENTS)[number];
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export type SiteNotification = {
  id: string;
  titleTh: string;
  titleEn?: string;
  bodyTh: string;
  bodyEn?: string;
  severity: NotificationSeverity;
  placement: NotificationPlacement;
  showInBanner: boolean;
  showInNotificationCenter: boolean;
  isPublished: boolean;
  isDismissible: boolean;
  startsAt?: string;
  endsAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type AdminSiteNotification = SiteNotification & {
  createdBy: string;
  updatedBy: string;
};

export type DonorShoutout = {
  id: string;
  displayName: string;
  message?: string;
  donationLabel?: string;
  donationAmount?: number;
  donatedAt?: string;
  isAnonymous: boolean;
  isPublished: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminDonorShoutout = DonorShoutout & {
  createdBy: string;
  updatedBy: string;
};

export type MaintenanceMode = {
  enabled: boolean;
  message?: string;
  updatedAt?: string;
};

export type AdminMaintenanceMode = MaintenanceMode & {
  updatedBy?: string;
};

export type FeedbackSubmission = {
  category: FeedbackCategory;
  message: string;
  contact?: string;
  page?: string;
  website?: string;
  startedAt: number;
};

export function sanitizePlainText(value: unknown, maxLength: number) {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .slice(0, maxLength)
    .trim();
}

export function localizedNotification(notification: SiteNotification, language: "th" | "en") {
  if (language === "en") {
    return {
      title: notification.titleEn || notification.titleTh,
      body: notification.bodyEn || notification.bodyTh,
    };
  }
  return { title: notification.titleTh, body: notification.bodyTh };
}

export function notificationDismissalKey(notification: Pick<SiteNotification, "id" | "updatedAt">) {
  return `tu-class-check:dismissed-notification:${notification.id}:${notification.updatedAt}`;
}

export function isNotificationActive(notification: Pick<SiteNotification, "isPublished" | "startsAt" | "endsAt">, now = new Date()) {
  if (!notification.isPublished) return false;
  const current = now.getTime();
  if (notification.startsAt && Date.parse(notification.startsAt) > current) return false;
  if (notification.endsAt && Date.parse(notification.endsAt) <= current) return false;
  return true;
}
