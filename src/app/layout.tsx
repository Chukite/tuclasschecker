import type { Metadata } from "next";
import "./globals.css";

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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
