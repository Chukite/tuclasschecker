"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, BookOpen,
  CalendarDays, Check, CheckCheck, ChevronDown, FileCheck2, FileText,
  GraduationCap, Languages, LockKeyhole, MessageCircle, ShieldCheck,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { readActiveLocalOwner, scopedStorageKey } from "@/lib/schedule-storage";
import type { Language } from "@/lib/types";
import navbarStyles from "@/components/SiteNavbar.module.css";
import SiteNavbar from "@/components/SiteNavbar";
import styles from "./LegalPage.module.css";

export type LegalDocument = "terms" | "privacy";

type LocalizedText = Record<Language, string>;

type LegalSection = {
  id: string;
  title: LocalizedText;
  paragraphs: Record<Language, string[]>;
  bullets?: Record<Language, string[]>;
};

type LegalCopy = {
  documentCode: string;
  eyebrow: LocalizedText;
  title: LocalizedText;
  intro: LocalizedText;
  summary: LocalizedText;
  updated: LocalizedText;
  independent: LocalizedText;
  contents: LocalizedText;
  documentNavigation: LocalizedText;
  returnHome: LocalizedText;
  termsLink: LocalizedText;
  privacyLink: LocalizedText;
  sectionLabel: LocalizedText;
  questionsTitle: LocalizedText;
  questionsText: LocalizedText;
  footer: LocalizedText;
  sections: LegalSection[];
};

const legalDocuments: Record<LegalDocument, LegalCopy> = {
  terms: {
    documentCode: "TCC / TERMS / 01",
    eyebrow: {
      th: "ก่อนที่คุณจะใช้ tuclasscheck",
      en: "BEFORE YOU USE THE PLANNER",
    },
    title: {
      th: "ข้อกำหนดการใช้งาน",
      en: "Terms of Service",
    },
    intro: {
      th: "ข้อกำหนดการใช้งานของเว็บไซต์ อ่านให้ละเอียดก่อนใช้งาน",
      en: "The clear, practical rules for using TU Class Check to find courses and plan a timetable.",
    },
    summary: {
      th: "สรุปสั้นๆ: TU Class Check เป็นเครื่องมือช่วยวางแผน ไม่ใช่ระบบลงทะเบียนหรือแหล่งข้อมูลอย่างเป็นทางการของมหาวิทยาลัยธรรมศาสตร์",
      en: "In short: TU Class Check is a planning aid, not Thammasat University’s official registration system or source of record.",
    },
    updated: {
      th: "อัปเดตล่าสุด 2 กันยายน 2569",
      en: "Last updated 2 September 2026",
    },
    independent: {
      th: "โปรเจคอิสระสำหรับนักศึกษา มธ.",
      en: "An independent tool for TU students",
    },
    contents: {
      th: "หัวข้อในเอกสาร",
      en: "In this document",
    },
    documentNavigation: {
      th: "เอกสาร",
      en: "Documents",
    },
    returnHome: {
      th: "กลับไปจัดตารางเรียน",
      en: "Back to planner",
    },
    termsLink: {
      th: "ข้อกำหนดการใช้งาน",
      en: "Terms of Service",
    },
    privacyLink: {
      th: "นโยบายความเป็นส่วนตัว",
      en: "Privacy Policy",
    },
    sectionLabel: {
      th: "ข้อ",
      en: "Section",
    },
    questionsTitle: {
      th: "มีคำถามเกี่ยวกับข้อกำหนดเหล่านี้ไหม",
      en: "Questions about these terms?",
    },
    questionsText: {
      th: "กลับไปที่หน้าจัดตารางเรียน แล้วเลือก “แจ้งปัญหาการใช้งาน / ข้อเสนอแนะ” เพื่อส่งคำถามถึงผู้พัฒนา อย่าส่งรหัสผ่านหรือข้อมูลส่วนบุคคลที่ละเอียดอ่อน",
      en: "Return to the planner and choose “Report Bug / Feedback” to send a question to the developer. Please do not include passwords or sensitive personal information.",
    },
    footer: {
      th: "การใช้บริการต่อไปหลังมีการเผยแพร่ข้อกำหนดฉบับปรับปรุง หมายถึงคุณยอมรับข้อกำหนดที่ปรับปรุงแล้ว",
      en: "Continuing to use the service after an updated version is published means you accept the revised terms.",
    },
    sections: [
      {
        id: "service-scope",
        title: {
          th: "ขอบเขตของบริการ",
          en: "What this service is",
        },
        paragraphs: {
          th: [
            "TU Class Check เป็นโครงการอิสระที่สร้างขึ้นเพื่อช่วยค้นหารายวิชา เลือกกลุ่มเรียน ตรวจสอบความขัดแย้งของเวลา และวางแผนตารางเรียน เป็นเพียงเครื่องมือประกอบการตัดสินใจ ไม่ใช่ระบบทางการของมหาวิทยาลัยธรรมศาสตร์",
          ],
          en: [
            "TU Class Check is an independent project that helps users find courses, choose sections, identify timetable conflicts, and plan a study schedule. It is a decision-support tool, not a Thammasat University system.",
          ],
        },
      },
      {
        id: "responsible-use",
        title: {
          th: "การใช้งานอย่างรับผิดชอบ",
          en: "Using the planner responsibly",
        },
        paragraphs: {
          th: [
            "คุณอาจใช้บริการเพื่อการวางแผนการศึกษาและการใช้งานส่วนบุคคลตามปกติ โปรดเก็บข้อมูลบัญชีของคุณให้ปลอดภัย และรับผิดชอบต่อกิจกรรมที่เกิดขึ้นผ่านบัญชีของคุณ",
          ],
          en: [
            "You may use the service for normal personal and educational planning. Keep your account information secure and remain responsible for activity carried out through your account.",
          ],
        },
        bullets: {
          th: [
            "ห้ามพยายามเข้าถึงบัญชี ข้อมูล หรือระบบที่คุณไม่มีสิทธิ์เข้าถึง",
            "ห้ามรบกวน ทำให้ระบบเสียหาย หรือหลีกเลี่ยงมาตรการป้องกันของบริการ",
            "ห้ามใช้ข้อมูลจากบริการเพื่อหลอกลวง ละเมิดสิทธิผู้อื่น หรือกระทำการที่ผิดกฎหมาย",
          ],
          en: [
            "Do not attempt to access accounts, data, or systems that you are not authorized to use.",
            "Do not disrupt, damage, or circumvent the service’s protective measures.",
            "Do not use information from the service to deceive others, violate rights, or break the law.",
          ],
        },
      },
      {
        id: "official-information",
        title: {
          th: "ข้อมูลอย่างเป็นทางการต้องมาก่อน",
          en: "Official information comes first",
        },
        paragraphs: {
          th: [
            "ข้อมูลรายวิชา กลุ่มเรียน ตารางสอบ และเงื่อนไขการลงทะเบียนอาจเปลี่ยนแปลงได้โดยไม่แจ้งให้ทราบล่วงหน้า แม้ผู้พัฒนาจะพยายามดูแลข้อมูลให้ถูกต้อง แต่ไม่อาจรับประกันความถูกต้อง ความครบถ้วน หรือความเป็นปัจจุบันได้ตลอดเวลา",
            "ก่อนลงทะเบียนหรือใช้ข้อมูลเพื่อตัดสินใจใด ๆ คุณต้องตรวจสอบกับระบบและประกาศอย่างเป็นทางการของมหาวิทยาลัยธรรมศาสตร์เสมอ",
          ],
          en: [
            "Course, section, examination, and registration information can change without notice. Although the developer works to keep it useful, accuracy, completeness, and timeliness cannot be guaranteed at all times.",
            "Before registering or making any decision based on the information, always check Thammasat University’s official systems and announcements.",
          ],
        },
      },
      {
        id: "accounts-and-schedules",
        title: {
          th: "บัญชีและตารางเรียนของคุณ",
          en: "Your account and schedule",
        },
        paragraphs: {
          th: [
            "คุณใช้งานเครื่องมือได้โดยไม่ต้องสร้างบัญชี หากเลือกเข้าสู่ระบบ ตารางและการตั้งค่าบางส่วนของคุณอาจซิงก์ข้ามอุปกรณ์ผ่านผู้ให้บริการบัญชีของเรา",
            "คุณเป็นผู้รับผิดชอบในการตรวจสอบตารางเรียนที่เลือกไว้ และควรออกจากระบบเมื่อใช้เครื่องที่ผู้อื่นเข้าถึงได้",
          ],
          en: [
            "You can use the planner without creating an account. If you choose to sign in, parts of your timetable and preferences may sync across devices through our account provider.",
            "You are responsible for reviewing the schedule you select and should sign out when using a device that other people can access.",
          ],
        },
      },
      {
        id: "feedback",
        title: {
          th: "ข้อเสนอแนะและข้อมูลที่คุณส่ง",
          en: "Feedback and submissions",
        },
        paragraphs: {
          th: [
            "หากคุณส่งข้อเสนอแนะหรือรายงานปัญหา คุณอนุญาตให้ผู้พัฒนาใช้เนื้อหานั้นเพื่อตรวจสอบ ปรับปรุง และดูแลบริการได้ โปรดส่งเฉพาะข้อมูลที่จำเป็น และอย่าส่งรหัสผ่าน ข้อมูลการชำระเงิน หรือข้อมูลส่วนบุคคลที่ละเอียดอ่อน",
          ],
          en: [
            "When you send feedback or report a problem, you allow the developer to use that content to investigate, improve, and operate the service. Submit only what is necessary, and never send passwords, payment information, or sensitive personal data.",
          ],
        },
      },
      {
        id: "availability-and-changes",
        title: {
          th: "ความพร้อมใช้งานและการเปลี่ยนแปลง",
          en: "Availability and changes",
        },
        paragraphs: {
          th: [
            "บริการอาจถูกแก้ไข หยุดให้บริการชั่วคราว หรือยกเลิกบางส่วนได้ตามความจำเป็น รวมถึงกรณีบำรุงรักษา ความปลอดภัย หรือการเปลี่ยนแปลงแหล่งข้อมูล",
            "ผู้พัฒนาอาจปรับปรุงข้อกำหนดเหล่านี้เพื่อให้สอดคล้องกับบริการที่เปลี่ยนไป และจะแสดงวันที่อัปเดตไว้บนหน้านี้",
          ],
          en: [
            "The service or parts of it may be changed, paused, or discontinued when needed, including for maintenance, security, or changes to source data.",
            "The developer may update these terms as the service evolves. The updated date will appear on this page.",
          ],
        },
      },
      {
        id: "limitation",
        title: {
          th: "ขอบเขตความรับผิดชอบ",
          en: "Limits of responsibility",
        },
        paragraphs: {
          th: [
            "ภายใต้ขอบเขตที่กฎหมายอนุญาต ผู้พัฒนาไม่รับผิดชอบต่อความเสียหาย การลงทะเบียนผิดพลาด การพลาดรายวิชา หรือความขัดแย้งของตารางเรียนหรือการสอบที่เกิดจากการใช้ หรือไม่สามารถใช้บริการได้",
          ],
          en: [
            "To the extent permitted by law, the developer is not responsible for losses, registration mistakes, missed courses, or timetable or examination conflicts arising from use of, or inability to use, the service.",
          ],
        },
      },
    ],
  },
  privacy: {
    documentCode: "TCC / PRIVACY / 02",
    eyebrow: {
      th: "วิธีจัดเก็บข้อมูลของคุณในบริการนี้",
      en: "HOW YOUR INFORMATION MOVES",
    },
    title: {
      th: "นโยบายความเป็นส่วนตัว",
      en: "Privacy Policy",
    },
    intro: {
      th: "คำอธิบายว่า TU Class Check ใช้ข้อมูลอะไร เพื่ออะไร และคุณเลือกควบคุมอะไรได้บ้าง",
      en: "An explanation of what TU Class Check uses, why it uses it, and the choices you have.",
    },
    summary: {
      th: "คุณใช้งานได้โดยไม่ต้องมีบัญชี ตารางของผู้ใช้ทั่วไปเก็บอยู่ในเบราว์เซอร์ หากเลือกเข้าสู่ระบบ Appwrite จะช่วยยืนยันตัวตนและซิงก์ตารางหรือการตั้งค่าที่เกี่ยวข้องข้ามอุปกรณ์",
      en: "You can plan without an account. Guest schedules stay in your browser. If you sign in, Appwrite handles authentication and syncs your related timetable and preferences across devices.",
    },
    updated: {
      th: "อัปเดตล่าสุด 12 พฤศจิกายน 2569",
      en: "Last updated 12 November 2026",
    },
    independent: {
      th: "เราเคารพข้อมูลของคุณ",
      en: "We respect your information.",
    },
    contents: {
      th: "หัวข้อในเอกสาร",
      en: "In this document",
    },
    documentNavigation: {
      th: "เอกสาร",
      en: "Documents",
    },
    returnHome: {
      th: "กลับไปจัดตารางเรียน",
      en: "Back to planner",
    },
    termsLink: {
      th: "ข้อกำหนดการใช้งาน",
      en: "Terms of Service",
    },
    privacyLink: {
      th: "นโยบายความเป็นส่วนตัว",
      en: "Privacy Policy",
    },
    sectionLabel: {
      th: "ข้อ",
      en: "Section",
    },
    questionsTitle: {
      th: "คำถามหรือคำขอเกี่ยวกับข้อมูล",
      en: "Questions or requests about your data",
    },
    questionsText: {
      th: "กลับไปที่หน้าจัดตารางเรียน แล้วเลือก “แจ้งปัญหาการใช้งาน / ข้อเสนอแนะ” เพื่อสอบถามเกี่ยวกับข้อมูลของคุณได้ โปรดอย่าส่งรหัสผ่านหรือข้อมูลส่วนบุคคลที่ละเอียดอ่อน",
      en: "Return to the planner and choose “Report Bug / Feedback” to ask about your information. Please do not include passwords or sensitive personal information.",
    },
    footer: {
      th: "หากมีการเปลี่ยนแปลงวิธีที่บริการจัดการข้อมูล หน้านี้จะได้รับการอัปเดตพร้อมวันที่ฉบับล่าสุด",
      en: "If the way the service handles information changes, this page will be updated with a new date.",
    },
    sections: [
      {
        id: "privacy-at-a-glance",
        title: {
          th: "ภาพรวมแบบสั้น",
          en: "At a glance",
        },
        paragraphs: {
          th: [
            "คุณใช้ TU Class Check ได้โดยไม่ต้องสร้างบัญชี ในกรณีนั้น ตารางเรียนและการตั้งค่าส่วนใหญ่จะเก็บอยู่ในเบราว์เซอร์ของอุปกรณ์ที่คุณใช้",
            "หากคุณเลือกเข้าสู่ระบบ ระบบจะใช้ผู้ให้บริการ Appwrite เพื่อยืนยันตัวตนและซิงก์ตารางหรือการตั้งค่าที่เกี่ยวข้องข้ามอุปกรณ์",
          ],
          en: [
            "You can use TU Class Check without creating an account. In that case, your timetable and most preferences stay in the browser on the device you use.",
            "If you choose to sign in, the app uses Appwrite to authenticate you and sync the related timetable and preferences between devices.",
          ],
        },
      },
      {
        id: "information-we-handle",
        title: {
          th: "ข้อมูลที่บริการจัดการ",
          en: "Information the service handles",
        },
        paragraphs: {
          th: [
            "เราใช้ข้อมูลตามฟีเจอร์ที่คุณเลือกใช้ ข้อมูลหลักมีดังนี้",
          ],
          en: [
            "We handle information according to the features you choose to use. The main categories are:",
          ],
        },
        bullets: {
          th: [
            "ข้อมูลในเบราว์เซอร์: รายวิชาที่เลือก แผนปี/ภาค ภาษา รูปแบบการแสดงผล ธีม สถานะคู่มือ และสถานะการปิดประกาศ",
            "ข้อมูลบัญชีและการซิงก์: เมื่อเข้าสู่ระบบ Appwrite ประมวลผลข้อมูลยืนยันตัวตนและ session ของคุณ ส่วนแอปใช้รหัสบัญชีเพื่อผูกตารางที่ซิงก์ การตั้งค่าศูนย์การศึกษา และรูปแบบตารางเรียน",
            "ข้อความ Feedback: ประเภทข้อความ รายละเอียด ช่องทางติดต่อกลับที่คุณเลือกกรอก และหน้าที่คุณส่งข้อความจากระบบ",
            "ข้อมูลป้องกันการส่งข้อความถี่เกินไป: เมื่อส่ง Feedback ที่อยู่ IP จะถูกแปลงเป็นค่า hash ที่เติม secret แล้วเก็บชั่วคราวในหน่วยความจำของเซิร์ฟเวอร์เพื่อจำกัดอัตราการส่ง",
          ],
          en: [
            "Browser data: selected courses, planned year and term, language, display style, theme, guide state, and dismissed-notification state.",
            "Account and sync data: when you sign in, Appwrite processes your authentication information and session. The app uses your account ID to associate a synced timetable, campus preference, and timetable style.",
            "Feedback: its category, message, any contact method you choose to provide, and the page from which you sent it.",
            "Feedback abuse-prevention data: when Feedback is sent, an IP address is converted into a secret-salted hash and kept temporarily in server memory to limit submission rates.",
          ],
        },
      },
      {
        id: "how-we-use-information",
        title: {
          th: "เราใช้ข้อมูลเหล่านี้อย่างไร",
          en: "How information is used",
        },
        paragraphs: {
          th: [
            "ข้อมูลใช้เพื่อแสดงและบันทึกตารางเรียน รักษาการเข้าสู่ระบบและการซิงก์ ใช้การตั้งค่าที่คุณเลือก ตอบกลับหรือแก้ไขปัญหาที่คุณแจ้ง และป้องกันการใช้แบบไม่เหมาะสม",
            "เราไม่ใช้ตารางเรียนของคุณเพื่อแสดงโฆษณาหรือขายข้อมูลตารางเรียนของคุณ",
          ],
          en: [
            "Information is used to display and save your timetable, support sign-in and sync, apply your chosen preferences, respond to or investigate feedback, and protect the service from misuse.",
            "We do not use your timetable to show advertising or sell your timetable information.",
          ],
        },
      },
      {
        id: "when-information-is-shared",
        title: {
          th: "เมื่อใดที่ข้อมูลถูกส่งต่อ",
          en: "When information is shared",
        },
        paragraphs: {
          th: [
            "เราใช้ผู้ให้บริการที่จำเป็นต่อการทำงานของบริการ เช่น Appwrite สำหรับบัญชีและการซิงก์ และผู้ให้บริการโฮสต์/CDN เพื่อส่งมอบเว็บไซต์",
            "หากคุณอนุญาตให้แอป AI เข้าถึงแผนการเรียน แอปนั้นจะอ่านตารางเรียนที่ซิงก์ไว้และความคืบหน้าในหลักสูตรเมื่อเรียกใช้ คุณยกเลิกสิทธิ์ได้จากหน้าเชื่อมต่อกับ AI ข้อมูลที่แชร์ไปแล้วอาจยังอยู่ในบทสนทนา",
            "หากคุณส่ง Feedback ข้อความที่คุณกรอก รวมถึงช่องทางติดต่อกลับที่เลือกกรอก จะถูกส่งผ่านระบบของ TU Class Check ไปยัง Discord ของผู้พัฒนาเพื่อให้ตรวจสอบและตอบกลับได้",
            "เราไม่ขายข้อมูลส่วนบุคคลของคุณ",
          ],
          en: [
            "We use service providers that are needed to operate the app, including Appwrite for accounts and sync and hosting/CDN providers to deliver the website.",
            "If you grant an AI app access to your plan, it can read your synced timetable and degree progress when it uses the connection. You can revoke access from the Connect to AI page. Information already shared may remain in your chats.",
            "If you send Feedback, the message you enter, including any contact method you choose to provide, is sent through TU Class Check to the developer’s Discord so it can be reviewed and answered.",
            "We do not sell your personal information.",
          ],
        },
      },
      {
        id: "storage-and-security",
        title: {
          th: "การเก็บรักษาและความปลอดภัย",
          en: "Storage and security",
        },
        paragraphs: {
          th: [
            "ข้อมูลตารางที่บันทึกเฉพาะในเบราว์เซอร์จะอยู่บนอุปกรณ์นั้นจนกว่าคุณจะล้างข้อมูลเว็บไซต์จากการตั้งค่าเบราว์เซอร์ ข้อมูลที่คุณเลือกซิงก์จะอยู่กับระบบบัญชีและการซิงก์ที่เกี่ยวข้อง",
            "เราใช้มาตรการทางเทคนิคที่เหมาะสมกับลักษณะของบริการ แต่ไม่มีวิธีส่งหรือเก็บข้อมูลใดที่ปลอดภัยได้อย่างสมบูรณ์ โปรดอย่าส่งข้อมูลที่ละเอียดอ่อนผ่านช่องทาง Feedback",
          ],
          en: [
            "Timetable data saved only in the browser remains on that device until you clear this site’s data in your browser settings. Information you choose to sync is held by the related account and synchronization systems.",
            "We use technical safeguards appropriate to this service, but no transmission or storage method is completely secure. Do not send sensitive information through Feedback.",
          ],
        },
      },
      {
        id: "your-choices",
        title: {
          th: "ตัวเลือกของคุณ",
          en: "Your choices",
        },
        paragraphs: {
          th: [
            "คุณเลือกใช้เครื่องมือโดยไม่สร้างบัญชีได้ เลือกว่าจะเข้าสู่ระบบเพื่อเปิดการซิงก์หรือไม่ และออกจากระบบได้จากเมนูบัญชี",
            "คุณลบข้อมูลตารางที่อยู่ในอุปกรณ์ได้ด้วยการล้างข้อมูลเว็บไซต์จากเบราว์เซอร์ สำหรับคำถามเกี่ยวกับข้อมูลที่เกี่ยวข้องกับบริการ โปรดติดต่อผู้พัฒนาผ่านช่องทาง Feedback",
          ],
          en: [
            "You may use the planner without an account, choose whether to sign in for sync, and sign out from the account menu.",
            "You can remove timetable data stored on a device by clearing this site’s data in your browser. For questions about information related to the service, contact the developer through Feedback.",
          ],
        },
      },
      {
        id: "policy-updates",
        title: {
          th: "การปรับปรุงนโยบายนี้",
          en: "Updates to this policy",
        },
        paragraphs: {
          th: [
            "เราอาจปรับปรุงนโยบายนี้เมื่อฟีเจอร์หรือวิธีการจัดการข้อมูลเปลี่ยนแปลง วันที่อัปเดตที่ด้านบนของหน้าแสดงฉบับที่กำลังใช้อยู่",
          ],
          en: [
            "We may update this policy when features or information-handling practices change. The date at the top of this page identifies the current version.",
          ],
        },
      },
    ],
  },
};

export default function LegalPage({ kind }: { kind: LegalDocument }) {
  const [language, setLanguage] = useState<Language>("th");
  const [activeSection, setActiveSection] = useState("");
  const [progress, setProgress] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const documentRef = useRef<HTMLElement>(null);
  const copy = legalDocuments[kind];
  const th = language === "th";
  const currentSection = copy.sections.find((section) => section.id === activeSection) ?? copy.sections[0];
  const currentIndex = copy.sections.indexOf(currentSection);
  const highlights = kind === "terms" ? [
    { id: "service-scope", icon: BookOpen, title: th ? "วางแผนได้อย่างเข้าใจ" : "A tool to help you plan", text: th ? "ตัวช่วยจัดตารางเรียนอิสระสำหรับนักศึกษา มธ." : "An independent planning tool for TU students." },
    { id: "official-information", icon: GraduationCap, title: th ? "ตรวจสอบก่อนลงทะเบียน" : "Check before you register", text: th ? "ยืนยันข้อมูลกับระบบทางการของมหาวิทยาลัยเสมอ" : "Always confirm details with official university sources." },
    { id: "accounts-and-schedules", icon: LockKeyhole, title: th ? "เลือกใช้งานในแบบคุณ" : "Choose how you use it", text: th ? "ใช้งานได้โดยไม่ต้องมีบัญชี หรือเข้าสู่ระบบเพื่อซิงก์" : "Plan without an account, or sign in to sync." },
  ] : [
    { id: "privacy-at-a-glance", icon: BookOpen, title: th ? "เริ่มต้นได้โดยไม่ต้องมีบัญชี" : "An account is optional", text: th ? "ตารางของผู้ใช้ทั่วไปเก็บในเบราว์เซอร์ของอุปกรณ์" : "Guest schedules stay in your device’s browser." },
    { id: "how-we-use-information", icon: ShieldCheck, title: th ? "ข้อมูลเพื่อการใช้งาน" : "Data that supports your plan", text: th ? "ใช้เพื่อบันทึกตาราง ซิงก์ และดูแลบริการ" : "Used to save schedules, sync, and operate the service." },
    { id: "your-choices", icon: LockKeyhole, title: th ? "คุณมีทางเลือก" : "Your choices, explained", text: th ? "เลือกการซิงก์ ออกจากระบบ และล้างข้อมูลในอุปกรณ์ได้" : "Choose sync, sign out, or clear local site data." },
  ];

  // Track document position without tying content visibility to JavaScript.
  useEffect(() => {
    const article = documentRef.current;
    if (!article) return;
    const sections = Array.from(article.querySelectorAll<HTMLElement>("[data-legal-section]"));
    let frame = 0;
    const measure = () => {
      frame = 0;
      const rect = article.getBoundingClientRect();
      const start = rect.top + window.scrollY - 144;
      const distance = Math.max(1, rect.height - window.innerHeight + 144);
      setProgress(Math.round(Math.min(1, Math.max(0, (window.scrollY - start) / distance)) * 100));
      let active = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= 180) active = section;
      }
      if (rect.bottom <= window.innerHeight + 2 && window.scrollY > start) active = sections.at(-1) ?? active;
      if (active) setActiveSection(active.id);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    resize?.observe(article);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      resize?.disconnect();
    };
  }, [kind, language]);

  // Animate once on entry; unsupported APIs and reduced motion leave everything readable.
  useEffect(() => {
    const root = rootRef.current;
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!root || media?.matches || typeof IntersectionObserver === "undefined") return;
    const animations = new Set<Animation>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const element = entry.target as HTMLElement;
        observer.unobserve(element);
        if (typeof element.animate !== "function") continue;
        const animation = element.animate([
          { opacity: 0, transform: "translateY(22px)" },
          { opacity: 1, transform: "translateY(0)" },
        ], {
          duration: 620,
          delay: Number(element.dataset.revealOrder ?? 0) * 75,
          easing: "cubic-bezier(.22, 1, .36, 1)",
          fill: "backwards",
        });
        animations.add(animation);
        animation.onfinish = () => animations.delete(animation);
      }
    }, { threshold: 0.08 });
    root.querySelectorAll("[data-legal-reveal]").forEach((element) => observer.observe(element));
    const stop = () => {
      if (!media?.matches) return;
      observer.disconnect();
      animations.forEach((animation) => animation.cancel());
      animations.clear();
    };
    media?.addEventListener("change", stop);
    return () => {
      observer.disconnect();
      animations.forEach((animation) => animation.cancel());
      media?.removeEventListener("change", stop);
    };
  }, [kind]);

  useEffect(() => {
    let frame: number | undefined;
    try {
      const storedLanguage = localStorage.getItem(scopedStorageKey("language", readActiveLocalOwner()));
      if (storedLanguage === "en") {
        frame = window.requestAnimationFrame(() => setLanguage("en"));
      }
    } catch {}
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, []);

  const toggleLanguage = () => {
    const nextLanguage: Language = language === "th" ? "en" : "th";
    setLanguage(nextLanguage);
    try {
      localStorage.setItem(scopedStorageKey("language", readActiveLocalOwner()), nextLanguage);
    } catch {}
  };

  return (
    <div className={styles.page} lang={language} ref={rootRef}>
      <a className={styles.skipLink} href="#legal-document">{th ? "ข้ามไปยังเนื้อหา" : "Skip to content"}</a>
      <SiteNavbar language={language}>
        <div className={navbarStyles.headerActions}>
          <Link aria-label={copy.returnHome[language]} className={navbarStyles.navigationAction} href="/">
            <ArrowLeft aria-hidden="true" size={17} />
            <span className={navbarStyles.navigationActionLabel}>{copy.returnHome[language]}</span>
          </Link>
          <ThemeToggle language={language} />
          <button aria-label={language === "th" ? "เปลี่ยนภาษา" : "Change language"} className={navbarStyles.navigationAction} onClick={toggleLanguage} type="button">
            <Languages aria-hidden="true" size={16} />
            <span>{language === "th" ? "EN" : "ไทย"}</span>
          </button>
        </div>
      </SiteNavbar>

      <main className={styles.main} id="legal-top" tabIndex={-1}>
        <nav aria-label={th ? "เอกสารนโยบาย" : "Policy documents"} className={styles.breadcrumb}>
          <Link href="/">TU Class Check</Link><span aria-hidden="true">/</span>
          <span>{th ? "ข้อกำหนดและนโยบาย" : "Terms & policies"}</span>
        </nav>
        <section className={styles.hero} aria-labelledby="legal-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}><span aria-hidden="true" />{copy.eyebrow[language]}</p>
            <h1 id="legal-title">{copy.title[language]}</h1>
            <p className={styles.intro}>{copy.intro[language]}</p>
            <div className={styles.heroActions}>
              <a className={styles.primaryAction} href="#legal-document">
                {th ? "อ่านเอกสารฉบับเต็ม" : "Read the full document"}<ArrowDown aria-hidden="true" size={17} />
              </a>
              <span className={styles.sectionCount}><BookOpen aria-hidden="true" size={16} />{copy.sections.length} {th ? "หัวข้อ อ่านได้ทั้งไทยและอังกฤษ" : "sections · Thai & English"}</span>
            </div>
            <div className={styles.metadata}>
              <span><CalendarDays aria-hidden="true" size={15} />{copy.updated[language]}</span>
            </div>
          </div>

          <div aria-hidden="true" className={styles.documentArt}>
            <div className={styles.artOrbit} />
            <div className={styles.paperBack} />
            <div className={styles.paper}>
              <div className={styles.paperHeader}><span>TU CLASS CHECK</span><FileText size={19} /></div>
              <div className={styles.paperSymbol}>{kind === "terms" ? <FileCheck2 size={34} strokeWidth={1.5} /> : <ShieldCheck size={34} strokeWidth={1.5} />}</div>
              <strong className={styles.paperTitle}>{th ? "เข้าใจก่อนเริ่มวางแผน" : "A little clarity.\nA better plan."}</strong>
              <div className={styles.paperLines}><i /><i /><i /></div>
              <div className={styles.paperChecklist}>
                {highlights.map((highlight) => <span key={highlight.id}><Check size={13} />{highlight.title}</span>)}
              </div>
              <div className={styles.paperFooter}><span>{copy.documentCode}</span><span>TH / EN</span></div>
            </div>
            <span className={styles.artSeal}><ShieldCheck size={19} /><span>{th ? "อ่านให้เข้าใจ\nวางแผนได้มั่นใจ" : "Read clearly.\nPlan confidently."}</span></span>
            <span className={styles.artTab}><CheckCheck size={15} />{th ? "ก่อนเริ่มเทอมใหม่" : "Before your next semester"}</span>
          </div>
        </section>

        <section aria-labelledby="overview-title" className={styles.overview}>
          <div className={styles.overviewHeading} data-legal-reveal="">
            <span className={styles.kicker}>{th ? "เริ่มจากเรื่องสำคัญ" : "THE ESSENTIALS"}</span>
            <h2 id="overview-title">{th ? "ทำความเข้าใจในไม่กี่บรรทัด" : "A few things to know first."}</h2>
            <span className={styles.overviewNote}>{th ? "สรุปเพื่อช่วยอ่าน · รายละเอียดอยู่ในเอกสารด้านล่าง" : "A quick guide · Full details below"}</span>
          </div>
          <div className={styles.overviewGrid}>
            {highlights.map(({ id, icon: Icon, title, text }, index) => (
              <div data-legal-reveal="" data-reveal-order={index} key={id}>
                <a className={styles.overviewCard} href={`#${id}`}>
                  <span className={styles.overviewIcon}><Icon aria-hidden="true" size={21} strokeWidth={1.7} /></span>
                  <ArrowUpRight aria-hidden="true" className={styles.cardArrow} size={17} />
                  <h3>{title}</h3><p>{text}</p>
                </a>
              </div>
            ))}
          </div>
        </section>

        <nav className={styles.documentNav} aria-label={copy.documentNavigation[language]}>
          <Link aria-current={kind === "terms" ? "page" : undefined} className={styles.documentLink} href="/terms">
            <FileCheck2 aria-hidden="true" size={17} />{copy.termsLink[language]}
          </Link>
          <Link aria-current={kind === "privacy" ? "page" : undefined} className={styles.documentLink} href="/privacy">
            <ShieldCheck aria-hidden="true" size={17} />{copy.privacyLink[language]}
          </Link>
          <span className={styles.documentNavNote}><FileText aria-hidden="true" size={14} />{th ? "เอกสารฉบับเต็ม" : "The full document"}</span>
        </nav>

        <div className={styles.readingLayout}>
          <aside className={styles.sidebar}>
            <div className={styles.readingProgress}>
              <div><span>{th ? "ตำแหน่งในเอกสาร" : "Document position"}</span><span>{progress}%</span></div>
              <progress aria-label={th ? "ตำแหน่งในเอกสาร" : "Document position"} max={100} value={progress} />
            </div>
            <nav className={styles.sectionNav} aria-label={copy.contents[language]}>
              <p className={styles.sidebarLabel}>{copy.contents[language]}<span>{String(copy.sections.length).padStart(2, "0")}</span></p>
              <ol>
                {copy.sections.map((section, index) => (
                  <li key={section.id}>
                    <a aria-current={currentSection.id === section.id ? "location" : undefined} href={"#" + section.id}>
                      <span className={styles.navNumber}>{String(index + 1).padStart(2, "0")}</span>{" "}
                      <span>{section.title[language]}</span><ArrowRight aria-hidden="true" size={14} />
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
            <a className={styles.backToTop} href="#legal-top"><ArrowUp aria-hidden="true" size={15} />{th ? "กลับด้านบน" : "Back to top"}</a>
          </aside>

          <details className={styles.mobileContents}>
            <summary><BookOpen aria-hidden="true" size={17} /><span><small>{copy.contents[language]}</small>{currentSection.title[language]}</span><ChevronDown aria-hidden="true" size={18} /></summary>
            <nav aria-label={th ? "เลือกหัวข้อในเอกสาร" : "Choose a document section"}>
              {copy.sections.map((section, index) => <a aria-current={currentSection.id === section.id ? "location" : undefined} href={`#${section.id}`} key={section.id} onClick={(event) => { const details = event.currentTarget.closest("details"); if (details) details.open = false; }}><span>{String(index + 1).padStart(2, "0")}</span>{" "}{section.title[language]}</a>)}
            </nav>
          </details>

          <article aria-label={copy.title[language]} className={styles.document} id="legal-document" ref={documentRef} tabIndex={-1}>
            <div className={styles.documentHeading}><span>{copy.documentCode}</span><span>{th ? "สำหรับผู้ใช้ TU Class Check" : "FOR TU CLASS CHECK USERS"}</span></div>
            <div className={styles.summary} data-legal-reveal="">
              <span className={styles.summaryIcon}><FileText aria-hidden="true" size={22} /></span>
              <div><h2>{th ? "ใจความสำคัญ" : "The key takeaway"}</h2><p>{copy.summary[language]}</p></div>
            </div>

            <div className={styles.sections}>
              {copy.sections.map((section, index) => (
                <section aria-labelledby={`${section.id}-title`} className={styles.section} data-legal-reveal="" data-legal-section="" data-active={currentSection.id === section.id} id={section.id} key={section.id} tabIndex={-1}>
                  <div className={styles.sectionHeading}>
                    <span className={styles.sectionNumber} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    <h2 id={`${section.id}-title`}>{section.title[language]}</h2>
                    <a aria-label={`${th ? "ลิงก์ไปยัง" : "Link to"} ${section.title[language]}`} className={styles.sectionPermalink} href={`#${section.id}`}><span aria-hidden="true">#</span></a>
                  </div>
                  <div className={styles.sectionContent}>
                    {section.paragraphs[language].map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                    {section.bullets?.[language] && (
                      <ul>
                        {section.bullets[language].map((item) => <li key={item}>{item}</li>)}
                      </ul>
                    )}
                  </div>
                </section>
              ))}
            </div>

            <footer className={styles.documentFooter}>
              <CheckCheck aria-hidden="true" size={22} /><div><strong>{th ? "ถึงท้ายเอกสารแล้ว" : "You’ve reached the end."}</strong><p>{copy.footer[language]}</p></div>
            </footer>
          </article>
        </div>

        <section aria-labelledby="legal-questions-title" className={styles.questions} data-legal-reveal="">
          <span className={styles.questionsIcon}><MessageCircle aria-hidden="true" size={26} strokeWidth={1.6} /></span>
          <div><span className={styles.kicker}>{th ? "พูดคุยกับผู้พัฒนา" : "LET’S CLEAR THINGS UP"}</span><h2 id="legal-questions-title">{copy.questionsTitle[language]}</h2><p>{copy.questionsText[language]}</p></div>
          <Link className={styles.questionsLink} href="/">{th ? "ไปที่หน้าจัดตารางเรียน" : "Go to planner"}<ArrowUpRight aria-hidden="true" size={17} /></Link>
        </section>

        <footer className={styles.pageFooter}><span>TU Class Check</span><span>{copy.independent[language]}</span><a href="#legal-top">{th ? "กลับด้านบน" : "Back to top"}<ArrowUp aria-hidden="true" size={14} /></a></footer>
      </main>
      <div aria-hidden="true" className={styles.mobileReadingPosition} data-visible={progress > 0}><span>{String(currentIndex + 1).padStart(2, "0")} / {String(copy.sections.length).padStart(2, "0")}</span><span>{currentSection.title[language]}</span><span>{progress}%</span></div>
    </div>
  );
}
