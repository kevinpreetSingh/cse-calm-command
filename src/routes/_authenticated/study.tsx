import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { PageBody, PageHeader } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchNotes } from "@/lib/academics";
import { elapsedFocusSeconds, saveStudySession, STUDY_TOPIC } from "@/lib/study";
export const Route = createFileRoute("/_authenticated/study")({
 head:() => ({meta:[{title:"Focus & study journal — Student OS"},{name:"description",content:"A focus timer and private study journal."},{property:"og:title",content:"Focus & study journal"},{property:"og:description",content:"Focus sessions saved privately in your resource library."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary"}]}),component:StudyPage,
});
function StudyPage() {
 const qc = useQueryClient();
 const journal = useQuery({queryKey:["notes"],queryFn:fetchNotes});
 const [title,setTitle] = useState("");
 const [mode,setMode] = useState<"focus"|"break">("focus");
 const [remaining,setRemaining] = useState(25*60);
 const [deadline,setDeadline] = useState<number|null>(null);
 const [startedAt,setStartedAt] = useState("");
 const [sessionId,setSessionId] = useState("");
 const [saving,setSaving] = useState(false);
 const [saved,setSaved] = useState(false);
 useEffect(() => {
  if (deadline === null) return;
  const tick = () => {const left = Math.max(0,Math.ceil((deadline-Date.now())/1000));setRemaining(left);if(left === 0) setDeadline(null);};
  tick();const interval = window.setInterval(tick,1000);return () => window.clearInterval(interval);
 },[deadline]);
 function reset(next: "focus"|"break") {setDeadline(null);setMode(next);setRemaining(next === "focus" ? 1500 : 300);setStartedAt("");setSessionId("");setSaved(false);}
 const seconds = elapsedFocusSeconds(mode === "focus" ? 1500 : 300,remaining);
 return <><PageHeader title="Focus & study journal" subtitle="25 minutes focus · 5 minutes break" back="/student-os"/><PageBody>
 <section className="rounded-xl border border-border bg-card p-5"><Label htmlFor="focus-title">What are you studying?</Label><Input id="focus-title" className="mt-2" value={title} maxLength={200} onChange={e => setTitle(e.target.value)} placeholder="A topic or task"/>
 <div className="mt-4 flex gap-2"><Button variant={mode === "focus" ? "default" : "outline"} onClick={() => {if(!startedAt || window.confirm("Reset the current timer? Unsaved time will be lost.")) reset("focus");}}>Focus</Button><Button variant={mode === "break" ? "default" : "outline"} onClick={() => {if(!startedAt || window.confirm("Reset the current timer? Unsaved time will be lost.")) reset("break");}}>Break</Button></div>
 <p role="timer" aria-label="Time remaining" className="my-8 text-center text-6xl font-semibold tabular-nums">{String(Math.floor(remaining/60)).padStart(2,"0")}:{String(remaining%60).padStart(2,"0")}</p>
 <div className="flex flex-wrap justify-center gap-2"><Button disabled={remaining===0 || saved} onClick={() => {if(deadline){setRemaining(Math.max(0,Math.ceil((deadline-Date.now())/1000)));setDeadline(null);}else{if(!startedAt){setStartedAt(new Date().toISOString());setSessionId(crypto.randomUUID());}setDeadline(Date.now()+remaining*1000);}}>{deadline ? "Pause" : startedAt ? "Resume" : "Start"}</Button><Button variant="outline" onClick={() => {if(window.confirm("Reset this timer? Unsaved time will be lost.")) reset(mode);}}>Reset</Button></div>
 <p className="mt-4 text-center text-xs text-muted-foreground">Pause time is excluded. Timer resets if you leave this page. Breaks aren't study logs.</p>
 {mode === "focus" ? <Button className="mt-4 w-full" disabled={seconds<60 || deadline!==null || saving || saved} onClick={async () => {setSaving(true);try{await saveStudySession(sessionId,title,seconds,startedAt);setSaved(true);await qc.invalidateQueries({queryKey:["notes"]});toast.success("Study session saved privately");}catch(e){toast.error(e instanceof Error ? e.message : "Could not save session.");}finally{setSaving(false);}}}>{saved ? "Session saved" : saving ? "Saving…" : "Save study session"}</Button> : null}
 </section><section className="mt-6"><div className="flex justify-between gap-2"><h2 className="font-semibold">Study journal</h2><Link to="/notes" className="text-sm text-primary">Resource library</Link></div><p className="mt-1 text-xs text-muted-foreground">Sessions are real private notes in your existing library; no separate study-log storage has been enabled yet.</p>{journal.isError ? <p role="alert" className="mt-3 text-sm">Could not load your journal.</p> : journal.isPending ? <p className="mt-3 text-sm">Loading journal…</p> : <ul className="mt-3 space-y-2">{journal.data.filter(note=>note.topic === STUDY_TOPIC).map(note=><li key={note.id} className="rounded-xl border border-border bg-card p-4"><h3 className="text-sm font-medium">{note.title}</h3><p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{note.description}</p></li>)}{journal.data.every(note=>note.topic!==STUDY_TOPIC) ? <li className="text-sm text-muted-foreground">No saved focus sessions yet.</li> : null}</ul>}</section>
 </PageBody></>;
}
