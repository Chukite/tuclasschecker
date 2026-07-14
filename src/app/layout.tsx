import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TU Class Check — จัดตารางเรียน มธ.",
  description: "ค้นหารายวิชา จัดตารางเรียน และตรวจสอบเวลาเรียนหรือเวลาสอบชนกันสำหรับนักศึกษามหาวิทยาลัยธรรมศาสตร์",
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
