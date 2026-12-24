import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageBody, PageHeader } from "@/components/app/page";
import { OfflineSync } from "@/components/app/offline-sync";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { attendanceProjection } from "@/lib/student-os";

export const Route = createFileRoute("/_authenticated/student-os")({
  head: () => ({meta:[{title:"Student OS — Classmate Companion"},{name:"description",content:"Attendance planning, focus sessions and your academic workspace."},{property:"og:title",content:"Student OS"},{property:"og:description",content:"Attendance planning, focus sessions and academics."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary"}]}),
  component: StudentOSPage,
});
const links = [
  {to:"/study",title:"Focus & study journal",description:"Pomodoro timer and private session notes"},
  {to:"/exams",title:"Planner & deadlines",description:"Your existing exams and assignments"},
  {to:"/notes",title:"Resources",description:"Your private resource library"},
  {to:"/academics",title:"Semester 3 academics",description:"Subjects, syllabus and lab progress"},
  {to:"/attendance/history",title:"Attendance history",description:"Your preserved Semester 3 records"},
  {to:"/settings",title:"Settings & reminders",description:"Subgroup, targets and push notifications"},
] as const;
function StudentOSPage() {
  const [present,setPresent] = useState("0");
  const [absent,setAbsent] = useState("0");
  const [target,setTarget] = useState("75");
  let result: ReturnType<typeof attendanceProjection> | undefined;
  let error = "";
  try { if (!present || !absent || !target) throw new Error("Fill in all three fields."); result = attendanceProjection(Number(present),Number(absent),Number(target)); }
  catch(e) {error = e instanceof Error ? e.message : "Check your class counts.";}
  return <><PageHeader title="Student OS" subtitle="Classmate Companion · your workspace" back="/"/><PageBody>
    <section className="mb-5 rounded-xl border border-border bg-muted p-4"><h2 className="font-semibold">Semester 3 stays intact</h2><p className="mt-1 text-sm text-muted-foreground">Semester 4 has not been configured. New semester records will be enabled only after a separate staging restore test and an approved timetable. Your legacy attendance is never used as Semester 4 attendance.</p></section>
    <div className="grid gap-3 sm:grid-cols-2">{links.map(link => <Link key={link.to} to={link.to} className="min-w-0 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted"><h2 className="font-semibold">{link.title}</h2><p className="mt-1 text-sm text-muted-foreground">{link.description}</p></Link>)}</div>
    <section aria-label="Attendance calculator" className="my-5 rounded-xl border border-border bg-card p-4"><h2 className="font-semibold">Attendance calculator</h2><p className="mt-1 text-xs text-muted-foreground">Planning only — does not modify records. Exclude cancelled and unmarked classes.</p><div className="mt-4 grid grid-cols-3 gap-3">
      <div><Label htmlFor="calc-present">Present</Label><Input id="calc-present" type="number" min="0" step="1" value={present} onChange={e => setPresent(e.target.value)}/></div>
      <div><Label htmlFor="calc-absent">Absent</Label><Input id="calc-absent" type="number" min="0" step="1" value={absent} onChange={e => setAbsent(e.target.value)}/></div>
      <div><Label htmlFor="calc-target">Target %</Label><Input id="calc-target" type="number" min="1" max="100" value={target} onChange={e => setTarget(e.target.value)}/></div>
    </div>{error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : result ? <div aria-live="polite" className="mt-4 space-y-1 text-sm"><p>Current: {result.percentage === null ? "No records" : `${result.percentage}%`}</p><p>{result.required === null ? "100% cannot be reached after an absence." : `Attend ${result.required} more classes to reach your target.`}</p><p>You can miss {result.canMiss} more classes while staying at your target.</p></div> : null}</section>
    <OfflineSync detailed/>
  </PageBody></>;
}
