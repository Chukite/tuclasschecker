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

const devtoolsWarningScript = `(() => {
  console.log(
    "%cTU CLASS CHECK — STOP! / หยุด!%c\\nSECURITY WARNING / คำเตือนด้านความปลอดภัย",
    "background:#b00020;color:#ffffff;font-size:32px;font-weight:900;padding:8px 12px;border-radius:8px;",
    "color:#b00020;font-size:16px;font-weight:800;line-height:2;",
  );
  console.warn(
    "%cอย่าวางโค้ดที่คุณไม่เข้าใจ และห้ามเปิดเผยรหัสผ่าน cookie ข้อมูล session หรือ API token\\nห้ามใช้ proxy, bot, script หรือเครื่องมืออื่นเพื่อดักจับ แก้ไข ทำซ้ำ หรือส่งคำขอไปยังเว็บไซต์/API นี้โดยไม่ได้รับอนุญาต\\nหากมีใครบอกให้คุณเปิดหน้านี้หรือวางข้อความที่นี่ ให้ปิด DevTools ทันที\\n\\nNever paste code you do not fully understand or reveal passwords, cookies, session data, or API tokens.\\nDo not use proxies, bots, scripts, or other tools to intercept, alter, replay, or send unauthorized requests to this website or its APIs.\\nIf someone directed you here or told you to paste something, close DevTools now.",
    "font-size:14px;font-weight:700;line-height:1.6;",
  );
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
    <html data-scroll-behavior="smooth" lang="th" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
          nonce={nonce}
          // Browsers intentionally hide the nonce content attribute after
          // parsing while retaining its secure IDL value. React therefore
          // sees an empty DOM attribute during hydration even though CSP used
          // the correct nonce; suppress only that expected attribute mismatch.
          suppressHydrationWarning
        />
        <script
          dangerouslySetInnerHTML={{ __html: devtoolsWarningScript }}
          nonce={nonce}
          suppressHydrationWarning
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
