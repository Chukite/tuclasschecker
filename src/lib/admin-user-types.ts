import type { AdminUserScheduleDetail } from "./admin-schedule-store";

export type AdminDataValue = null | boolean | number | string | AdminDataValue[] | { [key: string]: AdminDataValue };
export type AdminDataRecord = { [key: string]: AdminDataValue };
export type AdminDataSection = {
  status: "ready" | "missing" | "unavailable";
  data: AdminDataRecord | null;
  message?: string;
};

export const ADMIN_USER_RESOURCES = ["sessions", "identities", "memberships", "targets", "mfa", "logs", "passkeys", "sync"] as const;
export type AdminUserResource = typeof ADMIN_USER_RESOURCES[number];

export type AdminUserInspection = {
  schedule: AdminUserScheduleDetail;
  account: AdminDataSection;
  preferences: AdminDataRecord;
  cloudSchedule: AdminDataSection;
  scheduleParseError?: string;
  fetchedAt: string;
};

export type AdminUserResourcePage = {
  status: "ready" | "unavailable";
  records: AdminDataRecord[];
  total: number;
  offset: number;
  hasMore: boolean;
  message?: string;
};

export type AdminUserDirectoryEntry = {
  userId: string;
  name: string;
  email: string;
  phone: string;
  status: boolean | null;
  emailVerification: boolean | null;
  createdAt: string;
  accessedAt: string;
  labels: string[];
};

export type AdminUserDirectoryPage = {
  users: AdminUserDirectoryEntry[];
  total: number;
  offset: number;
  hasMore: boolean;
};
