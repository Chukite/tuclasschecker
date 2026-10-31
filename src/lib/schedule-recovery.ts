// Keep the previous non-empty value before any local replacement. Account
// namespaces stay separate; recovery never automatically merges owners.
export function localScheduleRecoveryKey(userId?: string) {
  return `tu-class-check:schedule-recovery:${userId ? `user:${encodeURIComponent(userId)}` : "guest"}`;
}

export function preserveLocalSchedule(userId: string | undefined, nextValue: string) {
  const owner = userId ? `user:${encodeURIComponent(userId)}` : "guest";
  const previous = localStorage.getItem(`tu-class-check:schedule:${owner}`);
  if (!previous || previous === nextValue) return;
  let parsed: unknown;
  try { parsed = JSON.parse(previous); } catch { return; }
  const record = parsed && typeof parsed === "object" ? parsed as { courses?: unknown[]; exemptedCourses?: unknown[] } : null;
  const nonEmpty = Array.isArray(parsed) ? parsed.length > 0
    : (Array.isArray(record?.courses) && record.courses.length > 0)
      || (Array.isArray(record?.exemptedCourses) && record.exemptedCourses.length > 0);
  if (!nonEmpty) return;
  // Write the recovery copy first. If storage is full, fail without replacing
  // the only intact local copy.
  localStorage.setItem(localScheduleRecoveryKey(userId), JSON.stringify({
    ownerId: userId ?? null,
    schedule: previous,
    activePlanYear: localStorage.getItem(`tu-class-check:plan-year:${owner}`),
    activePlanTerm: localStorage.getItem(`tu-class-check:plan-term:${owner}`),
    language: localStorage.getItem(`tu-class-check:language:${owner}`),
    updatedAt: localStorage.getItem(`tu-class-check:local-updated-at:${owner}`),
    preservedAt: Date.now(),
  }));
}

