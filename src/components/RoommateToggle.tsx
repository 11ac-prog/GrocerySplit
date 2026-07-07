"use client";

import type { PersonStyle } from "@/lib/colors";

export function RoommateToggle({
  label,
  count,
  style,
  active,
  onClick,
}: {
  label: string;
  count: number;
  style: PersonStyle;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 rounded-xl border-2 px-4 py-4 min-w-[100px] transition-colors ${
        active ? style.solid : style.soft
      }`}
    >
      <span
        className={`inline-block h-2.5 w-2.5 rounded-full ${active ? "bg-white" : style.dot}`}
      />
      <span className="font-medium text-sm">{label}</span>
      <span className={`text-xs ${active ? "text-white/80" : "text-zinc-500"}`}>
        {count} item{count === 1 ? "" : "s"}
      </span>
    </button>
  );
}
