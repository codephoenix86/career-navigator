import type { Student, Assignment } from "@/types/mentor.types";

// ── Mock Data ────────────────────────────────────────────────


export const MOCK_STUDENTS: Student[] = [
  { id: 1, name: "Aarav Sharma", skill: "React", progress: 92 },
  { id: 2, name: "Anjali Verma", skill: "DSA", progress: 88 },
  { id: 3, name: "Rohan Gupta", skill: "Python", progress: 84 },
  { id: 4, name: "Neha Singh", skill: "ML", progress: 76 },
];

export const MOCK_ASSIGNMENTS: Assignment[] = [
  {
    id: 1,
    title: "React Mini Project",
    deadline: "3 Days Left",
    submissions: "18/28",
  },
  {
    id: 2,
    title: "DSA Sheet (50 Questions)",
    deadline: "1 Week Left",
    submissions: "32/40",
  },
  {
    id: 3,
    title: "Resume Upload Task",
    deadline: "2 Days Left",
    submissions: "14/16",
  },
];

