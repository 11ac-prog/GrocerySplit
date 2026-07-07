"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { personStyle } from "@/lib/colors";

type Balance = { id: string; name: string; balance: number };
type SessionSummary = {
  id: string;
  store_name: string | null;
  purchase_date: string | null;
  created_at: string;
  total: number;
};

export default function Dashboard() {
  const [balances, setBalances] = useState<Balance[] | null>(null);
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/balances")
      .then((r) => r.json())
      .then(setBalances);
    fetch("/api/sessions")
      .then((r) => r.json())
      .then(setSessions);
  }, []);

  async function deleteSession(id: string, storeName: string | null) {
    if (!confirm(`Delete the session at ${storeName ?? "this store"}? This can't be undone.`)) {
      return;
    }
    setDeletingId(id);
    try {
      const res = await fetch(`/api/sessions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete session");
      setSessions((prev) => prev?.filter((s) => s.id !== id) ?? prev);
      const balancesRes = await fetch("/api/balances");
      setBalances(await balancesRes.json());
    } catch {
      alert("Failed to delete session. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex flex-col flex-1 max-w-2xl mx-auto w-full px-4 py-8 gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-zinc-900">Grocery Split</h1>
        <Link
          href="/sessions/new"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black text-white text-2xl leading-none"
          aria-label="Add receipt"
        >
          +
        </Link>
      </div>

      <section>
        <h2 className="text-sm font-medium text-zinc-500 mb-2">Balances</h2>
        {!balances ? (
          <p className="text-zinc-400">Loading...</p>
        ) : balances.length === 0 ? (
          <p className="text-zinc-400">No roommates yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {balances.map((b) => (
              <li
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3"
              >
                <span className="flex items-center gap-2 font-medium text-zinc-900">
                  <span className={`h-2.5 w-2.5 rounded-full ${personStyle(b.name).dot}`} />
                  {b.name}
                </span>
                <span className="text-zinc-900">${b.balance.toFixed(2)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-sm font-medium text-zinc-500 mb-2">Sessions</h2>
        {!sessions ? (
          <p className="text-zinc-400">Loading...</p>
        ) : sessions.length === 0 ? (
          <p className="text-zinc-400">No sessions yet. Add a receipt to get started.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {sessions.map((s) => (
              <li
                key={s.id}
                className="flex items-center rounded-lg border border-zinc-200 hover:bg-zinc-50"
              >
                <Link
                  href={`/sessions/${s.id}`}
                  className="flex flex-1 items-center justify-between px-4 py-3 min-w-0"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium text-zinc-900">
                      {s.store_name ?? "Unknown store"}
                    </span>
                    <span className="text-sm text-zinc-500">
                      {s.purchase_date ?? new Date(s.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <span className="text-zinc-900 shrink-0 ml-2">${s.total.toFixed(2)}</span>
                </Link>
                <button
                  onClick={() => deleteSession(s.id, s.store_name)}
                  disabled={deletingId === s.id}
                  aria-label="Delete session"
                  title="Delete session"
                  className="px-3 py-3 text-zinc-400 hover:text-red-600 disabled:opacity-40"
                >
                  {deletingId === s.id ? "…" : "✕"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
