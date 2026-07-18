import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ContentValidationError } from "./content-validation";
import { parseAdminJson, validateAdminMutationRequest } from "./admin-api";

describe("admin request boundary", () => {
  it("rejects a cross-site mutation", () => {
    const request = new Request("https://tucc.test/api/admin/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://attacker.test",
        "Sec-Fetch-Site": "cross-site",
      },
      body: "{}",
    });

    expect(() => validateAdminMutationRequest(request)).toThrow();
  });

  it("enforces the actual streamed body size when Content-Length is absent", async () => {
    const request = new Request("https://tucc.test/api/admin/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: "x".repeat(200) }),
    });
    request.headers.delete("content-length");

    await expect(parseAdminJson(request, 64)).rejects.toBeInstanceOf(ContentValidationError);
  });

  it("parses bounded same-origin JSON", async () => {
    const request = new Request("https://tucc.test/api/admin/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://tucc.test",
        "Sec-Fetch-Site": "same-origin",
      },
      body: JSON.stringify({ safe: true }),
    });

    await expect(parseAdminJson(request)).resolves.toEqual({ safe: true });
  });
});
