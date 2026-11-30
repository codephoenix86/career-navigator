import re

# Maps lowercase aliases -> canonical skill name
SKILL_ALIASES: dict[str, str] = {
    # Languages
    "python": "Python",
    "python3": "Python",
    "javascript": "JavaScript",
    "js": "JavaScript",
    "es6": "JavaScript",
    "typescript": "TypeScript",
    "ts": "TypeScript",
    "java": "Java",
    "c++": "C++",
    "cpp": "C++",
    "c#": "C#",
    "csharp": "C#",
    "c": "C",
    "go": "Go",
    "golang": "Go",
    "rust": "Rust",
    "sql": "SQL",
    "html": "HTML",
    "html5": "HTML",
    "css": "CSS",
    "css3": "CSS",
    "bash": "Bash",
    "shell": "Bash",
    # Frontend
    "react": "React",
    "react.js": "React",
    "reactjs": "React",
    "next": "Next.js",
    "next.js": "Next.js",
    "nextjs": "Next.js",
    "vue": "Vue.js",
    "vue.js": "Vue.js",
    "vuejs": "Vue.js",
    "angular": "Angular",
    "tailwind": "Tailwind CSS",
    "tailwindcss": "Tailwind CSS",
    "tailwind css": "Tailwind CSS",
    "redux": "Redux",
    "vite": "Vite",
    # Backend & APIs
    "node": "Node.js",
    "node.js": "Node.js",
    "nodejs": "Node.js",
    "express": "Express.js",
    "express.js": "Express.js",
    "expressjs": "Express.js",
    "fastapi": "FastAPI",
    "django": "Django",
    "flask": "Flask",
    "spring": "Spring Boot",
    "spring boot": "Spring Boot",
    "graphql": "GraphQL",
    "rest": "REST API",
    "rest api": "REST API",
    "restful": "REST API",
    "socket.io": "Socket.IO",
    "socketio": "Socket.IO",
    "websockets": "WebSockets",
    # Databases & Caching
    "mongodb": "MongoDB",
    "mongo": "MongoDB",
    "mongoose": "Mongoose",
    "postgresql": "PostgreSQL",
    "postgres": "PostgreSQL",
    "mysql": "MySQL",
    "sqlite": "SQLite",
    "redis": "Redis",
    "firebase": "Firebase",
    "supabase": "Supabase",
    "prisma": "Prisma",
    # AI / ML & Data
    "machine learning": "Machine Learning",
    "ml": "Machine Learning",
    "deep learning": "Deep Learning",
    "dl": "Deep Learning",
    "nlp": "NLP",
    "natural language processing": "NLP",
    "langchain": "LangChain",
    "llm": "LLMs",
    "llms": "LLMs",
    "rag": "RAG",
    "pytorch": "PyTorch",
    "tensorflow": "TensorFlow",
    "scikit-learn": "Scikit-learn",
    "sklearn": "Scikit-learn",
    "pandas": "Pandas",
    "numpy": "NumPy",
    "opencv": "OpenCV",
    "chromadb": "ChromaDB",
    "pinecone": "Pinecone",
    # DevOps & Cloud
    "docker": "Docker",
    "kubernetes": "Kubernetes",
    "k8s": "Kubernetes",
    "aws": "AWS",
    "amazon web services": "AWS",
    "gcp": "Google Cloud",
    "google cloud": "Google Cloud",
    "azure": "Azure",
    "git": "Git",
    "github": "GitHub",
    "github actions": "GitHub Actions",
    "ci/cd": "CI/CD",
    "linux": "Linux",
    "nginx": "Nginx",
    # CS Fundamentals
    "data structures": "Data Structures",
    "dsa": "Data Structures & Algorithms",
    "algorithms": "Algorithms",
    "oop": "Object-Oriented Programming",
    "object oriented programming": "Object-Oriented Programming",
    "dbms": "DBMS",
    "operating systems": "Operating Systems",
    "os": "Operating Systems",
    "computer networks": "Computer Networks",
    "system design": "System Design",
}

CANONICAL_SKILLS: set[str] = set(SKILL_ALIASES.values())


def normalize_skill_name(raw_skill: str) -> str:
    """Map known skill variants/aliases to their canonical display name."""
    cleaned = raw_skill.strip()
    if not cleaned:
        return ""
    lookup = re.sub(r"\s+", " ", cleaned.lower())
    return SKILL_ALIASES.get(lookup, cleaned)


def extract_profile_links(text: str) -> dict[str, str]:
    """Deterministically extract GitHub, LinkedIn, LeetCode, and Codeforces URLs."""
    patterns = {
        "github": r"https?://(?:www\.)?github\.com/[A-Za-z0-9_-]+/?",
        "linkedin": r"https?://(?:www\.)?linkedin\.com/in/[A-Za-z0-9_-]+/?",
        "leetcode": r"https?://(?:www\.)?leetcode\.com/(?:u/)?[A-Za-z0-9_-]+/?",
        "codeforces": r"https?://(?:www\.)?codeforces\.com/profile/[A-Za-z0-9_-]+/?",
    }
    found: dict[str, str] = {}
    for platform, pattern in patterns.items():
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if match:
            found[platform] = match.group(0).rstrip("/")
    return found
