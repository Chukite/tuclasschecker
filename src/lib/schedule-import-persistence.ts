import {
  getCurrentUser,
  loadCloudSchedule,
  saveCloudSchedule,
  type AuthUser,
  type CloudSchedule,
} from "./appwrite";
import {
  readActiveLocalOwner,
  readLocalSchedule,
  restoreCourses,
  setActiveLocalOwner,
  writeCloudUpdatedAt,
  writeLocalSchedule,
  type LocalScheduleSnapshot,
} from "./schedule-storage";

type CloudSaver = (
  user: AuthUser,
  schedule: Omit<LocalScheduleSnapshot, "updatedAt">,
) => Promise<{ $updatedAt: string }>;

export type ImportPersistenceResult = {
  localSaved: true;
  cloudStatus: "not-requested" | "saved" | "error";
};

export type ImportScheduleContext = {
  user: AuthUser | null;
  localUserId?: string;
  schedule: LocalScheduleSnapshot;
  cloudStatus: "available" | "unavailable" | "guest";
};

type CurrentUserLoader = () => Promise<AuthUser | null>;
type CloudScheduleLoader = (userId: string) => Promise<CloudSchedule | null>;

export async function loadImportScheduleContext(options: {
  getUser?: CurrentUserLoader;
  loadCloud?: CloudScheduleLoader;
} = {}): Promise<ImportScheduleContext> {
  const rememberedOwner = readActiveLocalOwner();
  let user: AuthUser | null;

  try {
    user = await (options.getUser ?? getCurrentUser)();
  } catch {
    return {
      user: null,
      localUserId: rememberedOwner,
      schedule: readLocalSchedule(rememberedOwner, !rememberedOwner),
      cloudStatus: "unavailable",
    };
  }

  if (!user) {
    setActiveLocalOwner();
    return {
      user: null,
      schedule: readLocalSchedule(undefined, true),
      cloudStatus: "guest",
    };
  }

  setActiveLocalOwner(user.$id);
  const localSchedule = readLocalSchedule(user.$id);
  try {
    const cloud = await (options.loadCloud ?? loadCloudSchedule)(user.$id);
    if (!cloud || cloud.updatedAt < localSchedule.updatedAt) {
      return { user, localUserId: user.$id, schedule: localSchedule, cloudStatus: "available" };
    }
    return {
      user,
      localUserId: user.$id,
      schedule: {
        courses: restoreCourses(JSON.stringify(cloud.courses)),
        exemptedCourses: cloud.exemptedCourses ?? [],
        activePlanYear: cloud.activePlanYear,
        activePlanTerm: cloud.activePlanTerm,
        language: cloud.language,
        updatedAt: cloud.updatedAt,
      },
      cloudStatus: "available",
    };
  } catch {
    return { user, localUserId: user.$id, schedule: localSchedule, cloudStatus: "unavailable" };
  }
}

export async function persistConfirmedScheduleImport(options: {
  user: AuthUser | null;
  localUserId?: string;
  schedule: Omit<LocalScheduleSnapshot, "updatedAt">;
  saveCloud?: CloudSaver;
}): Promise<ImportPersistenceResult> {
  const ownerId = options.user?.$id ?? options.localUserId;
  // Local storage is always committed before optional cloud replication.
  writeLocalSchedule(ownerId, options.schedule);
  setActiveLocalOwner(ownerId);

  if (!options.user) return { localSaved: true, cloudStatus: "not-requested" };

  try {
    const row = await (options.saveCloud ?? saveCloudSchedule)(options.user, options.schedule);
    const updatedAt = Date.parse(row.$updatedAt);
    if (Number.isFinite(updatedAt)) writeCloudUpdatedAt(options.user.$id, updatedAt);
    return { localSaved: true, cloudStatus: "saved" };
  } catch {
    return { localSaved: true, cloudStatus: "error" };
  }
}
