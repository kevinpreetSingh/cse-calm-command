# Student OS — Fresh Start Migration Review (v1.3)

## Repository state
- Feature branch: `student-os/dev-foundation`.
- Five documented commits were verified ahead of `main`.
- `.env` is absent from the feature branch; `.gitignore` contains `.env`, `.env.*`, and `!.env.example`.
- The tracked `.env` file versions inspected contained project IDs, URLs and Supabase publishable keys only. No service-role/secret key was identified in those versions. No unnecessary key rotation is recommended on that evidence.

## Existing migration files
`20261223120000_student_os_foundation.sql` introduces:
- Per-user semester records and semester-subject mappings.
- Effective-dated timetable versions and owner/version fields on legacy `class_schedule`.
- GATE/placement tracks, courses, chapters, items and per-item progress.
- Topic links and study sessions.

`20261223130000_student_os_fresh_start.sql` adds:
- Historical-summary vs operational-workspace metadata on semesters.
- Subject-name summary JSON and reappear/result statuses.
- A per-user Student OS profile with active semester and 210-minute initial GATE weekly target. Deleting an active semester is restricted rather than nulling the non-null profile owner key.
- Per-paper reappear attempt records with null names/marks until supplied.

## Fresh-start policy
- Semesters 1–3: summary only. Do not import legacy timetable, attendance, class notes, attachments, note library, tasks or exams.
- Semester 4: first operational workspace; no subjects or timetable slots until official college material is supplied.
- Semesters 5–8: planned placeholders.
- Legacy Semester 3 rows remain untouched and outside the new workspace; no destructive deletion.

## Critical code compatibility work before applying the first migration
1. `src/lib/academics.ts` currently generates attendance for any date from all active weekday rows. Implement a date-effective `scheduleForDate(date)` resolver using `student_timetable_versions`; call it from attendance generation.
2. `src/routes/api/public/reminders.ts` must use the same resolver so reminders respect effective dates.
3. `src/routes/_authenticated/timetable.tsx` is read-only; implement version creation/edit/archive and one-time exceptions before enabling schedule changes.
4. Existing Home (`src/routes/_authenticated/index.tsx`) displays Semester 3 attendance and schedule. Replace it with Student OS Home; do not reuse legacy stats as Semester 4 data.
5. Existing shell (`src/routes/_authenticated/route.tsx`) gates on subgroup selection. Remove the subgroup gate from the new single-user UX; preserve RLS.
6. Existing syllabus/labs/notes/exams pages query legacy tables without semester context. New screens must join through `student_semester_subjects` for the active semester.
7. `src/integrations/supabase/types.ts` is stale; regenerate/update only after non-production migration application.
8. Add tests for timetable version boundaries, repeated attendance generation, no schedule = no attendance rows, and historical attendance fingerprint unchanged.

## Database application gate
Do NOT execute either migration on production yet.
- Restore a non-production database from a fresh backup.
- Back up Supabase Storage separately.
- Apply migrations in timestamp order.
- Run RLS tests using the intended user and a second test identity.
- Verify historical summaries create no class_schedule or attendance rows.
- Verify Semester 4 initially has zero timetable slots and zero attendance rows.
- Verify new timetable version changes do not modify old attendance.
- Only then prepare production migration.
