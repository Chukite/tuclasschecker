"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import UpdateProductDemo from "./UpdateProductDemo";
import ScrollReveal from "./ScrollReveal";
import type { UpdateHighlight } from "@/data/updates";
import type { Language } from "@/lib/types";
import type { UpdateDemoData } from "@/lib/update-demo-data";
import styles from "./UpdatePage.module.css";

const headlines = {
  report: { th: "เห็นภาพรวมของการเรียน", en: "Your degree, in perspective." },
  curriculum: { th: "รู้ว่าเรียนอะไรไปแล้ว\nและยังเหลืออะไรอีก", en: "See which courses\nyou still need." },
  sharing: { th: "แผนที่ดี ส่งต่อกันได้", en: "A plan worth sharing." },
};

const labels = {
  report: { th: "รายงานการเรียน", en: "Study report" },
  curriculum: { th: "ความคืบหน้าหลักสูตร", en: "Curriculum progress" },
  sharing: { th: "แชร์แผนการเรียน", en: "Plan sharing" },
};

export default function UpdateShowcase({ highlights, language, demo }: {
  highlights: UpdateHighlight[]; language: Language; demo: UpdateDemoData;
}) {
  if (!highlights.length) return null;

  return (
    <div className={styles.showcase} id="highlights">
      {highlights.map((highlight) => (
        <section aria-labelledby={`${highlight.id}-title`} className={`${styles.contentWidth} ${styles.featureSection}`} id={highlight.id} key={highlight.id}>
          <div className={styles.featureCopy}>
            <p className={styles.eyebrow}>{labels[highlight.preview][language]}</p>
            <h2 id={`${highlight.id}-title`}><ScrollReveal locale={language}>{headlines[highlight.preview][language]}</ScrollReveal></h2>
            <p className={styles.featureDescription}><ScrollReveal locale={language}>{highlight.description[language]}</ScrollReveal></p>
            {highlight.destination && (
              <Link className={styles.featureLink} href={highlight.destination.href}>
                <span>{highlight.destination.label[language]}</span><ArrowUpRight aria-hidden="true" size={15} />
              </Link>
            )}
          </div>
          <figure className={styles.productFigure} data-motion-reveal="">
            <UpdateProductDemo data={demo} kind={highlight.preview} language={language} />
          </figure>
        </section>
      ))}
    </div>
  );
}
