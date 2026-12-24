import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

const progress = z.enum(["Not Started", "In Progress", "Completed", "Revised"]);
export const offlineActionSchema = z.discriminatedUnion("kind", [
  z.object({kind: z.literal("attendance"), id: z.uuid(), status: z.enum(["Unmarked", "Present", "Absent", "No Class"])}),
  z.object({kind: z.literal("syllabus"), id: z.uuid(), status: progress}),
  z.object({kind: z.literal("lab"), id: z.uuid(), status: progress}),
  z.object({kind: z.literal("task"), id: z.uuid(), status: z.enum(["Pending", "Done"])}),
  z.object({kind: z.literal("target"), id: z.uuid(), target: z.number().int().min(0).max(100)}),
]);
export type OfflineAction = z.infer<typeof offlineActionSchema>;
const entrySchema = z.object({ key: z.number(), ownerId: z.uuid(), createdAt: z.number(), action: offlineActionSchema });
export type QueuedWrite = z.infer<typeof entrySchema>;
export const QUEUE_EVENT = "student-os-queue-change";

function changed() { if (typeof window !== "undefined") window.dispatchEvent(new Event(QUEUE_EVENT)); }
function openQueue(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser cannot store offline changes."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("student-os-offline-v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("writes", { keyPath: "key", autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openQueue();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction("writes", mode);
    const request = operation(tx.objectStore("writes"));
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Offline storage was interrupted.")); };
  });
}
export async function enqueueWrite(ownerId: string, action: OfflineAction) {
  const owner = z.uuid().parse(ownerId);
  const parsed = offlineActionSchema.parse(action);
  await transact("readwrite", store => store.add({ ownerId: owner, action: parsed, createdAt: Date.now() }));
  changed();
}
export async function queuedWrites(ownerId: string): Promise<QueuedWrite[]> {
  const entries = await transact("readonly", store => store.getAll());
  return z.array(entrySchema).parse(entries).filter(e => e.ownerId === ownerId).sort((a,b) => a.key - b.key);
}
export async function removeQueuedWrite(ownerId: string, key: number) {
  // Read and remove in the same transaction so another account cannot discard a different owner's write.
  const db = await openQueue();
  await new Promise<void>((resolve,reject) => {
    const tx = db.transaction("writes", "readwrite");
    const store = tx.objectStore("writes");
    const request = store.get(key);
    request.onsuccess = () => {
      const entry = entrySchema.safeParse(request.result);
      if (entry.success && entry.data.ownerId === ownerId) store.delete(key);
    };
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
  changed();
}

/** No private tokens are stored in the queue. Offline intent uses the existing session, replay verifies it. */
export async function queueIfOffline(action: OfflineAction): Promise<boolean> {
  if (typeof navigator === "undefined" || navigator.onLine) return false;
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user.id) throw new Error("Sign in online before saving offline changes.");
  await enqueueWrite(data.session.user.id, action);
  return true;
}

async function dispatchWrite(ownerId: string, action: OfflineAction): Promise<void> {
  if (action.kind === "attendance" || action.kind === "task") {
    const table = action.kind === "attendance" ? "attendance" : "tasks";
    const { data, error } = await supabase.from(table).update({ status: action.status }).eq("id", action.id).eq("user_id", ownerId).select("id");
    if (error) throw new Error(error.message);
    if (data?.length !== 1) throw new Error("Record is no longer available. Review or discard this change.");
    return;
  }
  if (action.kind === "syllabus") {
    const { error } = await supabase.from("user_syllabus_progress").upsert({user_id: ownerId, syllabus_topic_id: action.id, status: action.status}, {onConflict: "user_id,syllabus_topic_id"});
    if (error) throw new Error(error.message);
  } else if (action.kind === "lab") {
    const { error } = await supabase.from("user_lab_progress").upsert({user_id: ownerId, lab_task_id: action.id, status: action.status}, {onConflict: "user_id,lab_task_id"});
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("user_subject_targets").upsert({user_id: ownerId, subject_id: action.id, target: action.target}, {onConflict: "user_id,subject_id"});
    if (error) throw new Error(error.message);
  }
}

/** Dependency injection allows real durable-storage tests without touching production rows. */
export async function replayOwnerQueue(ownerId: string, verifyOwner: () => Promise<string | null>, dispatch: (ownerId: string, action: OfflineAction) => Promise<void>): Promise<number> {
  let completed = 0;
  for (const entry of await queuedWrites(ownerId)) {
    if (await verifyOwner() !== ownerId) throw new Error("Account changed. Sign in as the owner to sync these changes.");
    await dispatch(ownerId, entry.action);
    await removeQueuedWrite(ownerId, entry.key);
    completed++;
  }
  return completed;
}
let syncing: Promise<number> | undefined;
export function syncOfflineWrites(): Promise<number> {
  if (syncing) return syncing;
  syncing = (async () => {
    const verify = async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw new Error("Sign in online to sync your pending changes.");
      return data.user?.id ?? null;
    };
    const owner = await verify();
    if (!owner) throw new Error("Sign in to sync your changes.");
    return replayOwnerQueue(owner, verify, dispatchWrite);
  })().finally(() => { syncing = undefined; });
  return syncing;
}
