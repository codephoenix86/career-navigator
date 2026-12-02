/**
 * Skill assessment question bank (STU-13).
 *
 * Every topic has at least 15 single-topic questions so a test only ever asks
 * about the skill it can verify. Correct answers never leave the server until
 * an attempt is submitted.
 */

export type AssessmentQuestionType = "concept" | "code" | "debug" | "scenario";

export interface AssessmentTopic {
  key: string;
  label: string;
  /** Skills added to the profile as verified when the student passes. */
  verifies: string[];
  description: string;
}

export interface AssessmentQuestion {
  id: number;
  topic: string;
  type: AssessmentQuestionType;
  question: string;
  options: string[];
  correct: number;
  explanation: string;
}

export const ASSESSMENT_TOPICS: AssessmentTopic[] = [
  { key: "react", label: "React", verifies: ["React"], description: "Hooks, state, rendering and component patterns." },
  { key: "javascript", label: "JavaScript", verifies: ["JavaScript"], description: "Core language, async code, scope and data handling." },
  { key: "typescript", label: "TypeScript", verifies: ["TypeScript"], description: "Types, generics, narrowing and utility types." },
  { key: "node", label: "Node.js", verifies: ["Node.js"], description: "Express, middleware, async I/O and API design." },
  { key: "python", label: "Python", verifies: ["Python"], description: "Data structures, functions, errors and idioms." },
  { key: "sql", label: "SQL", verifies: ["SQL"], description: "Joins, aggregation, filtering and schema design." },
  { key: "html-css", label: "HTML & CSS", verifies: ["HTML", "CSS"], description: "Semantic markup, layout, responsiveness and accessibility." },
];

const q = (
  id: number,
  topic: string,
  type: AssessmentQuestionType,
  question: string,
  options: string[],
  correct: number,
  explanation: string,
): AssessmentQuestion => ({ id, topic, type, question, options, correct, explanation });

export const ASSESSMENT_QUESTIONS: AssessmentQuestion[] = [
  // ── React ──────────────────────────────────────────
  q(101, "react", "concept", "Which hook is best to memoize an expensive computed value in React?", ["useRef", "useMemo", "useEffect", "useLayoutEffect"], 1, "useMemo caches a computed value and recomputes it only when its dependencies change."),
  q(102, "react", "concept", "What is the key reason to use React keys in a list?", ["To style elements", "To preserve identity across renders", "To make API calls faster", "To reduce bundle size"], 1, "Keys let React match list items between renders so state and DOM stay with the right item."),
  q(103, "react", "debug", "In React, which issue is most likely when using array index as key for re-orderable lists?", ["Hydration mismatch", "Incorrect state mapping", "Type errors", "Event bubbling errors"], 1, "When items move, index keys point to different items, so component state attaches to the wrong row."),
  q(104, "react", "scenario", "A React page re-renders too often because a callback prop changes every render. What should you use?", ["useCallback", "useMemo", "useId", "useImperativeHandle"], 0, "useCallback keeps the same function reference between renders unless its dependencies change."),
  q(105, "react", "code", "Which statement is true about useEffect dependencies?", ["Dependencies can be omitted always", "Effect runs only on unmount", "Effect reruns when dependency values change", "Dependencies must include setState functions"], 2, "React reruns the effect after a render in which any dependency changed."),
  q(106, "react", "concept", "How does React decide which parts of the page to update?", ["It reloads the whole page", "It reconciles a new virtual DOM tree against the previous one", "It compares HTML strings", "It re-runs every CSS selector"], 1, "Reconciliation diffs the new element tree with the old one and applies only the changes."),
  q(107, "react", "code", "Which correctly updates state based on its previous value?", ["setCount(count++)", "setCount(prev => prev + 1)", "count = count + 1", "this.state.count++"], 1, "The updater form receives the latest state, which avoids stale values when updates are batched."),
  q(108, "react", "concept", "What are props in React?", ["Mutable component-local state", "Read-only inputs passed from a parent component", "Global variables", "CSS classes"], 1, "Props flow down from parent to child and should not be modified by the child."),
  q(109, "react", "debug", "A useEffect that fetches data runs in an infinite loop. What is the most likely cause?", ["A missing key prop", "It sets state that is in its own dependency array, or it has no dependency array", "Using async/await", "Using fetch instead of axios"], 1, "Setting state re-renders; if that state (or no array) retriggers the effect, it loops forever."),
  q(110, "react", "concept", "What does useRef return?", ["A state value that triggers re-renders", "A mutable object whose .current persists across renders without re-rendering", "A memoized callback", "A context value"], 1, "Changing ref.current does not cause a re-render, and the same object is kept for the component's life."),
  q(111, "react", "code", "How do you render <Spinner /> only when `loading` is true?", ["{loading && <Spinner />}", "{if (loading) <Spinner />}", "<Spinner if={loading} />", "{loading ? <Spinner />}"], 0, "JSX accepts expressions, and `condition && element` renders the element only when the condition is truthy."),
  q(112, "react", "scenario", "Many deeply nested components need the current theme. What is the best built-in solution?", ["Pass it as a prop through every level", "React Context", "Read localStorage in each component", "A CSS variable only"], 1, "Context provides a value to any descendant without threading it through intermediate props."),
  q(113, "react", "debug", "A text input becomes read-only after adding `value={name}`. What is missing?", ["A key prop", "An onChange handler that updates name", "useMemo", "A ref"], 1, "A controlled input needs onChange to update the state it displays; otherwise React keeps it fixed."),
  q(114, "react", "concept", "What is a controlled component?", ["A component wrapped in React.memo", "A form element whose value is driven by React state", "A server-rendered component", "A class component"], 1, "In a controlled component, React state is the single source of truth for the input's value."),
  q(115, "react", "scenario", "A list of 10,000 rows scrolls slowly. What is the most effective fix?", ["Add more useEffect hooks", "Virtualize the list so only visible rows render", "Inline all styles", "Convert to class components"], 1, "Windowing renders only the rows in view, cutting DOM size and render work dramatically."),

  // ── JavaScript ─────────────────────────────────────
  q(201, "javascript", "concept", "What is the output of `typeof null` in JavaScript?", ["null", "undefined", "object", "number"], 2, "A long-standing language quirk: typeof null is \"object\"."),
  q(202, "javascript", "concept", "Which method creates a new array without mutating the original?", ["splice", "push", "map", "sort"], 2, "map returns a new array; splice, push and sort change the original."),
  q(203, "javascript", "debug", "A promise chain skips a catch block. What is a common cause?", ["Using await", "Returning inside then without throwing", "Using const", "Calling finally"], 1, "catch only runs when something rejects or throws; returning a value resolves the chain normally."),
  q(204, "javascript", "code", "Which snippet safely reads the optional nested property `user.profile.name`?", ["user.profile.name", "user && user.profile && user.profile.name", "user?.profile?.name", "Both B and C"], 3, "Both short-circuit before touching a missing object; optional chaining is the modern form."),
  q(205, "javascript", "scenario", "You need to process API responses one by one, in order. Which is best?", ["forEach with an async callback", "for...of with await", "Promise.race", "setTimeout"], 1, "for...of awaits each iteration; forEach does not wait for async callbacks."),
  q(206, "javascript", "concept", "What is the difference between `==` and `===`?", ["There is none", "=== compares value and type without type coercion", "== is faster and safer", "=== only works with numbers"], 1, "== converts types before comparing, which causes surprises; === does not."),
  q(207, "javascript", "concept", "Which keyword declares a block-scoped variable that can be reassigned?", ["var", "let", "const", "static"], 1, "let is block-scoped and reassignable; const is block-scoped but not reassignable; var is function-scoped."),
  q(208, "javascript", "code", "What does `[1, 2, 3].reduce((sum, n) => sum + n, 0)` return?", ["[1, 2, 3]", "6", "0", "\"123\""], 1, "reduce folds the array into one value, starting from 0: 0+1+2+3 = 6."),
  q(209, "javascript", "debug", "Inside a regular function used as a callback, `this` is undefined. What is the simplest way to keep the outer `this`?", ["Use an arrow function", "Use var instead of let", "Wrap it in try/catch", "Use JSON.parse"], 0, "Arrow functions don't bind their own this; they use the surrounding scope's this."),
  q(210, "javascript", "concept", "What is a closure?", ["A function bundled with references to variables from the scope where it was created", "A way to close a browser tab", "A settled promise", "A frozen object"], 0, "Closures let inner functions keep using outer variables after the outer function returns."),
  q(211, "javascript", "code", "What does `\"5\" + 3` evaluate to?", ["8", "\"53\"", "NaN", "TypeError"], 1, "With a string operand, + concatenates, so 3 is converted to \"3\"."),
  q(212, "javascript", "concept", "Which runs first: a resolved promise's .then callback or a setTimeout(fn, 0) callback?", ["The setTimeout callback", "The .then callback", "They run at the same time", "It depends only on the browser"], 1, "Promise callbacks are microtasks, which run before the next macrotask such as a timer."),
  q(213, "javascript", "debug", "Does `const user = {}; user.name = \"A\";` throw an error?", ["Yes, const objects are immutable", "No, const prevents reassignment, not mutation", "Yes, but only in strict mode", "No, but name is silently ignored"], 1, "const fixes the binding, not the object's contents. Use Object.freeze to prevent mutation."),
  q(214, "javascript", "code", "Which creates a shallow copy of object `a`?", ["const b = a", "const b = { ...a }", "const b = a.copy()", "const b = new a()"], 1, "Spread copies own enumerable properties into a new object; `b = a` only copies the reference."),
  q(215, "javascript", "scenario", "You must make 3 independent API calls and wait for all of them. What is best?", ["Await each one in sequence", "Promise.all([...])", "Promise.race([...])", "Nested callbacks"], 1, "Promise.all runs them concurrently and resolves when all succeed."),

  // ── TypeScript ─────────────────────────────────────
  q(301, "typescript", "concept", "What does TypeScript primarily add to JavaScript?", ["JIT compilation", "Static typing", "Automatic memory management", "Threading"], 1, "TypeScript is JavaScript plus a static type system checked at compile time."),
  q(302, "typescript", "concept", "Which utility type makes all properties optional?", ["Readonly<T>", "Required<T>", "Partial<T>", "Pick<T, K>"], 2, "Partial<T> marks every property of T as optional."),
  q(303, "typescript", "debug", "Type error: `string | undefined` is not assignable to `string`. What is the best fix?", ["Use any", "Narrow the value before assigning it", "Disable strict mode", "Cast everything to unknown"], 1, "Check for undefined (or provide a default) so the compiler knows the value is a string."),
  q(304, "typescript", "code", "Which is a valid way to type an array of strings?", ["let a: [string]", "let a: string[]", "let a: array<string>", "let a: strings"], 1, "string[] (or Array<string>) is an array of strings; [string] is a one-element tuple."),
  q(305, "typescript", "scenario", "A public SDK needs strict API contracts. Which TypeScript feature helps most?", ["Enums only", "Interfaces and exported types", "setTimeout", "Decorators only"], 1, "Exported interfaces and types document and enforce the shape of every public API."),
  q(306, "typescript", "concept", "What is the difference between `unknown` and `any`?", ["There is none", "unknown must be narrowed before use; any turns type checking off", "any is safer", "unknown can only hold strings"], 1, "unknown is the type-safe top type: you can't use it until you check what it is."),
  q(307, "typescript", "code", "Which declares a union type?", ["type Id = string | number", "type Id = string & number", "type Id = [string, number]", "type Id = string, number"], 0, "| creates a union (either type); & creates an intersection."),
  q(308, "typescript", "concept", "What does `readonly` on a property do?", ["Hides it at runtime", "Prevents reassigning it after initialisation, checked at compile time", "Makes it private", "Freezes the object at runtime"], 1, "readonly is a compile-time check; it does not freeze anything at runtime."),
  q(309, "typescript", "code", "Which generic function returns its argument with the same type?", ["function id(x: any): any", "function id<T>(x: T): T", "function id(x: T): T", "function id<T>(x): T"], 1, "Declaring the type parameter <T> and using it for both input and output preserves the type."),
  q(310, "typescript", "concept", "What does `keyof User` produce?", ["An array of User's keys at runtime", "A union of User's property names as string literal types", "The number of keys", "A copy of User"], 1, "keyof is a type operator: for { id; name } it gives \"id\" | \"name\"."),
  q(311, "typescript", "debug", "`Object is possibly 'undefined'` on `user.name`. What is the safest fix?", ["Use user!.name everywhere", "Check `if (user)` first or use optional chaining", "Turn off strictNullChecks", "Cast user to any"], 1, "Narrowing handles the undefined case; the ! operator just hides a possible crash."),
  q(312, "typescript", "code", "Which utility type removes `password` from type User?", ["Pick<User, \"password\">", "Omit<User, \"password\">", "Partial<User>", "Exclude<User, \"password\">"], 1, "Omit<T, K> builds a type with every property of T except K."),
  q(313, "typescript", "concept", "Are TypeScript types available at runtime?", ["Yes, always", "No, they are erased during compilation", "Only interfaces are", "Only type aliases are"], 1, "Types exist only for the compiler; the emitted JavaScript has none, so runtime checks need real code."),
  q(314, "typescript", "scenario", "An API returns JSON of unknown shape. What is the best way to use it safely?", ["Type it as any", "Validate it at runtime (e.g. with a schema) and narrow it to a typed value", "Cast it with `as User`", "Add @ts-ignore"], 1, "A cast is an unchecked promise; runtime validation actually proves the shape."),
  q(315, "typescript", "concept", "What is a discriminated union?", ["A union of types that share a literal tag property used for narrowing", "A union of numbers only", "An enum alias", "A class hierarchy"], 0, "Checking the shared tag (e.g. kind: \"circle\") lets TypeScript narrow to the matching member."),

  // ── Node.js ────────────────────────────────────────
  q(501, "node", "concept", "In Node.js, what does the event loop primarily do?", ["Compile JavaScript", "Run queued asynchronous callbacks", "Encrypt requests", "Optimise SQL"], 1, "The event loop picks completed async work off queues and runs its callbacks on the main thread."),
  q(502, "node", "concept", "Which Express middleware parses a JSON request body?", ["express.static", "express.urlencoded", "express.json", "express.router"], 2, "express.json() parses application/json bodies into req.body."),
  q(503, "node", "debug", "An API crashes on an invalid payload. What is the best immediate fix?", ["Validate the input against a schema and handle errors", "Disable error logs", "Restart the server every hour", "Use synchronous file reads"], 0, "Validating input and catching errors turns a crash into a clean 400 response."),
  q(504, "node", "code", "Which status code is most correct for a request with no auth token?", ["200", "401", "403", "500"], 1, "401 means not authenticated; 403 means authenticated but not allowed."),
  q(505, "node", "scenario", "You expect high traffic on read-heavy APIs. What helps most first?", ["Cache frequent responses", "Add more console.log", "Disable compression", "Use global variables"], 0, "Caching serves repeated reads without hitting the database each time."),
  q(506, "node", "concept", "What is `package.json` used for?", ["Storing user data", "Project metadata, scripts and the dependency list", "Compiling TypeScript", "Configuring the browser"], 1, "npm reads package.json for dependencies, versions and runnable scripts."),
  q(507, "node", "code", "How do you read the route parameter `id` in Express for the path `/users/:id`?", ["req.query.id", "req.params.id", "req.body.id", "req.id"], 1, "Path segments declared with : are exposed on req.params; ?query values are on req.query."),
  q(508, "node", "concept", "What does calling `next()` do in Express middleware?", ["Ends the response", "Passes control to the next middleware or handler", "Restarts the server", "Always jumps to the error page"], 1, "next() continues the chain; next(err) jumps to error-handling middleware."),
  q(509, "node", "debug", "An Express handler hangs and the client times out. What is a common cause?", ["Calling res.json twice", "Never sending a response or calling next()", "Using async functions", "Using app.listen"], 1, "Every request must end with a response (or be passed on); otherwise it stays open."),
  q(510, "node", "concept", "Why avoid fs.readFileSync inside a request handler?", ["It returns wrong data", "It blocks the event loop for every other request", "It only works on Linux", "It cannot read JSON"], 1, "Synchronous I/O stops Node from handling any other request until it finishes."),
  q(511, "node", "code", "Which HTTP status code means a resource was created?", ["200", "201", "204", "301"], 1, "201 Created is the standard response to a successful POST that creates something."),
  q(512, "node", "concept", "Where should secrets like database passwords live in a Node app?", ["Hard-coded in the source", "In environment variables or a secrets manager", "In package.json", "In the client bundle"], 1, "Keeping secrets out of code avoids leaking them through version control or the browser."),
  q(513, "node", "debug", "An unhandled promise rejection crashes your server. What is the best fix?", ["Ignore it", "Catch errors (try/catch with await, or .catch) and pass them to error middleware", "Add more setTimeout calls", "Downgrade Node"], 1, "Every async path needs error handling so failures become responses, not crashes."),
  q(514, "node", "code", "Which Express call registers a handler for POST /login?", ["app.get(\"/login\", h)", "app.post(\"/login\", h)", "app.use(\"/login\")", "app.send(\"/login\", h)"], 1, "Express has one method per HTTP verb: app.get, app.post, app.put, app.delete…"),
  q(515, "node", "scenario", "A CPU-heavy image resize blocks all requests. What is the best approach?", ["Run it in a worker thread or a background job queue", "Add more middleware", "Use res.write", "Increase the request timeout"], 0, "Moving CPU work off the main thread keeps the event loop free to serve requests."),

  // ── Python ─────────────────────────────────────────
  q(601, "python", "concept", "Which Python data structure stores key-value pairs and preserves insertion order?", ["set", "tuple", "dict", "frozenset"], 2, "Since Python 3.7, dicts preserve insertion order."),
  q(602, "python", "concept", "What is the output of `len([1, 2, 3])`?", ["2", "3", "4", "Error"], 1, "len returns the number of items in the list."),
  q(603, "python", "debug", "A script is slow because it builds a string with + inside a loop. What is better?", ["Keep using + in the loop", "Append parts to a list and use \"\".join", "Use print for buffering", "Use global variables"], 1, "Strings are immutable, so + copies each time; join builds the result once."),
  q(604, "python", "code", "Which statement opens a file so it is always closed afterwards?", ["open(\"a.txt\")", "with open(\"a.txt\") as f:", "file.open(\"a.txt\")", "openFile(\"a.txt\")"], 1, "A with block closes the file automatically, even if an exception is raised."),
  q(605, "python", "scenario", "You need to read a CSV file and compute a summary. What is the best standard-library choice?", ["os", "csv", "socket", "tkinter"], 1, "The csv module handles quoting and delimiters correctly."),
  q(606, "python", "concept", "What is the difference between a list and a tuple?", ["Lists are immutable", "Tuples are immutable; lists are mutable", "Tuples cannot hold strings", "There is none"], 1, "You can change a list in place; a tuple cannot be changed after creation."),
  q(607, "python", "code", "What does `[x * 2 for x in range(3)]` produce?", ["[0, 2, 4]", "[2, 4, 6]", "[0, 1, 2]", "(0, 2, 4)"], 0, "range(3) is 0, 1, 2, and each is doubled."),
  q(608, "python", "concept", "What does `self` refer to in an instance method?", ["Always the class itself", "The instance the method was called on", "The parent class", "A global variable"], 1, "Python passes the instance as the first argument, conventionally named self."),
  q(609, "python", "debug", "`def add(item, items=[])` keeps items from previous calls. Why?", ["Lists are immutable", "The default list is created once and shared across calls", "append is broken", "Python caches return values"], 1, "Default values are evaluated once at definition time; use None and create the list inside."),
  q(610, "python", "code", "How do you read a value from dict `d` with a default when the key is missing?", ["d[key, default]", "d.get(key, default)", "d.fetch(key)", "d.key or default"], 1, "dict.get returns the default instead of raising KeyError."),
  q(611, "python", "concept", "Which keyword catches exceptions?", ["catch", "except", "rescue", "handle"], 1, "Python uses try / except / else / finally."),
  q(612, "python", "code", "What is `3 // 2` in Python 3?", ["1.5", "1", "2", "Error"], 1, "// is floor division; / would give 1.5."),
  q(613, "python", "concept", "What does a virtual environment (venv) provide?", ["A faster CPU", "An isolated set of installed packages per project", "A GUI", "Cloud hosting"], 1, "Each venv has its own packages, so projects don't conflict over versions."),
  q(614, "python", "debug", "`TypeError: can only concatenate str (not \"int\") to str` on `\"Age: \" + age`. What fixes it?", ["\"Age: \" + str(age), or an f-string", "\"Age: \" + int(age)", "Use * instead of +", "Remove the quotes"], 0, "Convert the number to text first, e.g. f\"Age: {age}\"."),
  q(615, "python", "scenario", "You need word frequencies for a text. What is the most idiomatic standard tool?", ["Nested loops over lists", "collections.Counter", "The re module alone", "A tuple"], 1, "Counter counts hashable items and offers helpers like most_common()."),

  // ── SQL ────────────────────────────────────────────
  q(401, "sql", "concept", "Which SQL clause filters groups after aggregation?", ["WHERE", "GROUP BY", "HAVING", "ORDER BY"], 2, "WHERE filters rows before grouping; HAVING filters the grouped results."),
  q(402, "sql", "concept", "What does an INNER JOIN return?", ["All rows from the left table", "All rows from the right table", "Only rows that match in both tables", "Only non-matching rows"], 2, "INNER JOIN keeps only rows with a match on the join condition."),
  q(403, "sql", "debug", "A query is slow when looking up users by `email`. What is the most direct optimisation?", ["Add an index on email", "Use DISTINCT", "Use GROUP BY", "Add LIMIT 1000"], 0, "An index lets the database find matching rows without scanning the whole table."),
  q(404, "sql", "code", "Which query gives the total number of orders per customer?", ["SELECT customer_id, COUNT(*) FROM orders GROUP BY customer_id", "SELECT * FROM orders WHERE customer_id", "SELECT COUNT(customer_id) FROM customers", "SELECT customer_id FROM orders ORDER BY COUNT(*)"], 0, "GROUP BY customer_id with COUNT(*) counts rows per customer."),
  q(405, "sql", "scenario", "You need consistent updates across 3 related tables. What should you use?", ["A view", "A stored procedure alone", "A transaction", "A temporary table"], 2, "A transaction makes all the updates succeed or fail together."),
  q(406, "sql", "concept", "What does a PRIMARY KEY guarantee?", ["The values are sorted", "The values are unique and not NULL", "The column has a full-text index", "No column in the table has duplicates"], 1, "A primary key uniquely identifies each row and cannot be NULL."),
  q(407, "sql", "code", "Which condition returns rows where `name` starts with \"A\"?", ["WHERE name = 'A%'", "WHERE name LIKE 'A%'", "WHERE name LIKE '%A'", "WHERE name STARTS 'A'"], 1, "% is a wildcard only with LIKE; 'A%' means A followed by anything."),
  q(408, "sql", "concept", "What does a LEFT JOIN return?", ["Only matching rows", "Every left-table row, plus matching right-table data (NULL where there is none)", "Every row from both tables", "Only non-matching rows"], 1, "LEFT JOIN keeps all rows from the left side even without a match."),
  q(409, "sql", "debug", "`WHERE phone = NULL` returns no rows even though some phones are NULL. What is the fix?", ["WHERE phone == NULL", "WHERE phone IS NULL", "WHERE phone = 'NULL'", "WHERE NULL(phone)"], 1, "NULL is never equal to anything, including NULL; use IS NULL."),
  q(410, "sql", "code", "Which removes duplicate values from a result set?", ["SELECT UNIQUE city", "SELECT DISTINCT city", "SELECT city GROUP", "SELECT ONLY city"], 1, "DISTINCT returns each distinct row once."),
  q(411, "sql", "concept", "What is a foreign key?", ["A key from another database server", "A column that references the primary key of another table", "An encrypted key", "A key used only for sorting"], 1, "Foreign keys link tables and let the database enforce referential integrity."),
  q(412, "sql", "code", "Which query returns the 5 highest salaries?", ["SELECT salary FROM emp ORDER BY salary DESC LIMIT 5", "SELECT TOP salary FROM emp", "SELECT salary FROM emp LIMIT 5 ORDER BY salary", "SELECT MAX(salary, 5) FROM emp"], 0, "Sort descending, then LIMIT; ORDER BY must come before LIMIT."),
  q(413, "sql", "concept", "What is the main goal of database normalisation?", ["Speeding up every query", "Reducing redundancy and update anomalies", "Encrypting data", "Removing indexes"], 1, "Storing each fact once avoids inconsistent copies when data changes."),
  q(414, "sql", "debug", "`SELECT dept, name, COUNT(*) FROM emp GROUP BY dept` raises an error. Why?", ["COUNT needs DISTINCT", "name is neither aggregated nor in GROUP BY", "GROUP BY must come before FROM", "dept must be numeric"], 1, "Every selected column must be grouped or aggregated, or the result is ambiguous."),
  q(415, "sql", "scenario", "You need each customer's most recent order. What is a good approach?", ["ORDER BY with no filter", "A window function: ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC)", "SELECT * and filter in the app", "A CROSS JOIN"], 1, "Numbering rows per customer by date and keeping row 1 picks the latest order."),

  // ── HTML & CSS ─────────────────────────────────────
  q(701, "html-css", "concept", "Which CSS layout system is one-dimensional?", ["Grid", "Flexbox", "Table", "Float"], 1, "Flexbox lays items out along one axis; Grid handles rows and columns together."),
  q(702, "html-css", "concept", "What does semantic HTML improve the most?", ["GPU rendering", "Accessibility and SEO", "Database speed", "Bundle size"], 1, "Elements like <nav> and <main> tell assistive tech and search engines what content is."),
  q(703, "html-css", "debug", "A button can't be clicked because another layer overlaps it. Which CSS property should you check first?", ["font-weight", "z-index", "letter-spacing", "overflow-wrap"], 1, "z-index controls stacking order for positioned elements."),
  q(704, "html-css", "code", "Which Tailwind class applies 1rem of horizontal padding by default?", ["px-2", "px-4", "py-4", "m-4"], 1, "Tailwind's spacing scale uses 0.25rem steps, so px-4 is 1rem left and right."),
  q(705, "html-css", "scenario", "Your page must look good on phones first. What is the best approach?", ["Desktop-only media queries", "Mobile-first responsive CSS", "Inline styles everywhere", "A fixed-width layout"], 1, "Mobile-first styles the small screen by default and adds min-width media queries for larger ones."),
  q(706, "html-css", "concept", "What does `box-sizing: border-box` do?", ["Removes borders", "Includes padding and border in the element's width and height", "Adds a shadow", "Centres the box"], 1, "With border-box, width: 200px stays 200px even after adding padding and borders."),
  q(707, "html-css", "code", "Which CSS centres a child horizontally and vertically in a flex container?", ["align: center", "justify-content: center; align-items: center", "text-align: middle", "margin: center"], 1, "justify-content aligns along the main axis and align-items along the cross axis."),
  q(708, "html-css", "concept", "Which selector has the highest specificity?", ["A class selector (.btn)", "An ID selector (#save)", "An element selector (button)", "They are all equal"], 1, "Specificity ranks IDs above classes, and classes above element selectors."),
  q(709, "html-css", "debug", "An image has no description for screen readers. Which attribute is missing?", ["title", "alt", "src", "role"], 1, "alt text is what screen readers announce for an image."),
  q(710, "html-css", "code", "Which media query targets screens at least 768px wide?", ["@media (max-width: 768px)", "@media (min-width: 768px)", "@media screen < 768px", "@media (width: 768px+)"], 1, "min-width applies at that width and above; max-width applies at and below."),
  q(711, "html-css", "concept", "What is the difference between `display: none` and `visibility: hidden`?", ["There is none", "display: none removes the element from layout; visibility: hidden keeps its space", "visibility: hidden removes it from layout", "display: none only works on images"], 1, "A hidden element still takes up space; display: none collapses it entirely."),
  q(712, "html-css", "concept", "Which element is most appropriate for a site's main navigation links?", ["<div>", "<nav>", "<section>", "<aside>"], 1, "<nav> marks a block of navigation links for assistive technology."),
  q(713, "html-css", "debug", "An absolutely positioned child is placed relative to the page instead of its parent. What is the fix?", ["Give the parent position: relative", "Give the child display: block", "Add z-index to the child", "Use float"], 0, "Absolute positioning uses the nearest positioned ancestor as its reference."),
  q(714, "html-css", "code", "Which CSS creates a grid of 3 equal-width columns?", ["grid-template-columns: repeat(3, 1fr)", "grid-columns: 3", "display: grid-3", "columns: 3fr"], 0, "repeat(3, 1fr) creates three tracks that share the free space equally."),
  q(715, "html-css", "scenario", "Form inputs need labels that screen readers announce. What is best practice?", ["Placeholder text only", "A <label for=\"…\"> linked to each input's id", "Bold text above each input", "A tooltip"], 1, "Linked labels are announced on focus and also make the label clickable."),
];

export const QUESTIONS_BY_TOPIC = new Map<string, AssessmentQuestion[]>();
for (const question of ASSESSMENT_QUESTIONS) {
  const list = QUESTIONS_BY_TOPIC.get(question.topic) ?? [];
  list.push(question);
  QUESTIONS_BY_TOPIC.set(question.topic, list);
}

export const QUESTION_BY_ID = new Map(ASSESSMENT_QUESTIONS.map((question) => [question.id, question]));
