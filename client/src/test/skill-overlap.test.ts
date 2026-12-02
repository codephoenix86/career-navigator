import { describe, expect, it } from "vitest";
import { computeSkillMatch } from "@/lib/skill-overlap";

describe("computeSkillMatch", () => {
  it("divides by job skills, not student skills (STU-01 acceptance)", () => {
    const result = computeSkillMatch(["React", "Node.js", "Python", "Java"], ["React", "Node.js"]);
    expect(result.score).toBe(100);
    expect(result.matchedSkills).toEqual(["React", "Node.js"]);
    expect(result.missingSkills).toEqual([]);
  });

  it("gives partial credit for partial coverage", () => {
    const result = computeSkillMatch(["React"], ["React", "Node.js", "Docker"]);
    expect(result.score).toBe(33);
    expect(result.missingSkills).toEqual(["Node.js", "Docker"]);
  });

  it("is case- and whitespace-insensitive", () => {
    expect(computeSkillMatch(["  react "], ["React"]).score).toBe(100);
  });

  it("treats common aliases as the same skill (STU-09)", () => {
    expect(computeSkillMatch(["React.js"], ["React"]).score).toBe(100);
    expect(computeSkillMatch(["reactjs", "Node"], ["React", "Node.js"]).score).toBe(100);
    expect(computeSkillMatch(["REST"], ["REST API"]).score).toBe(100);
    expect(computeSkillMatch(["Golang"], ["Go"]).score).toBe(100);
  });

  it("does not match substrings", () => {
    expect(computeSkillMatch(["C"], ["Cloud", "React"]).score).toBe(0);
    expect(computeSkillMatch(["Java"], ["JavaScript"]).score).toBe(0);
    expect(computeSkillMatch(["R"], ["React"]).score).toBe(0);
  });

  it("returns 0 when the job lists no skills or the student has none", () => {
    expect(computeSkillMatch(["React"], []).score).toBe(0);
    expect(computeSkillMatch([], ["React"]).score).toBe(0);
  });

  it("ignores duplicate and blank job skills", () => {
    const result = computeSkillMatch(["react"], ["React", "react", " ", "Node.js"]);
    expect(result.score).toBe(50);
    expect(result.matchedSkills).toEqual(["React"]);
  });
});
