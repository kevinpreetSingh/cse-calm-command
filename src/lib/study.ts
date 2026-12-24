import { supabase } from "@/integrations/supabase/client";
export const STUDY_TOPIC = "Student OS / Study journal";
export function elapsedFocusSeconds(plannedSeconds: number, remainingSeconds: number) {
  if (!Number.isFinite(plannedSeconds) || !Number.isFinite(remainingSeconds) || plannedSeconds < 0 || remainingSeconds < 0 || remainingSeconds > plannedSeconds) throw new Error("Invalid timer state.");
  return Math.floor(plannedSeconds - remainingSeconds);
}
export async function saveStudySession(id: string, title: string, seconds: number, startedAt: string) {
  if (seconds < 60 || !Number.isInteger(seconds)) throw new Error("Study for at least one minute before saving a session.");
  const {data,error:authError} = await supabase.auth.getUser();
  if (authError || !data.user) throw new Error("Sign in online to save your study journal.");
  const {error} = await supabase.from("notes").upsert({id,user_id:data.user.id,title:title.trim() || "Focus session",topic:STUDY_TOPIC,resource_type:"Reference",description:`Started ${startedAt}\nFocused for ${seconds} seconds (${Math.floor(seconds/60)} minutes).`},{onConflict:"id"});
  if(error) throw new Error(error.message);
}
