"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Eye, Search } from "lucide-react";
import type { AdminUserDirectoryPage } from "@/lib/admin-user-types";
import styles from "./AdminUserInspector.module.css";

export default function AdminUserDirectory({ onInspect, inspectingUserId }: {
  onInspect: (userId: string) => void;
  inspectingUserId: string | null;
}) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState({ search: "", offset: 0, revision: 0 });
  const [page, setPage] = useState<AdminUserDirectoryPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ search: query.search, offset: String(query.offset) });
        const response = await fetch(`/api/admin/users?${params}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load users. Retry or check the server's Appwrite users.read permission.");
        const result = await response.json() as AdminUserDirectoryPage;
        if (!controller.signal.aborted) setPage(result);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Unable to load users.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [query]);

  function search(event: FormEvent) {
    event.preventDefault();
    setQuery((previous) => ({ search: input.trim(), offset: 0, revision: previous.revision + 1 }));
  }

  return <section className={styles.directory} aria-label="All users">
    <div className={styles.sectionHeading}>
      <div><h2>All users</h2><p>Browse every registered account, including users without a saved cloud plan.</p></div>
      <button type="button" disabled={loading} onClick={() => setQuery((previous) => ({ ...previous, revision: previous.revision + 1 }))}>Refresh users</button>
    </div>
    <form className={styles.searchForm} onSubmit={search}>
      <label htmlFor="admin-user-search">Search users</label>
      <div><input id="admin-user-search" value={input} onChange={(event) => setInput(event.target.value)} maxLength={256} placeholder="Name, email, phone, or user ID" />
        <button type="submit" disabled={loading}><Search size={16} aria-hidden="true" />Search</button>
        {query.search && <button type="button" disabled={loading} onClick={() => { setInput(""); setQuery((previous) => ({ search: "", offset: 0, revision: previous.revision + 1 })); }}>Clear search</button>}
      </div>
    </form>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {loading ? <p role="status">Loading users…</p> : !error && page && <>
      <p className={styles.pageStatus} role="status">{page.total} {page.total === 1 ? "account" : "accounts"}{page.users.length > 0 && ` · Showing ${page.offset + 1}–${page.offset + page.users.length}`}</p>
      {page.users.length === 0 ? <p>No users found.</p> : <div className={styles.userList}>
        {page.users.map((user) => <article key={user.userId} className={styles.userCard}>
          <div><h3>{user.name || user.email || "Unnamed account"}</h3><p>{user.email || "No email"}{user.phone && ` · ${user.phone}`}</p><code>{user.userId}</code>
            <div className={styles.badges}><span>{user.status === null ? "Status unknown" : user.status ? "Enabled" : "Disabled"}</span><span>{user.emailVerification ? "Email verified" : "Email unverified"}</span>{user.labels.map((label) => <span key={label}>{label}</span>)}</div>
            {user.accessedAt && <small>Last account access: {new Date(user.accessedAt).toLocaleString()}</small>}
          </div>
          <button type="button" disabled={inspectingUserId !== null} onClick={() => onInspect(user.userId)}><Eye size={16} aria-hidden="true" />{inspectingUserId === user.userId ? "Loading…" : "Inspect user"}</button>
        </article>)}
      </div>}
      <div className={styles.pagination}>
        <button type="button" disabled={page.offset === 0} onClick={() => setQuery((previous) => ({ ...previous, offset: Math.max(0, page.offset - 25) }))}>Previous users</button>
        <button type="button" disabled={!page.hasMore} onClick={() => setQuery((previous) => ({ ...previous, offset: page.offset + page.users.length }))}>Next users</button>
      </div>
    </>}
  </section>;
}
