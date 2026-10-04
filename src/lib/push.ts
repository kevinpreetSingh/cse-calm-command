import { supabase } from "@/integrations/supabase/client";

/** Public half of the VAPID key pair (safe to ship to the browser). */
export const VAPID_PUBLIC_KEY =
  "BHA3Vre-YffqPF5331PRrDyCJFhNSaQdeVGfjoXcCKYibY9aqzJD9nmHhcrGe0jeJKtpkLFKO1jPF8TwnwnNJBw";

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isIos(): boolean {
  return typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  return (
    (await navigator.serviceWorker.getRegistration("/sw.js")) ??
    (await navigator.serviceWorker.register("/sw.js"))
  );
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration("/sw.js");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function enableReminders(): Promise<void> {
  if (!pushSupported()) {
    throw new Error(
      isIos()
        ? "On iPhone, reminders only work after adding this app to your Home Screen (Share → Add to Home Screen), then opening it from there."
        : "This browser doesn't support notifications.",
    );
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      "Notifications are blocked. Allow them for this site in your browser settings, then try again.",
    );
  }
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(VAPID_PUBLIC_KEY),
    }));
  const json = sub.toJSON();
  const { error } = await supabase.from("push_subscriptions").upsert(
    { endpoint: sub.endpoint, p256dh: json.keys?.["p256dh"] ?? "", auth: json.keys?.["auth"] ?? "" },
    { onConflict: "endpoint" },
  );
  if (error) throw new Error(error.message);
}

export async function disableReminders(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  if (error) throw new Error(error.message);
  await sub.unsubscribe();
}
