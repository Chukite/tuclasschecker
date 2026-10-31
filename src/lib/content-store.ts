import "server-only";

import { randomUUID } from "node:crypto";
import { revalidateTag } from "next/cache";
import {
  AppwriteServerError,
  appwriteQuery,
  appwriteServerFetch,
  getAppwriteServerConfig,
  tableRowsPath,
} from "./appwrite-server";
import {
  isNotificationActive,
  sanitizePlainText,
  type AdminDonorShoutout,
  type AdminMaintenanceMode,
  type AdminSiteNotification,
  type DonorShoutout,
  type MaintenanceMode,
  type SiteNotification,
} from "./content-types";
import type { DonorShoutoutInput, MaintenanceModeInput, NotificationInput } from "./content-validation";

type AppwriteRow = Record<string, unknown> & {
  $id: string;
  $createdAt: string;
  $updatedAt: string;
};

type RowList = { rows: AppwriteRow[] };

const PUBLIC_NOTIFICATIONS_CACHE_TAG = "public-notifications";
const PUBLIC_DONORS_CACHE_TAG = "public-donor-shoutouts";
const PUBLIC_MAINTENANCE_CACHE_TAG = "public-maintenance-mode-v1";
const MAINTENANCE_ROW_ID = "maintenance";
const DEFAULT_PUBLIC_CONTENT_CACHE_SECONDS = 60;
const MIN_PUBLIC_CONTENT_CACHE_SECONDS = 15;
const MAX_PUBLIC_CONTENT_CACHE_SECONDS = 3_600;
const REORDER_WRITE_CONCURRENCY = 16;

const PUBLIC_NOTIFICATION_FIELDS = [
  "title_th",
  "title_en",
  "body_th",
  "body_en",
  "severity",
  "placement",
  "show_in_banner",
  "show_in_notification_center",
  "is_published",
  "is_dismissible",
  "starts_at",
  "ends_at",
];

const PUBLIC_DONOR_FIELDS = [
  "display_name",
  "message",
  "donation_label",
  "donation_amount",
  "donated_at",
  "is_anonymous",
  "is_published",
  "display_order",
];

function publicContentCacheSeconds() {
  const configured = Number(process.env.PUBLIC_CONTENT_CACHE_TTL_SECONDS);
  return Number.isFinite(configured)
    ? Math.min(MAX_PUBLIC_CONTENT_CACHE_SECONDS, Math.max(MIN_PUBLIC_CONTENT_CACHE_SECONDS, Math.trunc(configured)))
    : DEFAULT_PUBLIC_CONTENT_CACHE_SECONDS;
}

export function publicContentCacheHeaders() {
  const sharedTtl = publicContentCacheSeconds();
  const staleTtl = Math.max(300, sharedTtl * 5);
  const sharedPolicy = `public, max-age=${sharedTtl}, stale-while-revalidate=${staleTtl}, stale-if-error=${staleTtl}`;
  return {
    "Cache-Control": sharedPolicy,
    "CDN-Cache-Control": sharedPolicy,
    "Vercel-CDN-Cache-Control": sharedPolicy,
  };
}

function publicReadInit(cacheTag: string): RequestInit {
  return {
    cache: "force-cache",
    next: {
      revalidate: publicContentCacheSeconds(),
      tags: [cacheTag],
    },
  };
}

function invalidatePublicContent(cacheTag: string) {
  revalidateTag(cacheTag, { expire: 0 });
}

function optionalText(value: unknown, maxLength: number) {
  const result = sanitizePlainText(value, maxLength);
  return result || undefined;
}

function optionalIsoDate(value: unknown) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return undefined;
  return new Date(value).toISOString();
}

function notificationFromRow(row: AppwriteRow): AdminSiteNotification {
  return {
    id: row.$id,
    titleTh: sanitizePlainText(row.title_th, 160),
    titleEn: optionalText(row.title_en, 160),
    bodyTh: sanitizePlainText(row.body_th, 4_000),
    bodyEn: optionalText(row.body_en, 4_000),
    severity: row.severity === "success" || row.severity === "warning" || row.severity === "critical" ? row.severity : "info",
    placement: row.placement === "notification-center" ? "notification-center" : "banner",
    showInBanner: typeof row.show_in_banner === "boolean" ? row.show_in_banner : row.placement !== "notification-center",
    showInNotificationCenter: typeof row.show_in_notification_center === "boolean" ? row.show_in_notification_center : row.placement === "notification-center",
    isPublished: row.is_published === true,
    isDismissible: row.is_dismissible === true,
    startsAt: optionalIsoDate(row.starts_at),
    endsAt: optionalIsoDate(row.ends_at),
    createdBy: sanitizePlainText(row.created_by, 64),
    updatedBy: sanitizePlainText(row.updated_by, 64),
    createdAt: optionalIsoDate(row.$createdAt) || row.$createdAt,
    updatedAt: optionalIsoDate(row.$updatedAt) || row.$updatedAt,
  };
}

function donorFromRow(row: AppwriteRow): AdminDonorShoutout {
  return {
    id: row.$id,
    displayName: sanitizePlainText(row.display_name, 100),
    message: optionalText(row.message, 1_000),
    donationLabel: optionalText(row.donation_label, 100),
    donationAmount: typeof row.donation_amount === "number" && Number.isFinite(row.donation_amount) ? row.donation_amount : undefined,
    donatedAt: optionalIsoDate(row.donated_at),
    isAnonymous: row.is_anonymous === true,
    isPublished: row.is_published === true,
    displayOrder: Number.isSafeInteger(row.display_order) ? Number(row.display_order) : 0,
    createdBy: sanitizePlainText(row.created_by, 64),
    updatedBy: sanitizePlainText(row.updated_by, 64),
    createdAt: optionalIsoDate(row.$createdAt) || row.$createdAt,
    updatedAt: optionalIsoDate(row.$updatedAt) || row.$updatedAt,
  };
}

function publicNotification(record: AdminSiteNotification): SiteNotification {
  return {
    id: record.id,
    titleTh: record.titleTh,
    titleEn: record.titleEn,
    bodyTh: record.bodyTh,
    bodyEn: record.bodyEn,
    severity: record.severity,
    placement: record.placement,
    showInBanner: record.showInBanner,
    showInNotificationCenter: record.showInNotificationCenter,
    isPublished: record.isPublished,
    isDismissible: record.isDismissible,
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function publicDonor(record: AdminDonorShoutout): DonorShoutout {
  const safe: DonorShoutout = {
    id: record.id,
    displayName: record.displayName,
    message: record.message,
    donationLabel: record.donationLabel,
    donationAmount: record.donationAmount,
    donatedAt: record.donatedAt,
    isAnonymous: record.isAnonymous,
    isPublished: record.isPublished,
    displayOrder: record.displayOrder,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
  if (!safe.isAnonymous) return safe;
  return { ...safe, displayName: "Anonymous Supporter", message: undefined };
}

function queryUrl(tableId: string, queries: string[]) {
  const url = new URL(`https://local.invalid${tableRowsPath(tableId)}`);
  for (const query of queries) url.searchParams.append("queries[]", query);
  url.searchParams.set("total", "false");
  return `${url.pathname}${url.search}`;
}

async function listRows(tableId: string, queries: string[], init?: RequestInit) {
  const result = await appwriteServerFetch<RowList>(queryUrl(tableId, queries), init);
  return Array.isArray(result.rows) ? result.rows : [];
}

export async function listAdminNotifications() {
  const { notificationsTableId } = getAppwriteServerConfig();
  const rows = await listRows(notificationsTableId, [
    appwriteQuery("limit", undefined, [500]),
  ]);
  return rows.map(notificationFromRow).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function listPublicNotifications(now = new Date()) {
  const { notificationsTableId } = getAppwriteServerConfig();
  const rows = await listRows(notificationsTableId, [
    appwriteQuery("equal", "is_published", [true]),
    appwriteQuery("limit", undefined, [100]),
    appwriteQuery("select", undefined, PUBLIC_NOTIFICATION_FIELDS),
  ], publicReadInit(PUBLIC_NOTIFICATIONS_CACHE_TAG));
  return rows
    .map(notificationFromRow)
    .filter((record) => isNotificationActive(record, now))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .map(publicNotification);
}

function notificationData(input: NotificationInput, adminUserId: string, includeCreatedBy = false) {
  return {
    title_th: input.titleTh,
    title_en: input.titleEn ?? null,
    body_th: input.bodyTh,
    body_en: input.bodyEn ?? null,
    severity: input.severity,
    placement: input.placement,
    show_in_banner: input.showInBanner,
    show_in_notification_center: input.showInNotificationCenter,
    is_published: input.isPublished,
    is_dismissible: input.isDismissible,
    starts_at: input.startsAt ?? null,
    ends_at: input.endsAt ?? null,
    ...(includeCreatedBy ? { created_by: adminUserId } : {}),
    updated_by: adminUserId,
  };
}

export async function createNotification(input: NotificationInput, adminUserId: string) {
  const { notificationsTableId } = getAppwriteServerConfig();
  const row = await appwriteServerFetch<AppwriteRow>(tableRowsPath(notificationsTableId), {
    method: "POST",
    body: {
      rowId: randomUUID(),
      data: notificationData(input, adminUserId, true),
      permissions: [],
    },
  });
  invalidatePublicContent(PUBLIC_NOTIFICATIONS_CACHE_TAG);
  return notificationFromRow(row);
}

function maintenanceModeFromRow(row: AppwriteRow): AdminMaintenanceMode {
  return {
    enabled: row.enabled === true,
    message: optionalText(row.message, 500),
    updatedAt: optionalIsoDate(row.$updatedAt) || row.$updatedAt,
    updatedBy: optionalText(row.updated_by, 64),
  };
}

function maintenanceModeOff(): MaintenanceMode {
  return { enabled: false };
}

function isDevVercelDeployment(): boolean {
  return process.env.VERCEL === "1" && process.env.VERCEL_GIT_COMMIT_REF === "dev";
}

export async function getAdminMaintenanceMode(): Promise<AdminMaintenanceMode> {
  const { siteSettingsTableId } = getAppwriteServerConfig();
  try {
    const row = await appwriteServerFetch<AppwriteRow>(tableRowsPath(siteSettingsTableId, MAINTENANCE_ROW_ID));
    return maintenanceModeFromRow(row);
  } catch (error) {
    if (error instanceof AppwriteServerError && error.status === 404) return maintenanceModeOff();
    throw error;
  }
}

export async function getPublicMaintenanceMode(): Promise<MaintenanceMode> {
  if (isDevVercelDeployment()) return maintenanceModeOff();

  const { siteSettingsTableId } = getAppwriteServerConfig();
  try {
    const row = await appwriteServerFetch<AppwriteRow>(
      tableRowsPath(siteSettingsTableId, MAINTENANCE_ROW_ID),
      publicReadInit(PUBLIC_MAINTENANCE_CACHE_TAG),
    );
    const mode = maintenanceModeFromRow(row);
    return { enabled: mode.enabled, message: mode.message, updatedAt: mode.updatedAt };
  } catch (error) {
    // A deployment remains usable before the optional settings table is
    // provisioned. Only an explicit, successfully stored switch can close it.
    if (!(error instanceof AppwriteServerError && error.status === 404)) {
      console.error("Update mode read failed", error instanceof Error ? error.name : "UnknownError");
    }
    return maintenanceModeOff();
  }
}

export async function updateMaintenanceMode(input: MaintenanceModeInput, adminUserId: string) {
  const { siteSettingsTableId } = getAppwriteServerConfig();
  const rowPath = tableRowsPath(siteSettingsTableId, MAINTENANCE_ROW_ID);
  let row: AppwriteRow;
  try {
    row = await appwriteServerFetch<AppwriteRow>(rowPath, {
      method: "PATCH",
      body: { data: { enabled: input.enabled, ...(input.message === undefined ? {} : { message: input.message || null }), updated_by: adminUserId } },
    });
  } catch (error) {
    if (!(error instanceof AppwriteServerError) || error.status !== 404) throw error;
    try {
      row = await appwriteServerFetch<AppwriteRow>(tableRowsPath(siteSettingsTableId), {
        method: "POST",
        body: {
          rowId: MAINTENANCE_ROW_ID,
          data: {
            enabled: input.enabled,
            ...(input.message === undefined ? {} : { message: input.message || null }),
            created_by: adminUserId,
            updated_by: adminUserId,
          },
          permissions: [],
        },
      });
    } catch (createError) {
      // If two administrators initialize the singleton at the same time, the
      // winner creates it and the second request safely applies its final value.
      if (!(createError instanceof AppwriteServerError) || createError.status !== 409) throw createError;
      row = await appwriteServerFetch<AppwriteRow>(rowPath, {
        method: "PATCH",
        body: { data: { enabled: input.enabled, ...(input.message === undefined ? {} : { message: input.message || null }), updated_by: adminUserId } },
      });
    }
  }
  invalidatePublicContent(PUBLIC_MAINTENANCE_CACHE_TAG);
  return maintenanceModeFromRow(row);
}

export async function updateNotification(id: string, input: NotificationInput, adminUserId: string) {
  const { notificationsTableId } = getAppwriteServerConfig();
  const row = await appwriteServerFetch<AppwriteRow>(tableRowsPath(notificationsTableId, id), {
    method: "PATCH",
    body: { data: notificationData(input, adminUserId) },
  });
  invalidatePublicContent(PUBLIC_NOTIFICATIONS_CACHE_TAG);
  return notificationFromRow(row);
}

export async function deleteNotification(id: string) {
  const { notificationsTableId } = getAppwriteServerConfig();
  await appwriteServerFetch<void>(tableRowsPath(notificationsTableId, id), { method: "DELETE" });
  invalidatePublicContent(PUBLIC_NOTIFICATIONS_CACHE_TAG);
}

export async function listAdminDonorShoutouts() {
  const { donorShoutoutsTableId } = getAppwriteServerConfig();
  const rows = await listRows(donorShoutoutsTableId, [
    appwriteQuery("limit", undefined, [500]),
  ]);
  return rows.map(donorFromRow).sort((a, b) => a.displayOrder - b.displayOrder || Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

export async function listPublicDonorShoutouts() {
  const { donorShoutoutsTableId } = getAppwriteServerConfig();
  const rows = await listRows(donorShoutoutsTableId, [
    appwriteQuery("equal", "is_published", [true]),
    appwriteQuery("limit", undefined, [200]),
    appwriteQuery("select", undefined, PUBLIC_DONOR_FIELDS),
  ], publicReadInit(PUBLIC_DONORS_CACHE_TAG));
  return rows.map(donorFromRow).filter((record) => record.isPublished).sort((a, b) => a.displayOrder - b.displayOrder).map(publicDonor);
}

function donorData(input: DonorShoutoutInput, adminUserId: string, includeCreatedBy = false) {
  return {
    display_name: input.displayName,
    message: input.message ?? null,
    donation_label: input.donationLabel ?? null,
    donation_amount: input.donationAmount ?? null,
    donated_at: input.donatedAt ?? null,
    is_anonymous: input.isAnonymous,
    is_published: input.isPublished,
    display_order: input.displayOrder,
    ...(includeCreatedBy ? { created_by: adminUserId } : {}),
    updated_by: adminUserId,
  };
}

export async function createDonorShoutout(input: DonorShoutoutInput, adminUserId: string) {
  const { donorShoutoutsTableId } = getAppwriteServerConfig();
  const row = await appwriteServerFetch<AppwriteRow>(tableRowsPath(donorShoutoutsTableId), {
    method: "POST",
    body: {
      rowId: randomUUID(),
      data: donorData(input, adminUserId, true),
      permissions: [],
    },
  });
  invalidatePublicContent(PUBLIC_DONORS_CACHE_TAG);
  return donorFromRow(row);
}

export async function updateDonorShoutout(id: string, input: DonorShoutoutInput, adminUserId: string) {
  const { donorShoutoutsTableId } = getAppwriteServerConfig();
  const row = await appwriteServerFetch<AppwriteRow>(tableRowsPath(donorShoutoutsTableId, id), {
    method: "PATCH",
    body: { data: donorData(input, adminUserId) },
  });
  invalidatePublicContent(PUBLIC_DONORS_CACHE_TAG);
  return donorFromRow(row);
}

export async function deleteDonorShoutout(id: string) {
  const { donorShoutoutsTableId } = getAppwriteServerConfig();
  await appwriteServerFetch<void>(tableRowsPath(donorShoutoutsTableId, id), { method: "DELETE" });
  invalidatePublicContent(PUBLIC_DONORS_CACHE_TAG);
}

export async function reorderDonorShoutouts(orderedIds: string[], adminUserId: string) {
  if (!orderedIds.length || orderedIds.length > 500 || new Set(orderedIds).size !== orderedIds.length || orderedIds.some((id) => !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(id))) {
    throw new Error("Invalid reorder request");
  }
  const existing = await listAdminDonorShoutouts();
  const requestedIds = new Set(orderedIds);
  if (existing.length !== orderedIds.length || existing.some((record) => !requestedIds.has(record.id))) {
    throw new Error("Stale reorder request");
  }
  const existingById = new Map(existing.map((record) => [record.id, record]));
  const changes = orderedIds.flatMap((id, displayOrder) => (
    existingById.get(id)?.displayOrder === displayOrder ? [] : [{ id, displayOrder }]
  ));
  if (changes.length === 0) return orderedIds.map((id) => existingById.get(id)!);

  const { donorShoutoutsTableId } = getAppwriteServerConfig();
  const updated: AdminDonorShoutout[] = [];
  for (let offset = 0; offset < changes.length; offset += REORDER_WRITE_CONCURRENCY) {
    const batch = await Promise.all(changes.slice(offset, offset + REORDER_WRITE_CONCURRENCY).map(({ id, displayOrder }) => (
      appwriteServerFetch<AppwriteRow>(
        tableRowsPath(donorShoutoutsTableId, id),
        { method: "PATCH", body: { data: { display_order: displayOrder, updated_by: adminUserId } } },
      ).then(donorFromRow)
    )));
    updated.push(...batch);
  }
  const updatedById = new Map(updated.map((record) => [record.id, record]));
  invalidatePublicContent(PUBLIC_DONORS_CACHE_TAG);
  return orderedIds.map((id) => updatedById.get(id) ?? existingById.get(id)!);
}
