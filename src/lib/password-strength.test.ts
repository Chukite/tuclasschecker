import { describe, expect, it } from "vitest";
import { getPasswordStrength } from "./password-strength";

describe("password strength feedback", () => {
  it("distinguishes an empty password from one below the account minimum", () => {
    expect(getPasswordStrength("", "", 8)).toBe(0);
    expect(getPasswordStrength("A9!tiny", "", 8)).toBe(1);
    expect(getPasswordStrength("Longer9!", "", 12)).toBe(1);
  });

  it.each(["password123!", "P@ssw0rd123!", "Qwerty123456789!", "abcabcabcabcabcabc", "aaaaaaaaaaaaaaa!"])(
    "keeps predictable passwords weak: %s", (password) => {
      expect(getPasswordStrength(password, "", 8)).toBe(1);
    },
  );

  it("does not reward a password containing the email name", () => {
    expect(getPasswordStrength("Somchai2026!University", "somchai@example.test", 8)).toBe(1);
  });

  it("rewards length without requiring punctuation or Latin letters", () => {
    expect(getPasswordStrength("rivermeadow", "", 8)).toBe(2);
    expect(getPasswordStrength("RiverMeadow9!", "", 8)).toBe(4);
    expect(getPasswordStrength("river meadow lantern sunrise", "", 8)).toBe(4);
    expect(getPasswordStrength("สายลมแสงแดดท้องฟ้าต้นไม้", "", 8)).toBe(4);
  });
});
