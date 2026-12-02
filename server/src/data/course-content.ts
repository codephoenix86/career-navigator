/**
 * Lesson plans for the seeded catalog courses. Each lesson points to the
 * official documentation page for that topic (contentType "link"), and every
 * course ends with a written project brief (contentType "notes", rendered from
 * the description). Keyed by course title.
 */
export interface SeedLesson {
  title: string;
  description: string;
  contentType: "link" | "notes";
  contentUrl: string | null;
  duration: string;
}

const link = (title: string, contentUrl: string, duration: string, description: string): SeedLesson => ({
  title,
  description,
  contentType: "link",
  contentUrl,
  duration,
});

const project = (title: string, description: string, duration = "3 hours"): SeedLesson => ({
  title,
  description,
  contentType: "notes",
  contentUrl: null,
  duration,
});

export const COURSE_LESSONS: Record<string, SeedLesson[]> = {
  "Complete React.js Masterclass 2025": [
    link("Describing the UI", "https://react.dev/learn/describing-the-ui", "45 min", "Components, JSX, props and rendering lists — the building blocks of every React app."),
    link("Adding interactivity", "https://react.dev/learn/adding-interactivity", "50 min", "Event handlers, state, and how React re-renders when state changes."),
    link("Managing state", "https://react.dev/learn/managing-state", "60 min", "Structuring state, lifting it up, and sharing it with reducers and context."),
    link("Escape hatches", "https://react.dev/learn/escape-hatches", "55 min", "Refs, effects and when you actually need them — plus common effect pitfalls."),
    link("Hooks reference", "https://react.dev/reference/react/hooks", "30 min", "A tour of the built-in hooks: useState, useEffect, useMemo, useCallback, useRef and more."),
    project("Project: task board", "Build a task board with columns (To do, Doing, Done). Requirements:\n• Add, edit and delete tasks\n• Move tasks between columns\n• Persist tasks in localStorage\n• Filter tasks by keyword\nStretch: drag and drop between columns."),
  ],
  "Node.js Backend Development from Scratch": [
    link("Introduction to Node.js", "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs", "30 min", "What Node.js is, the event loop, and why non-blocking I/O matters."),
    link("Hello world with Express", "https://expressjs.com/en/starter/hello-world.html", "20 min", "Create your first Express server and respond to a request."),
    link("Routing", "https://expressjs.com/en/guide/routing.html", "40 min", "Route methods, paths, parameters and router modules."),
    link("Writing middleware", "https://expressjs.com/en/guide/writing-middleware.html", "40 min", "How middleware works, the request/response cycle and next()."),
    link("Error handling", "https://expressjs.com/en/guide/error-handling.html", "30 min", "Catching sync and async errors and writing error-handling middleware."),
    project("Project: notes REST API", "Build a REST API for personal notes. Requirements:\n• CRUD endpoints under /api/notes\n• Validate request bodies and return 400 on bad input\n• Store notes in MongoDB\n• Return proper status codes (201, 404, 500)\nStretch: add JWT authentication so users only see their own notes."),
  ],
  "Data Structures & Algorithms in JavaScript": [
    link("Big O notation", "https://en.wikipedia.org/wiki/Big_O_notation", "40 min", "How to describe the time and space cost of an algorithm as input grows."),
    link("Arrays in JavaScript", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array", "35 min", "Array methods and their complexity — the most-used data structure in interviews."),
    link("Hash maps with Map", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map", "30 min", "Constant-time lookups with Map, and when to prefer it over plain objects."),
    link("Binary search", "https://en.wikipedia.org/wiki/Binary_search_algorithm", "35 min", "Halving the search space: the classic O(log n) technique and its variants."),
    link("Sorting algorithms", "https://en.wikipedia.org/wiki/Sorting_algorithm", "45 min", "Merge sort, quick sort and how comparison sorts trade time and space."),
    project("Practice set: 10 classic problems", "Solve these in JavaScript and note the time complexity of each:\n• Two Sum\n• Valid Parentheses\n• Merge Two Sorted Lists\n• Best Time to Buy and Sell Stock\n• Valid Anagram\n• Binary Search\n• Maximum Subarray\n• Climbing Stairs\n• Reverse Linked List\n• Group Anagrams"),
  ],
  "Machine Learning with Python - Beginner to Advanced": [
    link("NumPy for beginners", "https://numpy.org/doc/stable/user/absolute_beginners.html", "45 min", "Arrays, shapes, broadcasting and vectorised operations."),
    link("10 minutes to pandas", "https://pandas.pydata.org/docs/user_guide/10min.html", "40 min", "Loading, filtering, grouping and cleaning tabular data."),
    link("Getting started with scikit-learn", "https://scikit-learn.org/stable/getting_started.html", "35 min", "Estimators, fitting, predicting and the train/test workflow."),
    link("Supervised learning", "https://scikit-learn.org/stable/supervised_learning.html", "60 min", "Linear models, trees, ensembles and support vector machines."),
    link("Model evaluation", "https://scikit-learn.org/stable/modules/model_evaluation.html", "40 min", "Accuracy, precision, recall, ROC curves and cross-validation."),
    project("Project: house price predictor", "Using a public housing dataset:\n• Explore and clean the data with pandas\n• Engineer at least two new features\n• Train a linear model and a tree-based model\n• Compare them with cross-validated RMSE\n• Write a short report of what worked and why"),
  ],
  "System Design for Interviews": [
    link("Load balancing", "https://en.wikipedia.org/wiki/Load_balancing_(computing)", "35 min", "Spreading traffic across servers: algorithms, health checks and sticky sessions."),
    link("Caching", "https://en.wikipedia.org/wiki/Cache_(computing)", "35 min", "Cache placement, eviction policies and cache invalidation."),
    link("Database indexes", "https://en.wikipedia.org/wiki/Database_index", "30 min", "How indexes speed up reads and what they cost on writes."),
    link("The CAP theorem", "https://en.wikipedia.org/wiki/CAP_theorem", "30 min", "Consistency, availability and partition tolerance trade-offs in distributed systems."),
    link("Sharding", "https://en.wikipedia.org/wiki/Shard_(database_architecture)", "30 min", "Splitting data across machines and choosing a shard key."),
    project("Design exercise: URL shortener", "Write a one-page design for a URL shortener handling 100M redirects/day:\n• API and data model\n• Short-code generation strategy\n• Caching and database choice\n• How you'd scale reads vs writes\n• Analytics (click counts) without slowing redirects"),
  ],
  "Full Stack MERN Project: Build an E-commerce App": [
    link("MongoDB CRUD operations", "https://www.mongodb.com/docs/manual/crud/", "40 min", "Insert, find, update and delete documents."),
    link("Mongoose schemas and models", "https://mongoosejs.com/docs/guide.html", "35 min", "Defining schemas, validation and models in Node.js."),
    link("Express routing", "https://expressjs.com/en/guide/routing.html", "30 min", "Organising your API with routers."),
    link("React: Thinking in React", "https://react.dev/learn/thinking-in-react", "40 min", "Breaking a UI into components and deciding where state lives."),
    project("Build: product catalogue + cart", "Build the core of an e-commerce app:\n• Products API with search and pagination\n• React product list, product page and cart\n• Cart persisted per user\n• Checkout summary with totals\nStretch: admin page to add and edit products.", "6 hours"),
  ],
  "Docker & Kubernetes: DevOps Essentials": [
    link("Docker: get started", "https://docs.docker.com/get-started/", "45 min", "Images, containers and writing your first Dockerfile."),
    link("Docker Compose", "https://docs.docker.com/compose/", "35 min", "Running multi-container apps with a single file."),
    link("Kubernetes overview", "https://kubernetes.io/docs/concepts/overview/", "35 min", "What Kubernetes does and its core components."),
    link("Kubernetes basics tutorial", "https://kubernetes.io/docs/tutorials/kubernetes-basics/", "60 min", "Deploy, expose, scale and update an app on a cluster."),
    project("Project: containerise a full-stack app", "Take any Node + database app and:\n• Write a production Dockerfile (multi-stage, non-root user)\n• Add a docker-compose.yml with the app and database\n• Use environment variables for all secrets\n• Add a health check endpoint and wire it into Compose"),
  ],
  "AWS Cloud Practitioner Crash Course": [
    link("What is cloud computing?", "https://aws.amazon.com/what-is-cloud-computing/", "25 min", "Cloud models, benefits and the shared responsibility idea."),
    link("Amazon S3", "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html", "35 min", "Buckets, objects, storage classes and access control."),
    link("Amazon EC2", "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/concepts.html", "40 min", "Instances, AMIs, instance types and security groups."),
    link("IAM", "https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html", "35 min", "Users, roles, policies and least-privilege access."),
    project("Hands-on: host a static site", "Deploy a static website on AWS:\n• Create an S3 bucket and upload the site\n• Configure static website hosting\n• Restrict access with a bucket policy\n• Note the monthly cost estimate for 10k visitors"),
  ],
  "TypeScript Complete Guide": [
    link("The basics", "https://www.typescriptlang.org/docs/handbook/2/basic-types.html", "30 min", "Static type checking and how the compiler catches errors early."),
    link("Everyday types", "https://www.typescriptlang.org/docs/handbook/2/everyday-types.html", "40 min", "Primitives, arrays, functions, objects, unions and type aliases."),
    link("Narrowing", "https://www.typescriptlang.org/docs/handbook/2/narrowing.html", "40 min", "typeof, truthiness, in, instanceof and discriminated unions."),
    link("Generics", "https://www.typescriptlang.org/docs/handbook/2/generics.html", "40 min", "Writing reusable, type-safe functions and types."),
    link("Utility types", "https://www.typescriptlang.org/docs/handbook/utility-types.html", "30 min", "Partial, Pick, Omit, Record and friends."),
    project("Project: type a real API client", "Write a typed client for a public JSON API:\n• Model the responses with interfaces\n• Validate responses at runtime before trusting them\n• Use generics for a reusable fetch helper\n• Enable strict mode with zero errors"),
  ],
  "MongoDB Masterclass: Schema Design & Optimization": [
    link("Data modeling introduction", "https://www.mongodb.com/docs/manual/data-modeling/", "40 min", "Embedding vs referencing and designing for your queries."),
    link("Indexes", "https://www.mongodb.com/docs/manual/indexes/", "40 min", "Single-field, compound and multikey indexes."),
    link("Aggregation", "https://www.mongodb.com/docs/manual/aggregation/", "50 min", "Pipelines with $match, $group, $lookup and $project."),
    link("Mongoose guide", "https://mongoosejs.com/docs/guide.html", "30 min", "Schemas, validation and middleware in Node.js."),
    project("Project: design a blog schema", "Design and implement the schema for a blog with users, posts, comments and tags:\n• Decide what to embed vs reference, and justify it\n• Add indexes for the three most common queries\n• Write an aggregation for 'top 5 tags this month'\n• Check your queries use indexes with explain()"),
  ],
  "Python for Data Science": [
    link("The Python tutorial", "https://docs.python.org/3/tutorial/", "60 min", "Core syntax, data structures and modules."),
    link("NumPy for beginners", "https://numpy.org/doc/stable/user/absolute_beginners.html", "45 min", "Fast numerical arrays and vectorised maths."),
    link("10 minutes to pandas", "https://pandas.pydata.org/docs/user_guide/10min.html", "40 min", "DataFrames for loading, cleaning and summarising data."),
    link("Matplotlib pyplot tutorial", "https://matplotlib.org/stable/tutorials/pyplot.html", "35 min", "Plotting lines, bars and scatter charts."),
    project("Project: analyse a dataset", "Pick a public dataset and produce a short analysis notebook:\n• Clean missing and inconsistent values\n• Answer three questions with grouped summaries\n• Include at least three clear, labelled charts\n• End with your key findings in plain language"),
  ],
  "Advanced CSS & Tailwind CSS": [
    link("Flexbox", "https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout/Flexbox", "40 min", "One-dimensional layout: alignment, wrapping and growth."),
    link("CSS Grid", "https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout/Grids", "40 min", "Two-dimensional layouts with tracks, areas and auto-placement."),
    link("Responsive design", "https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout/Responsive_Design", "35 min", "Media queries, fluid layouts and mobile-first CSS."),
    link("Tailwind: utility-first fundamentals", "https://tailwindcss.com/docs/utility-first", "30 min", "Building designs from small utility classes."),
    project("Project: responsive landing page", "Recreate a landing page of your choice with Tailwind:\n• Mobile-first, works from 320px to 1440px\n• Uses both flex and grid layouts\n• Accessible: proper headings, alt text, focus states\n• Lighthouse accessibility score of 90+"),
  ],
};
