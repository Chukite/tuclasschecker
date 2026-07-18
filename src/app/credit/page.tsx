"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Heart, Languages, QrCode } from "lucide-react";
import { DonorShoutouts } from "@/components/SupporterFeedback";
import ThemeToggle from "@/components/ThemeToggle";
import { readActiveLocalOwner, scopedStorageKey } from "@/lib/schedule-storage";
import styles from "./credit.module.css";

const copyText = {
  th: {
    back: "กลับไปจัดตารางเรียน",
    title: "ผู้จัดทำ",
    subtitle: "เครื่องมือนี้ถูกสร้างขึ้นและพัฒนาอย่างอิสระ เพื่อช่วยให้นักศึกษา มธ. ทุกคนจัดตารางเรียนได้ง่ายขึ้น",
    developer: "ผู้พัฒนาระบบ",
    name: "ชูเกียรติ ชูพร้อม",
    bio: "นักศึกษามหาวิทยาลัยธรรมศาสตร์ ผู้พัฒนาระบบ TU Class Check",
    ideaCreator: "ผู้คิดไอเดีย",
    ideaName: "ศรัณย์ รั่งสันเทียะ",
    ideaBio: "นักศึกษามหาวิทยาลัยธรรมศาสตร์ ผู้คิดไอเดียระบบ TU Class Check",
    donateTitle: "สนับสนุนผู้พัฒนา",
    freeNotice: "เว็ปไซต์นี้ใช้งานฟรี 100% แต่ถ้าอยากสนับสนุนสามารถโดเนทได้ตรงนี้เลยครับ",
    donateDesc: "ร่วมสนับสนุนค่าเซิร์ฟเวอร์และค่าพัฒนาระบบเพื่อเปิดให้บริการต่อสำหรับนักศึกษา มธ.",
    accountName: "ชื่อบัญชี: นายชูเกียรติ ชูพร้อม",
    promptPayNum: "หมายเลข PromptPay",
    copy: "คัดลอก",
    copied: "คัดลอกแล้ว!",
    enterAmount: "ระบุจำนวนเงินเพื่อสร้าง QR Code (ไม่บังคับ)",
    customAmount: "จำนวนเงินสนับสนุน (บาท)",
    amountHint: "สแกน QR Code เพื่อทำการโอนเงินสนับสนุนโดยตรง",
    thankYou: "ขอบคุณสำหรับทุกการสนับสนุนครับ",
  },
  en: {
    back: "Back to Schedule Planner",
    title: "Developer",
    subtitle: "This tool is independently created and developed to help Thammasat students plan their schedules easily.",
    developer: "Developer",
    name: "Chukite Chuphrom",
    bio: "Thammasat University student, creator of TU Class Check",
    ideaCreator: "Concept Provider",
    ideaName: "Saran Rangsanthia",
    ideaBio: "Thammasat University student, concept initiator of TU Class Check",
    donateTitle: "Support the Developer",
    freeNotice: "This website is 100% free to use, but if you'd like to support, you can donate here.",
    donateDesc: "Support server maintenance and future development costs to keep this service running.",
    accountName: "Account Name: Mr. Chukite Chuphrom",
    promptPayNum: "PromptPay Number",
    copy: "Copy",
    copied: "Copied!",
    enterAmount: "Enter donation amount to generate QR Code (Optional)",
    customAmount: "Donation Amount (THB)",
    amountHint: "Scan the QR Code below to complete the donation",
    thankYou: "Thank you so much for your kind support and encouragement! ❤️",
  }
};

export default function CreditPage() {
  const [language, setLanguage] = useState<"th" | "en">("th");
  const [amount, setAmount] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [qrLoaded, setQrLoaded] = useState<boolean>(true);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const activeOwner = readActiveLocalOwner();
        const storedLanguage = localStorage.getItem(scopedStorageKey("language", activeOwner))
          ?? localStorage.getItem(scopedStorageKey("language"))
          ?? localStorage.getItem("tu-class-check:language");
        if (storedLanguage === "th" || storedLanguage === "en") {
          setLanguage(storedLanguage);
        }
      } catch {
        // Keep default TH
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const t = copyText[language];
  const promptPayNumber = "0808000981";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(promptPayNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text: ", err);
    }
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val === "" || (/^\d+$/.test(val) && Number(val) >= 0)) {
      setAmount(val);
      setQrLoaded(false); // trigger reloading state for transition
    }
  };

  const qrUrl = amount 
    ? `https://promptpay.io/${promptPayNumber}/${amount}.png`
    : `https://promptpay.io/${promptPayNumber}.png`;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <Link href="/" className={styles.backButton}>
          <ArrowLeft size={16} />
          <span>{t.back}</span>
        </Link>
        <div className={styles.headerActions}>
          <ThemeToggle language={language} />
          <button
            className={styles.languageToggle}
            onClick={() => {
              const nextLang = language === "th" ? "en" : "th";
              setLanguage(nextLang);
              try {
                localStorage.setItem(scopedStorageKey("language", readActiveLocalOwner()), nextLang);
              } catch {}
            }}
            type="button"
          >
            <Languages size={16} />
            <span>{language === "th" ? "EN" : "ไทย"}</span>
          </button>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.card}>
          <div className={styles.gridContainer}>
            <div className={styles.leftColumn}>
              <div className={styles.profileSection}>
                <div className={styles.avatarGlow}>
                  <Heart size={32} className={styles.avatarIcon} />
                </div>
                <h1>{t.title}</h1>
                <p className={styles.subtitle}>{t.subtitle}</p>
              </div>

              <div className={styles.devCard}>
                <span className={styles.roleTag}>{t.developer}</span>
                <h2>{t.name}</h2>
                <p>{t.bio}</p>
              </div>

              <div className={styles.devCard}>
                <span className={styles.roleTag}>{t.ideaCreator}</span>
                <h2>{t.ideaName}</h2>
                <p>{t.ideaBio}</p>
              </div>

              <div className={styles.donationDetails}>
                <h3>{t.donateTitle}</h3>
                <p className={styles.freeNotice}>{t.freeNotice}</p>
                <p className={styles.donateDesc}>{t.donateDesc}</p>


                <div className={styles.accountNameCard}>
                  <p>{t.accountName}</p>
                </div>

                <div className={styles.copyContainer}>
                  <div className={styles.numberLabel}>
                    <span>{t.promptPayNum}</span>
                    <strong>{promptPayNumber}</strong>
                  </div>
                  <button 
                    onClick={handleCopy} 
                    className={`${styles.copyButton} ${copied ? styles.copyButtonSuccess : ""}`}
                    type="button"
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    <span>{copied ? t.copied : t.copy}</span>
                  </button>
                </div>

                <div className={styles.amountInputWrap}>
                  <label htmlFor="donation-amount">{t.enterAmount}</label>
                  <div className={styles.inputWrapper}>
                    <span className={styles.currencyPrefix}>฿</span>
                    <input
                      id="donation-amount"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={amount}
                      onChange={handleAmountChange}
                      placeholder={language === "th" ? "ระบุจำนวนเงิน เช่น 50" : "Enter amount e.g. 50"}
                      className={styles.amountInput}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.rightColumn}>
              <div className={styles.qrCard}>
                <div className={styles.qrHeader}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/thai-qr-logo.png"
                    alt="Thai QR Payment"
                    className={styles.thaiQrLogo}
                  />
                  <span className={styles.qrOwnerName}>{t.name}</span>
                </div>
                <div className={styles.qrWrapper}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrUrl}
                    alt="PromptPay QR Code"
                    className={`${styles.qrImage} ${qrLoaded ? styles.qrLoaded : styles.qrLoading}`}
                    onLoad={() => setQrLoaded(true)}
                  />
                  {!qrLoaded && (
                    <div className={styles.qrLoader}>
                      <QrCode size={40} className={styles.spinningQr} />
                    </div>
                  )}
                </div>
                <span className={styles.qrHint}>{t.amountHint}</span>
              </div>
            </div>
          </div>

          <div className={styles.footerSection}>
            <p className={styles.thankYouMessage}>{t.thankYou}</p>
          </div>
        </div>
        <DonorShoutouts language={language} />
      </main>
    </div>
  );
}
