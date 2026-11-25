import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { classDueForReminder, istDate, taskDueForReminder } from "@/lib/reminder-windows";
const VAPID_PUBLIC_KEY = "BHA3Vre-YffqPF5331PRrDyCJFhNSaQdeVGfjoXcCKYibY9aqzJD9nmHhcrGe0jeJKtpkLFKO1jPF8TwnwnNJBw";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const Route = createFileRoute("/api/public/reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const privateKey = process.env["VAPID_PRIVATE_KEY"];
        if (!privateKey) return new Response("Missing VAPID key", { status: 500 });
        const { buildPushPayload } = await import("@block65/webcrypto-web-push");
        const vapid = {
          subject: "mailto:reminders@semester3.app",
          publicKey: VAPID_PUBLIC_KEY,
          privateKey,
        };

        const now = Date.now();
        const today = istDate(now);
        const tomorrow = istDate(now, 1);

        const { data: subs } = await supabaseAdmin
          .from("push_subscriptions")
          .select("id,user_id,endpoint,p256dh,auth");
        if (!subs || subs.length === 0) return Response.json({ classes: 0, tasks: 0 });
        const byUser = new Map<string, typeof subs>();
        for (const s of subs) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

        // Make sure today's classes exist for subscribed users (same idempotent
        // Unmarked upsert the Today screen performs) so reminders fire even if
        // the app wasn't opened yet today.
        const weekday = WEEKDAYS[new Date(`${today}T00:00:00Z`).getUTCDay()];
        const { data: slots } = await supabaseAdmin
          .from("class_schedule")
          .select("id,subject_id,start_time,end_time,subgroup")
          .eq("active", true)
          .eq("weekday", weekday ?? "");
        if (slots && slots.length > 0) {
          const { data: prefs } = await supabaseAdmin
            .from("settings")
            .select("user_id,subgroup")
            .in("user_id", [...byUser.keys()]);
          const sgOf = new Map((prefs ?? []).map((p) => [p.user_id, p.subgroup]));
          for (const userId of byUser.keys()) {
            const mine = slots.filter((s) => s.subgroup === sgOf.get(userId));
            if (mine.length === 0) continue;
            await supabaseAdmin.from("attendance").upsert(
              mine.map((s) => ({
                user_id: userId,
                class_schedule_id: s.id,
                subject_id: s.subject_id,
                attendance_date: today,
                start_time: s.start_time,
                end_time: s.end_time,
              })),
              { onConflict: "user_id,attendance_date,class_schedule_id", ignoreDuplicates: true },
            );
          }
        }

        async function sendTo(userId: string, title: string, body: string) {
          for (const s of byUser.get(userId) ?? []) {
            try {
              const payload = await buildPushPayload(
                { data: JSON.stringify({ title, body, url: "/" }), options: { ttl: 3600 } },
                { endpoint: s.endpoint, expirationTime: null, keys: { p256dh: s.p256dh, auth: s.auth } },
                vapid,
              );
              const res = await fetch(s.endpoint, payload);
              if (res.status === 404 || res.status === 410) {
                await supabaseAdmin.from("push_subscriptions").delete().eq("id", s.id);
              }
            } catch (e) {
              console.error("push failed", e);
            }
          }
        }

        let classes = 0;
        const { data: rows } = await supabaseAdmin
          .from("attendance")
          .select("id,user_id,attendance_date,start_time,subjects(name)")
          .eq("attendance_date", today)
          .eq("reminder_sent_1h", false)
          .in("user_id", [...byUser.keys()]);
        for (const r of rows ?? []) {
          if (!classDueForReminder(now, r.attendance_date, r.start_time)) continue;
          // Claim the row first: only one overlapping run can flip false -> true.
          const { data: claimed } = await supabaseAdmin
            .from("attendance")
            .update({ reminder_sent_1h: true })
            .eq("id", r.id)
            .eq("reminder_sent_1h", false)
            .select("id");
          if (!claimed || claimed.length === 0) continue;
          const name = (r.subjects as { name: string } | null)?.name ?? "Class";
          await sendTo(r.user_id, "Class soon", `Class soon: ${name} at ${r.start_time.slice(0, 5)}`);
          classes++;
        }

        let tasks = 0;
        const { data: due } = await supabaseAdmin
          .from("tasks")
          .select("id,user_id,title,due_date,due_time")
          .eq("status", "Pending")
          .eq("reminder_sent_24h", false)
          .gte("due_date", today)
          .lte("due_date", istDate(now, 2))
          .in("user_id", [...byUser.keys()]);
        for (const t of due ?? []) {
          if (!taskDueForReminder(now, t.due_date, t.due_time)) continue;
          const { data: claimed } = await supabaseAdmin
            .from("tasks")
            .update({ reminder_sent_24h: true })
            .eq("id", t.id)
            .eq("reminder_sent_24h", false)
            .select("id");
          if (!claimed || claimed.length === 0) continue;
          await sendTo(t.user_id, "Due tomorrow", `Due tomorrow: ${t.title}`);
          tasks++;
        }

        return Response.json({ today, tomorrow, classes, tasks });
      },
    },
  },
});
