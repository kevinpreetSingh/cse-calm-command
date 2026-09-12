# Classmate Companion

# Semester 3 CSE Academic Command Center — Build Spec

## PRODUCT PRINCIPLE

Mobile-first PWA for a single BTech CSE Semester 3 student. Core loop: Open app → see today's classes → tap Present/Absent → done. This is NOT Notion/Excel/an admin panel. Calm, minimal, card-based UI. Light mode default. Real Supabase persistence, real CRUD, no static mock data anywhere.

## STACK

React + TypeScript + Tailwind + shadcn/ui (default). Enable the native Supabase backend (Postgres) — this app needs a real relational database with the schema below, not localStorage. Use Supabase Auth for a single authenticated user (email/password sign-in, persistent session). All data scoped to the authenticated user via RLS.

## DATABASE SCHEMA

**subjects**
id (uuid pk), name (text), code (text), credits (int), type (enum: Theory|Lab|Humanities), target_attendance_percentage (int default 75), active (bool default true)

**class_schedule** (the recurring weekly timetable — one row per weekly period slot)
id (uuid pk), weekday (text: Monday|Tuesday|Wednesday|Thursday|Friday), day_order (int 1-5, Mon=1...Fri=5), period (int), start_time (time), end_time (time), subject_id (fk→subjects), session_type (text, e.g. Lecture), subgroup (text, always '3C23'), source_entry (text, nullable, internal debug field only, never shown in UI), active (bool default true)

**attendance** (canonical single source of truth — NOT per-subject, NOT per-weekday tables)
id (uuid pk), class_schedule_id (fk→class_schedule), subject_id (fk→subjects), attendance_date (date), start_time (time), end_time (time), status (enum: Unmarked|Present|Absent, default Unmarked), notes (text nullable), created_at, updated_at.
CONSTRAINT: UNIQUE(attendance_date, class_schedule_id) — this is critical, prevents duplicate records on repeated page loads.

**syllabus_topics**
id (uuid pk), subject_id (fk→subjects), unit_module (text), topic (text), order_index (int), status (enum: Not Started|In Progress|Completed|Revised, default Not Started), notes (text nullable)

**lab_tasks**
id (uuid pk), subject_id (fk→subjects, must be a Lab-type subject), task_number (int), title (text), status (enum: Not Started|In Progress|Completed|Revised, default Not Started)

**notes** (resource library)
id (uuid pk), title (text), subject_id (fk→subjects), topic (text), resource_type (enum: PDF|Class Notes|Handwritten|Assignment|Reference), file_url (text nullable), description (text nullable), created_at

**settings** (single row per user)
id, subgroup (text default '3C23'), timezone (text default 'Asia/Kolkata'), user_id (fk→auth.users)

Data integrity rules: attendance always references a valid subject; class_schedule always references a valid subject; deleting a subject must not silently orphan attendance (block or cascade explicitly, never silently orphan); inactive schedule rows never generate attendance.

## TIMEZONE & DATE HANDLING

All "today" logic uses Asia/Kolkata local date, not UTC — a naive UTC date calc will show the wrong day's classes in the evening in India. Attendance stores the real calendar date (e.g. 2026-08-18), not just a weekday name. UI displays friendly format "Monday · 18 August"; backend stores ISO date.

## SUBJECTS SEED DATA (exactly these 8, do not add IT Workshop)

1. Digital Electronics — BTES301-18 — 3 credits — Theory
2. Data Structure & Algorithms — BTCS301-18 — 3 credits — Theory
3. Object Oriented Programming — BTCS302-18 — 3 credits — Theory
4. Mathematics-III (Probability and Statistics) — BTAM302-23 — 4 credits — Theory
5. Philosophy — HSMC102-18 — 3 credits — Humanities
6. Digital Electronics Lab — BTES302-18 — 1 credit — Lab
7. Data Structure & Algorithms Lab — BTCS303-18 — 2 credits — Lab
8. Object Oriented Programming Lab — BTCS304-18 — 2 credits — Lab

IT Workshop must never appear anywhere in this app (not in subjects, schedule, attendance, syllabus, labs, or notes). It was excluded during timetable normalization already — see class_schedule seed below, which is the FINAL resolved output (subgroup 3C23 already applied, ITW/recess/"--" already stripped out). Do not re-derive it, just seed exactly this:

## CLASS_SCHEDULE SEED DATA (26 rows total, this is authoritative — final, already resolved for subgroup 3C23)

Period start/end reference (50-min periods): P1 09:00-09:50, P2 09:50-10:40, P3 10:40-11:30, P4 11:30-12:20, P5 12:20-13:10, P6 13:10-14:00 (recess period, unused), P7 14:00-14:50, P8 14:50-15:40, P9 15:40-16:30.

MONDAY (day_order=1) — 2 classes:

- 10:40-11:30 → Mathematics-III
- 11:30-12:20 → Object Oriented Programming

TUESDAY (day_order=2) — 7 classes:

- 09:50-10:40 → Data Structure & Algorithms
- 10:40-11:30 → Data Structure & Algorithms
- 11:30-12:20 → Data Structure & Algorithms
- 12:20-13:10 → Digital Electronics
- 14:00-14:50 → Mathematics-III
- 14:50-15:40 → Data Structure & Algorithms
- 15:40-16:30 → Data Structure & Algorithms

WEDNESDAY (day_order=3) — 5 classes:

- 09:00-09:50 → Object Oriented Programming
- 09:50-10:40 → Data Structure & Algorithms
- 10:40-11:30 → Object Oriented Programming
- 12:20-13:10 → Mathematics-III
- 13:10-14:00 → Philosophy

THURSDAY (day_order=4) — 4 classes:

- 09:00-09:50 → Digital Electronics
- 09:50-10:40 → Object Oriented Programming
- 10:40-11:30 → Mathematics-III
- 14:50-15:40 → Philosophy

FRIDAY (day_order=5) — 8 classes:

- 09:00-09:50 → Mathematics-III
- 09:50-10:40 → Data Structure & Algorithms
- 10:40-11:30 → Philosophy
- 11:30-12:20 → Object Oriented Programming
- 12:20-13:10 → Object Oriented Programming
- 14:00-14:50 → Digital Electronics
- 14:50-15:40 → Digital Electronics
- 15:40-16:30 → Digital Electronics

Total = 26 active weekly class slots. Every row gets subgroup='3C23'. All lab-type subjects (DE Lab, DSA Lab, OOP Lab) have NO entries in class_schedule — attendance tracking here is for the 5 theory/humanities subjects only, since the timetable slots given are all lecture slots.

Sort rule everywhere (timetable view, schedule queries): ORDER BY day_order ASC, period/start_time ASC. NEVER alphabetical by weekday name.

## ATTENDANCE GENERATION LOGIC (idempotent — critical)

When "Today's Attendance" screen loads:

1. Get today's date/weekday in Asia/Kolkata.
2. Query active class_schedule rows for that weekday, ordered by start_time.
3. For each, UPSERT into attendance ON CONFLICT(attendance_date, class_schedule_id) DO NOTHING, inserting with status='Unmarked' if no row exists yet.
4. Fetch and return the attendance rows joined with subject name for today.
   Must be safe against 50 rapid page reloads — never create duplicate attendance rows for the same date+class_schedule_id.

## ATTENDANCE UI (the single most important screen)

Route: today's attendance is a dynamic view (e.g. /attendance/today), not a stored per-day page.
Header shows: "Monday · 18 August" (today's real weekday+date).
Each scheduled class = one large card: time range prominent, subject name prominent, two big touch-friendly buttons "Present" and "Absent" side by side. Tapping one immediately persists (optimistic UI, but show a clear error toast and revert if the save actually fails — never silently lose a tap). Tapping the other status after already marked updates the SAME row (no duplicates), with a visible selected/unselected state that doesn't rely on color alone (e.g. checkmark icon + filled background). No IDs, no day_order, no period numbers, no source_entry, no timestamps, no subgroup text visible anywhere in this UI — plain time + subject + two buttons only.

## ATTENDANCE HISTORY & PERCENTAGES

Attendance % per subject = Present / (Present + Absent) × 100. Unmarked classes do NOT count toward the denominator. Show per subject: current %, Present count, Absent count, total Recorded count. If zero marked records for a subject, show "No attendance recorded" instead of 0%. Overall % aggregates all marked records across all 5 tracked theory/humanities subjects. Never count future/not-yet-occurred classes.
History view: list sorted by date DESC then start_time ASC, with filters for "All", "Absences only" (status=Absent), "By subject", and a date range filter. Each row: date, subject, time, status — no technical fields.

## WEEKLY TIMETABLE SCREEN (view-only)

Monday → Friday in that fixed order (never alphabetical), each day's classes listed earliest→latest period, showing only time range + subject name. No metadata.

## NAVIGATION

Bottom nav (mobile): Home, Attendance, Timetable, Academics. "Academics" is a hub screen linking to Syllabus, Labs, Notes, Subjects (don't over-nest further). Home shows: today's class count, overall attendance %, quick links to Today's Attendance (1 tap from home) and Weekly Timetable, plus an Academics section with 4 small nav cards (Syllabus/Labs/Notes/Subjects). No large tables or data dumps on Home.

## SYLLABUS MODULE

syllabus_topics grouped by subject → unit/module → topic list, each topic has a status pill (Not Started=gray, In Progress=yellow/orange, Completed=green, Revised=blue/purple), filterable by status. Seed exactly the topics below, in this exact order (order_index increasing), no additions or omissions:

### Digital Electronics (BTES301-18) syllabus:

Module 1 — Number Systems & Logic Gates: Binary, Octal, Decimal, Hexadecimal number systems; Number-base conversions; 1's complement; 2's complement; Signed binary numbers; Binary arithmetic; Weighted BCD code; Gray code; Excess-3 code; ASCII code; AND gate; OR gate; NOT gate; NAND gate; NOR gate; XOR gate; XNOR gate; Logic function implementation using gates; NAND/NOR universal gate implementations.
Module 2 — Boolean Algebra: Boolean postulates and laws; De Morgan's theorem; Principle of duality; Boolean expressions; Boolean functions; Sum of Products (SOP); Product of Sums (POS); Minterms; Maxterms; Canonical forms; Conversion between canonical forms; Karnaugh map minimization; Don't-care conditions; Quine-McCluskey method.
Module 3 — Combinational & Sequential Circuits: Adders; Subtractors; BCD adder; Magnitude comparator; Multiplexer; Demultiplexer; Encoder; Decoder; Parity checker; Code converters; MUX-based logic implementation; BCD-to-7-segment decoder; SR flip-flop; JK flip-flop; T flip-flop; D flip-flop; Master-slave flip-flop; Excitation table; Edge triggering; Level triggering; Flip-flop realization using other flip-flops; Asynchronous/ripple counters; Synchronous counters; Modulo-n counters; Ring counters; State diagrams; Counter circuit implementation; Shift registers.
Module 4 — Memory & A/D-D/A Converters: Memory classification; RAM organization; Write operation; Read operation; Memory cycle; ROM organization; PROM; EPROM; EEPROM; PLA; PAL; CPLD; FPGA; Analog and digital signals; Sample-and-hold circuit; A/D conversion; D/A conversion; Weighted-resistor type D/A converter; R-2R ladder D/A converter; Counter-type A/D converter; Dual-slope A/D converter; Successive-approximation A/D converter.

### Data Structure & Algorithms (BTCS301-18) syllabus:

Module 1 — Introduction: Elementary data organizations; Insertion; Deletion; Traversal; Algorithm analysis; Asymptotic notations; Time-space trade-off; Linear search; Binary search.
Module 2 — Stacks & Queues: Stack ADT; Stack operations; Expression conversion (infix/postfix/prefix); Expression evaluation; Queue ADT; Simple queue; Circular queue; Priority queue; Queue operations.
Module 3 — Linked Lists & Trees: Singly linked list; Linked list traversal; Searching in linked list; Insertion in linked list; Deletion in linked list; Stack representation using linked list; Queue representation using linked list; Doubly linked list; Circular linked list; Basic tree terminology; Binary tree; Threaded binary tree; Binary search tree; AVL tree; B-tree; B+ tree.
Module 4 — Sorting & Hashing: Selection sort; Bubble sort; Insertion sort; Quick sort; Merge sort; Heap sort; Performance comparison of sorting algorithms.
Module 4 — Graph (source explicitly duplicates "Module 4" as the label for this section — keep the label exactly as "Module 4 — Graph", do not silently renumber to Module 5): Graph terminology; Graph representations; Graph search; Graph traversal; Complexity analysis.

### Mathematics-III / Probability and Statistics (BTAM302-23, 4 credits) syllabus:

Unit I: Measures of central tendency; Moments; Skewness; Kurtosis; Random experiment; Probability axioms; Definition of probability; Conditional probability; Discrete random variables; Continuous random variables; Expectation of discrete random variables; Expectation of continuous random variables.
Unit II: Binomial distribution; Poisson distribution; Normal distribution; Poisson approximation to binomial distribution; Statistical parameters of binomial/Poisson/normal distributions; Bivariate distributions and their properties.
Unit III: Correlation for bivariate data; Regression; Rank correlation; Least-squares curve fitting; Fitting straight lines; Fitting second-degree parabolas; Fitting more general curves.
Unit IV: Sampling; Standard error; Tests of significance for large samples; Tests of significance for small samples; t-distribution; F-distribution; Chi-square goodness-of-fit test; Chi-square test for independence of attributes.

### Philosophy (HSMC102-18) syllabus:

Unit 1 — Knowledge and Ignorance: Vidya; Avidya; Upanishads; Six orthodox/heterodox schools; Greek philosophy.
Unit 2 — Origin of the Universe: Nasadiya Sukta; Brihadaranyaka Upanishad; Chandogya Upanishad; Taittiriya Upanishad; Plato's Symposium; Socratic method; Language and knowledge; Fourteen knowledge bases.
Unit 3 — Knowledge as Power: Francis Bacon; Knowledge as power; Self-realization in the Bhagavad Gita.
Unit 4 — Knowledge as Expression: M. Foucault; Rtam and Satyam in Indian philosophy.
Unit 5 — Knowledge as Invention: Creativity; Science and technology; Scientific activity.
Unit 6 — Knowledge about self, society, polity, and nature (single topic, source did not enumerate sub-topics — do not invent any).
Unit 7 — Moral and ethics codes (single topic, source did not enumerate sub-topics — do not invent any).
Unit 8 — Tools of Acquiring Knowledge: Tantrayukti; Caraka; Sushruta; Kautilya; Vyasa.

### Object Oriented Programming (BTCS302-18) syllabus — PARTIALLY SOURCED, mark this subject's syllabus screen with a visible banner "Partially sourced — additional modules not yet available":

Module 1 — Introduction to C++: Overview of C++; Sample C++ program; Data types; Operators; Expressions; Statements; Arrays; Strings; Pointers; Function components; Recursive functions; User-defined types; Function overloading; Inline functions; Classes and objects; Scope resolution operator; Passing and returning objects; Object assignment.
Module 2 — Classes & Objects II: Constructors; Destructors; Friend functions; Parameterized constructors; Static data members; Static member functions; Arrays of objects; Pointers to objects; The `this` pointer; Reference parameters; Dynamic memory allocation; Copy constructors; Operator overloading; Friend-function-based operator overloading.
Do not add a Module 3+ — the source material stops here.

## LABS MODULE (separate from syllabus tracking; lab subjects: DSA Lab, OOP Lab, DE Lab)

### OOP Lab (BTCS304-18) — seed all 18 tasks, status Not Started:

1. Class with member functions defined inside the class
2. Member functions defined outside the class
3. Static data members
4. Const data members
5. Zero-argument and parameterized constructors
6. Dynamic constructor
7. Explicit constructor
8. Initializer list
9. Increment/decrement operator overloading
10. Memory-management operator overloading (new/delete)
11. Basic type to class type conversion
12. Class type to basic type conversion
13. Class type to class type conversion
14. Multiple inheritance
15. Runtime polymorphism
16. Exception handling
17. Class template
18. Reading and writing mixed type data

### DSA Lab (BTCS303-18) — seed ONLY tasks 14-20 exactly as numbered (tasks 1-13 are missing from source — do not invent them, and show an info banner on this subject's lab screen: "Tasks 1–13 were not available in the supplied source and have intentionally not been invented."):

14. Bubble sort
15. Selection sort
16. Insertion sort
17. Quick sort
18. Binary search tree traversal
19. BFS graph traversal
20. DFS graph traversal

### Digital Electronics Lab (BTES302-18) — seed ZERO tasks. Show message: "Digital Electronics Lab experiments pending source material." Do not invent any experiment.

Lab progress dashboard shows e.g. "OOP Lab — 0/18 completed", "DSA Lab — 0/7 supplied tasks completed", "Digital Electronics Lab — experiments not yet supplied".

## NOTES / RESOURCE LIBRARY

Empty at seed (no fake notes). CRUD screen: title, subject, topic, resource_type (PDF/Class Notes/Handwritten/Assignment/Reference), file_url or external link, description. Search + filter by subject/topic/type.

## DESIGN LANGUAGE

Light mode default, white/very light gray background, subtle borders, restrained shadows, rounded corners (not excessive), strong typographic hierarchy, minimal icons, no gradients/glassmorphism/hero sections/heavy animation. Color used only to communicate state: Present=green, Absent=red, Unmarked=neutral gray. Syllabus/Lab status: Not Started=gray, In Progress=amber, Completed=green, Revised=purple/blue. Must look clean and usable at 360px, 390px, and 412px viewport widths — no horizontal scrolling, no wide tables on primary mobile screens, large tap targets (min 44px), one-handed usable attendance screen.

## SETTINGS SCREEN

Single-user config: subgroup (fixed '3C23', read-only display), timezone (fixed 'Asia/Kolkata'), per-subject target attendance percentage (editable, default 75%).

## STRICT RULES — DO NOT VIOLATE

- Never create an IT Workshop subject, schedule row, syllabus, lab, or attendance record.
- Never display raw database fields (IDs, day_order, source_entry, created_at, subgroup code, status enums as raw strings) in any user-facing screen.
- Never invent syllabus topics, lab experiments, professors, or rooms beyond exactly what's specified above — where source data is incomplete (OOP theory, DSA Lab 1-13, DE Lab), show it as clearly incomplete with an info banner, not silently absent or fabricated.
- Attendance table is the single canonical source of truth — no per-subject or per-weekday duplicate tables.
- Timetable and attendance day ordering must always be Mon→Fri (day_order), never alphabetical.

Build this as a complete working app: run the database migration for all 6 tables + constraints, seed all data exactly as specified above, implement the idempotent today's-attendance upsert logic, and build all screens (Home, Today's Attendance, Attendance History, Weekly Timetable, Academics hub with Syllabus/Labs/Notes/Subjects, Settings) with working Supabase-backed CRUD. Start with the database schema + seed migration first, then the attendance flow (highest priority), then the remaining screens.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/b4450a7b-b114-4c3f-968b-6f63916fe179).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
