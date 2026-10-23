export type PasswordStrength = 0 | 1 | 2 | 3 | 4;

/** A local estimate for form feedback, independent of the account password policy. */
export function getPasswordStrength(password: string, email: string, minimumLength: number): PasswordStrength {
  if (!password) return 0;

  const normalized = password.normalize("NFKC").toLowerCase();
  const simplified = normalized.replace(/[@4]/g, "a").replace(/[03]/g, (digit) => digit === "0" ? "o" : "e").replace(/[1!]/g, "i").replace(/[$5]/g, "s").replace(/7/g, "t");
  const emailName = email.trim().split("@")[0]?.toLowerCase();
  const common = /password|qwerty|letmein|welcome|iloveyou|admin|abcdef|123456|654321/.test(normalized)
    || /password|qwerty|letmein|welcome|iloveyou|admin/.test(simplified);
  const repeated = /^(.{1,4})\1+$/u.test(normalized) || new Set(normalized).size < 5;
  const personal = Boolean(emailName && emailName.length >= 4 && normalized.includes(emailName));
  if (password.length < minimumLength || common || repeated || personal) return 1;

  const variety = [/[\p{L}]/u, /[0-9]/, /[^\p{L}\p{N}\s]/u].filter((pattern) => pattern.test(password)).length;
  const score = 2 + Number(password.length >= 12) + Number(password.length >= 16) + Number(variety >= 3);
  return Math.min(4, score) as PasswordStrength;
}
