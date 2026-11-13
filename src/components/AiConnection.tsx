"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, GraduationCap, LockKeyhole, Pencil } from "lucide-react";
import { getCurrentUser } from "@/lib/appwrite";
import {
  ConnectionRequestUnavailable, decideGrant, disconnectConnection, listConnections, loadGrant, resumeAuthorization, type ConnectionGrant,
} from "@/lib/mcp/consent";
import { devEditResource } from "@/lib/mcp/shared";
import type { Language } from "@/lib/types";
import styles from "./AiConnection.module.css";

type View =
  | { kind: "loading" | "signed-out" | "resume" | "unavailable" | "account-mismatch" | "edit-scope-required" | "error" }
  | { kind: "grant"; grant: ConnectionGrant; email: string }
  | { kind: "connections"; userId: string; connections: Awaited<ReturnType<typeof listConnections>> };

const copy = {
  th: {
    title: "เชื่อมต่อกับ AI", consentTitle: "แชร์แผนการเรียนของคุณ",
    intro: "เชื่อม TU Class Check กับ ChatGPT หรือ Codex เพื่อถามเรื่องรายวิชา ตารางเรียน และหน่วยกิตที่ยังขาด หรือขอให้ช่วยแก้แผนที่ซิงก์ไว้",
    request: "แอปนี้ขอสิทธิ์เข้าถึงแผนการเรียนของบัญชี",
    readOnly: "อ่านอย่างเดียว", timetable: "ตารางเรียนที่ซิงก์ไว้", progress: "หลักสูตรและความคืบหน้าในการเรียน",
    readWrite: "อ่านและแก้ไขแผน", write: "เพิ่ม ย้าย เปลี่ยนกลุ่มเรียน หรือลบรายวิชาจากแผนที่ซิงก์ไว้",
    editSetup: "หากต้องการแก้ไขแผน ให้เพิ่มเซิร์ฟเวอร์ MCP แบบกำหนดเองใน ChatGPT บนเว็บ ด้วยที่อยู่สำหรับแก้ไขแผน",
    copyEditAddress: "คัดลอกที่อยู่สำหรับแก้ไขแผน",
    editRequired: "แอปไม่ได้ขอสิทธิ์แก้ไขแผน ซึ่งจำเป็นสำหรับการเชื่อมต่อนี้",
    disclosure: "ข้อมูลที่แอปอ่านอาจปรากฏในบทสนทนาของคุณ แอปลงทะเบียนเรียนกับมหาวิทยาลัยแทนคุณไม่ได้",
    loading: "กำลังตรวจสอบบัญชี…", signInHint: "เข้าสู่ระบบด้วยบัญชี TU Class Check ที่ยืนยันอีเมลแล้ว จากนั้นกลับมาที่หน้านี้",
    signIn: "เข้าสู่ระบบในแท็บใหม่", resume: "ดำเนินการต่อ", review: "ตรวจสอบสิทธิ์ที่ขอ",
    error: "เปิดการเชื่อมต่อไม่ได้ กรุณาลองอีกครั้ง หรือเริ่มเชื่อมต่อใหม่จากแอปที่คุณใช้",
    unavailable: "คำขอเชื่อมต่อนี้ใช้ไม่ได้แล้ว กรุณากลับไปที่ ChatGPT หรือ Codex แล้วเริ่มเชื่อมต่อใหม่",
    accountMismatch: "คำขอนี้เป็นของบัญชี TU Class Check อื่น ให้เปิดหน้าต่างส่วนตัว เข้าสู่บัญชีที่ต้องการ แล้วเริ่มเชื่อมต่อใหม่จาก ChatGPT หรือ Codex",
    actionError: "ทำรายการไม่สำเร็จ กรุณาลองอีกครั้ง", retry: "ลองอีกครั้ง", allow: "อนุญาตให้อ่านแผน", allowWrite: "อนุญาตให้อ่านและแก้ไขแผน", deny: "ไม่อนุญาต",
    address: "ที่อยู่สำหรับเชื่อมต่อ", copy: "คัดลอก", copied: "คัดลอกแล้ว",
    instructions: "คัดลอกที่อยู่ด้านบน แล้วเปิด ChatGPT บนเว็บ เลือก Plugins → + → Add custom MCP server วางที่อยู่ เลือก OAuth แล้วสร้างปลั๊กอิน",
    openChatGpt: "เปิด ChatGPT Plugins",
    mobile: "หลังติดตั้งและเชื่อมต่อแล้ว ให้เปิดแชตใหม่ในแอป ChatGPT บนมือถือด้วยบัญชีและเวิร์กสเปซเดิม แล้วพิมพ์ @ เพื่อเลือกปลั๊กอิน หากบัญชีของคุณรองรับ",
    codex: "หากใช้ Codex ให้เพิ่มที่อยู่เดียวกันใน Settings → MCP servers",
    connected: "แอปที่เชื่อมต่อแล้ว", empty: "ยังไม่มีแอปที่เชื่อมต่อ", disconnect: "ยกเลิกการเชื่อมต่อ",
    disconnected: "ยกเลิกการเชื่อมต่อแล้ว", historyNote: "การยกเลิกจะหยุดการเข้าถึงครั้งต่อไป ข้อมูลที่แชร์ในบทสนทนาเดิมจะยังอยู่",
  },
  en: {
    title: "Connect to AI", consentTitle: "Share your study plan",
    intro: "Connect TU Class Check to ChatGPT or Codex to ask about courses, your timetable, and credits you still need, or ask it to edit your synced plan.",
    request: "This app is asking for study plan access for",
    readOnly: "Read-only access", timetable: "Synced class timetable", progress: "Curriculum and degree progress",
    readWrite: "Read and edit access", write: "Add, move, change sections, or remove courses in your synced plan",
    editSetup: "To edit your plan, add a new custom MCP server in ChatGPT on the web using the editing address.",
    copyEditAddress: "Copy editing address",
    editRequired: "This connection requires edit access, but the app didn’t request it.",
    disclosure: "Data the app reads may appear in your chats. The app cannot register you for classes with the university.",
    loading: "Checking your account…", signInHint: "Sign in with a verified TU Class Check account, then return to this tab.",
    signIn: "Sign in in a new tab", resume: "Continue", review: "Review access request",
    error: "This connection could not be loaded. Try again or start a new connection from your AI app.",
    unavailable: "This connection request can no longer be used. Go back to ChatGPT or Codex and start a new connection.",
    accountMismatch: "This request is for a different TU Class Check account. Sign in to the account you want to connect in a private browser window, then start a fresh connection from ChatGPT or Codex.",
    actionError: "This action could not be completed. Try again.", retry: "Try again", allow: "Allow plan access", allowWrite: "Allow reading and editing my plan", deny: "Decline",
    address: "Server address", copy: "Copy", copied: "Copied",
    instructions: "Copy the address above. In ChatGPT on the web, go to Plugins → + → Add custom MCP server, paste the address, select OAuth, and create the plugin.",
    openChatGpt: "Open ChatGPT Plugins",
    mobile: "After installing and connecting, start a new chat in the ChatGPT mobile app with the same account and workspace. Type @ to select the plugin if it’s available to you.",
    codex: "In Codex, add the same address under Settings → MCP servers.",
    connected: "Connected apps", empty: "No apps connected yet.", disconnect: "Disconnect",
    disconnected: "App disconnected.", historyNote: "Disconnecting stops future access. Information already shared may remain in your chats.",
  },
};

async function readView(resource: string, resume = false): Promise<View> {
  const user = await getCurrentUser();
  if (!user) return { kind: "signed-out" };
  const params = new URLSearchParams(window.location.search);
  let grantId = params.get("grant_id");
  if (!grantId && params.has("client_id")) {
    if (!resume) return { kind: "resume" };
    const result = await resumeAuthorization(params, resource);
    if (result.redirectUrl) {
      window.location.replace(result.redirectUrl);
      return { kind: "loading" };
    }
    grantId = result.grantId ?? null;
    if (!grantId) return { kind: "error" };
    const url = new URL(window.location.href);
    url.search = new URLSearchParams({ grant_id: grantId }).toString();
    window.history.replaceState(window.history.state, "", url);
  }
  if (grantId !== null) return { kind: "grant", grant: await loadGrant(grantId, user.$id), email: user.email };
  return { kind: "connections", userId: user.$id, connections: await listConnections(user.$id, resource) };
}

function failureView(error: unknown): View {
  if (error instanceof ConnectionRequestUnavailable) return { kind: error.reason };
  return { kind: "error" };
}

export default function AiConnection({ resource }: { resource: string }) {
  const [language, setLanguage] = useState<Language>("th");
  const [view, setView] = useState<View>({ kind: "loading" });
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<"error" | "disconnected" | "copied" | null>(null);
  const text = copy[language];
  const editAddress = devEditResource(new URL(resource))?.href;
  const connectionAddress = editAddress ?? resource;

  useEffect(() => {
    let current = true;
    void readView(resource).then(
      (next) => { if (current) setView(next); },
      (error: unknown) => { if (current) setView(failureView(error)); },
    );
    return () => { current = false; };
  }, [resource]);

  async function reload() {
    setView({ kind: "loading" });
    setNotice(null);
    try { setView(await readView(resource, true)); }
    catch (error) { setView(failureView(error)); }
  }

  async function decide(allow: boolean) {
    if (view.kind !== "grant" || pending) return;
    setPending(true);
    setNotice(null);
    try {
      if ((await getCurrentUser())?.$id !== view.grant.userId) {
        throw new ConnectionRequestUnavailable("Account changed.", "account-mismatch");
      }
      window.location.replace(await decideGrant(view.grant, allow));
    } catch (error) {
      if (error instanceof ConnectionRequestUnavailable) setView(failureView(error));
      else setNotice("error");
      setPending(false);
    }
  }

  async function disconnect(id: string) {
    if (view.kind !== "connections" || pending) return;
    setPending(true);
    setNotice(null);
    try {
      if ((await getCurrentUser())?.$id !== view.userId) throw new Error("Account changed.");
      await disconnectConnection(id);
      setView({ ...view, connections: view.connections.filter((app) => app.id !== id) });
      setNotice("disconnected");
    } catch { setNotice("error"); }
    finally { setPending(false); }
  }

  async function copyAddress(address: string) {
    try {
      await navigator.clipboard.writeText(address);
      setNotice("copied");
    } catch { setNotice("error"); }
  }

  const grant = view.kind === "grant" ? view.grant : null;
  return (
    <main className={styles.page} lang={language} aria-labelledby="connection-title">
      <div className={styles.card}>
        <header className={styles.header}>
          <Link href="/" className={styles.brand}>TU Class Check</Link>
          <button type="button" onClick={() => setLanguage(language === "th" ? "en" : "th")} lang={language === "th" ? "en" : "th"}>
            {language === "th" ? "English" : "ไทย"}
          </button>
        </header>
        <div className={styles.body}>
          <h1 id="connection-title">{grant ? text.consentTitle : text.title}</h1>
          {view.kind === "grant" ? (
            <>
              <p className={styles.identity}>
                <strong>{view.grant.name}</strong>
                {view.grant.name !== view.grant.destination && <span>{view.grant.destination}</span>}
              </p>
              <p>{text.request} <strong>{view.email}</strong></p>
              <div className={styles.access}>
                <strong><LockKeyhole size={17} aria-hidden="true" />{view.grant.canWrite ? text.readWrite : text.readOnly}</strong>
                <ul>
                  <li><CalendarDays size={17} aria-hidden="true" />{text.timetable}</li>
                  <li><GraduationCap size={17} aria-hidden="true" />{text.progress}</li>
                  {view.grant.canWrite && <li><Pencil size={17} aria-hidden="true" />{text.write}</li>}
                </ul>
              </div>
              {!view.grant.canWrite && editAddress && (
                <p>{text.editSetup} <button type="button" onClick={() => void copyAddress(editAddress)}>{text.copyEditAddress}</button></p>
              )}
              <p>{text.disclosure}</p>
              <div className={styles.actions}>
                <button type="button" className={styles.primary} disabled={pending} onClick={() => void decide(true)}>{view.grant.canWrite ? text.allowWrite : text.allow}</button>
                <button type="button" disabled={pending} onClick={() => void decide(false)}>{text.deny}</button>
              </div>
            </>
          ) : (
            <>
              <p>{text.intro}</p>
              {view.kind === "loading" && <p role="status">{text.loading}</p>}
              {view.kind === "signed-out" && (
                <>
                  <p>{text.signInHint}</p>
                  <div className={styles.actions}>
                    <Link href="/?account=1" target="_blank" rel="noopener noreferrer" className={styles.primary}>{text.signIn}</Link>
                    <button type="button" onClick={() => void reload()}>{text.resume}</button>
                  </div>
                </>
              )}
              {view.kind === "resume" && <button type="button" className={styles.primary} onClick={() => void reload()}>{text.review}</button>}
              {view.kind === "unavailable" && <p role="alert">{text.unavailable}</p>}
              {view.kind === "account-mismatch" && <p role="alert">{text.accountMismatch}</p>}
              {view.kind === "edit-scope-required" && (
                <>
                  <p role="alert">{text.editRequired}</p>
                  {editAddress && <p>{text.editSetup} <button type="button" onClick={() => void copyAddress(editAddress)}>{text.copyEditAddress}</button></p>}
                </>
              )}
              {view.kind === "error" && <><p role="alert">{text.error}</p><button type="button" onClick={() => void reload()}>{text.retry}</button></>}
              {view.kind === "connections" && (
                <>
                  <div className={styles.setup}>
                    <label htmlFor="mcp-address">{text.address}</label>
                    <div className={styles.actions}>
                      <input id="mcp-address" type="url" value={connectionAddress} readOnly onFocus={(event) => event.currentTarget.select()} />
                      <button type="button" onClick={() => void copyAddress(connectionAddress)}>{text.copy}</button>
                    </div>
                    <p>{text.instructions}</p>
                    <a href="https://chatgpt.com/plugins" target="_blank" rel="noopener noreferrer" className={styles.primary}>{text.openChatGpt}</a>
                    <p>{text.mobile}</p>
                    <p>{text.codex}</p>
                  </div>
                  <h2>{text.connected}</h2>
                  {view.connections.length ? (
                    <>
                      <ul className={styles.connections}>
                        {view.connections.map((app) => (
                          <li key={app.id}><span>{app.name} · {app.canWrite ? text.readWrite : text.readOnly}</span><button type="button" disabled={pending} onClick={() => void disconnect(app.id)} aria-label={`${text.disconnect}: ${app.name}`}>{text.disconnect}</button></li>
                        ))}
                      </ul>
                      <p>{text.historyNote}</p>
                    </>
                  ) : <p>{text.empty}</p>}
                </>
              )}
            </>
          )}
          {notice === "error" && <p role="alert">{text.actionError}</p>}
          {notice === "copied" && <p role="status">{text.copied}</p>}
          {notice === "disconnected" && <p role="status">{text.disconnected}</p>}
        </div>
      </div>
    </main>
  );
}
