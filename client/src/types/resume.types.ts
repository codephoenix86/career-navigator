export interface ExtractedSkill {
  canonical: string;
  rawMention: string;
  confidence: number;
}

export interface EducationEntry {
  degree: string;
  institution: string;
  year: string;
  cgpa?: string | null;
}

export interface ProjectEntry {
  title: string;
  description: string;
  technologies: string[];
}

export interface ParsedResume {
  rawText: string;
  skills: ExtractedSkill[];
  education: EducationEntry[];
  projects: ProjectEntry[];
  experienceSummary: string;
  links: Record<string, string>;
  confidenceScore: number;
  parsedAt: string | null;
  source: "ai" | "fallback";
  note?: string;
}
