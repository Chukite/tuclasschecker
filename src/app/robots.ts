import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/stastic",
        "/api/admin",
        "/verify-email",
        "/reset-password",
        "/auth/oauth/callback",
        "/under-update",
      ],
    },
  };
}
