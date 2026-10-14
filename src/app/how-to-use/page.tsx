import type { Metadata } from "next";
import { createUpdateDemoData } from "@/lib/update-demo-data";
import HowToPage from "@/components/HowToPage";

export const metadata: Metadata = {
  title: "วิธีใช้งาน · How to use — TU Class Check",
  description: "คู่มือ TU Class Check: ค้นหาวิชา จัดตาราง แก้เวลาชน เช็กหลักสูตร แชร์แผน และซิงก์บัญชี พร้อมภาพประกอบและตัวอย่างให้ลองทำ / A complete illustrated guide to planning your TU studies.",
  alternates: { canonical: "/how-to-use" },
};

export default async function HowToUseRoute({ searchParams }: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const { lang } = await searchParams;
  return <HowToPage demo={createUpdateDemoData()} initialLanguage={lang === "th" || lang === "en" ? lang : undefined} />;
}
