"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight, Check, Copy, Heart, Languages, LoaderCircle, QrCode, RefreshCw,
} from "lucide-react";
import { useMotionScene } from "@/components/Motion";
import SiteNavbar from "@/components/SiteNavbar";
import navbarStyles from "@/components/SiteNavbar.module.css";
import { DonorShoutouts } from "@/components/SupporterFeedback";
import ThemeToggle from "@/components/ThemeToggle";
import { readActiveLocalOwner, scopedStorageKey } from "@/lib/schedule-storage";
import type { Language } from "@/lib/types";
import CreditHeroVisual from "./CreditHeroVisual";
import styles from "./credit.module.css";

const PROMPTPAY_NUMBER = "0808000981";
const DONATION_AMOUNTS = [20, 50, 100];

const HEART_ART = String.raw`
    **       **
    ******   ******
    ****************
    **************
     ***********
     *******
    ***
    *
`;

const copyText = {
  th: {
    back: "เปิดตัววางแผน",
    heroEyebrow: "'Chukite'",
    heroLine: "ขอบคุณทุกคนจริงๆ",
    heroAccent: "ที่เข้ามาใช้งานเว็ปไซต์นี้",
    subtitle: "หวังว่าทุกคนจะได้ประโยชน์จากการใช้เว็ปไซต์นี้ไม่มากก็น้อย",
    teamEyebrow: "คนเบื้องหลังโปรเจกต์",
    teamLine: "สองคนหนึ่งไอเดีย",
    teamAccent: "ที่แค่ขี้เกียจเปิดโน้ตแล้วจดวิชาที่จะเรียน",
    teamIntro: "TU Class Check เริ่มจากการที่ผมกับรุ่นพี่ไม่อยากจดวิชาที่จะเรียนด้วยตัวเอง เลยเริ่มโปรเจคนี้ขึ้นมา เพื่อให้วิธีการวางวิชาเรียนล่วงหน้าง่ายขึ้น",
    developer: "ผู้พัฒนาระบบ",
    name: "ชูเกียรติ ชูพร้อม",
    bio: "ผู้พัฒนา TU Class Check เปลี่ยนไอเดียให้เป็นของจริง",
    ideaCreator: "ผู้คิดไอเดีย",
    ideaName: "ศรัณย์ รั่งสันเทียะ",
    ideaBio: "ผู้ริเริ่มไอเดีย TU Class Check ",
    supportEyebrow: "ร่วมเป็นกำลังใจให้โปรเจกต์นี้",
    donateLine: "กำลังใจเล็กๆ",
    donateAccent: "ช่วยให้ไปต่อได้อีกไกล",
    freeNotice: "เว็บไซต์นี้ใช้งานฟรี 100% การสนับสนุนเป็นความสมัครใจของคุณ",
    donateDesc: "ทุกการสนับสนุนจะช่วยดูแลค่าเซิร์ฟเวอร์ให้มีประสิทธิภาพได้ตลอดเวลา",
    accountName: "นายชูเกียรติ ชูพร้อม",
    accountLabel: "ชื่อบัญชี",
    promptPayNum: "หมายเลขพร้อมเพย์",
    copy: "คัดลอก",
    copied: "คัดลอกแล้ว",
    copyFailed: "คัดลอกไม่ได้ กรุณาคัดลอกหมายเลขด้านบนด้วยตนเอง",
    customAmount: "จำนวนเงินสนับสนุน",
    optional: "ไม่บังคับ",
    amountPlaceholder: "ระบุจำนวนเงินเอง",
    amountHint: "สแกนด้วยแอปธนาคารของคุณ",
    anyAmount: "สนับสนุนได้ตามสะดวก",
    qrAlt: "QR Code พร้อมเพย์สำหรับสนับสนุน ชูเกียรติ ชูพร้อม",
    qrLoading: "กำลังสร้าง QR Code",
    qrError: "ยังโหลด QR Code ไม่ได้",
    qrRetry: "ลองอีกครั้ง",
    thankYou: "ขอบคุณทุกคนที่ใช้ บอกต่อ และสนับสนุนกัน",
    closingLine: "วางแผนเทอมต่อไป",
    closingAccent: "ทำให้มันง่ายกว่าเดิม",
    startPlanning: "เริ่มวางแผนเรียน",
    updates: "มีอะไรใหม่",
    terms: "ข้อกำหนดการใช้งาน",
    privacy: "ความเป็นส่วนตัว",
  },
  en: {
    back: "Open planner",
    heroEyebrow: "'Chukite'",
    heroLine: "Thank you, everyone",
    heroAccent: "for using this website.",
    subtitle: "I hope this website has been useful to you, even in a small way.",
    teamEyebrow: "The people behind the project",
    teamLine: "Two people. One idea.",
    teamAccent: "Too lazy to open our notes and write down the classes we wanted to take.",
    teamIntro: "TU Class Check started because an upperclassman and I didn't want to write down the classes we planned to take by hand, so we made this project to make planning ahead easier.",
    developer: "Developer",
    name: "Chukite Chuphrom",
    bio: "Building TU Class Check and bringing the idea to life.",
    ideaCreator: "Idea originator",
    ideaName: "Saran Rangsanthia",
    ideaBio: "The person who first came up with the idea for TU Class Check.",
    supportEyebrow: "A little encouragement for this project",
    donateLine: "A little encouragement",
    donateAccent: "helps us go even further.",
    freeNotice: "This website is 100% free to use. Supporting it is completely optional.",
    donateDesc: "Every contribution helps keep the servers running smoothly.",
    accountName: "Mr. Chukite Chuphrom",
    accountLabel: "Account name",
    promptPayNum: "PromptPay number",
    copy: "Copy",
    copied: "Copied",
    copyFailed: "Couldn't copy. Please copy the number above manually.",
    customAmount: "Donation amount",
    optional: "optional",
    amountPlaceholder: "Choose your own amount",
    amountHint: "Scan with your banking app",
    anyAmount: "Give whatever amount is convenient for you.",
    qrAlt: "PromptPay QR code to support Chukite Chuphrom",
    qrLoading: "Generating QR code",
    qrError: "The QR code couldn't load",
    qrRetry: "Try again",
    thankYou: "Thanks for using, sharing, and supporting this little project.",
    closingLine: "Plan your next term,",
    closingAccent: "and make it easier than before.",
    startPlanning: "Start planning",
    updates: "What's new",
    terms: "Terms",
    privacy: "Privacy",
  },
};

export default function CreditPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const qrImageRef = useRef<HTMLImageElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [language, setLanguage] = useState<Language>("th");
  const [amount, setAmount] = useState("");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const [qrResult, setQrResult] = useState<{ url: string; status: "loaded" | "error" } | null>(null);
  const [qrAttempt, setQrAttempt] = useState(0);

  useMotionScene(rootRef);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const activeOwner = readActiveLocalOwner();
        const storedLanguage = localStorage.getItem(scopedStorageKey("language", activeOwner))
          ?? localStorage.getItem(scopedStorageKey("language"))
          ?? localStorage.getItem("tu-class-check:language");
        if (storedLanguage === "th" || storedLanguage === "en") setLanguage(storedLanguage);
      } catch {
        // Language switching also works when local storage is unavailable.
      }
    });
    return () => {
      window.cancelAnimationFrame(frame);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const t = copyText[language];
  const qrUrl = amount && Number(amount) > 0
    ? `https://promptpay.io/${PROMPTPAY_NUMBER}/${Number(amount)}.png`
    : `https://promptpay.io/${PROMPTPAY_NUMBER}.png`;
  const qrStatus = qrResult?.url === qrUrl ? qrResult.status : "loading";

  useEffect(() => {
    // A cached image may finish before hydration attaches its load handler.
    const frame = window.requestAnimationFrame(() => {
      const image = qrImageRef.current;
      if (image?.complete) {
        setQrResult({ url: qrUrl, status: image.naturalWidth > 0 ? "loaded" : "error" });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [qrUrl, qrAttempt]);

  const changeLanguage = () => {
    const nextLanguage = language === "th" ? "en" : "th";
    setLanguage(nextLanguage);
    try {
      localStorage.setItem(scopedStorageKey("language", readActiveLocalOwner()), nextLanguage);
    } catch {
      // Saving the preference is optional.
    }
  };

  const handleCopy = async () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    try {
      await navigator.clipboard.writeText(PROMPTPAY_NUMBER);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
    copyTimerRef.current = setTimeout(() => setCopyStatus("idle"), 3000);
  };

  return (
    <div className={styles.container} lang={language} ref={rootRef}>
      <a className={styles.skipLink} href="#makers">{t.teamEyebrow}</a>
      <SiteNavbar language={language}>
        <div className={navbarStyles.headerActions}>
          <a aria-label={t.donateLine} className={`${navbarStyles.navigationAction} ${styles.navSupportLink}`} href="#support">
            <Heart aria-hidden="true" size={14} /><span className={navbarStyles.navigationActionLabel}>{t.donateLine}</span>
          </a>
          <ThemeToggle language={language} />
          <button aria-label={language === "th" ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย"} className={navbarStyles.navigationAction} onClick={changeLanguage} type="button">
            <Languages aria-hidden="true" size={15} /><span>{language === "th" ? "EN" : "ไทย"}</span>
          </button>
          <Link aria-label={t.back} className={navbarStyles.navigationAction} href="/">
            <span className={navbarStyles.navigationActionLabel}>{t.back}</span><ArrowUpRight aria-hidden="true" size={16} />
          </Link>
        </div>
      </SiteNavbar>

      <main>
        <section aria-labelledby="credits-title" className={`${styles.contentWidth} ${styles.hero}`}>
          <div className={styles.heroContent}>
            <div className={styles.heroCopy}>
              <p className={styles.heroEyebrow}><span aria-hidden="true">+</span> TU CLASS CHECK</p>
              <h1 className={styles.heroTitle} id="credits-title"><span>{t.heroLine}</span><span className={styles.heroTitleAccent}>{t.heroAccent}<span aria-hidden="true" className={styles.cursor}>_</span></span></h1>
            </div>
            <div className={styles.heroAside}>
              <p className={styles.heroAsideLabel}>{t.heroEyebrow}</p>
              <p className={styles.heroSubtitle}>{t.subtitle}</p>
              <div className={styles.heroActions}>
                <a className={`${styles.heroPrimary} ${styles.heroSupport}`} href="#support"><span aria-hidden="true">[</span><Heart aria-hidden="true" size={14} />{t.donateLine}<span aria-hidden="true"> ]</span></a>
              </div>
            </div>
          </div>
          <CreditHeroVisual language={language} />
        </section>

        <section aria-labelledby="makers-title" className={`${styles.contentWidth} ${styles.teamSection}`} id="makers">
          <div className={styles.sectionHeading} data-motion-reveal="">
            <div><p className={styles.eyebrow}><span aria-hidden="true">++</span> {t.teamEyebrow}</p><h2 id="makers-title">{t.teamLine}<span>{t.teamAccent}</span></h2></div>
            <p className={styles.sectionIntro}>{t.teamIntro}</p>
          </div>
          <div className={styles.makersGrid}>
            <article className={styles.makerCard} data-motion-reveal="">
              <div className={styles.makerTitlebar}><span>chukite</span><span aria-hidden="true">[ &lt;/&gt; ]</span></div>
              <div className={styles.makerInfo}>
                <p className={styles.makerRole}><span aria-hidden="true">&gt;</span> {t.developer}</p><h3>{t.name}</h3>
                <p className={styles.makerBio}>{t.bio}</p>
              </div>
            </article>
            <article className={styles.makerCard} data-motion-reveal="">
              <div className={styles.makerTitlebar}><span>saran</span><span aria-hidden="true">[ * ]</span></div>
              <div className={styles.makerInfo}>
                <p className={styles.makerRole}><span aria-hidden="true">&gt;</span> {t.ideaCreator}</p><h3>{t.ideaName}</h3>
                <p className={styles.makerBio}>{t.ideaBio}</p>
              </div>
            </article>
          </div>
        </section>

        <section aria-labelledby="support-title" className={styles.supportSection} id="support">
          <div className={`${styles.contentWidth} ${styles.supportGrid}`}>
            <div className={styles.supportCopy} data-motion-reveal="">
              <p className={styles.eyebrow}><span aria-hidden="true">++</span> {t.supportEyebrow}</p>
              <h2 id="support-title">{t.donateLine}<span>{t.donateAccent}</span></h2>
              <p className={styles.donateDescription}>{t.donateDesc}</p>
              <p className={styles.freeNotice}><span aria-hidden="true">[*]</span>{t.freeNotice}</p>
              <div className={styles.donationControls}>
                <div className={styles.amountLabel}><label htmlFor="donation-amount">{t.customAmount}</label><span>{t.optional}</span></div>
                <div aria-label={t.customAmount} className={styles.amountPresets} role="group">
                  {DONATION_AMOUNTS.map((preset) => <button aria-pressed={amount === String(preset)} key={preset} onClick={() => setAmount(String(preset))} type="button"><span>฿</span>{preset}</button>)}
                </div>
                <div className={styles.inputWrapper}>
                  <span aria-hidden="true">฿</span>
                  <input autoComplete="off" id="donation-amount" inputMode="numeric" maxLength={6} onChange={(event) => { const value = event.target.value; if (/^\d*$/.test(value)) setAmount(value); }} pattern="[0-9]*" placeholder={t.amountPlaceholder} type="text" value={amount} />
                  <span className={styles.currencyLabel}>THB</span>
                </div>
                <div className={styles.copyContainer}>
                  <div><span>{t.promptPayNum}</span><strong>{PROMPTPAY_NUMBER}</strong></div>
                  <button aria-label={`${t.copy} ${PROMPTPAY_NUMBER}`} className={copyStatus === "copied" ? styles.copySuccess : undefined} onClick={handleCopy} type="button">
                    {copyStatus === "copied" ? <Check aria-hidden="true" size={15} /> : <Copy aria-hidden="true" size={15} />}<span>{copyStatus === "copied" ? t.copied : t.copy}</span>
                  </button>
                </div>
                <p aria-live="polite" className={styles.copyStatus} role="status">{copyStatus === "error" ? t.copyFailed : copyStatus === "copied" ? t.copied : ""}</p>
              </div>
            </div>
            <div className={styles.paymentScene} data-motion-reveal="">
              <div className={styles.paymentTicket}>
                <div className={styles.ticketTop}><span className={styles.ticketEyebrow}>[ A LITTLE SUPPORT FOR ]</span><strong>TU Class Check</strong><span aria-hidden="true" className={styles.ticketHeart}>&lt;3</span></div>
                <div className={styles.qrSection}>
                  <Image alt="PromptPay" className={styles.paymentLogo} height={47} src="/promptpay-logo.png" width={140} />
                  <div aria-busy={qrStatus === "loading"} className={styles.qrWrapper}>
                    {/* The payment provider serves a dynamic QR image for the selected amount. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img alt={t.qrAlt} className={`${styles.qrImage} ${qrStatus === "loaded" ? styles.qrLoaded : ""}`} height={224} key={`${qrUrl}:${qrAttempt}`} onError={() => setQrResult({ url: qrUrl, status: "error" })} onLoad={() => setQrResult({ url: qrUrl, status: "loaded" })} ref={qrImageRef} src={qrUrl} width={224} />
                    {qrStatus !== "loaded" && <div className={styles.qrState} role="status">
                      {qrStatus === "loading" ? <LoaderCircle aria-hidden="true" className={styles.qrSpinner} size={28} /> : <QrCode aria-hidden="true" size={32} />}
                      <span>{qrStatus === "loading" ? t.qrLoading : t.qrError}</span>
                      {qrStatus === "error" && <button onClick={() => { setQrResult(null); setQrAttempt((attempt) => attempt + 1); }} type="button"><RefreshCw aria-hidden="true" size={13} />{t.qrRetry}</button>}
                    </div>}
                  </div>
                  <p className={styles.qrAmount}>{amount && Number(amount) > 0 ? `฿${Number(amount).toLocaleString(language === "th" ? "th-TH" : "en-US")}` : t.anyAmount}</p>
                  <p className={styles.qrHint}>{t.amountHint}</p>
                </div>
                <div className={styles.ticketTear} aria-hidden="true" />
                <div className={styles.ticketBottom}><span>{t.accountLabel}</span><strong>{t.accountName}</strong><span className={styles.ticketNumber}>{PROMPTPAY_NUMBER}</span></div>
              </div>
            </div>
          </div>
        </section>
        <div className={`${styles.contentWidth} ${styles.supporters}`} data-motion-reveal=""><DonorShoutouts language={language} /></div>
        <section aria-labelledby="closing-title" className={styles.closingSection}>
          <div data-motion-reveal="">
            <pre aria-hidden="true" className={styles.asciiHeart}>{HEART_ART}</pre>
            <p className={styles.closingThanks}>{t.thankYou}</p>
            <h2 id="closing-title">{t.closingLine}<span>{t.closingAccent}</span></h2>
            <Link className={styles.heroPrimary} href="/"><span aria-hidden="true">[</span>{t.startPlanning}<span aria-hidden="true">↗ ]</span></Link>
          </div>
          <div aria-hidden="true" className={styles.footerWordmark}>+++ TU CLASS CHECK +++</div>
        </section>
      </main>
      <footer className={styles.footer}>
        <div className={styles.contentWidth}>
          <Link className={styles.footerBrand} href="/">TU Class Check</Link>
          <nav aria-label={language === "th" ? "ลิงก์ท้ายหน้า" : "Footer links"}><Link href="/update">{t.updates}</Link><Link href="/terms">{t.terms}</Link><Link href="/privacy">{t.privacy}</Link></nav>
        </div>
      </footer>
    </div>
  );
}
