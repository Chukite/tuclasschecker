export function normalizeCourseCode(value: string) {
  return value.toLocaleUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function normalizeCourseGroupAssignmentKey(value: string) {
  const parts = value.split("::");
  if (parts.length === 4) {
    const [programId, pathwayId, focusId, code] = parts;
    const normalizedCode = normalizeCourseCode(code);
    if (programId && normalizedCode) return [programId, pathwayId, focusId, normalizedCode].join("::");
  }
  // Preserve legacy code-only keys in storage, but they are not consulted by
  // the scoped lookup in calculateGraduationProgress.
  return normalizeCourseCode(value);
}
