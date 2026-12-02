/** What each role actually works on — keeps descriptions consistent with titles. */
export const ROLE_FOCUS: Record<string, string> = {
  "Frontend Developer Intern": "build responsive, accessible user interfaces and polish the details of our web app",
  "Backend Developer Intern": "design REST APIs, model data and keep our services fast and reliable",
  "Full Stack Developer Intern": "ship features end to end, from database and API to the UI our users see",
  "Machine Learning Intern": "train, evaluate and improve models that power our recommendations",
  "Data Science Intern": "explore data, test hypotheses and turn findings into clear insights for the team",
  "DevOps Engineer Intern": "automate builds and deployments and keep our infrastructure healthy",
  "Mobile App Developer Intern": "build and test features for our cross-platform mobile app",
  "UI/UX Design Intern": "research user needs, sketch flows and design clean, usable screens",
  "Cloud Engineering Intern": "provision and monitor cloud infrastructure and help reduce costs",
  "QA & Testing Intern": "write automated tests, track down bugs and improve release quality",
  "Cyber Security Intern": "assess vulnerabilities, review configurations and harden our systems",
  "Product Management Intern": "talk to users, prioritise the roadmap and work with engineers and designers on launches",
  "Technical Content Writer Intern": "write tutorials, docs and blog posts that explain our product clearly",
  "React Developer Intern": "build reusable React components and improve front-end performance",
  "Python Developer Intern": "build backend features and tooling in Python and keep the codebase tidy",
  "Java Developer Intern": "develop and test Spring Boot services that power our platform",
  "Data Analyst Intern": "build dashboards and reports that help teams make data-driven decisions",
  "Software Engineer Intern": "solve real engineering problems across our codebase with a senior mentor",
  "AI Research Intern": "run experiments with deep-learning models and share results with the research team",
  "Blockchain Developer Intern": "write and test smart contracts and integrate them with our web app",
};

/** Role-specific job description built from the title and required skills. */
export const describeRole = (title: string, company: string, skills: string[]): string =>
  `As a ${title} at ${company}, you'll ${ROLE_FOCUS[title] ?? "work on real projects alongside our team"}. ` +
  `You'll use ${skills.slice(0, 3).join(", ")} day to day and get regular feedback from a mentor.`;

