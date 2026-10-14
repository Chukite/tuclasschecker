"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, MousePointer2, Pause, Play, RotateCcw } from "lucide-react";
import CurriculumChecklist from "./CurriculumChecklist";
import GraduationCreditSummary from "./GraduationCreditSummary";
import ScheduleSeedModal from "./ScheduleSeedModal";
import type { UpdatePreviewType } from "@/data/updates";
import type { Language } from "@/lib/types";
import type { UpdateDemoData } from "@/lib/update-demo-data";
import reportStyles from "./GraduationReport.module.css";
import styles from "./UpdatePage.module.css";

const DURATION = 8;
const SHARING_DURATION = 11;
const SHARING_PHASES = [0, 1, 2.3, 3.8, 5, 6.4, 7.8, 9];
type CursorTarget = "start" | "copy" | "import" | "seed" | "review";
type CursorPoint = { x: number; y: number };
type CursorTargets = Record<CursorTarget, CursorPoint>;
const SHARING_MOTION: { at: number; target: CursorTarget; zoom: number }[] = [
  { at: 0, target: "start", zoom: 0 },
  { at: 0.8, target: "start", zoom: 0 },
  { at: 2.1, target: "copy", zoom: 0.22 },
  { at: 3.6, target: "copy", zoom: 0.22 },
  { at: 4.8, target: "import", zoom: 0.22 },
  { at: 5.4, target: "import", zoom: 0.22 },
  { at: 6.2, target: "seed", zoom: 0.24 },
  { at: 7.6, target: "seed", zoom: 0.24 },
  { at: 8.8, target: "review", zoom: 0.24 },
  { at: SHARING_DURATION, target: "review", zoom: 0.24 },
];

function updateDemoProgress(root: HTMLDivElement | null, seconds: number, duration: number, targets: CursorTargets) {
  if (!root) return;
  root.style.setProperty("--demo-progress", String(seconds / duration));
  if (root.dataset.preview !== "sharing") return;

  // Cursor, camera, and click feedback share the pauseable playback clock.
  const index = SHARING_MOTION.findIndex((frame) => frame.at >= seconds);
  const to = SHARING_MOTION[index < 0 ? SHARING_MOTION.length - 1 : index];
  const from = SHARING_MOTION[Math.max(0, index - 1)];
  const progress = Math.min(1, Math.max(0, (seconds - from.at) / (to.at - from.at || 1)));
  const eased = progress * progress * (3 - 2 * progress);
  const start = targets[from.target];
  const end = targets[to.target];
  // A small arc keeps travel between controls from feeling like a straight tween.
  const arc = from.target === to.target ? 0 : Math.sin(progress * Math.PI) * 0.035;
  const x = start.x + (end.x - start.x) * eased;
  const y = start.y + (end.y - start.y) * eased - arc;
  root.style.setProperty("--demo-cursor-x", `${(x * 100).toFixed(3)}%`);
  root.style.setProperty("--demo-cursor-y", `${(y * 100).toFixed(3)}%`);
  // Keep the whole card in frame while the camera follows the action.
  root.style.setProperty("--demo-focus-x", `${(Math.min(0.68, Math.max(0.32, x)) * 100).toFixed(3)}%`);
  root.style.setProperty("--demo-focus-y", `${(Math.min(0.55, Math.max(0.36, y)) * 100).toFixed(3)}%`);
  root.style.setProperty("--demo-zoom", (from.zoom + (to.zoom - from.zoom) * eased).toFixed(4));
  root.style.setProperty("--demo-cursor-opacity", String(Math.min(1, Math.max(0, (seconds - 0.35) / 0.3))));
  const click = [2.3, 5, 6.4, 9].find((at) => seconds >= at && seconds < at + 0.55);
  const pulse = click === undefined ? 1 : (seconds - click) / 0.55;
  root.style.setProperty("--demo-click-scale", String(0.35 + pulse * 0.9));
  root.style.setProperty("--demo-click-opacity", click === undefined ? "0" : String((1 - pulse) * 0.6));
  root.style.setProperty("--demo-pointer-scale", click !== undefined && pulse < 0.23 ? "0.85" : "1");
}

const steps = {
  report: {
    th: ["เลือกหลักสูตรของคุณ", "บันทึกหน่วยกิตที่เรียนจบแล้ว", "เห็นหน่วยกิตที่ยังต้องวางแผน"],
    en: ["Choose your curriculum", "Count your completed credits", "See what you still need to plan"],
  },
  curriculum: {
    th: ["ดูโครงสร้างหลักสูตร", "ตรวจหน่วยกิตทีละหมวด", "เห็นหมวดที่ยังต้องเติมในแผน"],
    en: ["Open your curriculum", "Check credits by group", "Find requirements still to plan"],
  },
  sharing: {
    th: ["สร้างรหัสแชร์จากแผน", "คัดลอกลิงก์เพื่อส่งต่อแผน", "คัดลอกลิงก์แล้ว พร้อมส่งให้เพื่อน", "เปิดแท็บนำเข้าแผน", "นำแผนที่ได้รับมาใช้ต่อ", "วาง Seed พร้อมวิชาและรายการยกเว้น", "ตรวจสอบข้อมูลก่อนนำเข้า", "พร้อมนำแผนไปใช้ต่อ"],
    en: ["Create a shareable Seed", "Copy a link to share your plan", "Link copied. Ready to send.", "Open Import plan", "Bring a shared plan into your planner", "Paste the Seed with courses and exemptions", "Review the plan before importing", "Your shared plan is ready"],
  },
};

function useDemoPlayback(kind: UpdatePreviewType, language: Language) {
  const root = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const currentPhase = useRef(0);
  const targets = useRef<CursorTargets>({
    start: { x: 0.84, y: 0.9 }, copy: { x: 0.26, y: 0.88 },
    import: { x: 0.74, y: 0.3 }, seed: { x: 0.23, y: 0.5 }, review: { x: 0.5, y: 0.9 },
  });
  const [phase, setPhase] = useState(0);
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [cycle, setCycle] = useState(0);
  const duration = kind === "sharing" ? SHARING_DURATION : DURATION;
  const finalPhase = kind === "sharing" ? SHARING_PHASES.length - 1 : 2;
  const playing = visible && !hidden && !paused && !finished && !reduced;

  useLayoutEffect(() => {
    const container = root.current;
    const card = container?.querySelector<HTMLElement>("[data-demo-interface]");
    if (kind !== "sharing" || !container || !card) return;
    const measure = () => {
      const bounds = card.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const anchor = (target: CursorTarget, selector: string, x = 0.5, y = 0.5) => {
        const element = card.querySelector(selector);
        if (!element) return;
        const rect = element.getBoundingClientRect();
        targets.current[target] = {
          x: (rect.left + rect.width * x - bounds.left) / bounds.width,
          y: (rect.top + rect.height * y - bounds.top) / bounds.height,
        };
      };
      if (phase < 4) anchor("copy", '[role="tabpanel"] button:first-child');
      anchor("import", '[role="tab"]:last-child');
      anchor("seed", "textarea", 0.18, 0.22);
      if (phase >= 4) anchor("review", '[role="tabpanel"] button:last-child');
      updateDemoProgress(container, elapsed.current, duration, targets.current);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => observer.disconnect();
  }, [kind, language, phase, duration]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const preference = () => {
      setReduced(media.matches);
      if (media.matches) {
        elapsed.current = duration;
        currentPhase.current = finalPhase;
        setPhase(finalPhase);
        setFinished(true);
        updateDemoProgress(root.current, duration, duration, targets.current);
      }
    };
    preference();
    media.addEventListener("change", preference);
    const threshold = kind === "sharing" ? 0.4 : 0.2;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= threshold), { threshold });
    if (root.current) observer.observe(root.current);
    const visibility = () => setHidden(document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      media.removeEventListener("change", preference);
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [duration, finalPhase, kind]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous = performance.now();
    const tick = (now: number) => {
      elapsed.current = Math.min(duration, elapsed.current + Math.min((now - previous) / 1000, 0.5));
      previous = now;
      const nextPhase = kind === "sharing"
        ? SHARING_PHASES.filter((at) => elapsed.current >= at).length - 1
        : elapsed.current < 1.1 ? 0 : elapsed.current < 3.8 ? 1 : 2;
      if (nextPhase !== currentPhase.current) {
        currentPhase.current = nextPhase;
        setPhase(nextPhase);
      }
      updateDemoProgress(root.current, elapsed.current, duration, targets.current);
      if (elapsed.current >= duration) setFinished(true);
      else frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, cycle, duration, kind]);

  const replay = () => {
    elapsed.current = 0;
    currentPhase.current = 0;
    updateDemoProgress(root.current, 0, duration, targets.current);
    setPhase(0);
    setFinished(false);
    setPaused(false);
    setCycle((value) => value + 1);
  };

  return { root, phase, playing, finished, reduced, replay, toggle: () => finished ? replay() : setPaused((value) => !value) };
}

export default function UpdateProductDemo({ kind, data, language }: {
  kind: UpdatePreviewType; data: UpdateDemoData; language: Language;
}) {
  const { root, phase, playing, reduced, replay, toggle } = useDemoPlayback(kind, language);
  const curriculumViewport = useRef<HTMLDivElement>(null);
  const th = language === "th";

  useEffect(() => {
    const viewport = curriculumViewport.current;
    if (kind !== "curriculum" || !viewport) return;
    if (reduced) { viewport.scrollTop = 0; return; }
    if (!playing) return;
    const mobile = window.matchMedia("(max-width: 650px)").matches;
    const target = (mobile ? [0, 140, 670] : [0, 150, 440])[phase];
    const from = viewport.scrollTop;
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - started) / 1600, 1);
      viewport.scrollTop = from + (target - from) * (1 - Math.pow(1 - progress, 3));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [kind, phase, playing, reduced]);
  const description = {
    report: th ? "หน้ารายงานจริง แสดงหน่วยกิตที่เรียนจบ 33 กำลังเรียน 18 วางแผนไว้ 12 และต้องเติมในแผน 83 หน่วยกิต" : "The actual report UI: 33 completed, 18 current, 12 planned, and 83 credits still to plan.",
    curriculum: th ? "ตารางหลักสูตรจริง แสดงหน่วยกิตที่ต้องเรียน เรียนจบ กำลังเรียน อยู่ในแผน และยังต้องเติมในแต่ละหมวด" : "The actual curriculum checklist, showing required, completed, current, planned, and remaining credits by group.",
    sharing: th ? "หน้าต่างแชร์แผนจริง สร้าง Seed จากวิชาในแผนและวิชาที่ยกเว้น แล้วตรวจข้อมูลก่อนนำเข้า" : "The actual sharing interface creates a Seed with courses and exemptions, then previews it before importing.",
  };

  return (
    <div className={styles.productDemo} data-demo-phase={phase} data-demo-playing={playing} data-preview={kind} ref={root}>
      <div aria-label={description[kind]} className={styles.demoStage} role="img">
        <div className={`${styles.demoInterface} ${reportStyles.graduationPanel}`} data-demo-interface="" inert>
          {kind === "report" && (
            <div className={`${reportStyles.overviewCard} ${styles.demoReport}`}>
              <div className={reportStyles.graduationHeader}>
                <div className={reportStyles.graduationTitle}><h2>{th ? "ความคืบหน้าการสำเร็จการศึกษา" : "Graduation progress"}</h2></div>
              </div>
              <div className={reportStyles.academicProfileSummary}>
                <div><span>{th ? "คณะ / วิทยาลัย" : "Faculty / college"}</span><strong>{data.faculty[language]}</strong></div>
                <div><span>{th ? "สาขาวิชา / หลักสูตร" : "Major / program"}</span><strong>{data.program[language]}</strong></div>
              </div>
              <GraduationCreditSummary animated={playing} language={language} progress={data.summaries[phase]} />
            </div>
          )}
          {kind === "curriculum" && (
            <div className={styles.demoCurriculumViewport} ref={curriculumViewport}>
              <div className={styles.demoCurriculumDocument}>
                <CurriculumChecklist groups={data.groups} language={language} onFindCourses={() => {}} renderCourse={() => null} sourceHref={data.sourceHref} />
              </div>
            </div>
          )}
          {kind === "sharing" && (
            <>
              <ScheduleSeedModal
                courses={data.sharedCourses}
                exemptedCourses={data.exemptions}
                initialMode={phase >= 4 ? "import" : "export"}
                initialSeed={phase >= 5 ? data.seed : ""}
                inline
                isOpen
                key={phase >= 5 ? "import-ready" : phase >= 4 ? "import-blank" : "export"}
                language={language}
                onClose={() => {}}
                onImport={() => {}}
              />
              <div aria-hidden="true" className={styles.demoCopyFeedback}><Check size={15} /><span>{th ? "คัดลอกลิงก์แล้ว" : "Link copied"}</span></div>
              <div aria-hidden="true" className={styles.demoCursor}><MousePointer2 size={28} /></div>
            </>
          )}
        </div>
        <div aria-hidden="true" className={styles.demoProgress} />
      </div>
      <div className={styles.demoTransport}>
        <p key={phase}>{steps[kind][language][phase]}</p>
        {!reduced && <div className={styles.demoControls}>
          <button aria-label={playing ? (th ? "หยุดการสาธิตชั่วคราว" : "Pause demo") : (th ? "เล่นการสาธิต" : "Play demo")} onClick={toggle} type="button">
            {playing ? <Pause aria-hidden="true" size={15} /> : <Play aria-hidden="true" size={15} />}
          </button>
          <button aria-label={th ? "เล่นการสาธิตอีกครั้ง" : "Replay demo"} onClick={replay} type="button"><RotateCcw aria-hidden="true" size={15} /></button>
        </div>}
      </div>
    </div>
  );
}
