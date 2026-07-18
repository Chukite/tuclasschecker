import type { Metadata } from "next";
import { connection } from "next/server";
import { headers } from "next/headers";
import "./globals.css";

const themeInitScript = `(() => {
  try {
    const saved = localStorage.getItem("tu-class-check-theme");
    const theme = saved === "light" || saved === "dark"
      ? saved
      : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const liquidGlass = localStorage.getItem("tu-class-check-liquid-glass") === "on";
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.liquidGlass = theme === "light" && liquidGlass ? "on" : "off";
    document.documentElement.style.colorScheme = theme;
  } catch {
    document.documentElement.dataset.theme = "light";
    document.documentElement.dataset.liquidGlass = "off";
  }
})();`;

const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: "TU Class Check — จัดตารางเรียน มธ.",
  description: "ค้นหารายวิชา จัดตารางเรียน และตรวจสอบเวลาเรียนหรือเวลาสอบชนกันสำหรับนักศึกษามหาวิทยาลัยธรรมศาสตร์",
  openGraph: {
    title: "TU Class Check — จัดตารางเรียน มธ.",
    description: "ค้นหารายวิชา จัดตารางเรียน และตรวจสอบเวลาเรียนหรือเวลาสอบชนกันสำหรับนักศึกษามหาวิทยาลัยธรรมศาสตร์",
    type: "website",
    locale: "th_TH",
    images: [{
      url: "/og-image.jpg",
      width: 1216,
      height: 633,
      alt: "TU Class Check ตารางเรียนและเครื่องมือจัดตารางสำหรับนักศึกษา",
    }],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The CSP nonce is unique per request, so pages must be rendered after a
  // request arrives rather than reused as nonce-less static HTML.
  await connection();
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="th" suppressHydrationWarning>
      <head><script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
