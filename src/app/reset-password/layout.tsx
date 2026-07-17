import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset password — TU Class Check",
  referrer: "no-referrer",
  robots: { index: false, follow: false, nocache: true },
};

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
