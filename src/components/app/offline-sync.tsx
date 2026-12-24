import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { QUEUE_EVENT, queuedWrites, syncOfflineWrites, removeQueuedWrite, type QueuedWrite } from "@/lib/offline-queue";

export function OfflineSync({ detailed = false }: { detailed?: boolean }) {
  const qc = useQueryClient();
  const [owner, setOwner] = useState<string | null>(null);
  const [writes, setWrites] = useState<QueuedWrite[]>([]);
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    void supabase.auth.getSession().then(({data}) => setOwner(data.session?.user.id ?? null));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,session) => { setOwner(session?.user.id ?? null); setWrites([]); setError(""); });
    return () => subscription.unsubscribe();
  },[]);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      setOnline(navigator.onLine);
      if (owner) void queuedWrites(owner).then(entries => {if(active) setWrites(entries);}).catch(() => {if(active) setError("Offline storage is unavailable in this browser.");});
    };
    const sync = async () => {
      refresh();
      if (!owner || !navigator.onLine) return;
      setBusy(true);
      try { await syncOfflineWrites(); if (active) {setError(""); await qc.invalidateQueries();} }
      catch (e) {if(active) setError(e instanceof Error ? e.message : "Sync failed; changes are kept on this device.");}
      finally {if(active) {setBusy(false); refresh();}}
    };
    refresh();
    void sync();
    window.addEventListener(QUEUE_EVENT,refresh);
    window.addEventListener("online",sync);
    window.addEventListener("offline",refresh);
    return () => {active = false;window.removeEventListener(QUEUE_EVENT,refresh);window.removeEventListener("online",sync);window.removeEventListener("offline",refresh);};
  },[owner,qc]);
  if (!owner || (!detailed && writes.length === 0 && online && !error)) return null;
  return <section aria-label="Offline sync" className="mx-auto w-full max-w-2xl rounded-xl border border-border bg-card p-4 text-sm">
    <p className="font-medium">{busy ? "Syncing changes…" : writes.length ? `${writes.length} changes waiting to sync` : online ? "All changes synced" : "You're offline"}</p>
    <p className="mt-1 text-xs text-muted-foreground">Attendance, task and progress status changes are kept on this device until acknowledged by Lovable Cloud. Photos and new records still need a connection.</p>
    {error ? <p role="alert" className="mt-2 text-destructive">{error}</p> : null}
    {writes.length ? <Button variant="outline" className="mt-3" disabled={busy || !online} onClick={async () => {setBusy(true);try {await syncOfflineWrites();setError("");setWrites(await queuedWrites(owner));await qc.invalidateQueries();}catch(e){setError(e instanceof Error ? e.message : "Sync failed.");}finally{setBusy(false);}}}>Sync now</Button> : null}
    {detailed && writes.length ? <ul className="mt-3 space-y-2">{writes.map(write => <li key={write.key} className="flex items-center justify-between gap-2"><span>{write.action.kind} change</span><Button variant="ghost" disabled={busy} onClick={async () => {if(window.confirm("Discard this unsynced change? This cannot be undone.")){await removeQueuedWrite(owner,write.key);setWrites(await queuedWrites(owner));}}}>Discard</Button></li>)}</ul> : null}
  </section>;
}
