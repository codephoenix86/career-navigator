import mongoose from "mongoose";
import { ENV } from "../config/env.js";
import { hashPassword } from "../utils/hash.utils.js";

// ── Models ──
import { User } from "../models/user.model.js";
import { Job } from "../models/job.model.js";
import { Course } from "../models/course.model.js";
import { LiveSession } from "../models/live-session.model.js";
import { Application } from "../models/application.model.js";
import { Enrollment } from "../models/enrollment.model.js";
import { Notification } from "../models/notification.model.js";
import { Connection } from "../models/connection.model.js";
import { SavedJob } from "../models/saved-job.model.js";
import { AssessmentResult } from "../models/assessment-result.model.js";
import { ProfileView } from "../models/profile-view.model.js";
import { RecruiterAudit } from "../models/recruiter-audit.model.js";
import { CourseQuiz } from "../models/course-quiz.model.js";
import {
  QuizAttempt,
  type IQuizAnswer,
  type IQuizAttempt,
} from "../models/quiz-attempt.model.js";
import { SessionAttendance } from "../models/session-attendance.model.js";
import { AssessmentRequest } from "../models/assessment-request.model.js";
import { COURSE_LESSONS } from "./course-content.js";
import { describeRole } from "./job-descriptions.js";
import { computeMatchScore } from "../utils/match-score.utils.js";
import { computeStudentProfileCompletion } from "../utils/profile-completion.utils.js";
import { ASSESSMENT_TOPICS, QUESTIONS_BY_TOPIC } from "./assessment-bank.js";
import { InterviewSession } from "../models/interview-session.model.js";

/* ═══════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════ */

const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]!;
const pickN = <T>(arr: T[], n: number): T[] => {
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, Math.min(n, arr.length));
};
const randInt = (min: number, max: number): number =>
  Math.floor(Math.random() * (max - min + 1)) + min;
const futureDate = (daysAhead: number): Date => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d;
};
const pastDate = (daysAgo: number): Date => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d;
};
const dateStr = (d: Date): string => d.toISOString().split("T")[0]!;
const timeStr = (): string => `${String(randInt(9, 20)).padStart(2, "0")}:00`;

/* ═══════════════════════════════════════════════════════
   REALISTIC DATA POOLS
   ═══════════════════════════════════════════════════════ */

const FIRST_NAMES = [
  "Aarav",
  "Vivaan",
  "Aditya",
  "Vihaan",
  "Arjun",
  "Sai",
  "Reyansh",
  "Ayaan",
  "Krishna",
  "Ishaan",
  "Rohan",
  "Karan",
  "Rahul",
  "Nikhil",
  "Ananya",
  "Diya",
  "Myra",
  "Sara",
  "Aanya",
  "Aadhya",
  "Priya",
  "Neha",
  "Shruti",
  "Kavya",
  "Riya",
  "Pooja",
  "Meera",
  "Tanvi",
  "Amit",
  "Raj",
  "Vikram",
  "Suresh",
  "Deepak",
  "Manish",
  "Pranav",
  "Siddharth",
  "Harsh",
  "Gaurav",
  "Akash",
  "Naveen",
];

const LAST_NAMES = [
  "Sharma",
  "Verma",
  "Patel",
  "Gupta",
  "Singh",
  "Kumar",
  "Reddy",
  "Nair",
  "Joshi",
  "Mehta",
  "Agarwal",
  "Mishra",
  "Chauhan",
  "Yadav",
  "Das",
  "Lohar",
  "Pandey",
  "Saxena",
  "Chopra",
  "Malhotra",
  "Banerjee",
  "Mukherjee",
  "Roy",
  "Iyer",
  "Menon",
];

const COLLEGES = [
  "IIT Bombay",
  "IIT Delhi",
  "IIT Madras",
  "IIT Kanpur",
  "IIT Kharagpur",
  "IIIT Hyderabad",
  "IIIT Sonepat",
  "BITS Pilani",
  "NIT Trichy",
  "NIT Warangal",
  "NIT Surathkal",
  "DTU Delhi",
  "NSUT Delhi",
  "VIT Vellore",
  "SRM Chennai",
  "MNNIT Allahabad",
  "IIIT Bangalore",
  "PEC Chandigarh",
  "Jadavpur University",
  "College of Engineering Pune",
];

const BRANCHES = [
  "Computer Science",
  "CSE",
  "Information Technology",
  "ECE",
  "Electrical Engineering",
  "Mechanical Engineering",
  "AI & ML",
  "Data Science",
  "Software Engineering",
  "Cyber Security",
];

const LOCATIONS = [
  "Mumbai",
  "Delhi",
  "Bangalore",
  "Hyderabad",
  "Chennai",
  "Pune",
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Lucknow",
  "Chandigarh",
  "Noida",
  "Gurugram",
  "Indore",
  "Bhopal",
  "Kochi",
];

const STUDENT_PROJECTS_POOL = [
  "E-commerce platform with React and Node.js",
  "Real-time chat application using WebSocket",
  "Task management app with drag-and-drop",
  "Weather forecasting dashboard with API integration",
  "Blog platform with markdown support",
  "URL shortener microservice",
  "Social media analytics dashboard",
  "Food delivery app UI clone",
  "Video streaming platform prototype",
  "AI-powered resume parser",
  "Personal portfolio website",
  "Expense tracker with charts and reports",
  "Online code editor with live preview",
  "Inventory management system",
  "Student attendance system with QR codes",
  "Cryptocurrency price tracker",
  "Recipe finder app with API integration",
  "Fitness tracking mobile app",
  "News aggregator with sentiment analysis",
  "Multi-tenant SaaS boilerplate",
];

const ACHIEVEMENTS_POOL = [
  "Google Summer of Code 2024 participant",
  "Won Smart India Hackathon 2024",
  "Top 100 in ICPC regionals",
  "Published research paper on ML at IEEE conference",
  "6-star on CodeChef (2400+ rating)",
  "LeetCode Knight (2000+ rating)",
  "Codeforces Expert (1600+ rating)",
  "Won college-level hackathon 3 times",
  "Contributed to open-source project with 1000+ stars",
  "Completed AWS Solutions Architect certification",
  "Microsoft Azure Fundamentals certified",
  "Selected for MLH Fellowship",
  "Tech lead for college fest website",
  "Open source contributor to React.js",
  "Speaker at local tech meetup",
];

const BIOS_STUDENT = [
  "Aspiring Backend and DevOps Engineer",
  "Full-stack developer passionate about building scalable applications",
  "Machine Learning enthusiast with a love for data",
  "Frontend developer focused on creating beautiful user experiences",
  "Competitive programmer and problem solver",
  "Cloud-native developer interested in microservices",
  "Open source contributor and tech community builder",
  "Mobile app developer with React Native experience",
  "Systems programmer interested in low-level optimization",
  "Passionate about AI/ML and its real-world applications",
];

const EXPERIENCE_SUMMARIES = [
  "Built a full production-grade chat API and solved 700+ DSA problems",
  "Interned at a startup building their core payment microservice",
  "6 months experience as a frontend developer at a SaaS company",
  "Contributed to 5+ open source projects on GitHub",
  "Led a team of 4 for college final year project",
  "Freelanced building websites for local businesses",
  "Research assistant in NLP lab for 8 months",
  "Built and deployed 3 full-stack projects used by 500+ users",
  "Worked on data pipeline optimization at a mid-size company",
  "Teaching assistant for Data Structures course",
];

const COMPANIES = [
  "TechNova Solutions",
  "CloudBridge Inc.",
  "DataVerse Analytics",
  "InnoStack Technologies",
  "ByteCraft Labs",
  "QuantumLeap AI",
  "NexGen Software",
  "CodeCraft Solutions",
  "PixelPerfect Design",
  "GreenTech Innovations",
  "CyberShield Security",
  "AgileMind Consulting",
  "Fintech Pro",
  "HealthTech India",
  "EduSpark",
  "RapidGrow Startup",
  "SkyHigh Cloud",
  "SmartOps Tech",
  "DevForge Solutions",
  "InfoBridge Systems",
];

const COMPANY_EMAILS_DOMAINS = [
  "technova.io",
  "cloudbridge.com",
  "dataverse.in",
  "innostack.tech",
  "bytecraft.dev",
  "quantumleap.ai",
  "nexgen.software",
  "codecraft.in",
  "pixelperfect.design",
  "greentech.in",
  "cybershield.io",
  "agilemind.co",
  "fintechpro.in",
  "healthtech.co.in",
  "eduspark.io",
  "rapidgrow.in",
  "skyhigh.cloud",
  "smartops.tech",
  "devforge.io",
  "infobridge.in",
];

const JOB_TITLES = [
  "Frontend Developer Intern",
  "Backend Developer Intern",
  "Full Stack Developer Intern",
  "Machine Learning Intern",
  "Data Science Intern",
  "DevOps Engineer Intern",
  "Mobile App Developer Intern",
  "UI/UX Design Intern",
  "Cloud Engineering Intern",
  "QA & Testing Intern",
  "Cyber Security Intern",
  "Product Management Intern",
  "Technical Content Writer Intern",
  "React Developer Intern",
  "Python Developer Intern",
  "Java Developer Intern",
  "Data Analyst Intern",
  "Software Engineer Intern",
  "AI Research Intern",
  "Blockchain Developer Intern",
];

const JOB_REQUIREMENTS = [
  "Currently pursuing B.Tech/B.E. in CS/IT or related field",
  "Strong understanding of data structures and algorithms",
  "Familiarity with Git and version control",
  "Good communication skills",
  "Ability to work in a team environment",
  "Self-motivated and eager to learn",
  "Available for at least 3 months",
  "Portfolio or GitHub profile preferred",
  "Knowledge of agile development practices",
  "Strong analytical and problem-solving skills",
];

const MENTOR_EXPERTISE_POOL = [
  "Web Development",
  "React.js",
  "Node.js",
  "Python",
  "Machine Learning",
  "Data Structures",
  "Algorithms",
  "System Design",
  "Cloud Computing",
  "DevOps",
  "Docker",
  "Kubernetes",
  "AWS",
  "Database Design",
  "SQL",
  "MongoDB",
  "TypeScript",
  "Java",
  "Spring Boot",
  "Android Development",
  "iOS Development",
  "Flutter",
  "Competitive Programming",
  "DSA",
  "Data Science",
  "NLP",
  "Computer Vision",
  "Cybersecurity",
  "Blockchain",
  "Product Management",
  "UI/UX Design",
  "Career Guidance",
  "Interview Preparation",
  "Resume Building",
];

const MENTOR_BIOS = [
  "Senior Software Engineer at Google with 8+ years of experience. Passionate about mentoring the next generation of developers.",
  "Ex-Amazon SDE-2, now full-time mentor and content creator. Helped 500+ students crack product-based company interviews.",
  "Full-stack developer turned educator. Building courses on modern web development. IIT Delhi alumni.",
  "ML researcher and mentor. Published 10+ papers in top conferences. Love simplifying complex AI concepts.",
  "DevOps specialist with experience at Netflix. Teaching cloud infrastructure and deployment best practices.",
  "Competitive programming coach. 3x ICPC regionalist. Guardian on Codeforces.",
  "Data scientist at Microsoft. Mentoring students in data analysis, visualization, and ML fundamentals.",
  "Startup founder and CTO. Helping students build real-world projects and understand startup culture.",
  "Cybersecurity expert with 6+ years in the field. OSCP certified. Teaching ethical hacking and security.",
  "Mobile development specialist. Built apps with 1M+ downloads. Mentoring on React Native and Flutter.",
];

/**
 * Realistic skill sets per role. Jobs require a subset of their role's skills and
 * students targeting a role hold an overlapping subset — so match scores, gaps and
 * course suggestions come out meaningful instead of random.
 * The first two skills of each list are the role's core skills.
 */
const ROLE_SKILLS: Record<string, string[]> = {
  "Frontend Developer Intern": [
    "React",
    "JavaScript",
    "TypeScript",
    "HTML",
    "CSS",
    "Tailwind CSS",
    "Redux",
    "Git",
  ],
  "Backend Developer Intern": [
    "Node.js",
    "Express.js",
    "MongoDB",
    "PostgreSQL",
    "REST API",
    "Docker",
    "Redis",
    "Git",
  ],
  "Full Stack Developer Intern": [
    "React",
    "Node.js",
    "Express.js",
    "MongoDB",
    "JavaScript",
    "TypeScript",
    "REST API",
    "Git",
  ],
  "Machine Learning Intern": [
    "Python",
    "Machine Learning",
    "Scikit-learn",
    "TensorFlow",
    "PyTorch",
    "Pandas",
    "NumPy",
    "SQL",
  ],
  "Data Science Intern": [
    "Python",
    "Pandas",
    "SQL",
    "Data Analysis",
    "NumPy",
    "Machine Learning",
    "Tableau",
    "Statistics",
  ],
  "DevOps Engineer Intern": [
    "Docker",
    "Kubernetes",
    "Linux",
    "CI/CD",
    "AWS",
    "Terraform",
    "Git",
    "Shell Scripting",
  ],
  "Mobile App Developer Intern": [
    "React Native",
    "JavaScript",
    "TypeScript",
    "Flutter",
    "Firebase",
    "REST API",
    "Git",
  ],
  "UI/UX Design Intern": [
    "Figma",
    "UI/UX Design",
    "Wireframing",
    "Prototyping",
    "Adobe XD",
    "User Research",
  ],
  "Cloud Engineering Intern": [
    "AWS",
    "Linux",
    "Docker",
    "Terraform",
    "Networking",
    "Python",
    "Kubernetes",
  ],
  "QA & Testing Intern": [
    "Selenium",
    "Jest",
    "Cypress",
    "JavaScript",
    "Test Automation",
    "Postman",
    "Git",
  ],
  "Cyber Security Intern": [
    "Network Security",
    "Linux",
    "Python",
    "Penetration Testing",
    "Wireshark",
    "Cryptography",
  ],
  "Product Management Intern": [
    "Product Strategy",
    "User Research",
    "Data Analysis",
    "SQL",
    "Figma",
    "Communication",
  ],
  "Technical Content Writer Intern": [
    "Technical Writing",
    "Markdown",
    "SEO",
    "Git",
    "Communication",
    "HTML",
  ],
  "React Developer Intern": [
    "React",
    "JavaScript",
    "Redux",
    "TypeScript",
    "Next.js",
    "Tailwind CSS",
    "Jest",
  ],
  "Python Developer Intern": [
    "Python",
    "Django",
    "Flask",
    "REST API",
    "PostgreSQL",
    "Git",
    "Docker",
  ],
  "Java Developer Intern": [
    "Java",
    "Spring Boot",
    "MySQL",
    "REST API",
    "Hibernate",
    "Git",
    "JUnit",
  ],
  "Data Analyst Intern": [
    "SQL",
    "Excel",
    "Data Analysis",
    "Python",
    "Power BI",
    "Tableau",
    "Statistics",
  ],
  "Software Engineer Intern": [
    "Data Structures",
    "Algorithms",
    "Java",
    "Python",
    "Git",
    "SQL",
    "System Design",
  ],
  "AI Research Intern": [
    "Python",
    "Deep Learning",
    "PyTorch",
    "Machine Learning",
    "NLP",
    "Mathematics",
  ],
  "Blockchain Developer Intern": [
    "Solidity",
    "Ethereum",
    "JavaScript",
    "Web3.js",
    "Node.js",
    "Smart Contracts",
  ],
};

/** Skills each catalog course actually teaches (keyed by course title). */
const COURSE_SKILLS: Record<string, string[]> = {
  "Complete React.js Masterclass 2025": [
    "React",
    "JavaScript",
    "Redux",
    "React Router",
    "Jest",
  ],
  "Node.js Backend Development from Scratch": [
    "Node.js",
    "Express.js",
    "REST API",
    "MongoDB",
    "JWT",
  ],
  "Data Structures & Algorithms in JavaScript": [
    "Data Structures",
    "Algorithms",
    "JavaScript",
    "Problem Solving",
  ],
  "Machine Learning with Python - Beginner to Advanced": [
    "Python",
    "Machine Learning",
    "Scikit-learn",
    "Pandas",
    "NumPy",
  ],
  "System Design for Interviews": [
    "System Design",
    "Scalability",
    "Databases",
    "Caching",
    "Redis",
  ],
  "Full Stack MERN Project: Build an E-commerce App": [
    "MongoDB",
    "Express.js",
    "React",
    "Node.js",
    "REST API",
  ],
  "Docker & Kubernetes: DevOps Essentials": [
    "Docker",
    "Kubernetes",
    "CI/CD",
    "Linux",
  ],
  "AWS Cloud Practitioner Crash Course": [
    "AWS",
    "Cloud Computing",
    "Networking",
    "Linux",
  ],
  "TypeScript Complete Guide": ["TypeScript", "JavaScript", "Node.js"],
  "MongoDB Masterclass: Schema Design & Optimization": [
    "MongoDB",
    "Mongoose",
    "Databases",
    "Query Optimization",
  ],
  "Python for Data Science": [
    "Python",
    "Pandas",
    "NumPy",
    "Data Analysis",
    "Matplotlib",
  ],
  "Advanced CSS & Tailwind CSS": [
    "CSS",
    "Tailwind CSS",
    "HTML",
    "Responsive Design",
  ],
  "GraphQL with Apollo: Complete Guide": [
    "GraphQL",
    "Apollo",
    "Node.js",
    "React",
  ],
  "Competitive Programming Bootcamp": [
    "Algorithms",
    "Data Structures",
    "C++",
    "Problem Solving",
  ],
  "Interview Preparation: Coding + System Design": [
    "Algorithms",
    "Data Structures",
    "System Design",
    "Problem Solving",
  ],
};

/** Roles students realistically target (non-design/non-writing tracks get the most weight). */
const STUDENT_TARGET_ROLES = Object.keys(ROLE_SKILLS);

const GENERAL_SKILLS = [
  "Git",
  "GitHub",
  "SQL",
  "Linux",
  "Problem Solving",
  "Communication",
];

/** Core skills first, then a random selection of the rest of the role's list. */
const roleSkillSubset = (role: string, min: number, max: number): string[] => {
  const all = ROLE_SKILLS[role] ?? [];
  const core = all.slice(0, 2);
  const extra = pickN(
    all.slice(2),
    Math.max(0, randInt(min, max) - core.length),
  );
  return [...core, ...extra];
};

const COURSE_TITLES = [
  "Complete React.js Masterclass 2025",
  "Node.js Backend Development from Scratch",
  "Data Structures & Algorithms in JavaScript",
  "Machine Learning with Python - Beginner to Advanced",
  "System Design for Interviews",
  "Full Stack MERN Project: Build an E-commerce App",
  "Docker & Kubernetes: DevOps Essentials",
  "AWS Cloud Practitioner Crash Course",
  "TypeScript Complete Guide",
  "MongoDB Masterclass: Schema Design & Optimization",
  "Python for Data Science",
  "Advanced CSS & Tailwind CSS",
  "GraphQL with Apollo: Complete Guide",
  "Competitive Programming Bootcamp",
  "Interview Preparation: Coding + System Design",
];

const COURSE_CATEGORIES = [
  "Web Development",
  "Backend Development",
  "Data Structures",
  "Machine Learning",
  "System Design",
  "Full Stack",
  "DevOps",
  "Cloud Computing",
  "Programming Languages",
  "Database",
  "Data Science",
  "Frontend",
  "API Development",
  "Competitive Programming",
  "Interview Prep",
];

const SESSION_TOPICS = [
  "Introduction to React Hooks and State Management",
  "Building REST APIs with Express.js",
  "Dynamic Programming Patterns Explained",
  "System Design: Design a URL Shortener",
  "Docker Containerization Workshop",
  "AWS Lambda & Serverless Architecture",
  "Git & GitHub Best Practices",
  "How to Crack FAANG Interviews",
  "Introduction to Machine Learning",
  "Database Indexing and Query Optimization",
  "Resume Review and Career Guidance Session",
  "Live Coding: Build a Real-time Chat App",
  "Understanding OAuth 2.0 and JWT",
  "Microservices Architecture Deep Dive",
  "Kubernetes 101: Getting Started",
  "Mock Interview: Data Structures Round",
  "Web Security Fundamentals",
  "Introduction to GraphQL",
  "Python for Automation",
  "Open Source Contribution Workshop",
];

/* ═══════════════════════════════════════════════════════
   MAIN SEED FUNCTION
   ═══════════════════════════════════════════════════════ */

async function seed() {
  console.log("\n🌱 Starting database seed...\n");
  console.warn(
    "⚠️  Demo seed resets the application collections before inserting sample data.",
  );

  // ── Connect ──
  if (!ENV.MONGODB_URI) {
    console.error("❌ MONGODB_URI is not set");
    process.exit(1);
  }
  await mongoose.connect(ENV.MONGODB_URI, { dbName: "career-navigator" });
  console.log("✅ Connected to MongoDB\n");

  // ── Clear existing data ──
  console.log("🗑️  Clearing existing data...");
  await Promise.all([
    User.deleteMany({}),
    Job.deleteMany({}),
    Course.deleteMany({}),
    LiveSession.deleteMany({}),
    Application.deleteMany({}),
    Enrollment.deleteMany({}),
    Notification.deleteMany({}),
    Connection.deleteMany({}),
    SavedJob.deleteMany({}),
    AssessmentResult.deleteMany({}),
    ProfileView.deleteMany({}),
    AssessmentRequest.deleteMany({}),
    // Audit entries are immutable through the model; the seed resets the raw collection.
    RecruiterAudit.collection.deleteMany({}),
    CourseQuiz.deleteMany({}),
    QuizAttempt.deleteMany({}),
    SessionAttendance.deleteMany({}),
    InterviewSession.deleteMany({}),
  ]);
  console.log("✅ All collections cleared\n");

  const hashedPassword = await hashPassword("Password@123");

  /* ────────────────────── 1. STUDENTS (20) ────────────────────── */
  console.log("👨‍🎓 Creating students...");
  const studentDocs = [];
  for (let i = 0; i < 20; i++) {
    const firstName = i === 0 ? "Aarav" : pick(FIRST_NAMES);
    const lastName = i === 0 ? "Sharma" : pick(LAST_NAMES);
    const name = `${firstName} ${lastName}`;
    // Each student works toward one role and holds part of that role's skill set
    // plus a couple of general skills.
    const targetRole = STUDENT_TARGET_ROLES[i % STUDENT_TARGET_ROLES.length]!;
    const skills = [
      ...new Set([
        ...roleSkillSubset(targetRole, 3, 6),
        ...pickN(GENERAL_SKILLS, randInt(1, 2)),
      ]),
    ];
    const projects = pickN(STUDENT_PROJECTS_POOL, randInt(1, 5));
    const achievements = pickN(ACHIEVEMENTS_POOL, randInt(0, 4));

    studentDocs.push({
      name,
      email: `student${i + 1}@example.com`,
      password: hashedPassword,
      role: "student" as const,
      provider: "local" as const,
      avatar: null,
      phone: `+91${randInt(7000000000, 9999999999)}`,
      college: pick(COLLEGES),
      branch: pick(BRANCHES),
      location: pick(LOCATIONS),
      cgpa: `${(Math.random() * 2 + 7).toFixed(1)}`,
      semester: `${randInt(4, 8)}th`,
      bio: Math.random() > 0.25 ? pick(BIOS_STUDENT) : null,
      experienceSummary:
        Math.random() > 0.4 ? pick(EXPERIENCE_SUMMARIES) : null,
      studentSkills: skills,
      studentProjects: projects,
      achievements,
      targetJobRole: targetRole.replace(" Intern", ""),
      targetSalary: randInt(5, 25) * 100000,
      targetCompanies: pickN(COMPANIES, randInt(2, 5)),
      codingProfiles: {
        leetcode:
          Math.random() > 0.35
            ? `https://leetcode.com/${firstName.toLowerCase()}${randInt(1, 999)}`
            : null,
        codechef:
          Math.random() > 0.5
            ? `https://codechef.com/users/${firstName.toLowerCase()}`
            : null,
        codeforces:
          Math.random() > 0.5
            ? `https://codeforces.com/profile/${firstName.toLowerCase()}`
            : null,
        github:
          Math.random() > 0.2
            ? `https://github.com/${firstName.toLowerCase()}${lastName.toLowerCase()}`
            : null,
        linkedin:
          Math.random() > 0.3
            ? `https://linkedin.com/in/${firstName.toLowerCase()}-${lastName.toLowerCase()}`
            : null,
        portfolio:
          Math.random() > 0.6 ? `https://${firstName.toLowerCase()}.dev` : null,
      },
      resumeUrl: null,
      parsedResume:
        i === 0
          ? {
              rawText: `${name} | ${skills.join(", ")}`,
              skills: skills.map((s) => ({
                canonical: s,
                rawMention: s,
                confidence: 0.96,
              })),
              experienceSummary:
                "Built a production-grade real-time chat & bidding API with WebSockets, Redis, and Node.js; solved 700+ DSA problems.",
              confidenceScore: 0.95,
            }
          : null,
      // Real counters start at zero and grow from genuine activity.
      profileViews: 0,
      roadmapTasks: [],
      roadmapInterests: pickN(
        ["Web Development", "ML", "DevOps", "Mobile", "Data Science", "Cloud"],
        randInt(1, 3),
      ),
      profileCompletion: 0, // computed below from the saved fields
      isVerified: true,
      isActive: true,
      lastLoginAt: pastDate(randInt(0, 14)),
    });
  }
  for (const doc of studentDocs) {
    doc.profileCompletion = computeStudentProfileCompletion(doc);
  }
  const students = await User.insertMany(studentDocs);
  console.log(`   ✅ Created ${students.length} students`);

  /* ────────────────────── 2. RECRUITERS (10) ────────────────────── */
  console.log("🏢 Creating recruiters...");
  const recruiterDocs = [];
  for (let i = 0; i < 10; i++) {
    const firstName = i === 0 ? "Priya" : pick(FIRST_NAMES);
    const lastName = i === 0 ? "Mehta" : pick(LAST_NAMES);
    const companyIndex = i % COMPANIES.length;
    const company = COMPANIES[companyIndex]!;
    const domain = COMPANY_EMAILS_DOMAINS[companyIndex]!;

    recruiterDocs.push({
      name: `${firstName} ${lastName}`,
      email: `recruiter${i + 1}@example.com`,
      password: hashedPassword,
      role: "recruiter" as const,
      provider: "local" as const,
      avatar: null,
      companyName: company,
      companyEmail: `hr@${domain}`,
      location: pick(LOCATIONS),
      bio: `Talent Acquisition at ${company}. Looking for passionate interns to join our growing team. We offer mentorship, real-world projects, and full-time conversion opportunities.`,
      profileCompletion: randInt(60, 100),
      isVerified: true,
      isActive: true,
      lastLoginAt: pastDate(randInt(0, 7)),
    });
  }
  const recruiters = await User.insertMany(recruiterDocs);
  console.log(`   ✅ Created ${recruiters.length} recruiters`);

  /* ────────────────────── 3. MENTORS (8) ────────────────────── */
  console.log("👩‍🏫 Creating mentors...");
  const mentorDocs = [];
  for (let i = 0; i < 8; i++) {
    const firstName = i === 0 ? "Rohan" : pick(FIRST_NAMES);
    const lastName = i === 0 ? "Nair" : pick(LAST_NAMES);

    mentorDocs.push({
      name: `${firstName} ${lastName}`,
      email: `mentor${i + 1}@example.com`,
      password: hashedPassword,
      role: "mentor" as const,
      provider: "local" as const,
      avatar: null,
      expertise: pickN(MENTOR_EXPERTISE_POOL, randInt(4, 10)),
      bio: MENTOR_BIOS[i % MENTOR_BIOS.length],
      location: pick(LOCATIONS),
      profileCompletion: randInt(70, 100),
      isVerified: true,
      isActive: true,
      lastLoginAt: pastDate(randInt(0, 5)),
    });
  }
  const mentors = await User.insertMany(mentorDocs);
  console.log(`   ✅ Created ${mentors.length} mentors`);

  /* ────────────────────── 4. JOBS (25) ────────────────────── */
  console.log("💼 Creating jobs...");
  const jobDocs = [];
  for (let i = 0; i < 25; i++) {
    const recruiter = recruiters[i % recruiters.length]!;
    const title = JOB_TITLES[i % JOB_TITLES.length]!;
    const company = recruiter.companyName ?? pick(COMPANIES);
    const skills = roleSkillSubset(title, 4, 6);

    jobDocs.push({
      recruiterId: recruiter._id,
      title,
      company,
      location: recruiter.location ?? pick(LOCATIONS),
      workType: pick(["Remote", "Hybrid", "On-site"] as const),
      duration: `${randInt(2, 6)} months`,
      stipend: `₹${randInt(5, 40) * 1000}/month`,
      skills,
      description: describeRole(title, company, skills),
      requirements: pickN(JOB_REQUIREMENTS, randInt(3, 6)),
      isActive: i < 20, // 5 inactive/closed jobs
      status: i < 20 ? "active" : "closed",
      // Most open roles have a deadline 1-6 weeks out; a few run until filled.
      applicationDeadline:
        i % 5 === 4 ? null : new Date(Date.now() + randInt(7, 42) * 86_400_000),
      openingsCount: randInt(1, 4),
      eligibility: {
        minCgpa: i % 3 === 0 ? pick([6, 6.5, 7, 7.5]) : null,
        allowedBranches: i % 4 === 0 ? ["CSE", "IT", "ECE"] : [],
      },
    });
  }
  const jobs = await Job.insertMany(jobDocs);
  console.log(`   ✅ Created ${jobs.length} jobs`);

  /* ────────────────────── 5. COURSES (12) ────────────────────── */
  console.log("📚 Creating courses...");
  const courses = [];

  for (let i = 0; i < 12; i++) {
    const mentor = mentors[i % mentors.length]!;
    const isFree = Math.random() > 0.6;
    const amount = isFree ? 0 : randInt(2, 20) * 100;
    const discountPercent = isFree
      ? 0
      : Math.random() > 0.5
        ? randInt(10, 40)
        : 0;

    // Real lesson plans: official documentation lessons plus a project brief.
    const lessons =
      COURSE_LESSONS[COURSE_TITLES[i % COURSE_TITLES.length]!] ?? [];
    const modules = lessons.map((lesson, mi) => ({
      ...lesson,
      order: mi,
      isFree: mi === 0, // first lesson is a free preview
    }));

    // Use .create() one at a time so pre("save") runs and generates slug
    const course = await Course.create({
      mentorId: mentor._id,
      title: COURSE_TITLES[i % COURSE_TITLES.length]!,
      description: `A comprehensive course covering all essential topics. Perfect for students looking to master the subject. Taught by an industry expert with years of real-world experience. Includes hands-on projects and assignments.`,
      shortDescription: `Master ${COURSE_TITLES[i % COURSE_TITLES.length]!.split(":")[0]} with hands-on projects`,
      level: pick(["Beginner", "Intermediate", "Advanced"] as const),
      duration: `${randInt(4, 12)} Weeks`,
      skills: COURSE_SKILLS[COURSE_TITLES[i % COURSE_TITLES.length]!] ?? [],
      category: COURSE_CATEGORIES[i % COURSE_CATEGORIES.length]!,
      modules,
      thumbnailUrl: null,
      previewVideoUrl: null,
      pricing: {
        amount,
        currency: "INR",
        discountPercent,
        discountedAmount: Math.round(amount * (1 - discountPercent / 100)),
      },
      isPublished: i < 10,
      publishedAt: i < 10 ? pastDate(randInt(5, 60)) : null,
      // Derived from real enrollments after they are created; there is no ratings feature yet.
      enrollmentCount: 0,
      completionCount: 0,
      averageRating: 0,
      totalRatings: 0,
    });

    courses.push(course);
  }
  console.log(`   ✅ Created ${courses.length} courses`);
  /* ────────────────────── 6. LIVE SESSIONS (20) ────────────────────── */
  console.log("📹 Creating live sessions...");
  const sessionDocs = [];
  for (let i = 0; i < 20; i++) {
    const mentor = mentors[i % mentors.length]!;
    const isUpcoming = i < 12; // 12 upcoming, 8 completed
    const sessionDate = isUpcoming
      ? futureDate(randInt(1, 30))
      : pastDate(randInt(1, 30));
    const time = timeStr();
    // Upcoming sessions start with a few sign-ups; the count always equals the list.
    const attendees = pickN(
      students,
      randInt(isUpcoming ? 0 : 3, isUpcoming ? 6 : 10),
    ).map((s) => s._id);

    sessionDocs.push({
      mentorId: mentor._id,
      courseId: Math.random() > 0.5 ? pick(courses)._id : null,
      topic: SESSION_TOPICS[i % SESSION_TOPICS.length],
      description: `Join this interactive session on ${SESSION_TOPICS[i % SESSION_TOPICS.length]}. Q&A included at the end.`,
      date: dateStr(sessionDate),
      time,
      scheduledAt: new Date(`${dateStr(sessionDate)}T${time}:00`),
      duration: pick([45, 60, 90, 120]),
      category: pick(["lecture", "workshop", "demo", "qa"] as const),
      type: pick(["free_demo", "paid_class"] as const),
      link: `https://meet.internportal.com/session-${i + 1}`,
      accessCode: Math.random() > 0.5 ? `ACCESS${randInt(1000, 9999)}` : null,
      maxAttendees: pick([50, 100, 200, 500]),
      attendees,
      attendeeCount: attendees.length,
      status: isUpcoming ? "scheduled" : "completed",
      isCompleted: !isUpcoming,
      completedAt: isUpcoming ? null : sessionDate,
    });
  }
  const sessions = await LiveSession.insertMany(sessionDocs);
  console.log(`   ✅ Created ${sessions.length} live sessions`);

  /* ────────────────────── 7. APPLICATIONS (60) ────────────────────── */
  console.log("📝 Creating applications...");
  const applicationDocs = [];
  const appliedPairs = new Set<string>();
  const activeJobs = jobs.filter((j) => j.isActive);

  for (let i = 0; i < 60; i++) {
    const studentIndex = i % students.length;
    const round = Math.floor(i / students.length);
    const student = students[studentIndex]!;
    const job = activeJobs[(studentIndex * 7 + round) % activeJobs.length]!;
    const key = `${student._id}-${job._id}`;

    if (appliedPairs.has(key)) continue;
    appliedPairs.add(key);

    // Walk the application through the real stage order so its timeline is coherent:
    // Applied → Screening → Interview → Offer, or Rejected after any earlier stage.
    const finalStatuses = [
      "Interview",
      "Screening",
      "Offer",
      "Applied",
      "Rejected",
    ] as const;
    const finalStatus =
      finalStatuses[(studentIndex + round) % finalStatuses.length]!;
    const path: Array<
      "Applied" | "Screening" | "Interview" | "Offer" | "Rejected"
    > = ["Applied"];
    if (finalStatus === "Rejected") {
      const reachedBeforeRejection = randInt(0, 2); // rejected after Applied / Screening / Interview
      path.push(
        ...(["Screening", "Interview"] as const).slice(
          0,
          reachedBeforeRejection,
        ),
        "Rejected",
      );
    } else {
      const order = ["Screening", "Interview", "Offer"] as const;
      path.push(
        ...order.slice(
          0,
          order.indexOf(finalStatus as (typeof order)[number]) + 1,
        ),
      );
    }
    // Start far enough back that every later step (≤ 5 days each) is still in the past.
    let when = pastDate(randInt(path.length * 5 + 1, 45));
    const timeline = path.map((status, idx) => {
      if (idx > 0) when = new Date(when.getTime() + randInt(1, 5) * 86_400_000);
      return {
        status,
        changedAt: when,
        note: null,
        actor: idx === 0 ? ("student" as const) : ("recruiter" as const),
      };
    });

    applicationDocs.push({
      studentId: student._id,
      jobId: job._id,
      status: finalStatus,
      ...(finalStatus === "Interview" || finalStatus === "Offer"
        ? {
            interviewDetails: {
              scheduledAt: futureDate(randInt(2, 14)),
              durationMinutes: 45,
              meetingType: "google_meet" as const,
              meetingUrl: `https://meet.google.com/demo-${i + 1}`,
              location: null,
              notesToCandidate:
                "Please join a few minutes early. We look forward to speaking with you.",
            },
          }
        : {}),
      matchScore: computeMatchScore(
        student.studentSkills ?? [],
        job.skills ?? [],
      ),
      timeline,
      createdAt: timeline[0]!.changedAt,
      updatedAt: timeline[timeline.length - 1]!.changedAt,
    });
  }
  const applications = await Application.insertMany(applicationDocs);
  console.log(`   ✅ Created ${applications.length} applications`);

  /* ────────────────────── 8. ENROLLMENTS (30) ────────────────────── */
  console.log("📖 Creating enrollments...");
  const enrollmentDocs = [];
  const enrolledPairs = new Set<string>();
  const publishedCourses = courses.filter((c) => c.isPublished);

  for (let i = 0; i < 30; i++) {
    const student = students[i % students.length]!;
    const course =
      publishedCourses[Math.floor(i / 3) % publishedCourses.length]!;
    const key = `${student._id}-${course._id}`;

    if (enrolledPairs.has(key)) continue;
    enrolledPairs.add(key);

    const isCompleted = Math.random() > 0.7;
    const isFree = course.pricing.amount === 0;
    const moduleProgress = course.modules.map(
      (
        mod: { _id?: mongoose.Types.ObjectId; order: number },
        _idx: number,
      ) => ({
        moduleId: mod._id ?? new mongoose.Types.ObjectId(),
        completed: isCompleted || Math.random() > 0.5,
        completedAt: Math.random() > 0.5 ? pastDate(randInt(1, 30)) : null,
        timeSpent: randInt(10, 120),
      }),
    );

    const completedModules = moduleProgress.filter(
      (m: { completed: boolean }) => m.completed,
    ).length;
    const progress =
      course.modules.length > 0
        ? Math.round((completedModules / course.modules.length) * 100)
        : 0;

    enrollmentDocs.push({
      studentId: student._id,
      courseId: course._id,
      mentorId: course.mentorId,
      progress,
      moduleProgress,
      lastAccessedAt: pastDate(randInt(0, 14)),
      status: isCompleted ? "completed" : "active",
      isCompleted,
      completedAt: isCompleted ? pastDate(randInt(1, 20)) : null,
      certificateIssued: isCompleted && Math.random() > 0.5,
      paymentStatus: isFree ? "free" : "paid",
      paymentAmount: isFree ? 0 : course.pricing.discountedAmount,
      enrolledAt: pastDate(randInt(10, 60)),
    });
  }
  const enrollments = await Enrollment.insertMany(enrollmentDocs);
  console.log(`   ✅ Created ${enrollments.length} enrollments`);

  // Course counters reflect the enrollments that actually exist.
  for (const course of courses) {
    const rows = enrollments.filter(
      (e) => e.courseId.toString() === course._id.toString(),
    );
    await Course.updateOne(
      { _id: course._id },
      {
        enrollmentCount: rows.length,
        completionCount: rows.filter((e) => e.status === "completed").length,
      },
    );
  }

  /* ────────────────────── 9. CONNECTIONS (friends + follows) ────────────────────── */
  console.log("🤝 Creating connections...");
  const connectionDocs = [];
  const connectionPairs = new Set<string>();

  // Friend connections between students (15 accepted, 5 pending)
  for (let i = 0; i < 20; i++) {
    const from = pick(students);
    const to = pick(students);
    if (from._id.equals(to._id)) continue;

    const key1 = `friend-${from._id}-${to._id}`;
    const key2 = `friend-${to._id}-${from._id}`;
    if (connectionPairs.has(key1) || connectionPairs.has(key2)) continue;
    connectionPairs.add(key1);
    connectionPairs.add(key2);

    connectionDocs.push({
      fromUser: from._id,
      toUser: to._id,
      type: "friend" as const,
      status: i < 15 ? ("accepted" as const) : ("pending" as const),
    });
  }

  // Follow connections: students → recruiters (25)
  for (let i = 0; i < 25; i++) {
    const from = pick(students);
    const to = pick(recruiters);
    const key = `follow-${from._id}-${to._id}`;
    if (connectionPairs.has(key)) continue;
    connectionPairs.add(key);

    connectionDocs.push({
      fromUser: from._id,
      toUser: to._id,
      type: "follow" as const,
      status: "accepted" as const,
    });
  }

  // Follow connections: students → mentors (20)
  for (let i = 0; i < 20; i++) {
    const from = pick(students);
    const to = pick(mentors);
    const key = `follow-${from._id}-${to._id}`;
    if (connectionPairs.has(key)) continue;
    connectionPairs.add(key);

    connectionDocs.push({
      fromUser: from._id,
      toUser: to._id,
      type: "follow" as const,
      status: "accepted" as const,
    });
  }

  const connections = await Connection.insertMany(connectionDocs);
  console.log(`   ✅ Created ${connections.length} connections`);

  /* ────────────────────── 10. NOTIFICATIONS (40) ────────────────────── */
  console.log("🔔 Creating notifications...");
  const notificationDocs = [];

  // Application notifications for students
  for (const app of applications.slice(0, 15)) {
    const statusMessages: Record<string, string> = {
      Applied: "Your application has been received",
      Screening: "Your application is being reviewed",
      Interview: "You have been shortlisted for an interview",
      Offer: "Congratulations! You received an offer",
      Rejected: "Your application was not selected this time",
    };

    notificationDocs.push({
      userId: app.studentId,
      title: "Application Update",
      message: statusMessages[app.status] ?? "Application status updated",
      type: "application_update" as const,
      priority:
        app.status === "Offer" ? ("high" as const) : ("medium" as const),
      read: Math.random() > 0.5,
      readAt: Math.random() > 0.5 ? pastDate(randInt(0, 5)) : null,
      link: "/student/applications",
      actionLabel: "View Application",
    });
  }

  // New applicant notifications for recruiters
  for (const app of applications.slice(0, 10)) {
    const job = jobs.find((j) => j._id.equals(app.jobId));
    if (!job?.recruiterId) continue;

    notificationDocs.push({
      userId: job.recruiterId,
      title: "New Applicant",
      message: `New application received for ${job.title}`,
      type: "new_applicant" as const,
      priority: "medium" as const,
      read: Math.random() > 0.6,
      readAt: Math.random() > 0.6 ? pastDate(randInt(0, 3)) : null,
      link: "/recruiter/applicants",
      actionLabel: "View Applicant",
    });
  }

  // Session notifications for students
  for (const session of sessions.slice(0, 8)) {
    const attendee = pick(students);
    notificationDocs.push({
      userId: attendee._id,
      title: "Session Reminder",
      message: `Upcoming session: ${session.topic}`,
      type: "session_reminder" as const,
      priority: "medium" as const,
      read: false,
      link: "/student/sessions",
      actionLabel: "Join Session",
    });
  }

  // Friend request notifications
  const pendingFriendConns = connectionDocs.filter(
    (c) => c.type === "friend" && c.status === "pending",
  );
  for (const conn of pendingFriendConns) {
    notificationDocs.push({
      userId: conn.toUser,
      title: "Friend Request",
      message: "You have a new friend request",
      type: "general" as const,
      priority: "medium" as const,
      read: false,
      senderId: conn.fromUser,
    });
  }

  const notifications = await Notification.insertMany(notificationDocs);
  console.log(`   ✅ Created ${notifications.length} notifications`);

  /* ────────────────────── 11. QUIZZES & ATTEMPTS ────────────────────── */
  console.log("🧠 Creating course quizzes and student attempts...");
  const quizTemplates = [
    {
      title: "Knowledge Check",
      description:
        "A short checkpoint covering the core ideas from this course.",
      passingScore: 60,
      questions: [
        {
          text: "Which practice makes a feature easier to maintain?",
          type: "mcq",
          options: [
            "Keep logic in one giant function",
            "Separate responsibilities into focused modules",
            "Duplicate the logic in each screen",
            "Avoid naming variables",
          ],
          correctIndex: 1,
          sampleAnswer: "",
          explanation: "Focused modules are easier to test and change.",
          points: 2,
        },
        {
          text: "What should a useful automated test verify?",
          type: "mcq",
          options: [
            "Only that the app starts",
            "A user-visible behavior or important rule",
            "The exact local file paths",
            "That no code comments exist",
          ],
          correctIndex: 1,
          sampleAnswer: "",
          explanation: "Tests should protect behavior that matters to users.",
          points: 2,
        },
        {
          text: "When is input validation most useful?",
          type: "mcq",
          options: [
            "At the application boundary",
            "Only after saving data",
            "Only in the browser",
            "Never for trusted users",
          ],
          correctIndex: 0,
          sampleAnswer: "",
          explanation: "Validate data as it enters the system.",
          points: 2,
        },
        {
          text: "Name one way to make a project easier for a teammate to run.",
          type: "short_answer",
          options: [],
          correctIndex: null,
          sampleAnswer:
            "Document setup steps and required environment variables.",
          explanation: "Good onboarding instructions reduce setup guesswork.",
          points: 4,
        },
      ],
    },
    {
      title: "Applied Skills Challenge",
      description:
        "Apply the course concepts to a realistic engineering scenario.",
      passingScore: 70,
      questions: [
        {
          text: "A request can fail because a service is temporarily unavailable. What should the UI do?",
          type: "mcq",
          options: [
            "Show a useful error and allow retry",
            "Display a blank page",
            "Silently discard the request",
            "Freeze the controls",
          ],
          correctIndex: 0,
          sampleAnswer: "",
          explanation: "Clear feedback and a retry path help users recover.",
          points: 3,
        },
        {
          text: "Why should data relationships be checked before deleting a record?",
          type: "mcq",
          options: [
            "To preserve valid references and related records",
            "To increase the number of queries",
            "To avoid using indexes",
            "It is never necessary",
          ],
          correctIndex: 0,
          sampleAnswer: "",
          explanation:
            "Related records should remain consistent when data changes.",
          points: 3,
        },
        {
          text: "Describe one tradeoff you would explain when choosing a simple solution over a more complex one.",
          type: "short_answer",
          options: [],
          correctIndex: null,
          sampleAnswer:
            "A simple solution is faster to understand and maintain, while a more complex one may provide flexibility at a higher cost.",
          explanation: "Strong answers state both the benefit and the cost.",
          points: 4,
        },
      ],
    },
  ] as const;

  const featuredCourses = courses
    .filter((course) => course.isPublished)
    .slice(0, 4);
  const quizDocs = featuredCourses.flatMap((course, index) =>
    quizTemplates.map((template, templateIndex) => ({
      courseId: course._id,
      mentorId: course.mentorId,
      title: `${course.title}: ${template.title}`,
      description: template.description,
      maxAttempts: 3,
      passingScore: template.passingScore,
      isPublished: true,
      publishedAt: pastDate(10 + index + templateIndex),
      questions: template.questions.map((question) => ({
        _id: new mongoose.Types.ObjectId(),
        ...question,
        options: [...question.options],
      })),
    })),
  );
  const quizzes = await CourseQuiz.insertMany(quizDocs);

  const quizAttemptDocs: Array<
    Omit<IQuizAttempt, "_id" | "createdAt" | "updatedAt">
  > = [];
  for (const quiz of quizzes) {
    const courseEnrollments = enrollments.filter(
      (enrollment) =>
        enrollment.courseId.toString() === quiz.courseId.toString(),
    );
    for (const [studentIndex, enrollment] of courseEnrollments.entries()) {
      const pendingReview =
        quiz.title.endsWith("Applied Skills Challenge") && studentIndex === 0;
      const submittedAt = pastDate(randInt(1, 12));
      const answers: IQuizAnswer[] = quiz.questions.map(
        (question, questionIndex) => {
          if (question.type === "short_answer") {
            return {
              questionId: question._id,
              selectedIndex: null,
              text: "I would validate the input, handle failure clearly, and add a focused test.",
              awardedPoints: pendingReview ? null : question.points,
              maxPoints: question.points,
            };
          }
          const selectedIndex =
            studentIndex === 0 || questionIndex % 2 === 0
              ? (question.correctIndex ?? 0)
              : ((question.correctIndex ?? 0) + 1) % question.options.length;
          return {
            questionId: question._id,
            selectedIndex,
            text: "",
            awardedPoints:
              selectedIndex === question.correctIndex ? question.points : 0,
            maxPoints: question.points,
          };
        },
      );
      const score = answers.reduce(
        (sum, answer) => sum + (answer.awardedPoints ?? 0),
        0,
      );
      const maxScore = answers.reduce(
        (sum, answer) => sum + answer.maxPoints,
        0,
      );
      const percentage =
        maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
      const status = pendingReview ? "pending_review" : "graded";

      quizAttemptDocs.push({
        quizId: quiz._id,
        courseId: quiz.courseId,
        mentorId: quiz.mentorId,
        studentId: enrollment.studentId,
        attemptNumber: 1,
        answers,
        score,
        maxScore,
        percentage,
        passed: status === "graded" && percentage >= quiz.passingScore,
        status,
        feedback: pendingReview
          ? "A short answer is waiting for mentor review."
          : percentage >= quiz.passingScore
            ? "Good work. Keep applying these ideas in your projects."
            : "Review the course material and try again.",
        submittedAt,
        gradedAt: status === "graded" ? submittedAt : null,
      });
    }
  }
  const quizAttempts = await QuizAttempt.insertMany(quizAttemptDocs);
  console.log(
    `   ✅ Created ${quizzes.length} published quizzes and ${quizAttempts.length} attempts`,
  );

  /* ────────────────────── 12. SESSION ATTENDANCE ────────────────────── */
  console.log("📋 Creating session attendance records...");
  const attendanceDocs = sessions
    .filter((session) => session.status === "completed")
    .flatMap((session) =>
      session.attendees.map((studentId) => ({
        sessionId: session._id,
        mentorId: session.mentorId,
        studentId,
        attended: Math.random() > 0.18,
        markedAt: session.completedAt ?? pastDate(1),
      })),
    );
  const attendance = await SessionAttendance.insertMany(attendanceDocs);
  console.log(`   ✅ Created ${attendance.length} attendance records`);

  /* ────────────────────── 13. ASSESSMENTS & PROFILE VIEWS ────────────────────── */
  console.log("📈 Creating assessment history and profile views...");
  const reactTopic = ASSESSMENT_TOPICS.find((topic) => topic.key === "react")!;
  const reactQuestions = QUESTIONS_BY_TOPIC.get(reactTopic.key)!.slice(0, 10);
  const assessmentStartedAt = pastDate(4);
  const passedAssessment = await AssessmentResult.create({
    studentId: students[0]!._id,
    topic: reactTopic.key,
    topicLabel: reactTopic.label,
    questionIds: reactQuestions.map((question) => question.id),
    answers: reactQuestions.map((question, index) =>
      index === 9
        ? (question.correct + 1) % question.options.length
        : question.correct,
    ),
    status: "submitted",
    correctCount: 9,
    totalQuestions: reactQuestions.length,
    score: 90,
    passed: true,
    startedAt: assessmentStartedAt,
    expiresAt: new Date(assessmentStartedAt.getTime() + 15 * 60_000),
    submittedAt: new Date(assessmentStartedAt.getTime() + 8 * 60_000),
    timeSpentSeconds: 8 * 60,
  });
  await User.updateOne(
    { _id: students[0]!._id },
    {
      $set: {
        verifiedSkills: [
          {
            skill: "React",
            score: 90,
            verifiedAt: passedAssessment.submittedAt!,
            resultId: passedAssessment._id,
          },
        ],
      },
    },
  );

  const javascriptTopic = ASSESSMENT_TOPICS.find(
    (topic) => topic.key === "javascript",
  )!;
  const javascriptQuestions = QUESTIONS_BY_TOPIC.get(
    javascriptTopic.key,
  )!.slice(0, 10);
  await AssessmentResult.create({
    studentId: students[1]!._id,
    topic: javascriptTopic.key,
    topicLabel: javascriptTopic.label,
    questionIds: javascriptQuestions.map((question) => question.id),
    answers: javascriptQuestions.map((question, index) =>
      index < 6
        ? question.correct
        : (question.correct + 1) % question.options.length,
    ),
    status: "submitted",
    correctCount: 6,
    totalQuestions: javascriptQuestions.length,
    score: 60,
    passed: false,
    startedAt: pastDate(2),
    expiresAt: new Date(Date.now() - 90 * 60_000),
    submittedAt: pastDate(2),
    timeSpentSeconds: 11 * 60,
  });
  const assessmentRequests = await AssessmentRequest.insertMany([
    {
      key: "rust",
      label: "Rust",
      requestedBy: students.slice(0, 5).map((student) => student._id),
      requestCount: 5,
    },
  ]);

  const profileViewDocs = students.flatMap((student, index) =>
    recruiters.slice(0, 3).map((_, viewerIndex) => ({
      studentId: student._id,
      viewerId: recruiters[(index + viewerIndex) % recruiters.length]!._id,
      viewerRole: "recruiter" as const,
      day: dateStr(pastDate(viewerIndex)),
      createdAt: pastDate(viewerIndex),
    })),
  );
  const profileViews = await ProfileView.insertMany(profileViewDocs);
  await User.updateMany({ role: "student" }, { $set: { profileViews: 3 } });
  console.log(
    `   ✅ Created 2 assessment results, ${assessmentRequests.length} skill request, and ${profileViews.length} profile views`,
  );

  /* ────────────────────── 14. RECRUITER AUDIT TRAIL ────────────────────── */
  console.log("🗂️  Creating recruiter activity history...");
  const recruiterAuditDocs = applications.flatMap((application) => {
    const job = jobs.find((row) => row._id.equals(application.jobId));
    if (!job?.recruiterId) return [];
    return application.timeline.slice(1).map((entry, index) => ({
      recruiterId: job.recruiterId!,
      applicationId: application._id,
      studentId: application.studentId,
      jobId: application.jobId,
      action:
        entry.status === "Interview"
          ? ("interview_scheduled" as const)
          : ("status_change" as const),
      previousStatus: application.timeline[index]!.status,
      newStatus: entry.status,
      notes:
        entry.status === "Interview"
          ? "Candidate moved to the interview stage."
          : null,
      ipAddress: null,
      bulk: false,
      createdAt: entry.changedAt,
    }));
  });
  const recruiterAudits = await RecruiterAudit.insertMany(recruiterAuditDocs);
  console.log(`   ✅ Created ${recruiterAudits.length} recruiter audit events`);

  /* ────────────────────── 15. SAVED JOBS & MOCK INTERVIEW SESSIONS ────────────────────── */
  console.log("🔖 Creating saved jobs and mock interview sessions...");
  const sourceEnumValues =
    (SavedJob.schema.path("source") as { enumValues?: string[] } | undefined)
      ?.enumValues ?? [];
  const validSource =
    sourceEnumValues.find((v) => v !== "external") ??
    sourceEnumValues[0] ??
    "portal";

  const savedJobDocs = students.slice(0, 8).flatMap((student, idx) =>
    pickN(activeJobs, 2).map((job) => ({
      studentId: student._id,
      jobId: job._id,
      source: validSource,
      jobKey: `${validSource}:${job._id.toString()}`,
      title: job.title,
      company: job.company,
      location: job.location,
      stipend: job.stipend,
      createdAt: pastDate(idx + 1),
    })),
  );
  const savedJobs = await SavedJob.insertMany(savedJobDocs);

  const demoJob = activeJobs[0]!;
  const interviewSessions = await InterviewSession.insertMany([
    {
      sessionId: "intv_demo_seed_001",
      studentId: students[0]!._id,
      jobId: demoJob._id,
      jobTitle: demoJob.title,
      jobContext: `${demoJob.title} at ${demoJob.company} — Required skills: ${(demoJob.skills ?? []).join(", ")}`,
      requiredSkills: demoJob.skills,
      status: "completed",
      currentRound: 3,
      totalRounds: 3,
      overallScore: 8.3,
      rounds: [
        {
          roundNumber: 1,
          question: `Walk me through a project where you used ${demoJob.skills[0] ?? "React"} and explain one key architectural decision.`,
          expectedTopics: [
            "Component architecture",
            "State management",
            "Performance",
          ],
          studentAnswer:
            "I built a real-time dashboard using modular hooks, memoized expensive selectors, and separated API state from UI state.",
          evaluation: {
            score: 8,
            feedback:
              "Clear explanation of state separation and rendering optimization.",
            strongPoints: [
              "Clear separation of concerns",
              "Practical performance awareness",
            ],
            improvementAreas: ["Mention error boundaries and fallback states"],
            suggestedAnswerOutline:
              "1. Context & architecture 2. State flow 3. Trade-offs & edge cases",
          },
        },
        {
          roundNumber: 2,
          question:
            "How do you prevent race conditions when concurrent requests update the same resource?",
          expectedTopics: [
            "Atomic operations",
            "Database locking",
            "Idempotency",
          ],
          studentAnswer:
            "I use database-level atomic updates or pessimistic row locking along with idempotency keys on mutating endpoints.",
          evaluation: {
            score: 9,
            feedback:
              "Strong grasp of concurrency primitives and idempotent API design.",
            strongPoints: [
              "Mentioned atomic DB updates",
              "Included idempotency keys",
            ],
            improvementAreas: ["Discuss retry backoff for contended locks"],
            suggestedAnswerOutline:
              "1. Failure mode 2. Locking/atomic strategy 3. Client retry handling",
          },
        },
        {
          roundNumber: 3,
          question:
            "Tell me about a production bug you diagnosed and what safeguards you added afterward.",
          expectedTopics: [
            "Root cause analysis",
            "Observability",
            "Automated regression tests",
          ],
          studentAnswer:
            "A WebSocket reconnect loop spiked memory; I traced it via heap snapshots, added exponential backoff, and wrote an integration test.",
          evaluation: {
            score: 8,
            feedback:
              "Well-structured debugging story with concrete preventive follow-through.",
            strongPoints: [
              "Used profiling tools",
              "Added regression test coverage",
            ],
            improvementAreas: ["Quantify the before/after memory reduction"],
            suggestedAnswerOutline:
              "1. Symptom & impact 2. Root cause isolation 3. Fix & guardrail",
          },
        },
      ],
      completedAt: pastDate(1),
    },
  ]);
  console.log(
    `   ✅ Created ${savedJobs.length} saved jobs and ${interviewSessions.length} mock interview session`,
  );
  /* ────────────────────── SUMMARY ────────────────────── */
  console.log("\n" + "═".repeat(50));
  console.log("🎉 Seed completed successfully!\n");
  console.log("📊 Summary:");
  console.log(`   👨‍🎓 Students:      ${students.length}`);
  console.log(`   🏢 Recruiters:    ${recruiters.length}`);
  console.log(`   👩‍🏫 Mentors:       ${mentors.length}`);
  console.log(`   💼 Jobs:          ${jobs.length}`);
  console.log(`   📚 Courses:       ${courses.length}`);
  console.log(`   📹 Sessions:      ${sessions.length}`);
  console.log(`   📝 Applications:  ${applications.length}`);
  console.log(`   📖 Enrollments:   ${enrollments.length}`);
  console.log(`   🤝 Connections:   ${connections.length}`);
  console.log(`   🔔 Notifications: ${notifications.length}`);
  console.log(`   🧠 Quizzes:       ${quizzes.length}`);
  console.log(`   ✍️  Quiz attempts: ${quizAttempts.length}`);
  console.log(`   📋 Attendance:    ${attendance.length}`);
  console.log(`   🧪 Assessments:   2`);
  console.log(`   👀 Profile views: ${profileViews.length}`);
  console.log(`   🗂️  Audit events:  ${recruiterAudits.length}`);
  console.log("");
  console.log("🔑 Demo login credentials (all users share this password):");
  console.log("   Password: Password@123");
  console.log("");
  console.log("   Student:   student1@example.com");
  console.log("   Recruiter: recruiter1@example.com");
  console.log("   Mentor:    mentor1@example.com");
  console.log(
    "   More accounts: student2–20, recruiter2–10, mentor2–8 @example.com",
  );
  console.log("═".repeat(50) + "\n");

  await mongoose.disconnect();
  console.log("✅ Disconnected from MongoDB\n");
}

/* ────────────────────── RUN ────────────────────── */
seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
