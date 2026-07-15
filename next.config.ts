import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Endpoint and resource IDs are public Appwrite client configuration. The
  // server API key is intentionally never forwarded to the browser bundle.
  env: {
    NEXT_PUBLIC_APPWRITE_ENDPOINT: process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || process.env.APPWRITE_ENDPOINT,
    NEXT_PUBLIC_APPWRITE_PROJECT_ID: process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || process.env.APPWRITE_PROJECT_ID,
    NEXT_PUBLIC_APPWRITE_DATABASE_ID: process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || process.env.APPWRITE_DATABASE_ID,
    NEXT_PUBLIC_APPWRITE_SCHEDULE_TABLE_ID: process.env.NEXT_PUBLIC_APPWRITE_SCHEDULE_TABLE_ID || "user_schedules",
  },
};

export default nextConfig;
