"use client";

import type { PersonStyle } from "@/lib/colors";

export function ItemCard({
  name,
  price,
  quantity,
  assignedLabel,
  assignedStyle,
  size = "md",
}: {
  id: string;
  name: string;
  price: number;
  quantity: number;
  assignedLabel?: string;
  assignedStyle?: PersonStyle;
  size?: "md" | "lg";
}) {
  return (
    <div
      className={`select-none rounded-lg border shadow-sm bg-white ${
        size === "lg" ? "px-5 py-5" : "px-3 py-2"
      } ${assignedStyle ? assignedStyle.soft : "border-zinc-200"}`}
    >
      <div className={`font-medium text-zinc-900 ${size === "lg" ? "text-lg" : "text-sm"}`}>
        {name}
      </div>
      <div className={`text-zinc-500 ${size === "lg" ? "text-sm mt-1" : "text-xs"}`}>
        {quantity > 1 ? `${quantity} × ` : ""}
        ${price.toFixed(2)}
      </div>
      {assignedLabel && (
        <div
          className={`inline-block text-xs mt-2 px-2 py-0.5 rounded-full ${
            assignedStyle?.tagBg ?? "bg-zinc-200 text-zinc-800"
          }`}
        >
          → {assignedLabel}
        </div>
      )}
    </div>
  );
}
