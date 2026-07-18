import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Email verification — TU Class Check",
  referrer: "no-referrer",
  robots: { index: false, follow: false, nocache: true },
};

export default function VerifyEmailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
