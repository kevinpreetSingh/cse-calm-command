# Student OS — Product & Engineering Specification v1.2

**Project:** `kevinpreetSingh/cse-calm-command`  
**Current codebase:** React 19, TypeScript, TanStack Start/Router, Vite, Tailwind CSS, Supabase/PostgreSQL, TanStack Query.  
**Product direction:** Keep the existing app and visual language; extend it in place with a semester-aware college workspace, GATE learning hub, study planner and career workspace.

## 1. Product goal

A personal, mobile-first Student OS for one BTech CSE student. It should be the dependable system of record for university classes and attendance, semester syllabus, GATE batch progress, study sessions, projects and future Master's planning.

This is not a prompt-built mockup. All user records must persist in Supabase, all important calculations must be deterministic, and core functions must work without an AI service.

## 2. Confirmed student context

- College: BBSBEC, Fatehgarh Sahib.
- University: I.K. Gujral Punjab Technical University (IKGPTU), Kapurthala.
- Degree: BTech CSE, 8-semester programme.
- Current transition: Semester 3 final exam is on 23 December 2026; Semester 4 classes/timetable are not yet available.
- Semester 1 subjects: Mathematics-I, Basic Electrical Engineering (BEE), Engineering Physics, Engineering Graphics and Design (EGD).
- Semester 2 subjects: Chemistry, Programming for Problem Solving (PPS), English, Mathematics-II.
- Semester 3 subjects: Data Structures and Algorithms (DSA), Object-Oriented Programming (OOP), Mathematics-III (Probability and Statistics), Digital Electronics.
- Six reappears were reported across Semesters 1 and 2. Results for the latest reappear exams and Semester 3 were pending at the time of planning. Store individual paper/result state; do not assume they are cleared.
- Preferred future Master's destination: Australia. Specialisation is undecided.
- Personal use only. Do not build a friend/subgroup mode. Keep user ownership/RLS in the database as a security boundary.
- Time zone: `Asia/Kolkata`.

### Important data rule

Semester 4's official subject list, detailed syllabus and timetable must be confirmed from the student's current college material before it is seeded as authoritative. Earlier planning listed Discrete Mathematics, COA, Operating Systems, Design & Analysis of Algorithms, UHV-II, EVS and laboratories as a provisional mapping; mark it **provisional** until the current scheme/timetable is supplied.

## 3. Three connected workspaces

### A. College

- Semesters 1–8 with active, planned, completed and paused states.
- Subjects, credits, subject type, syllabus, units/topics and practical tasks.
- Editable semester timetable with effective dates and schedule history.
- Daily, calendar and history attendance. Statuses: Present, Absent, No Class, Unmarked.
- Per-subject and overall attendance percentage: Present / (Present + Absent). Exclude No Class and Unmarked.
- Class notes and photo/file attachments.
- Assignment, exam, internal assessment and submission tracker.
- Marks, SGPA/CGPA and reappear tracker. Preserve attempt history; never overwrite old marks.

### B. Study Hub

Initial batch: **Shreshth GATE 2028 + PSUs + Placement Preparation**, as named by the student and visible in the uploaded batch screenshots.

Hierarchy:

`Learning track → course/subject → chapter → lecture or DPP → test → revision`

- Import subject and chapter labels only where visible in the supplied 20-page PDF.
- Store source page and whether the course/chapter inventory is complete, partial or name-only.
- Lecture/DPP totals visible in screenshots are source-observed content counts, not progress counts.
- **Initial learner progress for every imported GATE course/chapter/item is Not Started.** The student explicitly said that no GATE subject has yet been completed. Do not import screenshot completion numerators as current completion.
- Track lectures, DPPs, practice, tests, revision attempts and mastery independently.
- Allow chapter/item additions and corrections from the learning-platform UI without code changes.
- Link relevant GATE chapters to BTech subjects, but keep the two completion records independent. Watching a GATE lecture must never mark a university syllabus topic completed automatically.

### C. Career

- Programming skills and skill milestones.
- Personal projects, GitHub URLs, technologies, tasks and milestones.
- Internship applications and follow-up dates.
- English test (IELTS/PTE) preparation.
- Australian university shortlist, entry requirements, costs, scholarships and application deadlines.

## 4. Study planner and time allocation

Initial GATE availability: **3–4 hours per week**, after the Semester 3 final exam on 23 December 2026.

Recommended starter allocation (3 hours 20 minutes):

| Session | Weekly time | First focus |
|---|---:|---|
| 1 | 45 min | Discrete Mathematics |
| 2 | 45 min | Operating Systems |
| 3 | 45 min | COA / Basics of COA & OS |
| 4 | 45 min | Algorithms |
| Review | 20 min | Recall, questions and next-week planning |

This is a starter plan, not a permanent quota. Once Semester 4 starts, the planner must protect college class time, assignments and exams first, and reschedule GATE sessions around them. DSA from Semester 3 is a supporting prerequisite/revision area, not a replacement for the Semester 4 first-focus subjects.

Study sessions should record duration, date/time, session type, and optional linked BTech subject, GATE course, chapter or item. A Pomodoro timer should save completed sessions and handle pause/resume/reload safely.

## 5. Semester and timetable requirements

- Semester 4 can be created before the timetable is released. Its subject list may be entered/verified, but no class slots should be invented.
- Timetable editing is inside the app: add, edit, deactivate/archive, move and copy slots; set weekday, start/end time, subject, lecture/lab type and effective date.
- Use effective-dated timetable versions. A new schedule version applies from its effective date; close the previous version the day before.
- Home, Today's Classes, Weekly Timetable, attendance generation and reminders must read the same active timetable version.
- Existing attendance rows are immutable historical facts unless the student explicitly edits a dated attendance record.
- Never hard-delete a class schedule row already referenced by attendance. Archive/deactivate it instead.
- One-time exceptions (cancellation, extra class, rescheduled class) must be date-specific and must not mutate the recurring weekly template.
- Generate class occurrences idempotently. A repeated refresh must not create duplicate attendance rows.
- All calendar logic uses `Asia/Kolkata`; never derive Indian dates using a UTC date shortcut.

## 6. Main mobile navigation

Bottom navigation:

1. Home
2. College
3. Study Hub
4. Career

Settings, search, data export and account actions remain accessible from the app shell. Desktop should use the same information architecture with a compact side navigation.

Home should show a restrained set of cards: today's classes, attendance, today's study plan, deadlines, weekly study time, GATE course progress and a quick-start timer. Do not overload the Home screen.

## 7. Visual design

Retain the existing app's visual style shown in the 17-page reference PDF:

- Light mode by default; near-white/very light-grey canvas.
- White cards, fine neutral borders and restrained shadows.
- Dark navy/blue as the primary accent; status colours only where meaningful.
- Compact headers, simple icons, readable typography and clear spacing.
- No gradients, glassmorphism, neon, oversized hero banners or decorative AI effects.
- 360px, 390px and 412px mobile widths must work without horizontal page scrolling.
- Touch targets at least 44px; attendance actions easy to reach one-handed.

## 8. Technical decisions

Do not migrate frameworks. Preserve React/TypeScript + TanStack Start/Vite + Supabase/PostgreSQL + Tailwind + TanStack Query. Preserve existing app components that pass tests.

Keep schema changes in timestamped SQL migrations. Prefer additive migrations. Do not rewrite or squash Lovable-published Git history.

New user-owned rows must have `user_id` (or `owner_user_id`) and RLS policies that scope every operation to `auth.uid()`. Legacy shared reference rows may remain readable when their owner is NULL; do not let a user update shared reference rows.

Use database constraints/unique indexes for idempotency. Optimistic UI must roll back and show an error if persistence fails.

## 9. Data model foundation

The additive migration introduces:

- `student_semesters`
- `student_semester_subjects`
- `student_timetable_versions`
- owner-scoped timetable entries in the existing `class_schedule` table
- `student_learning_tracks`
- `student_learning_courses`
- `student_learning_chapters`
- `student_learning_items`
- `student_learning_item_progress`
- `student_topic_links`
- `student_study_sessions`

The existing `subjects`, `syllabus_topics`, `lab_tasks`, `class_schedule`, `attendance`, `class_notes`, `notes`, `tasks` and attachment records remain in place. No attendance or file record should be migrated/deleted as part of the initial schema step.

## 10. Single-user security model

- Remove public account creation from the app UI once the existing login identity is verified.
- Disable new user sign-ups in Supabase Auth settings for this project. This is a dashboard-level setting, not something this repository migration can securely toggle.
- Keep RLS on every user-owned table and owner-scoped writes. A single-user UX is not a reason to weaken RLS.
- `.env` is local-only and must not be committed. Keep `.env.example` with blank placeholders.
- Publishable keys are designed for client use. Service-role/secret keys must never appear in Git, frontend bundles or browser storage.
- Rotate a secret only if an actual secret is found exposed. The inspected `.env` file contained project IDs, URLs and `sb_publishable_` keys only; no secret/service-role key was found in the inspected versions.

## 11. Backups and portability

- Before each production migration, capture a database backup/snapshot.
- Back up storage objects separately; a database backup alone does not contain the bytes of uploaded PDFs/photos.
- Provide manual export for structured data (JSON/CSV) and a manifest for attachments.
- Document restore steps and periodically test restoring to a non-production project.
- Do not claim automatic backups are enabled until the selected Supabase plan/settings are verified.

## 12. Build phases and acceptance criteria

### Phase 0 — Repository and security
- Remove tracked `.env`, add ignore rules, preserve blank `.env.example`.
- Create a development branch; never push speculative changes straight to Lovable-connected `main`.
- Inspect and verify Supabase configuration and production data backup.

### Phase 1 — Semester + timetable foundation
- Semester records 1–8 and semester-subject relationships work.
- Semester 4 may exist with no timetable entries.
- Timetable version effective dates cannot overlap within a semester.
- Editing a future timetable version changes all future schedule views but leaves historical attendance unchanged.
- Class occurrences and attendance upserts are idempotent under repeated reloads.

### Phase 2 — GATE Study Hub
- Import the JSON course inventory with page references and completeness labels.
- All learning progress starts Not Started.
- A lecture, DPP and test can each be marked independently.
- Subject/chapter mappings do not merge completion statuses.

### Phase 3 — Planner and study tools
- Weekly study targets, Pomodoro and study-session history.
- Automatic rescheduling must never delete or silently mark a missed session complete.
- Assignment/exam reminders use the same timezone and due-date rules.

### Phase 4 — Results and career
- Attempt-wise marks and backlog tracking.
- CGPA calculations tested against IKGPTU credit/grade rules confirmed for the student's batch.
- Projects, internships and Master's application tracking.

### Phase 5 — PWA, AI and reliability
- Manifest, install prompt guidance, offline-safe app shell and service worker lifecycle.
- Notification permission and push delivery tested on the student's actual phone/browser.
- AI PDF summaries optional; core note storage/search remains functional with no AI key.
- Backup/export and restore test.

## 13. Release gates

Do not deploy a phase until:

- SQL migration has been applied to a non-production clone and verified.
- RLS tests prove one user's records are not readable/writable by a second test identity.
- Attendance percentage, date/timezone, timetable version and historical-record tests pass.
- Existing Semester 3 attendance fingerprint is unchanged.
- Mobile layout is checked at 360px, 390px and 412px.
- No secrets are present in Git diff, logs or frontend build output.

## 14. Source traceability for initial GATE inventory

`docs/gate-batch-catalog.json` is transcribed from the uploaded 20-page batch screenshot PDF. Each course/chapter includes source page references. Names visible without detailed chapter lists are marked `Name only`. Partial chapter lists are not presented as a complete syllabus. The student confirmed that current GATE learner progress should start at zero regardless of progress numerators visible in the screenshots.
