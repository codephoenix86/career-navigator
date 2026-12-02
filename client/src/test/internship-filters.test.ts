import { describe, expect, it } from "vitest";
import {
  applyInternshipFilters,
  matchesDuration,
  normalizeWorkType,
  parseDurationMonths,
  parseMonthlyStipend,
} from "@/lib/internship-filters";

describe("parseDurationMonths", () => {
  it("reads months, weeks and unknowns", () => {
    expect(parseDurationMonths("3 Months")).toBe(3);
    expect(parseDurationMonths("6 months")).toBe(6);
    expect(parseDurationMonths("6 Weeks")).toBeCloseTo(1.38, 1);
    expect(parseDurationMonths("Not specified")).toBeNull();
  });
});

describe("parseMonthlyStipend", () => {
  it("handles Internshala ranges and recruiter formats", () => {
    expect(parseMonthlyStipend("₹ 5,000 - 10,500 /month")).toBe(10500);
    expect(parseMonthlyStipend("₹24000/month")).toBe(24000);
    expect(parseMonthlyStipend("₹ 2,000 /week")).toBe(8690);
  });

  it("treats unpaid as 0 and undisclosed/lump sums as unknown", () => {
    expect(parseMonthlyStipend("Unpaid")).toBe(0);
    expect(parseMonthlyStipend("Not disclosed")).toBeNull();
    expect(parseMonthlyStipend("₹ 10,000 lump sum")).toBeNull();
  });
});

describe("normalizeWorkType", () => {
  it("maps listing labels to the three facets", () => {
    expect(normalizeWorkType("Remote")).toBe("Remote");
    expect(normalizeWorkType("Work from home")).toBe("Remote");
    expect(normalizeWorkType("Hybrid")).toBe("Hybrid");
    expect(normalizeWorkType("On-site")).toBe("On-site");
  });
});

describe("matchesDuration", () => {
  it("buckets durations", () => {
    expect(matchesDuration("2 months", "short")).toBe(true);
    expect(matchesDuration("4 months", "short")).toBe(false);
    expect(matchesDuration("4 months", "medium")).toBe(true);
    expect(matchesDuration("12 months", "long")).toBe(true);
    expect(matchesDuration("Not specified", "short")).toBe(false);
    expect(matchesDuration("Not specified", "any")).toBe(true);
  });
});

describe("applyInternshipFilters", () => {
  const jobs = [
    { id: "a", type: "Remote", duration: "2 Months", stipend: "₹ 8,000 /month" },
    { id: "b", type: "Hybrid", duration: "6 Months", stipend: "Unpaid" },
    { id: "c", type: "On-site", duration: "3 months", stipend: "₹24000/month" },
  ];

  it("selecting Remote shows only remote listings; clearing restores all (STU-07)", () => {
    const remote = applyInternshipFilters(jobs, { workTypes: ["Remote"], duration: "any", minStipend: 0 });
    expect(remote.map((j) => j.id)).toEqual(["a"]);
    const all = applyInternshipFilters(jobs, { workTypes: [], duration: "any", minStipend: 0 });
    expect(all).toHaveLength(3);
  });

  it("combines facets", () => {
    const result = applyInternshipFilters(jobs, { workTypes: [], duration: "short", minStipend: 10000 });
    expect(result.map((j) => j.id)).toEqual(["c"]);
  });
});
