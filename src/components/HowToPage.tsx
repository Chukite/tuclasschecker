"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, ChevronDown, CircleHelp, Lightbulb, Search, X } from "lucide-react";
import SiteNavbar from "./SiteNavbar";
import ThemeToggle from "./ThemeToggle";
import CustomSelect from "./CustomSelect";
import GuideVisual from "./GuideVisual";
import type { UpdateDemoData } from "@/lib/update-demo-data";
import { guideActions, guideFaqs, guideSections, type GuideScene } from "@/lib/how-to-guide";
import { readActiveLocalOwner, scopedStorageKey } from "@/lib/schedule-storage";
import type { Language } from "@/lib/types";
import navbarStyles from "./SiteNavbar.module.css";
import styles from "./HowToPage.module.css";

const topicNames: Record<Language, Record<GuideScene, string>> = {
  en: { search: "Search for courses", plan: "Build a schedule", conflicts: "Fix time clashes", exemptions: "Exempted courses", report: "Study report & statuses", curriculum: "Curriculum requirements", sharing: "Share & import a plan", exports: "Images, PDFs & calendars", account: "Accounts & saving", settings: "Settings & help" },
  th: { search: "ค้นหารายวิชา", plan: "จัดตารางเรียน", conflicts: "ตรวจและแก้เวลาชน", exemptions: "วิชาที่ได้รับการยกเว้น", report: "รายงานและสถานะวิชา", curriculum: "ตรวจข้อกำหนดหลักสูตร", sharing: "แชร์และนำเข้าแผน", exports: "รูปภาพ PDF และปฏิทิน", account: "บัญชีและการบันทึก", settings: "การตั้งค่าและขอความช่วยเหลือ" },
};

export default function HowToPage({ initialLanguage, demo }: { initialLanguage?: Language; demo?: UpdateDemoData }) {
  const [language, setLanguage] = useState<Language>(initialLanguage ?? "th");
  const [query, setQuery] = useState("");
  const [activeSection, setActiveSection] = useState<GuideScene | "faq">("search");
  const ownerRef = useRef<string | undefined>(undefined);
  const contentRef = useRef<HTMLDivElement>(null);
  const th = language === "th";
  const sections = guideSections[language];
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleSections = useMemo(() => guideSections[language].filter((section, index) => !normalizedQuery
    || [section, guideActions[language][section.id], topicNames[language][section.id], guideSections[language === "th" ? "en" : "th"][index], guideActions[language === "th" ? "en" : "th"][section.id]].some((entry) => JSON.stringify(entry).toLocaleLowerCase().includes(normalizedQuery))), [language, normalizedQuery]);
  const faqs = guideFaqs[language].filter((faq, index) => !normalizedQuery
    || [faq, guideFaqs[language === "th" ? "en" : "th"][index]].some((entry) => JSON.stringify(entry).toLocaleLowerCase().includes(normalizedQuery)));
  const section = sections.find((entry) => entry.id === activeSection);
  const sectionIndex = sections.findIndex((entry) => entry.id === activeSection);

  useEffect(() => {
    try {
      ownerRef.current = readActiveLocalOwner();
      if (initialLanguage) return;
      for (const key of [scopedStorageKey("language", ownerRef.current), scopedStorageKey("language"), "tu-class-check:language"]) {
        const saved = localStorage.getItem(key);
        if (saved === "th" || saved === "en") { setLanguage(saved); break; }
      }
    } catch { /* The guide also works without browser storage. */ }
  }, [initialLanguage]);

  useEffect(() => { document.documentElement.lang = language; }, [language]);

  useEffect(() => {
    const readTopic = () => {
      const id = window.location.hash.slice(1);
      if (!id || id === "faq" || guideSections.en.some((entry) => entry.id === id)) {
        setActiveSection((id || "search") as GuideScene | "faq");
        setQuery("");
      }
    };
    readTopic();
    window.addEventListener("hashchange", readTopic);
    window.addEventListener("popstate", readTopic);
    return () => { window.removeEventListener("hashchange", readTopic); window.removeEventListener("popstate", readTopic); };
  }, []);

  const changeLanguage = () => {
    const next = th ? "en" : "th";
    setLanguage(next);
    try { localStorage.setItem(scopedStorageKey("language", ownerRef.current), next); } catch { /* Optional preference. */ }
    const url = new URL(window.location.href);
    url.searchParams.set("lang", next);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  };

  const chooseTopic = (id: GuideScene | "faq") => {
    setQuery("");
    setActiveSection(id);
    if (window.location.hash !== `#${id}`) window.history.pushState(null, "", `#${id}`);
    window.requestAnimationFrame(() => {
      if (contentRef.current && contentRef.current.getBoundingClientRect().top < 95) contentRef.current.scrollIntoView({ behavior: "instant", block: "start" });
    });
  };

  const renderFaq = (items: typeof faqs) => <div className={styles.faqList}>{items.map((faq) =>
    <details key={faq.question}><summary>{faq.question}<ChevronDown aria-hidden="true" size={18} /></summary><div><p>{faq.answer}</p>
      <a href={`#${faq.topic}`} onClick={(event) => { event.preventDefault(); chooseTopic(faq.topic); }}>{th ? "ดูวิธีทำทีละขั้นตอน" : "See the steps"}<ArrowRight aria-hidden="true" size={15} /></a>
    </div></details>)}</div>;

  return <div className={styles.page} lang={language}>
    <a className={styles.skipLink} href="#guide-content">{th ? "ข้ามไปยังคู่มือ" : "Skip to the guide"}</a>
    <SiteNavbar language={language}>
      <ThemeToggle language={language} />
      <button aria-label={th ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย"} className={navbarStyles.navigationAction} onClick={changeLanguage} type="button">{th ? "EN" : "ไทย"}</button>
      <Link aria-label={th ? "กลับไปจัดตารางเรียน" : "Back to planner"} className={navbarStyles.navigationAction} href="/"><ArrowLeft aria-hidden="true" size={15} /><span className={navbarStyles.navigationActionLabel}>{th ? "กลับไปจัดตาราง" : "Back to planner"}</span></Link>
    </SiteNavbar>

    <main className={styles.main}>
      <header className={styles.intro}>
        <div><span className={styles.eyebrow}><BookOpen aria-hidden="true" size={16} />TU CLASS CHECK</span><h1>{th ? "วิธีใช้งาน" : "How to use"}</h1>
          <p>{th ? "เลือกหัวข้อแล้วกด “ตัวอย่าง” เพื่อดูวิธีทำ หรือลองกดในตัวอย่างด้วยตัวเอง" : "Choose a topic and press “Show me” to follow the cursor, or try the example yourself."}</p></div>
        <Link className={styles.plannerLink} href="/">{th ? "เปิดหน้าจัดตาราง" : "Open the planner"}<ArrowUpRight aria-hidden="true" size={16} /></Link>
      </header>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <div className={styles.searchBox}><label htmlFor="guide-search">{th ? "ค้นหาในคู่มือ" : "Search the guide"}</label><div><Search aria-hidden="true" size={17} /><input autoComplete="off" id="guide-search" onChange={(event) => setQuery(event.target.value)} placeholder={th ? "ค้นหา, Seed, หน่วยกิต…" : "Search, Seed, credits…"} type="search" value={query} />
            {query && <button aria-label={th ? "ล้างคำค้น" : "Clear search"} onClick={() => setQuery("")} type="button"><X aria-hidden="true" size={16} /></button>}
          </div></div>
          <div className={styles.mobileTopics}><label htmlFor="guide-topic">{th ? "เลือกหัวข้อ" : "Choose a topic"}</label><CustomSelect id="guide-topic" triggerClassName={styles.topicSelect} onChange={(value) => chooseTopic(value as GuideScene | "faq")} value={activeSection}
            options={[...sections.map((entry) => ({ value: entry.id, label: topicNames[language][entry.id] })), { value: "faq", label: th ? "คำถามที่พบบ่อย" : "Common questions" }]} /></div>
          <nav aria-label={th ? "หัวข้อในคู่มือ" : "Guide contents"} className={styles.contents}>
            <span className={styles.navHeading}>{th ? "ทุกหัวข้อ" : "ALL TOPICS"}</span>
            {visibleSections.map((entry) => <a aria-current={!normalizedQuery && activeSection === entry.id ? "page" : undefined} href={`#${entry.id}`} key={entry.id} onClick={(event) => { event.preventDefault(); chooseTopic(entry.id); }}>
              <span className={styles.topicNumber}>{String(sections.findIndex((item) => item.id === entry.id) + 1).padStart(2, "0")}</span>{topicNames[language][entry.id]}
            </a>)}
            <a aria-current={!normalizedQuery && activeSection === "faq" ? "page" : undefined} href="#faq" onClick={(event) => { event.preventDefault(); chooseTopic("faq"); }}><CircleHelp aria-hidden="true" size={17} />{th ? "คำถามที่พบบ่อย" : "Common questions"}</a>
          </nav>
          <p className={styles.sidebarNote}>{th ? "ค้นหาและจัดตารางได้โดยไม่ต้องมีบัญชี รายงานการเรียนและการซิงก์ต้องเข้าสู่ระบบ" : "Search and plan as a guest. Sign in for study reports and account sync."}</p>
        </aside>

        <div className={styles.content} id="guide-content" ref={contentRef}>
          {normalizedQuery ? <section className={styles.searchResults}>
            <span className={styles.eyebrow}>{th ? "ผลการค้นหา" : "SEARCH RESULTS"}</span><h2>{th ? `ค้นหา “${query.trim()}”` : `Results for “${query.trim()}”`}</h2>
            <p role="status">{th ? `${visibleSections.length} หัวข้อ · ${faqs.length} คำถาม` : `${visibleSections.length} topics · ${faqs.length} questions`}</p>
            {!visibleSections.length && !faqs.length && <div className={styles.empty}><Search aria-hidden="true" size={26} /><h3>{th ? "ยังไม่พบหัวข้อที่ตรงกัน" : "No matching topics yet"}</h3><p>{th ? "ลองคำสั้น ๆ เช่น ค้นหา หน่วยกิต หรือ Seed" : "Try a shorter term, such as search, credits, or Seed."}</p><button onClick={() => setQuery("")} type="button">{th ? "กลับไปดูทุกหัวข้อ" : "Show all topics"}</button></div>}
            <div className={styles.resultList}>{visibleSections.map((entry) => <a href={`#${entry.id}`} key={entry.id} onClick={(event) => { event.preventDefault(); chooseTopic(entry.id); }}><div><h3>{entry.title}</h3><p>{entry.summary}</p></div><ArrowRight aria-hidden="true" size={18} /></a>)}</div>
            {faqs.length > 0 && <><h3 className={styles.questionsHeading}>{th ? "คำถามที่เกี่ยวข้อง" : "Related questions"}</h3>{renderFaq(faqs)}</>}
          </section> : section ? <article className={styles.article} id={section.id}>
            <header className={styles.articleHeader}><span className={styles.eyebrow}>{th ? "หัวข้อ" : "TOPIC"} {String(sectionIndex + 1).padStart(2, "0")} / 10</span><h2>{section.title}</h2><p>{section.summary}</p></header>
            <div className={styles.lesson}>
              <section aria-label={th ? "ขั้นตอนโดยละเอียด" : "Detailed instructions"} className={styles.instructions}>
                <h3 className={styles.sectionLabel}>{th ? "ทำตามขั้นตอนนี้" : "FOLLOW THESE STEPS"}</h3>
                <ol>{section.steps.map((step, index) => <li key={step.title}><span aria-hidden="true" className={styles.stepNumber}>{index + 1}</span><div><h3>{step.title}</h3><p>{guideActions[language][section.id][index]}</p><details className={styles.stepDetails}><summary aria-label={`${th ? "รายละเอียดเพิ่มเติม" : "More details"}: ${step.title}`}>{th ? "รายละเอียดเพิ่มเติม" : "More details"}<ChevronDown aria-hidden="true" size={13} /></summary><p>{step.description}</p></details></div></li>)}</ol>
              </section>
              <div className={styles.example}><GuideVisual data={demo} key={`${section.id}-${language}`} language={language} scene={section.id} /></div>
            </div>
            <aside className={styles.tip}><Lightbulb aria-hidden="true" size={19} /><div><strong>{th ? "ควรรู้" : "Good to know"}</strong><p>{section.tip}</p></div></aside>
            {section.id === "report" && <Link className={styles.reportLink} href="/study-report">{th ? "เปิดรายงานการเรียน · ต้องเข้าสู่ระบบ" : "Open study report · Sign-in required"}<ArrowUpRight aria-hidden="true" size={16} /></Link>}
            {guideFaqs[language].some((faq) => faq.topic === section.id) && <section className={styles.related}><h3>{th ? "คำถามเกี่ยวกับเรื่องนี้" : "Questions about this topic"}</h3>{renderFaq(guideFaqs[language].filter((faq) => faq.topic === section.id))}</section>}
            <footer className={styles.lessonNav}>
              {sectionIndex > 0 ? <button onClick={() => chooseTopic(sections[sectionIndex - 1].id)} type="button"><ArrowLeft aria-hidden="true" size={17} /><span><small>{th ? "ก่อนหน้า" : "Previous"}</small>{topicNames[language][sections[sectionIndex - 1].id]}</span></button> : <span />}
              {sectionIndex < sections.length - 1 ? <button onClick={() => chooseTopic(sections[sectionIndex + 1].id)} type="button"><span><small>{th ? "ถัดไป" : "Next"}</small>{topicNames[language][sections[sectionIndex + 1].id]}</span><ArrowRight aria-hidden="true" size={17} /></button> : <Link href="/">{th ? "ไปจัดตารางเรียน" : "Go to the planner"}<ArrowRight aria-hidden="true" size={17} /></Link>}
            </footer>
          </article> : <section className={styles.faq} id="faq"><span className={styles.eyebrow}>{th ? "คำตอบเพิ่มเติม" : "MORE HELP"}</span><h2>{th ? "คำถามที่พบบ่อย" : "Common questions"}</h2><p>{th ? "คำตอบเรื่องการค้นหา แผนการเรียน การบันทึก และหลักสูตร" : "Answers about course search, plans, saving, and degree requirements."}</p>{renderFaq(guideFaqs[language])}</section>}
        </div>
      </div>
    </main>
    <footer className={styles.footer}><span>TU class check</span><Link href="/">{th ? "กลับไปจัดตารางเรียน" : "Back to planner"}<ArrowUpRight aria-hidden="true" size={14} /></Link></footer>
  </div>;
}
