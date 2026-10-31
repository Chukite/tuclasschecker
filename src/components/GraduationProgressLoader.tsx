"use client";

import { lazy, Suspense, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { StudyReportContentSkeleton } from "@/components/StudyReportSkeleton";
import { readAcademicProfile } from "@/lib/appwrite";
import { loadCurriculumCatalog, loadCurriculumProgram } from "@/lib/curriculum-client";
import type { CurriculumCatalog } from "@/lib/curriculum-data";
import type { GraduationProgressProps } from "./GraduationProgress";
import styles from "./Planner.module.css";

const loadGraduationProgress = () => import("./GraduationProgress");
const GraduationProgress = lazy(loadGraduationProgress);

export function preloadGraduationProgress(programId: string | null) {
  return Promise.all([
    loadCurriculumCatalog(),
    programId ? loadCurriculumProgram(programId) : Promise.resolve(null),
    loadGraduationProgress(),
  ]);
}

export default function GraduationProgressLoader(props: Omit<GraduationProgressProps, "catalog">) {
  const { language, mode = "report", user } = props;
  const majorId = readAcademicProfile(user).majorId;
  const programId = mode === "report" ? majorId : null;
  const [data, setData] = useState<{ programId: string | null; catalog: CurriculumCatalog } | null>(null);
  const [failure, setFailure] = useState<{ programId: string | null; attempt: number } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    preloadGraduationProgress(programId).then(([catalog, program]) => {
      if (cancelled) return;
      setData({
        programId,
        catalog: program ? { ...catalog, programs: catalog.programs.map((entry) => entry.id === program.id ? program : entry) } : catalog,
      });
    }).catch(() => { if (!cancelled) setFailure({ programId, attempt }); });
    return () => { cancelled = true; };
  }, [programId, attempt]);

  const loading = mode === "report"
    ? <StudyReportContentSkeleton language={language} />
    : <p aria-live="polite" role="status"><LoaderCircle aria-hidden="true" className={styles.spinner} size={16} /> {language === "th" ? "กำลังโหลดหลักสูตร" : "Loading curriculum"}</p>;
  if (failure?.programId === programId && failure.attempt === attempt) return <div role="alert">
    <p>{language === "th" ? "โหลดหลักสูตรไม่สำเร็จ กรุณาลองอีกครั้ง" : "Unable to load curriculum. Please try again."}</p>
    <button onClick={() => setAttempt((value) => value + 1)} type="button">{language === "th" ? "ลองอีกครั้ง" : "Try again"}</button>
  </div>;
  if (!data || data.programId !== programId) return loading;

  return <Suspense fallback={loading}><GraduationProgress {...props} catalog={data.catalog} /></Suspense>;
}
