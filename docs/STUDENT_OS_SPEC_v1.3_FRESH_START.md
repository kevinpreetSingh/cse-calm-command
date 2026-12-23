# Student OS — Fresh Start Specification v1.3

## Product decision

Build on `kevinpreetSingh/cse-calm-command` rather than migrating frameworks. Preserve the existing React 19, TypeScript, TanStack Start/Router, Vite, Tailwind, TanStack Query and Supabase stack.

The new Student OS starts its **operational college workspace at Semester 4**.

Semesters 1–3 appear only as compact academic-history summaries. Their old timetables, attendance, class notes, photos, notes library, assignments and exams are **not imported or displayed** in the new workspace. Existing legacy database rows remain untouched and separate as an archive; fresh start does not mean destructive deletion.

## Confirmed student context

- College: BBSBEC, Fatehgarh Sahib.
- University: I.K. Gujral Punjab Technical University, Kapurthala.
- Degree: BTech CSE, 8 semesters.
- Time zone: `Asia/Kolkata`.
- Semester 1 subjects: Mathematics-I, Basic Electrical Engineering (BEE), Engineering Physics, Engineering Graphics and Design (EGD).
- Semester 2 subjects: Chemistry, Programming for Problem Solving (PPS), English, Mathematics-II.
- Semester 3 subjects: Data Structures and Algorithms (DSA), Object-Oriented Programming (OOP), Mathematics-III (Probability and Statistics), Digital Electronics.
- Three reappears in Sem 1 and three in Sem 2 were reported. All six have been attempted; results pending. Exact paper names/marks not provided.
- Semester 3 final exam date: 23 December 2026; result pending.
- Semester 4 timetable has not been released. Its current official subject list must be confirmed from BBSBEC/IKGPTU material. Do not seed guessed subjects or classes.
- GATE batch: Shreshth GATE 2028 + PSUs + Placement Preparation (GATE Wallah label visible in supplied screenshots), purchased around September/October 2025.
- GATE learning progress is zero for all subjects, chapters, lectures and DPPs. Screenshot counters are catalogue totals only.
- Initial GATE availability: 3–4 hours per week, target 210 minutes.
- Future Master's destination: Australia; specialisation undecided.
- Personal use only; no multi-user/student-group functionality.

## Semester treatment

| Semester | Treatment | Operational data |
|---|---|---|
| 1 | Historical summary | None |
| 2 | Historical summary | None |
| 3 | Historical summary | None |
| 4 | First operational workspace | Empty until official subjects/timetable supplied |
| 5–8 | Planned placeholders | None |

History summary may store only subject names, semester state/result status, reappear counts and result status. Semesters 1–3 must not have timetable versions, class sessions, attendance, class notes or file attachments in the new workspace.

## Workspace modules

### College
- Semester 4 dashboard and subject manager.
- Editable timetable with effective-dated versions.
- Attendance with Present / Absent / No Class / Unmarked.
- Attendance percentage = Present / (Present + Absent); exclude No Class and Unmarked.
- Subject syllabus and topic progress, labs, assignments and exams.
- Reappear attempts and result history, with no invented paper names or marks.
- SGPA/CGPA only after verified result and IKGPTU credit/grade data is provided.

### Study Hub
- GATE batch hierarchy: Track → Course → Chapter → Lecture/DPP/Test/Practice/Revision.
- Import only labels and source-observed totals visible in `docs/gate-batch-catalog.json`.
- Source page and completeness metadata must remain attached to imported records.
- All learner progress starts Not Started.
- Student can add missing course/chapter/item data in the UI.
- Link GATE course/chapter to BTech subject, but never merge completion states.
- Initial first focus: Discrete Mathematics, Operating Systems, COA / Basics of COA & OS, Algorithms. DSA is a supporting Sem 3 revision/prerequisite, not a Semester 4 replacement.
- 210-minute weekly starter target; planner adapts around classes, assignments and exams.

### Planner
- Daily/weekly study plans, Pomodoro, study session log, recurring study goals, exam revision plan and weekly review.
- A missed session is not automatically completed.
- Sessions should link optionally to semester subject, GATE course/chapter or project.

### Career
- Projects, technology tags, milestones, GitHub URLs, internships, skill tracker, IELTS/PTE preparation and Australian Master's planning.

## Navigation
Bottom navigation:
1. Home
2. College
3. Study Hub
4. Career

Old Semester 3 routes must not be surfaced in the new main navigation or Home dashboard. Preserve legacy data and code until the new experience is verified, but make the fresh workspace the default UI.

## Timetable rules
- Semester 4 exists without a timetable version until the student enters the official schedule.
- Timetable versions have effective start/end dates; overlapping ranges per semester/user are prohibited.
- All future timetable views and attendance generation read the same date-effective version.
- Never regenerate past attendance from a newly edited timetable.
- Never hard-delete a schedule row referenced by attendance; archive it.
- One-off cancellation, extra and rescheduled classes must be date-scoped exceptions, not edits to recurring template.
- Before enabling attendance generation, implement and test a `scheduleForDate(date)` resolver and update the public reminder endpoint to use it.
- Do not use legacy active subgroup schedule rows as Semester 4 timetable.

## Data and security
- Preserve Supabase RLS and owner-scoped writes even for one user.
- `.env` remains untracked; `.env.example` stays blank and tracked.
- Never expose service-role/secret keys to browser code.
- Back up database AND Supabase Storage objects separately.
- Do not claim an automatic backup is enabled until the current Supabase project/plan confirms it.

## Phase 1 release gates
1. Apply migrations only to a restored non-production database first.
2. Verify all RLS policies and foreign keys.
3. Seed a test profile and historical summaries for Semesters 1–3 without creating operational class/attendance rows.
4. Seed Semester 4 as Planned with no subjects/timetable.
5. Import GATE catalogue with all learner progress Not Started.
6. Verify no legacy Semester 3 attendance/notes appear in Home/College.
7. Test timetable version edits preserve attendance fingerprint.
8. Verify 360/390/412px mobile widths; no horizontal overflow.
9. Only then consider production migration/deployment.

## Existing code audit reminders
- Existing Home route reads Semester 3 schedule and attendance; replace it before making it the new Student OS Home.
- Existing shell asks the user to select a 3C21/3C22/3C23 subgroup; remove this gate for the personal single-user experience.
- Existing timetable page is read-only.
- Existing attendance generation and reminder endpoint query `.eq('active', true)` without effective-date version resolution. Refactor both before enabling timetable changes.
- Existing syllabus/lab/notes/exams routes query the legacy shared Semester 3 data model; the new Semester 4 workspace must use semester-linked subject IDs and not display legacy rows by default.
