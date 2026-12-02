/**
 * Canonical skill names and their common spellings.
 *
 * Matching compares canonical keys, so "React.js", "ReactJS" and "react" all
 * count as the same skill as "React". Keep keys lowercase; the first entry of
 * each list is the display name.
 *
 * NOTE: server/src/utils/skill-taxonomy.ts is the source of this table — keep them in sync.
 */
const SKILL_ALIASES: Record<string, string[]> = {
  react: ["React", "React.js", "ReactJS", "React JS"],
  "react native": ["React Native", "ReactNative"],
  node: ["Node.js", "NodeJS", "Node", "Node JS"],
  express: ["Express.js", "Express", "ExpressJS"],
  next: ["Next.js", "NextJS", "Next"],
  vue: ["Vue.js", "Vue", "VueJS"],
  angular: ["Angular", "AngularJS", "Angular.js"],
  svelte: ["Svelte", "SvelteKit"],
  javascript: ["JavaScript", "JS", "ES6", "ECMAScript"],
  typescript: ["TypeScript", "TS"],
  html: ["HTML", "HTML5"],
  css: ["CSS", "CSS3"],
  tailwind: ["Tailwind CSS", "Tailwind", "TailwindCSS"],
  sass: ["SASS", "SCSS"],
  mongodb: ["MongoDB", "Mongo", "Mongo DB"],
  postgresql: ["PostgreSQL", "Postgres", "Postgre SQL"],
  mysql: ["MySQL", "My SQL"],
  sql: ["SQL"],
  python: ["Python", "Python3", "Python 3"],
  java: ["Java"],
  cpp: ["C++", "CPP"],
  csharp: ["C#", "C Sharp", "CSharp"],
  go: ["Go", "Golang"],
  docker: ["Docker"],
  kubernetes: ["Kubernetes", "K8s"],
  aws: ["AWS", "Amazon Web Services"],
  gcp: ["GCP", "Google Cloud", "Google Cloud Platform"],
  azure: ["Azure", "Microsoft Azure"],
  git: ["Git"],
  github: ["GitHub"],
  "rest api": ["REST API", "REST", "RESTful API", "REST APIs", "RESTful"],
  graphql: ["GraphQL"],
  "machine learning": ["Machine Learning", "ML"],
  "deep learning": ["Deep Learning", "DL"],
  ai: ["Artificial Intelligence", "AI"],
  "data analysis": ["Data Analysis", "Data Analytics"],
  tensorflow: ["TensorFlow"],
  pytorch: ["PyTorch"],
  django: ["Django"],
  flask: ["Flask"],
  "spring boot": ["Spring Boot", "SpringBoot"],
  figma: ["Figma"],
  "ui/ux": ["UI/UX Design", "UI/UX", "UI & UX Design", "UX Design", "UI Design"],
  "ci/cd": ["CI/CD", "CI CD", "Continuous Integration"],
  redux: ["Redux", "Redux Toolkit"],
  jquery: ["jQuery"],
};

const ALIAS_TO_KEY = new Map<string, string>();
for (const [key, aliases] of Object.entries(SKILL_ALIASES)) {
  ALIAS_TO_KEY.set(key, key);
  for (const alias of aliases) ALIAS_TO_KEY.set(normalizeRaw(alias), key);
}

function normalizeRaw(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Canonical comparison key for a skill ("React.js" → "react"). */
export function canonicalSkillKey(value: string): string {
  const raw = normalizeRaw(value);
  if (!raw) return "";
  return ALIAS_TO_KEY.get(raw) ?? ALIAS_TO_KEY.get(raw.replace(/\.js$/, "")) ?? raw;
}
