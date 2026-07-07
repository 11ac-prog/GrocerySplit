"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ItemCard } from "@/components/ItemCard";
import { RoommateToggle } from "@/components/RoommateToggle";
import { personStyle, everyoneStyle } from "@/lib/colors";
import type { Roommate, ExtractedItem, TotalMismatch } from "@/lib/types";

type LocalItem = { name: string; price: number; quantity: number; localId: string };

// A line item's `price` from extraction is always the total for that whole
// line (see extract-receipt's schema comments), covering every unit in
// `quantity`. To let each unit be assigned to a different person, split
// multi-quantity lines into one card per unit here, dividing the line total
// evenly across them (distributing any leftover pennies) so the sum is exact.
function expandItem(item: ExtractedItem, index: number): LocalItem[] {
  const qty = Math.max(1, Math.round(item.quantity));
  if (qty <= 1) {
    return [{ name: item.name, price: item.price, quantity: 1, localId: `item-${index}-0` }];
  }
  const totalCents = Math.round(item.price * 100);
  const base = Math.floor(totalCents / qty);
  const remainder = totalCents - base * qty;
  return Array.from({ length: qty }, (_, i) => ({
    name: `${item.name} (${i + 1}/${qty})`,
    price: (base + (i < remainder ? 1 : 0)) / 100,
    quantity: 1,
    localId: `item-${index}-${i}`,
  }));
}

export default function NewSessionPage() {
  const router = useRouter();
  const [step, setStep] = useState<"upload" | "assign">("upload");

  const [roommates, setRoommates] = useState<Roommate[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newRoommateName, setNewRoommateName] = useState("");

  const [file, setFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [totalMismatch, setTotalMismatch] = useState<TotalMismatch | null>(null);

  const [storeName, setStoreName] = useState<string | null>(null);
  const [purchaseDate, setPurchaseDate] = useState<string | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [tax, setTax] = useState<number>(0);
  const [items, setItems] = useState<LocalItem[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string[]>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/roommates")
      .then((r) => r.json())
      .then(setRoommates);
  }, []);

  async function addRoommate() {
    const name = newRoommateName.trim();
    if (!name) return;
    const res = await fetch("/api/roommates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) {
      const created: Roommate = await res.json();
      setRoommates((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setSelectedIds((prev) => [...prev, created.id]);
      setNewRoommateName("");
    }
  }

  function toggleRoommate(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function extractReceipt() {
    if (!file || selectedIds.length === 0) return;
    setExtracting(true);
    setExtractError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/extract-receipt", { method: "POST", body: formData });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to extract receipt");
      }
      const data = await res.json();
      setStoreName(data.store_name);
      setPurchaseDate(data.purchase_date);
      setReceiptUrl(data.receipt_url);
      setTax(data.tax ?? 0);
      setTotalMismatch(data.totalMismatch ?? null);
      setItems(
        data.items.flatMap((item: ExtractedItem, i: number) => expandItem(item, i))
      );
      setCurrentIndex(0);
      setStep("assign");
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setExtracting(false);
    }
  }

  function toggleRoommateForCurrent(roommateId: string) {
    const current = items[currentIndex];
    if (!current) return;
    setAssignments((prev) => {
      const existing = prev[current.localId] ?? [];
      const next = existing.includes(roommateId)
        ? existing.filter((id) => id !== roommateId)
        : [...existing, roommateId];
      return { ...prev, [current.localId]: next };
    });
  }

  function selectAllForCurrent() {
    const current = items[currentIndex];
    if (!current) return;
    setAssignments((prev) => ({ ...prev, [current.localId]: [...selectedIds] }));
  }

  function clearCurrent() {
    const current = items[currentIndex];
    if (!current) return;
    setAssignments((prev) => ({ ...prev, [current.localId]: [] }));
  }

  const selectedRoommates = roommates.filter((r) => selectedIds.includes(r.id));
  const unassignedCount = items.filter((i) => (assignments[i.localId]?.length ?? 0) === 0).length;
  const current = items[currentIndex];

  function assignmentLabel(ids: string[] | undefined) {
    if (!ids || ids.length === 0) return undefined;
    if (ids.length > 1 && ids.length === selectedIds.length) return "Everyone";
    return ids
      .map((id) => roommates.find((r) => r.id === id)?.name)
      .filter(Boolean)
      .join(", ");
  }

  function assignmentStyle(ids: string[] | undefined) {
    if (!ids || ids.length === 0) return undefined;
    if (ids.length === 1) return personStyle(roommates.find((r) => r.id === ids[0])?.name);
    return everyoneStyle;
  }

  function pipStyle(item: LocalItem) {
    const ids = assignments[item.localId];
    if (!ids || ids.length === 0) return "bg-white border-zinc-300 text-zinc-500";
    const style = assignmentStyle(ids)!;
    return `${style.solid}`;
  }

  async function saveSession() {
    setSaving(true);
    try {
      const payload = {
        store_name: storeName,
        purchase_date: purchaseDate,
        receipt_url: receiptUrl,
        tax,
        roommate_ids: selectedIds,
        items: items.map((item) => {
          const ids = assignments[item.localId] ?? [];
          const shares = ids.map((roommate_id) => ({ roommate_id, share: 1 / ids.length }));
          return { name: item.name, price: item.price, quantity: item.quantity, shares };
        }),
      };
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save session");
      const session = await res.json();
      router.push(`/sessions/${session.id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col flex-1 max-w-2xl mx-auto w-full px-4 py-8 gap-6">
      <h1 className="text-2xl font-semibold text-zinc-900">Add Receipt</h1>

      {step === "upload" && (
        <div className="flex flex-col gap-6">
          <div>
            <h2 className="text-sm font-medium text-zinc-500 mb-2">Who&apos;s involved?</h2>
            <div className="flex flex-wrap gap-2 mb-2">
              {roommates.map((r) => {
                const style = personStyle(r.name);
                const selected = selectedIds.includes(r.id);
                return (
                  <button
                    key={r.id}
                    onClick={() => toggleRoommate(r.id)}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm border ${
                      selected ? style.solid : style.soft
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${selected ? "bg-white" : style.dot}`}
                    />
                    {r.name}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                value={newRoommateName}
                onChange={(e) => setNewRoommateName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addRoommate()}
                placeholder="Add roommate"
                className="flex-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-900"
              />
              <button
                onClick={addRoommate}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-900"
              >
                Add
              </button>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-medium text-zinc-500 mb-2">Upload receipt</h2>
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="text-sm text-zinc-900"
            />
          </div>

          {extractError && <p className="text-sm text-red-600">{extractError}</p>}

          <button
            disabled={!file || selectedIds.length === 0 || extracting}
            onClick={extractReceipt}
            className="rounded-lg bg-black text-white py-2.5 text-sm font-medium disabled:opacity-40"
          >
            {extracting ? "Extracting..." : "Extract Items"}
          </button>
        </div>
      )}

      {step === "assign" && current && (
        <div className="flex flex-col gap-6">
          <div>
            <h2 className="text-sm font-medium text-zinc-500 mb-1">
              {storeName ?? "Receipt"} {purchaseDate ? `· ${purchaseDate}` : ""}
            </h2>
            <p className="text-xs text-zinc-400 mb-2">
              Select who shared each item. Use the arrows or dots to go back and adjust.
            </p>
            <label className="flex items-center gap-2 text-xs text-zinc-500">
              Tax on this receipt (split proportionally, not per item)
              <input
                type="number"
                step="0.01"
                min="0"
                value={tax}
                onChange={(e) => setTax(Number(e.target.value) || 0)}
                className="w-20 rounded border border-zinc-300 px-2 py-1 text-xs text-zinc-900"
              />
            </label>
          </div>

          {totalMismatch && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              <p className="font-medium">
                Heads up: the extracted items (${totalMismatch.computed.toFixed(2)}) don&apos;t add
                up to the receipt&apos;s printed total (${totalMismatch.expected.toFixed(2)}).
              </p>
              <p className="mt-1">
                Off by ${Math.abs(totalMismatch.diff).toFixed(2)} — double-check the item prices
                below (especially any line with quantity greater than 1) before saving.
              </p>
            </div>
          )}

          {/* pip strip: overview + jump-to-card navigation */}
          <div className="flex flex-wrap gap-1.5">
            {items.map((item, i) => (
              <button
                key={item.localId}
                onClick={() => setCurrentIndex(i)}
                title={item.name}
                className={`h-6 w-6 rounded-full border text-[10px] font-medium flex items-center justify-center ${pipStyle(
                  item
                )} ${i === currentIndex ? "ring-2 ring-offset-1 ring-black" : ""}`}
              >
                {i + 1}
              </button>
            ))}
          </div>

          {/* current card + prev/next */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCurrentIndex((i) => Math.max(i - 1, 0))}
              disabled={currentIndex === 0}
              className="text-2xl px-2 text-zinc-500 disabled:opacity-30"
              aria-label="Previous item"
            >
              ←
            </button>

            <div className="flex-1 flex flex-col items-center gap-2">
              <span className="text-xs text-zinc-400">
                Item {currentIndex + 1} of {items.length}
              </span>
              <ItemCard
                id={current.localId}
                name={current.name}
                price={current.price}
                quantity={current.quantity}
                assignedLabel={assignmentLabel(assignments[current.localId])}
                assignedStyle={assignmentStyle(assignments[current.localId])}
                size="lg"
              />
            </div>

            <button
              onClick={() => setCurrentIndex((i) => Math.min(i + 1, items.length - 1))}
              disabled={currentIndex === items.length - 1}
              className="text-2xl px-2 text-zinc-500 disabled:opacity-30"
              aria-label="Next item"
            >
              →
            </button>
          </div>

          <div className="flex flex-col gap-3 border-t border-zinc-200 pt-6 mt-2">
            <div className="flex flex-wrap gap-3 justify-center">
              {selectedRoommates.map((r) => (
                <RoommateToggle
                  key={r.id}
                  label={r.name}
                  style={personStyle(r.name)}
                  active={(assignments[current.localId] ?? []).includes(r.id)}
                  onClick={() => toggleRoommateForCurrent(r.id)}
                  count={
                    items.filter((i) => (assignments[i.localId] ?? []).includes(r.id)).length
                  }
                />
              ))}
            </div>
            <div className="flex justify-center gap-4">
              <button
                onClick={selectAllForCurrent}
                className="text-xs font-medium text-zinc-500 underline"
              >
                Select everyone
              </button>
              <button onClick={clearCurrent} className="text-xs font-medium text-zinc-500 underline">
                Clear
              </button>
            </div>
          </div>

          {unassignedCount > 0 && (
            <p className="text-xs text-zinc-400 text-center">
              {unassignedCount} item{unassignedCount === 1 ? "" : "s"} left to assign
            </p>
          )}

          <button
            disabled={unassignedCount > 0 || saving}
            onClick={saveSession}
            className="rounded-lg bg-black text-white py-2.5 text-sm font-medium disabled:opacity-40"
          >
            {saving ? "Saving..." : "Save Session"}
          </button>
        </div>
      )}
    </div>
  );
}
