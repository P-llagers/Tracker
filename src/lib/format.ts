export const TIME_ZONE = process.env.NEXT_PUBLIC_TIME_ZONE || "Asia/Manila";

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });

/** 598900 → "₱5,989.00" */
export function formatPeso(centavos: number): string {
  return peso.format(centavos / 100);
}

/** 598900 → "5989.00" — for input fields */
export function centavosToInput(centavos: number): string {
  return (centavos / 100).toFixed(2);
}

/**
 * Parses what people type into a price box: "1,996.33", "₱ 45", "18.5".
 * Returns centavos, or null if it isn't a valid non-negative amount.
 */
export function parsePeso(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[₱,\s]/g, "").replace(/^php/i, "");
  if (cleaned === "") return 0;
  const m = /^(\d{1,9})(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!m) return null;
  const whole = Number(m[1]);
  const frac = Number((m[2] ?? "").padEnd(2, "0") || "0");
  return whole * 100 + frac;
}

const dateFmt = new Intl.DateTimeFormat("en-PH", {
  timeZone: TIME_ZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
});
const dateTimeFmt = new Intl.DateTimeFormat("en-PH", {
  timeZone: TIME_ZONE,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatDate(d: Date | number | string | null | undefined): string {
  if (d == null || d === "") return "—";
  // Plain YYYY-MM-DD strings are calendar dates, not instants: anchor at noon Manila time.
  const date = typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00+08:00`) : new Date(d);
  return dateFmt.format(date);
}

export function formatDateTime(d: Date | number | string | null | undefined): string {
  if (d == null) return "—";
  return dateTimeFmt.format(new Date(d));
}

export function timeAgo(d: Date | number | string | null | undefined, now = Date.now()): string {
  if (d == null) return "never";
  const diff = Math.max(0, now - new Date(d).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return formatDate(d);
}

/** Today's date in the team's time zone as YYYY-MM-DD. */
export function todayISO(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return parts; // en-CA formats as YYYY-MM-DD
}

export function plural(n: number, one: string, many = one + "s"): string {
  return `${n} ${n === 1 ? one : many}`;
}
