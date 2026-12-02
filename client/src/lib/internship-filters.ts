/**
 * Parsing + filtering helpers for the internship search facets (STU-07).
 * Listings come from recruiters ("₹24000/month", "3 months") and Internshala
 * ("₹ 5,000 - 10,500 /month", "Unpaid", "6 Weeks"), so parsing is forgiving.
 */

export type WorkType = "Remote" | "Hybrid" | "On-site";
export const WORK_TYPES: WorkType[] = ["Remote", "Hybrid", "On-site"];

export type DurationBucket = "any" | "short" | "medium" | "long";
export const DURATION_BUCKETS: { value: DurationBucket; label: string }[] = [
  { value: "any", label: "Any duration" },
  { value: "short", label: "Up to 3 months" },
  { value: "medium", label: "3–6 months" },
  { value: "long", label: "More than 6 months" },
];

export const MIN_STIPEND_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: "Any stipend" },
  { value: 5000, label: "₹5,000+ / month" },
  { value: 10000, label: "₹10,000+ / month" },
  { value: 20000, label: "₹20,000+ / month" },
  { value: 30000, label: "₹30,000+ / month" },
];

/** Duration in months, or null when unknown ("Not specified"). */
export function parseDurationMonths(value: string | undefined | null): number | null {
  if (!value) return null;
  const m = value.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(month|week|day|year)/);
  if (!m) return null;
  const n = Number(m[1]);
  switch (m[2]) {
    case "week":
      return n / 4.345;
    case "day":
      return n / 30;
    case "year":
      return n * 12;
    default:
      return n;
  }
}

/**
 * Highest monthly stipend in rupees. 0 for unpaid, null when unknown
 * ("Not disclosed", lump sums, performance-based only).
 */
export function parseMonthlyStipend(value: string | undefined | null): number | null {
  if (!value) return null;
  const lower = value.toLowerCase();
  if (lower.includes("unpaid")) return 0;
  if (lower.includes("lump")) return null;

  const numbers = (value.match(/\d[\d,]*/g) ?? [])
    .map((s) => Number(s.replace(/,/g, "")))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (numbers.length === 0) return null;

  const max = Math.max(...numbers);
  if (lower.includes("/week") || lower.includes("per week")) return Math.round(max * 4.345);
  if (lower.includes("/year") || lower.includes("per annum") || lower.includes("/annum")) {
    return Math.round(max / 12);
  }
  return max;
}

export function normalizeWorkType(value: string | undefined | null): WorkType | null {
  const lower = (value ?? "").toLowerCase();
  if (lower.includes("hybrid")) return "Hybrid";
  if (lower.includes("remote") || lower.includes("home")) return "Remote";
  if (lower.includes("on-site") || lower.includes("onsite") || lower.includes("office")) return "On-site";
  return null;
}

export function matchesDuration(duration: string, bucket: DurationBucket): boolean {
  if (bucket === "any") return true;
  const months = parseDurationMonths(duration);
  if (months === null) return false;
  if (bucket === "short") return months <= 3;
  if (bucket === "medium") return months > 3 && months <= 6;
  return months > 6;
}

export function matchesMinStipend(stipend: string, min: number): boolean {
  if (min <= 0) return true;
  const monthly = parseMonthlyStipend(stipend);
  return monthly !== null && monthly >= min;
}

export interface InternshipFilters {
  workTypes: WorkType[];
  duration: DurationBucket;
  minStipend: number;
}

export function applyInternshipFilters<T extends { type: string; duration: string; stipend: string }>(
  items: T[],
  filters: InternshipFilters,
): T[] {
  return items.filter((job) => {
    if (filters.workTypes.length > 0) {
      const type = normalizeWorkType(job.type);
      if (!type || !filters.workTypes.includes(type)) return false;
    }
    return matchesDuration(job.duration, filters.duration) && matchesMinStipend(job.stipend, filters.minStipend);
  });
}
