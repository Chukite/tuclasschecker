"use client";
import { CalendarRange, LoaderCircle, MapPin } from "lucide-react";
import CustomSelect from "./CustomSelect";
import { CAMPUSES, type CampusFilter } from "@/lib/campus";
import type { TimetableStyle } from "@/lib/appwrite";
import type { Language } from "@/lib/types";
import styles from "./Planner.module.css";

const copy = {
  th: {
    campus: "ศูนย์การศึกษาของฉัน",
    campusHint: "ระบบจะเลือกศูนย์นี้ให้อัตโนมัติเมื่อค้นหารายวิชา และคุณยังเปลี่ยนเป็นศูนย์อื่นได้ตลอด",
    campusNone: "ไม่ได้ตั้งค่าไว้",
    campusSaving: "กำลังบันทึก",
    timetable: "รูปแบบตารางเรียน",
    timetableHint: "เลือกว่าจะให้ตารางแบ่งคอลัมน์ตามชั่วโมง หรือตามคาบเรียน 90 นาทีของ มธ.",
    timetableClassic: "แบบรายชั่วโมง",
    timetablePeriod: "แบบคาบเรียน 90 นาที",
  },
  en: {
    campus: "My campus",
    campusHint: "Searches start on this campus. You can still switch to another campus at any time.",
    campusNone: "Not set",
    campusSaving: "Saving",
    timetable: "Timetable layout",
    timetableHint: "Choose whether the timetable splits into hourly columns or Thammasat's 90-minute periods.",
    timetableClassic: "Hourly columns",
    timetablePeriod: "90-minute periods",
  },
};
export default function AccountDisplaySettings({ language, campusId, timetableStyle, isSavingSetting = false, onCampusChange, onTimetableChange, popupLayer = "viewport" }: {
  language: Language; campusId?: CampusFilter | null; timetableStyle: TimetableStyle; isSavingSetting?: boolean;
  popupLayer?: "inline" | "viewport";
  onCampusChange: (campus: CampusFilter) => void; onTimetableChange: (style: TimetableStyle) => void;
}) { const labels = copy[language]; return (<>                  <div className={styles.authSettingHeading}>
                    <MapPin size={14} />
                    <label htmlFor="account-campus">{labels.campus}</label>
                    {isSavingSetting && <LoaderCircle aria-label={labels.campusSaving} className={styles.spinner} size={13} />}
                  </div>
                  <CustomSelect
                    disabled={isSavingSetting}
                    id="account-campus"
                    onChange={(value) => onCampusChange(value)}
                    options={[
                      { value: "all" as CampusFilter, label: labels.campusNone },
                      ...CAMPUSES.map((campus) => ({
                        value: campus.id as CampusFilter,
                        label: language === "th" ? campus.th : campus.en,
                      })),
                    ]}
                    popupLayer={popupLayer}
                    triggerClassName={styles.customSelectLargeTrigger}
                    value={(campusId ?? "all") as CampusFilter}
                  />
                  <small>{labels.campusHint}</small>

                  <div className={styles.authSettingHeading}>
                    <CalendarRange size={14} />
                    <label htmlFor="account-timetable">{labels.timetable}</label>
                  </div>
                  <CustomSelect
                    disabled={isSavingSetting}
                    id="account-timetable"
                    onChange={(value) => onTimetableChange(value)}
                    options={[
                      { value: "classic" as TimetableStyle, label: labels.timetableClassic },
                      { value: "period" as TimetableStyle, label: labels.timetablePeriod },
                    ]}
                    popupLayer={popupLayer}
                    triggerClassName={styles.customSelectLargeTrigger}
                    value={timetableStyle}
                  />
                  <small>{labels.timetableHint}</small>

</>); }
