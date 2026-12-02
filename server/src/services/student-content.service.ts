import { User } from "../models/user.model.js";
import { AppError } from "./auth.service.js";
import {
  SKILL_QUESTION_BANK,
  type SkillQuestionSeed,
  type SkillQuestionType,
  ROADMAP_FIELD_TEMPLATES,
  TRENDING_ROADMAP_FIELDS,
} from "../data/student-content.seed.js";
import { Course } from "../models/course.model.js";
import { canonicalSkillKey } from "../utils/skill-taxonomy.js";

/** Key skills that define each roadmap interest field (used to rank real courses). */
const FIELD_SKILLS: Record<string, string[]> = {
  "AI/ML": ["Python", "Machine Learning", "Deep Learning", "PyTorch", "TensorFlow", "Scikit-learn", "NumPy", "Pandas"],
  "Data Science": ["Python", "Pandas", "NumPy", "SQL", "Data Analysis", "Machine Learning", "Matplotlib", "Statistics"],
  "Full Stack Development": ["React", "Node.js", "Express.js", "MongoDB", "JavaScript", "TypeScript", "REST API", "GraphQL"],
  "Frontend Development": ["React", "JavaScript", "TypeScript", "HTML", "CSS", "Tailwind CSS", "Redux", "Responsive Design"],
  "Backend Development": ["Node.js", "Express.js", "MongoDB", "PostgreSQL", "REST API", "GraphQL", "Redis", "System Design"],
  "DevOps": ["Docker", "Kubernetes", "CI/CD", "Linux", "AWS", "Terraform"],
  "Cybersecurity": ["Network Security", "Linux", "Cryptography", "Networking", "Penetration Testing"],
  "Cloud Computing": ["AWS", "Cloud Computing", "Docker", "Kubernetes", "Linux", "Networking"],
  "Mobile Development": ["React Native", "Flutter", "JavaScript", "TypeScript", "Firebase"],
  "UI/UX Design": ["Figma", "UI/UX Design", "CSS", "Responsive Design", "Prototyping"],
  "Blockchain": ["Solidity", "Ethereum", "Smart Contracts", "JavaScript", "Node.js"],
  "Product Management": ["Product Strategy", "User Research", "Data Analysis", "SQL"],
};
// Common alternative names students pick for the same fields.
FIELD_SKILLS["Web Development"] = [
  ...new Set([...FIELD_SKILLS["Frontend Development"]!, ...FIELD_SKILLS["Full Stack Development"]!]),
];
FIELD_SKILLS["ML"] = FIELD_SKILLS["AI/ML"]!;
FIELD_SKILLS["Machine Learning"] = FIELD_SKILLS["AI/ML"]!;
FIELD_SKILLS["Mobile"] = FIELD_SKILLS["Mobile Development"]!;
FIELD_SKILLS["Cloud"] = FIELD_SKILLS["Cloud Computing"]!;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function normalize(text: string): string {
  return text.trim().toLowerCase();
}

class StudentContentService {
  getQuiz(skill: string | undefined, requestedCount: number | undefined) {
    const count = Math.max(15, Math.min(25, requestedCount ?? 15));
    const normalizedSkill = normalize(skill ?? "");

    if (!normalizedSkill) {
      throw new AppError(400, "Skill/topic is required");
    }

    const tokens = normalizedSkill
      .split(/\s+/g)
      .map((t) => t.trim())
      .filter(Boolean);

    const bySkill = SKILL_QUESTION_BANK.filter((q) => {
      const tags = q.tags.map(normalize);
      if (tags.includes(normalizedSkill)) return true;
      return tokens.some((token) => tags.some((tag) => tag.includes(token)));
    });

    const basePool = bySkill.length > 0 ? bySkill : SKILL_QUESTION_BANK;

    const byType = new Map<SkillQuestionType, SkillQuestionSeed[]>();
    for (const q of basePool) {
      const list = byType.get(q.type) ?? [];
      list.push(q);
      byType.set(q.type, list);
    }

    const selected: SkillQuestionSeed[] = [];
    const selectedIds = new Set<number>();

    // Include at least one question from each available type.
    for (const type of ["concept", "code", "debug", "scenario"] as const) {
      const group = byType.get(type) ?? [];
      if (group.length === 0) continue;
      const pick = shuffle(group)[0];
      if (pick && !selectedIds.has(pick.id)) {
        selected.push(pick);
        selectedIds.add(pick.id);
      }
    }

    for (const q of shuffle(basePool)) {
      if (selected.length >= count) break;
      if (selectedIds.has(q.id)) continue;
      selected.push(q);
      selectedIds.add(q.id);
    }

    // Fallback to full bank if topic pool is smaller than required count.
    for (const q of shuffle(SKILL_QUESTION_BANK)) {
      if (selected.length >= count) break;
      if (selectedIds.has(q.id)) continue;
      selected.push(q);
      selectedIds.add(q.id);
    }

    return {
      questions: selected.slice(0, count).map((q, idx) => ({
        id: idx + 1,
        question: q.question,
        options: q.options,
        correct: q.correct,
        type: q.type,
      })),
    };
  }

  /**
   * Published platform courses relevant to the student's interest fields, ranked by
   * how many of the field's key skills each course teaches. Without fields, the
   * newest published courses are returned.
   */
  async getCourses(fieldsInput?: string[]) {
    const fields = (fieldsInput ?? [])
      .map((f) => f.trim())
      .filter(Boolean)
      .map((f) => this.resolveFieldName(f));

    const published = await Course.find({ isPublished: true })
      .select("title shortDescription level duration category skills mentorId publishedAt")
      .populate("mentorId", "name")
      .sort({ publishedAt: -1 })
      .lean();

    const fieldSkillKeys = new Set(
      fields.flatMap((f) => FIELD_SKILLS[f] ?? []).map(canonicalSkillKey),
    );
    const fieldWords = fields.map((f) => this.normalizeField(f));

    const ranked = published
      .map((course) => {
        const matchedSkills = (course.skills ?? []).filter((s) =>
          fieldSkillKeys.has(canonicalSkillKey(s)),
        );
        const categoryHit = fieldWords.some((w) =>
          this.normalizeField(course.category ?? "").includes(w.split(" ")[0] ?? w),
        );
        return { course, matchedSkills, score: matchedSkills.length + (categoryHit ? 1 : 0) };
      })
      .filter((row) => fields.length === 0 || row.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    return {
      courses: ranked.map(({ course, matchedSkills }) => {
        const mentor = course.mentorId as unknown as { name?: string } | null;
        return {
          id: course._id.toString(),
          title: course.title,
          shortDescription: course.shortDescription ?? "",
          level: course.level,
          duration: course.duration,
          category: course.category,
          skills: course.skills ?? [],
          matchedSkills,
          instructor: mentor?.name ?? null,
        };
      }),
    };
  }

  private normalizeField(value: string): string {
    return value.trim().toLowerCase();
  }

  private resolveFieldName(input: string): string {
    const normalized = this.normalizeField(input);
    for (const field of TRENDING_ROADMAP_FIELDS) {
      if (this.normalizeField(field) === normalized) {
        return field;
      }
    }
    return input.trim();
  }

  private genericTemplate(field: string): Array<{ title: string; category: string }> {
    return [
      { title: `Learn ${field} fundamentals`, category: "Foundations" },
      { title: `Build small ${field} practice projects`, category: "Practice" },
      { title: `Complete one intermediate ${field} project`, category: "Projects" },
      { title: `Study interview topics for ${field}`, category: "Interview Prep" },
      { title: `Create a ${field} portfolio showcase`, category: "Portfolio" },
    ];
  }

  private buildTasksForFields(fields: string[]) {
    const generated: Array<{ id: string; title: string; category: string }> = [];
    const dedupe = new Set<string>();

    for (const field of fields) {
      const template =
        ROADMAP_FIELD_TEMPLATES[field] ?? this.genericTemplate(field);

      template.forEach((step, index) => {
        const key = `${field.toLowerCase()}::${step.title.toLowerCase()}`;
        if (dedupe.has(key)) return;
        dedupe.add(key);
        generated.push({
          id: `${field.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${index + 1}`,
          title: step.title,
          category: `${field} - ${step.category}`,
        });
      });
    }

    return generated;
  }

  private fieldsChanged(current: string[], incoming: string[]): boolean {
    if (current.length !== incoming.length) return true;
    const currentNormalized = current
      .map((f) => this.normalizeField(f))
      .sort();
    const incomingNormalized = incoming
      .map((f) => this.normalizeField(f))
      .sort();
    return currentNormalized.some((v, i) => v !== incomingNormalized[i]);
  }

  async getRoadmap(studentId: string, fieldsInput?: string[]) {
    const user = await User.findById(studentId);
    if (!user) {
      throw new AppError(404, "User not found");
    }

    const incomingFields = (fieldsInput ?? [])
      .map((f) => f.trim())
      .filter(Boolean)
      .map((f) => this.resolveFieldName(f));

    const currentInterests = user.roadmapInterests ?? [];

    const selectedFields =
      incomingFields.length > 0
        ? incomingFields
        : currentInterests.length > 0
          ? currentInterests
          : ["Full Stack Development"];

    const shouldRegenerate =
      !user.roadmapTasks ||
      user.roadmapTasks.length === 0 ||
      this.fieldsChanged(currentInterests, selectedFields);

    if (shouldRegenerate) {
      const previousByTitle = new Map(
        (user.roadmapTasks ?? []).map((task) => [
          task.title.toLowerCase(),
          task.completed,
        ]),
      );

      const nextTasks = this.buildTasksForFields(selectedFields);
      user.roadmapTasks = nextTasks.map((task) => ({
        id: task.id,
        title: task.title,
        category: task.category,
        completed: previousByTitle.get(task.title.toLowerCase()) ?? false,
      }));
      user.roadmapInterests = selectedFields;
      await user.save();
    }

    const tasks = user.roadmapTasks.map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      completed: t.completed,
    }));

    const completedCount = tasks.filter((t) => t.completed).length;
    const totalCount = tasks.length;
    const nextTask = tasks.find((t) => !t.completed)?.title ?? null;

    return {
      availableFields: TRENDING_ROADMAP_FIELDS,
      selectedFields: user.roadmapInterests ?? [],
      tasks,
      summary: {
        total: totalCount,
        completed: completedCount,
        remaining: Math.max(totalCount - completedCount, 0),
        nextTask,
      },
    };
  }

  async toggleRoadmapTask(studentId: string, taskId: string) {
    const user = await User.findById(studentId);
    if (!user) {
      throw new AppError(404, "User not found");
    }

    if (!user.roadmapTasks || user.roadmapTasks.length === 0) {
      await this.getRoadmap(studentId);
      const refreshedUser = await User.findById(studentId);
      if (!refreshedUser) {
        throw new AppError(404, "User not found");
      }
      user.roadmapTasks = refreshedUser.roadmapTasks;
      user.roadmapInterests = refreshedUser.roadmapInterests;
    }

    const task = user.roadmapTasks.find((t) => t.id === taskId);
    if (!task) {
      throw new AppError(404, "Task not found");
    }
    task.completed = !task.completed;
    await user.save();

    return this.getRoadmap(studentId, user.roadmapInterests ?? []);
  }
}

export const studentContentService = new StudentContentService();
