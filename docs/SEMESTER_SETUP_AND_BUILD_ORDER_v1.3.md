# Student OS — Fresh Start Implementation Order v1.3

## Confirmed direction
Build on the existing React/TypeScript + TanStack Start/Vite + Supabase codebase.

**Start operational work at Semester 4.** Semesters 1–3 are summary-only academic history. No old timetable, attendance, class notes, photos, notes library, assignments or exams are imported or shown in the new workspace. Leave legacy database rows untouched as an archive.

## What has already been committed to `student-os/dev-foundation`
- `.env` removal and `.gitignore` rules.
- `supabase/migrations/20261223120000_student_os_foundation.sql`.
- `docs/gate-batch-catalog.json`.
- `docs/STUDENT_OS_SPEC_v1.2.md`.

## Files in this v1.3 package
- `docs/STUDENT_OS_SPEC_v1.3_FRESH_START.md`
- `docs/student-academic-history.json`
- `docs/MIGRATION_REVIEW_v1.3.md`
- `supabase/migrations/20261223130000_student_os_fresh_start.sql`

## P0 — Protect and verify data
- Do not delete legacy Semester 3 data.
- Back up Supabase Postgres and Storage objects separately.
- Restore to a non-production database and test both migrations in order.
- Verify RLS and all foreign keys.
- Do not deploy or run SQL on production yet.

## P1 — Make the app a clean Semester 4 workspace
- Remove subgroup-selection gate from personal UX.
- Replace old Semester 3 Home with Student OS Home.
- Add Semester navigation: Sem 1–3 summary only, Sem 4 operational, Sem 5–8 planned.
- Seed six reappear attempt placeholders (three in Sem 1, three in Sem 2) with unknown paper names/marks and pending result.
- Seed Sem 4 with zero subjects until the official current scheme is confirmed.
- Do not create Sem 4 timetable version or attendance sessions until a timetable exists.
- Hide old operational Semester 3 views from new bottom navigation.

## P2 — Timetable and attendance
- Implement timetable editor with date-effective versions.
- Add scheduleForDate(date) resolver.
- Update attendance generation and reminder endpoint to use the same resolver.
- Add date-scoped exceptions before claiming cancellation/extra/rescheduled class support.
- Verify timetable edits never alter past attendance.

## P3 — GATE Study Hub
- Import the 27-course catalogue / 62 visible chapters from the uploaded PDF inventory.
- Mark source completeness and page references.
- All learning progress starts Not Started.
- Seed lecture/DPP item placeholders only when a visible total exists; labels are generated as Lecture 1, DPP 1, etc. and must remain editable.
- First focus: Discrete Mathematics, Operating Systems, COA/Basics of COA & OS, Algorithms.
- Weekly initial GATE target: 210 minutes, adjustable 180–240 minutes.

## P4 — Planner / career
- Study sessions, Pomodoro, recurring goals, weekly review and exam revision.
- Projects, milestones, skills, internships, IELTS/PTE and Australia Master's tracking.

## Acceptance criteria for first usable release
- No legacy Semester 3 attendance/notes appear in the new workspace.
- Semesters 1–3 show correct subject/reappear summaries without operational data.
- Semester 4 exists with no invented subjects/timetable.
- No classes today is shown until a schedule is entered.
- Adding/editing Semester 4 timetable updates future Home/Timetable/Attendance consistently.
- Past attendance rows are unchanged after timetable edits.
- GATE course progress begins at Not Started and remains independent from college syllabus progress.
