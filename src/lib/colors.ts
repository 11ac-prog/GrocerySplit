// Fixed color coding for roommates, keyed by name (case-insensitive).
// Add more names here if the household changes; anyone not listed falls
// back to the neutral "gray" style.

export type PersonColorKey = "purple" | "green" | "blue" | "orange" | "gray";

const NAME_TO_COLOR: Record<string, PersonColorKey> = {
  joana: "purple",
  dars: "green",
  sam: "blue",
  andre: "orange",
};

export type PersonStyle = {
  dot: string; // small colored circle
  solid: string; // solid bg + white text, for selected/active states
  soft: string; // light tint bg + colored text + colored border, for idle states
  text: string; // colored text only
  dropIdle: string; // dashed drop zone, idle
  dropActive: string; // dashed drop zone, dragging-over
  tagBg: string; // small colored pill background used on assigned item labels
};

const STYLES: Record<PersonColorKey, PersonStyle> = {
  purple: {
    dot: "bg-purple-500",
    solid: "bg-purple-600 text-white border-purple-600",
    soft: "bg-purple-50 text-purple-800 border-purple-300",
    text: "text-purple-700",
    dropIdle: "border-purple-300 bg-purple-50",
    dropActive: "border-purple-500 bg-purple-100",
    tagBg: "bg-purple-100 text-purple-800",
  },
  green: {
    dot: "bg-green-500",
    solid: "bg-green-600 text-white border-green-600",
    soft: "bg-green-50 text-green-800 border-green-300",
    text: "text-green-700",
    dropIdle: "border-green-300 bg-green-50",
    dropActive: "border-green-500 bg-green-100",
    tagBg: "bg-green-100 text-green-800",
  },
  blue: {
    dot: "bg-blue-500",
    solid: "bg-blue-600 text-white border-blue-600",
    soft: "bg-blue-50 text-blue-800 border-blue-300",
    text: "text-blue-700",
    dropIdle: "border-blue-300 bg-blue-50",
    dropActive: "border-blue-500 bg-blue-100",
    tagBg: "bg-blue-100 text-blue-800",
  },
  orange: {
    dot: "bg-orange-500",
    solid: "bg-orange-600 text-white border-orange-600",
    soft: "bg-orange-50 text-orange-800 border-orange-300",
    text: "text-orange-700",
    dropIdle: "border-orange-300 bg-orange-50",
    dropActive: "border-orange-500 bg-orange-100",
    tagBg: "bg-orange-100 text-orange-800",
  },
  gray: {
    dot: "bg-zinc-400",
    solid: "bg-zinc-800 text-white border-zinc-800",
    soft: "bg-zinc-50 text-zinc-700 border-zinc-300",
    text: "text-zinc-700",
    dropIdle: "border-zinc-300 bg-zinc-50",
    dropActive: "border-zinc-500 bg-zinc-100",
    tagBg: "bg-zinc-200 text-zinc-800",
  },
};

export function personStyle(name: string | undefined | null): PersonStyle {
  const key = name ? NAME_TO_COLOR[name.trim().toLowerCase()] : undefined;
  return STYLES[key ?? "gray"];
}

// "Everyone" gets its own distinct neutral-dark treatment so it never
// collides with a specific roommate's color.
export const everyoneStyle: PersonStyle = {
  dot: "bg-zinc-900",
  solid: "bg-zinc-900 text-white border-zinc-900",
  soft: "bg-zinc-100 text-zinc-800 border-zinc-400",
  text: "text-zinc-900",
  dropIdle: "border-zinc-400 bg-zinc-100",
  dropActive: "border-zinc-900 bg-zinc-200",
  tagBg: "bg-zinc-800 text-white",
};
