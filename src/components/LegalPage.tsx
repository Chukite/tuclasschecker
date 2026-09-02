"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, FileCheck2, FileText, Languages, ShieldCheck } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { readActiveLocalOwner, scopedStorageKey } from "@/lib/schedule-storage";
import type { Language } from "@/lib/types";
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
      th: "ข้อมูลก่อนใช้งาน",
      en: "BEFORE YOU USE THE PLANNER",
    },
    title: {
      th: "ข้อกำหนดการใช้งาน",
      en: "Terms of Service",
    },
    intro: {
      th: "กติกาสั้น กระชับ และตรงไปตรงมาสำหรับการใช้ TU Class Check เพื่อค้นหารายวิชาและวางแผนตารางเรียน",
      en: "The clear, practical rules for using TU Class Check to find courses and plan a timetable.",
    },
    summary: {
      th: "สรุป: TU Class Check เป็นเครื่องมือช่วยวางแผน ไม่ใช่ระบบลงทะเบียนหรือแหล่งข้อมูลอย่างเป็นทางการของมหาวิทยาลัยธรรมศาสตร์",
      en: "In short: TU Class Check is a planning aid, not Thammasat University’s official registration system or source of record.",
    },
    updated: {
      th: "อัปเดตล่าสุด 2 กันยายน 2569",
      en: "Last updated 2 September 2026",
    },
    independent: {
      th: "โครงการอิสระสำหรับนักศึกษา มธ.",
      en: "An independent tool for TU students",
    },
    contents: {
      th: "หัวข้อในเอกสาร",
      en: "In this document",
    },
    documentNavigation: {
      th: "เอกสารทางกฎหมาย",
      en: "Legal documents",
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
            "TU Class Check เป็นโครงการอิสระที่สร้างขึ้นเพื่อช่วยค้นหารายวิชา เลือกกลุ่มเรียน ตรวจสอบความขัดแย้งของเวลา และวางแผนตารางเรียน เป็นเพียงเครื่องมือประกอบการตัดสินใจ ไม่ใช่ระบบของมหาวิทยาลัยธรรมศาสตร์",
            "บริการอาจแสดงข้อมูลรายวิชา ตารางเรียน ตารางสอบ จำนวนที่นั่ง หรือข้อมูลประกอบอื่น ๆ เพื่อให้วางแผนได้สะดวกขึ้น",
          ],
          en: [
            "TU Class Check is an independent project that helps users find courses, choose sections, identify timetable conflicts, and plan a study schedule. It is a decision-support tool, not a Thammasat University system.",
            "The service may show course, class, examination, seat, and related information to make planning easier.",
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
            "ข้อมูลรายวิชา กลุ่มเรียน ตารางสอบ ที่นั่งว่าง และเงื่อนไขการลงทะเบียนอาจเปลี่ยนแปลงได้โดยไม่แจ้งให้ทราบล่วงหน้า แม้ผู้พัฒนาจะพยายามดูแลข้อมูลให้ถูกต้อง แต่ไม่อาจรับประกันความถูกต้อง ความครบถ้วน หรือความเป็นปัจจุบันได้ตลอดเวลา",
            "ก่อนลงทะเบียนหรือใช้ข้อมูลเพื่อตัดสินใจใด ๆ คุณต้องตรวจสอบกับระบบและประกาศอย่างเป็นทางการของมหาวิทยาลัยธรรมศาสตร์เสมอ",
          ],
          en: [
            "Course, section, examination, seat, and registration information can change without notice. Although the developer works to keep it useful, accuracy, completeness, and timeliness cannot be guaranteed at all times.",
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
      th: "ข้อมูลของคุณในบริการนี้",
      en: "HOW YOUR INFORMATION MOVES",
    },
    title: {
      th: "นโยบายความเป็นส่วนตัว",
      en: "Privacy Policy",
    },
    intro: {
      th: "คำอธิบายแบบตรงไปตรงมาว่า TU Class Check ใช้ข้อมูลอะไร เพื่ออะไร และคุณเลือกควบคุมอะไรได้บ้าง",
      en: "A plain-language explanation of what TU Class Check uses, why it uses it, and the choices you have.",
    },
    summary: {
      th: "สรุป: ตารางเรียนจะอยู่ในเบราว์เซอร์เป็นค่าเริ่มต้น การซิงก์ขึ้นบัญชีเป็นตัวเลือก และข้อความ Feedback จะถูกส่งถึงผู้พัฒนาผ่าน Discord",
      en: "In short: your timetable stays in your browser by default, account sync is optional, and Feedback reaches the developer through Discord.",
    },
    updated: {
      th: "อัปเดตล่าสุด 2 กันยายน 2569",
      en: "Last updated 2 September 2026",
    },
    independent: {
      th: "ออกแบบให้ใช้ได้โดยไม่ต้องสร้างบัญชี",
      en: "Designed to work without an account",
    },
    contents: {
      th: "หัวข้อในเอกสาร",
      en: "In this document",
    },
    documentNavigation: {
      th: "เอกสารทางกฎหมาย",
      en: "Legal documents",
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
            "หากคุณส่ง Feedback ข้อความที่คุณกรอก รวมถึงช่องทางติดต่อกลับที่เลือกกรอก จะถูกส่งผ่านระบบของ TU Class Check ไปยัง Discord ของผู้พัฒนาเพื่อให้ตรวจสอบและตอบกลับได้",
            "เราไม่ขายข้อมูลส่วนบุคคลของคุณ",
          ],
          en: [
            "We use service providers that are needed to operate the app, including Appwrite for accounts and sync and hosting/CDN providers to deliver the website.",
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

function documentLinkClass(isCurrent: boolean) {
  return [styles.documentLink, isCurrent ? styles.documentLinkCurrent : ""].filter(Boolean).join(" ");
}

export default function LegalPage({ kind }: { kind: LegalDocument }) {
  const [language, setLanguage] = useState<Language>("th");
  const copy = legalDocuments[kind];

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
    <div className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.backButton} href="/">
          <ArrowLeft aria-hidden="true" size={17} />
          <span>{copy.returnHome[language]}</span>
        </Link>
        <div className={styles.headerActions}>
          <ThemeToggle language={language} />
          <button className={styles.languageToggle} onClick={toggleLanguage} type="button">
            <Languages aria-hidden="true" size={16} />
            <span>{language === "th" ? "EN" : "ไทย"}</span>
          </button>
        </div>
      </header>

      <main className={styles.main}>
        <section className={styles.hero} aria-labelledby="legal-title">
          <div className={styles.heroIcon} aria-hidden="true">
            {kind === "terms" ? <FileCheck2 size={28} /> : <ShieldCheck size={28} />}
          </div>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>{copy.eyebrow[language]}</p>
            <h1 id="legal-title">{copy.title[language]}</h1>
            <p className={styles.intro}>{copy.intro[language]}</p>
            <div className={styles.metadata}>
              <span><CalendarDays aria-hidden="true" size={15} />{copy.updated[language]}</span>
              <span><ShieldCheck aria-hidden="true" size={15} />{copy.independent[language]}</span>
            </div>
          </div>
          <div className={styles.documentCode} aria-label={copy.documentCode}>
            <span>001</span>
            <strong>{copy.documentCode}</strong>
          </div>
        </section>

        <div className={styles.readingLayout}>
          <aside className={styles.sidebar}>
            <nav className={styles.documentNav} aria-label={copy.documentNavigation[language]}>
              <p>{copy.documentNavigation[language]}</p>
              <Link aria-current={kind === "terms" ? "page" : undefined} className={documentLinkClass(kind === "terms")} href="/terms">
                <FileCheck2 aria-hidden="true" size={16} />
                <span>{copy.termsLink[language]}</span>
              </Link>
              <Link aria-current={kind === "privacy" ? "page" : undefined} className={documentLinkClass(kind === "privacy")} href="/privacy">
                <ShieldCheck aria-hidden="true" size={16} />
                <span>{copy.privacyLink[language]}</span>
              </Link>
            </nav>

            <nav className={styles.sectionNav} aria-label={copy.contents[language]}>
              <p>{copy.contents[language]}</p>
              <ol>
                {copy.sections.map((section, index) => (
                  <li key={section.id}>
                    <a href={"#" + section.id}>
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      {section.title[language]}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          <article className={styles.document}>
            <div className={styles.summary}>
              <FileText aria-hidden="true" size={20} />
              <p>{copy.summary[language]}</p>
            </div>

            <div className={styles.sections}>
              {copy.sections.map((section, index) => (
                <section className={styles.section} id={section.id} key={section.id}>
                  <div className={styles.sectionHeading}>
                    <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    <div>
                      <small>{copy.sectionLabel[language]}</small>
                      <h2>{section.title[language]}</h2>
                    </div>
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

            <aside className={styles.questions}>
              <ShieldCheck aria-hidden="true" size={24} />
              <div>
                <h2>{copy.questionsTitle[language]}</h2>
                <p>{copy.questionsText[language]}</p>
              </div>
            </aside>

            <footer className={styles.documentFooter}>
              <span>{copy.documentCode}</span>
              <p>{copy.footer[language]}</p>
            </footer>
          </article>
        </div>
      </main>
    </div>
  );
}
