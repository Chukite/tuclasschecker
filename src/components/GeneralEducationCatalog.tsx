"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Search, X } from "lucide-react";
import catalog from "@/data/general-education-courses.json";
import type { Language } from "@/lib/types";
import styles from "./GraduationReport.module.css";

type CatalogCourse = (typeof catalog.courses)[number];

const areasById = new Map(catalog.areas.map((area) => [area.id, area]));
const searchableCourses = catalog.courses.map((course) => ({
  course,
  text: [course.code, course.nameTh, course.nameEn, ...course.areas.flatMap((id) => {
    const area = areasById.get(id);
    return area ? [area.nameTh, area.nameEn] : [];
  })].map((value) => value?.toLocaleLowerCase() ?? ""),
}));

const pageSize = 24;
const copy = {
  th: {
    title: "รายวิชาศึกษาทั่วไป",
    hint: "ค้นหารายวิชาที่พบในแหล่งหลักสูตรของมหาวิทยาลัย และเลือกดูตามหมวด",
    sourceNote: "รวบรวมรหัสวิชาจากเอกสารหลักสูตรหลายปี บางหลักสูตรจัดวิชาเดียวกันไว้ต่างหมวด จึงแสดงทุกหมวดที่พบ และบางวิชาอาจมาจากหลักสูตรฉบับก่อน โปรดตรวจสอบว่าหลักสูตรของคุณรับวิชานั้นในหมวดใดและยังเปิดสอนหรือไม่ก่อนวางแผน รายวิชาของกรอบศึกษาทั่วไปฉบับปรับปรุง 2570 แสดงแยกในหลักสูตรที่เกี่ยวข้องในรายงานการศึกษา และไม่นำมารวมกับชุดนี้",
    searchLabel: "ค้นหาจากรหัสหรือชื่อวิชา",
    searchPlaceholder: "เช่น TU101 หรือชื่อวิชา",
    allAreas: "ทุกหมวด",
    results: "รหัสวิชา",
    credits: "หน่วยกิต",
    find: "ค้นหารายวิชา",
    plan: "วางแผนเรียน",
    varies: "ต่างหมวดตามหลักสูตร",
    unspecified: "แหล่งข้อมูลไม่ระบุหมวด",
    empty: "ไม่พบรายวิชาที่ตรงกับคำค้น",
    previous: "ก่อนหน้า",
    next: "ถัดไป",
    page: "หน้า",
  },
  en: {
    title: "General Education courses",
    hint: "Search courses found in the university curriculum sources and browse them by area.",
    sourceNote: "This directory contains course codes from curriculum documents spanning several years. Some programs place the same course in different areas, and some entries may come from older curriculum versions. Check your own curriculum and current offerings before planning a course. Courses in the revised 2570 framework appear in the relevant program's Study Report and are kept separate from this directory.",
    searchLabel: "Search by course code or name",
    searchPlaceholder: "For example, TU101 or a course name",
    allAreas: "All areas",
    results: "course codes",
    credits: "credits",
    find: "Find course",
    plan: "Plan course",
    varies: "Area varies by curriculum",
    unspecified: "Area not specified by source",
    empty: "No courses match this search.",
    previous: "Previous",
    next: "Next",
    page: "Page",
  },
};

function plannerAction(code: string, intent: "find" | "plan") {
  return "/?course=" + encodeURIComponent(code) + "&intent=" + intent;
}

export default function GeneralEducationCatalog({ language }: { language: Language }) {
  const labels = copy[language];
  const [query, setQuery] = useState("");
  const [activeArea, setActiveArea] = useState("all");
  const [page, setPage] = useState(1);
  const normalizedQuery = query.trim().toLocaleLowerCase();

  const filteredCourses = useMemo(() => searchableCourses.filter(({ course, text }) => {
    if (activeArea !== "all" && !course.areas.includes(activeArea)) return false;
    if (!normalizedQuery) return true;
    return text.some((value) => value.includes(normalizedQuery));
  }).map(({ course }) => course), [activeArea, normalizedQuery]);

  const pageCount = Math.max(1, Math.ceil(filteredCourses.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleCourses = filteredCourses.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const areaName = (areaId: string) => {
    const area = areasById.get(areaId);
    return area ? (language === "th" ? area.nameTh : area.nameEn) : labels.unspecified;
  };
  const displayName = (course: CatalogCourse) => language === "th"
    ? course.nameTh || course.nameEn || course.code
    : course.nameEn || course.nameTh || course.code;
  const setFilter = (areaId: string) => {
    setActiveArea(areaId);
    setPage(1);
  };
  const setSearch = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  return (
    <section className={styles.generalEducationCatalog} aria-labelledby="general-education-catalog-title">
      <div className={styles.genEdHeading}>
        <span><BookOpen aria-hidden="true" size={20} /></span>
        <div>
          <h3 id="general-education-catalog-title">{labels.title}<small>{catalog.courses.length}</small></h3>
          <p>{labels.hint}</p>
        </div>
      </div>
      <p className={styles.genEdSourceNote}>{labels.sourceNote}</p>

      <div className={styles.genEdSearch}>
        <label htmlFor="general-education-search">{labels.searchLabel}</label>
        <div className={styles.genEdSearchField}>
          <Search aria-hidden="true" size={17} />
          <input
            autoComplete="off"
            id="general-education-search"
            onChange={(event) => setSearch(event.target.value)}
            placeholder={labels.searchPlaceholder}
            role="searchbox"
            type="text"
            value={query}
          />
          {query && (
            <button aria-label={language === "th" ? "ล้างคำค้น" : "Clear search"} onClick={() => setSearch("")} type="button">
              <X aria-hidden="true" size={15} />
            </button>
          )}
        </div>
      </div>

      <div aria-label={language === "th" ? "กรองตามหมวดศึกษาทั่วไป" : "Filter by General Education area"} className={styles.genEdAreaFilters} role="group">
        <button aria-pressed={activeArea === "all"} onClick={() => setFilter("all")} type="button">
          {labels.allAreas}<span>{catalog.courses.length}</span>
        </button>
        {catalog.areas.map((area) => (
          <button aria-pressed={activeArea === area.id} key={area.id} onClick={() => setFilter(area.id)} type="button">
            {language === "th" ? area.nameTh : area.nameEn}
            <span>{catalog.courses.filter((course) => course.areas.includes(area.id)).length}</span>
          </button>
        ))}
      </div>

      <div aria-live="polite" className={styles.genEdResultsMeta}>
        <span>{filteredCourses.length} {labels.results}</span>
        {filteredCourses.length > 0 && <span>{labels.page} {currentPage} / {pageCount}</span>}
      </div>

      {visibleCourses.length ? (
        <ul className={styles.genEdCatalogList} aria-label={labels.title}>
          {visibleCourses.map((course, index) => (
            <li className={styles.genEdCourseCard} key={course.code} style={{ animationDelay: (index % 8) * 18 + "ms" }}>
              <div className={styles.genEdCourseMeta}>
                <code>{course.code}</code>
                {course.credits !== null && <small>{course.credits} {labels.credits}</small>}
              </div>
              <strong>{displayName(course)}</strong>
              <div className={styles.genEdCourseAreas}>
                {course.areas.map((areaId) => (
                  <span key={areaId} className={areaId === "unspecified" ? styles.genEdUnspecified : ""}>{areaName(areaId)}</span>
                ))}
              </div>
              {course.areaVariesBySource && <small className={styles.genEdVariation}>{labels.varies}</small>}
              <div className={styles.genEdCourseActions}>
                <Link href={plannerAction(course.code, "find")}>{labels.find}</Link>
                <Link href={plannerAction(course.code, "plan")}>{labels.plan}</Link>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.genEdEmpty}>{labels.empty}</div>
      )}

      {filteredCourses.length > pageSize && (
        <nav aria-label={language === "th" ? "หน้ารายวิชา" : "Course pages"} className={styles.genEdPagination}>
          <button aria-label={labels.previous} disabled={currentPage <= 1} onClick={() => setPage((value) => value - 1)} type="button">
            <ArrowLeft aria-hidden="true" size={15} />{labels.previous}
          </button>
          <span>{currentPage} / {pageCount}</span>
          <button aria-label={labels.next} disabled={currentPage >= pageCount} onClick={() => setPage((value) => value + 1)} type="button">
            {labels.next}<ArrowRight aria-hidden="true" size={15} />
          </button>
        </nav>
      )}
    </section>
  );
}
