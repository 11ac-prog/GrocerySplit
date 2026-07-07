"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import type { SessionDetail } from "@/lib/types";
import { personStyle } from "@/lib/colors";

export default function SessionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function deleteSession() {
    if (!confirm("Delete this session? This can't be undone.")) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/sessions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete session");
      router.push("/");
    } catch {
      alert("Failed to delete session. Please try again.");
      setDeleting(false);
    }
  }

  useEffect(() => {
    fetch(`/api/sessions/${id}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Session not found");
        return r.json();
      })
      .then(setSession)
      .catch((err) => setError(err.message));
  }, [id]);

  if (error) {
    return (
      <div className="max-w-2xl mx-auto w-full px-4 py-8">
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="max-w-2xl mx-auto w-full px-4 py-8">
        <p className="text-zinc-400">Loading...</p>
      </div>
    );
  }

  const perPersonSubtotals = new Map<string, number>();
  for (const roommate of session.roommates) perPersonSubtotals.set(roommate.id, 0);
  for (const item of session.items) {
    for (const share of item.item_shares ?? []) {
      const amount = item.price * item.quantity * Number(share.share);
      perPersonSubtotals.set(
        share.roommate_id,
        (perPersonSubtotals.get(share.roommate_id) ?? 0) + amount
      );
    }
  }

  const itemsSubtotal = session.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const tax = session.tax ?? 0;
  const grandTotal = itemsSubtotal + tax;

  // Tax is split proportionally to each person's share of the pre-tax
  // subtotal, not evenly per head.
  const perPersonTotals = new Map<string, number>();
  const perPersonTaxShares = new Map<string, number>();
  for (const [roommateId, subtotal] of perPersonSubtotals) {
    const taxShare = itemsSubtotal > 0 ? tax * (subtotal / itemsSubtotal) : 0;
    perPersonTaxShares.set(roommateId, taxShare);
    perPersonTotals.set(roommateId, subtotal + taxShare);
  }

  function itemsForRoommate(roommateId: string) {
    return session!.items
      .map((item) => {
        const shares = item.item_shares ?? [];
        const mine = shares.find((s) => s.roommate_id === roommateId);
        if (!mine) return null;
        const amount = item.price * item.quantity * Number(mine.share);
        const pct = Math.round(Number(mine.share) * 100);
        const coSharers = shares
          .filter((s) => s.roommate_id !== roommateId)
          .map((s) => session!.roommates.find((r) => r.id === s.roommate_id)?.name)
          .filter(Boolean) as string[];
        return { item, amount, pct, coSharers };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }

  return (
    <div className="flex flex-col flex-1 max-w-2xl mx-auto w-full px-4 py-8 gap-6">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm text-zinc-500">
          ← Dashboard
        </Link>
        <button
          onClick={deleteSession}
          disabled={deleting}
          className="text-sm text-red-600 hover:underline disabled:opacity-40"
        >
          {deleting ? "Deleting..." : "Delete session"}
        </button>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">
          {session.store_name ?? "Unknown store"}
        </h1>
        <p className="text-sm text-zinc-500">
          {session.purchase_date ?? new Date(session.created_at).toLocaleDateString()} · $
          {grandTotal.toFixed(2)}
          {tax > 0 && ` (includes $${tax.toFixed(2)} tax)`}
        </p>
        {session.receipt_url && (
          <a
            href={session.receipt_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-blue-600 underline"
          >
            View original receipt
          </a>
        )}
      </div>

      <section>
        <h2 className="text-sm font-medium text-zinc-500 mb-2">
          Per-person breakdown
          {tax > 0 && <span className="font-normal text-zinc-400"> (tax split proportionally)</span>}
        </h2>
        <ul className="flex flex-col gap-2">
          {session.roommates.map((r) => {
            const isExpanded = expandedId === r.id;
            const myItems = isExpanded ? itemsForRoommate(r.id) : [];
            const myTaxShare = perPersonTaxShares.get(r.id) ?? 0;
            return (
              <li
                key={r.id}
                className="rounded-lg border border-zinc-200 overflow-hidden"
              >
                <button
                  onClick={() => setExpandedId(isExpanded ? null : r.id)}
                  className="w-full flex items-center justify-between px-4 py-3"
                >
                  <span className="flex items-center gap-2 font-medium text-zinc-900">
                    <span className={`h-2.5 w-2.5 rounded-full ${personStyle(r.name).dot}`} />
                    {r.name}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-zinc-900">
                      ${(perPersonTotals.get(r.id) ?? 0).toFixed(2)}
                    </span>
                    <span className="text-zinc-400 text-xs">{isExpanded ? "▲" : "▼"}</span>
                  </span>
                </button>
                {isExpanded && (
                  <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-3">
                    {myItems.length === 0 ? (
                      <p className="text-xs text-zinc-400">No items assigned.</p>
                    ) : (
                      <ul className="flex flex-col gap-1.5">
                        {myItems.map(({ item, amount, pct, coSharers }) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between text-sm"
                          >
                            <span className="text-zinc-700">
                              {item.name}
                              {pct !== 100 && (
                                <span className="text-xs text-zinc-400">
                                  {" "}
                                  ({pct}%{coSharers.length > 0 ? ` w/ ${coSharers.join(", ")}` : ""})
                                </span>
                              )}
                            </span>
                            <span className="text-zinc-900">${amount.toFixed(2)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {tax > 0 && (
                      <p className="text-xs text-zinc-400 mt-2 pt-2 border-t border-zinc-200">
                        Includes ${myTaxShare.toFixed(2)} tax (proportional share)
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2 className="text-sm font-medium text-zinc-500 mb-2">Items</h2>
        <ul className="flex flex-col gap-2">
          {session.items.map((item) => {
            const shares = item.item_shares ?? [];
            const isEveryone = shares.length === session.roommates.length && shares.length > 1;
            return (
              <li
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3"
              >
                <div className="flex flex-col gap-1">
                  <span className="font-medium text-sm text-zinc-900">{item.name}</span>
                  <div className="flex flex-wrap gap-1">
                    {shares.length === 0 && (
                      <span className="text-xs text-zinc-400">Unassigned</span>
                    )}
                    {isEveryone ? (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-white">
                        Everyone
                      </span>
                    ) : (
                      shares.map((s) => {
                        const name =
                          session.roommates.find((r) => r.id === s.roommate_id)?.name ?? "?";
                        const pct = Math.round(Number(s.share) * 100);
                        return (
                          <span
                            key={s.id}
                            className={`text-xs px-2 py-0.5 rounded-full ${personStyle(name).tagBg}`}
                          >
                            {name}
                            {pct !== 100 ? ` (${pct}%)` : ""}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
                <span className="text-sm text-zinc-900">
                  ${(item.price * item.quantity).toFixed(2)}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
