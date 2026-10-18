# Remaining work
- [x] Authenticate and register managed job semester3-reminders (id 1), every 15 minutes; local authenticated invocation 200, unauthenticated 401.
- [x] Verify Home real 66.3% attendance and 100/60/100/–/–/–/– trend; save temporary task, read it back on Home, delete it.
- [x] Verify Attendance, Timetable, Syllabus, Labs, Notes, Subjects, Exams and Settings load; no runtime errors or 360px horizontal overflow.
- [x] Verify upcoming Monday 09:00 class and saved task reminder-window boundaries; all 9 existing tests pass; attendance fingerprint unchanged.
- [ ] Public reminder delivery: blocked by unpublished app (public endpoint 404); publication required.
- [ ] Real push subscription on/off: blocked by automated browser notification denial; real supported browser approval required.
- [ ] Mixed-status Today button: blocked by Sunday having zero attendance rows; weekday verification required without altering real records.
- [ ] Academic access-policy security findings: user explicitly requested unchanged policies; choosing restricted ownership would change legitimate access and needs approval.