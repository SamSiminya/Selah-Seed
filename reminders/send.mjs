// Sends one Selah Seed reminder to every phone that turned reminders on.
// The list lives in Supabase (see config.json); only this sender, holding the
// private VAPID key from the SELAH_VAPID_PRIVATE secret, can read it.
import webpush from "web-push";
import { readFileSync } from "node:fs";

const cfg = JSON.parse(readFileSync(new URL("./config.json", import.meta.url)));
const priv = process.env.SELAH_VAPID_PRIVATE;


// Pick the slot from the input, or from the time of day in South Africa (UTC+2).
const hour = (new Date().getUTCHours() + 2) % 24;
const slot = process.env.SLOT && process.env.SLOT !== "auto" ? process.env.SLOT : hour < 10 ? "morning" : hour < 16 ? "midday" : "evening";
const MESSAGES = {
  morning: ["Good morning", "Your verse for today is waiting. Thank God for one thing and give Him your day."],
  midday: ["Midday pause", "Selah. Take a breath and ask God for help with what's in front of you."],
  evening: ["Evening reflection", "Look back on today, pray, and write a line or two. Your plant is waiting."]
};
const [title, body] = MESSAGES[slot] || MESSAGES.morning;
const payload = JSON.stringify({ title, body, tag: "selah-" + slot });

// Older single-phone setup from the first version (secret SELAH_PUSH). Harmless once that phone re-subscribes.
if (process.env.SELAH_PUSH) {
  try {
    const old = JSON.parse(process.env.SELAH_PUSH);
    await webpush.sendNotification(old.subscription, payload, { TTL: 6 * 3600, vapidDetails: { subject: "https://samsiminya.github.io/Selah-Seed/", publicKey: old.publicKey, privateKey: old.privateKey } });
    console.log("Sent to the original test phone.");
  } catch (err) { console.log(`Original test phone not reached (${err.statusCode || err.message}).`); }
}

if (!priv || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
  console.log("Reminders are not set up yet (missing SELAH_VAPID_PRIVATE secret or Supabase settings).");
  process.exit(0);
}
webpush.setVapidDetails("https://samsiminya.github.io/Selah-Seed/", cfg.vapidPublicKey, priv);


const rpc = async (fn, body) => {
  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: cfg.supabaseAnonKey, ...(cfg.supabaseAnonKey.startsWith("eyJ") ? { Authorization: `Bearer ${cfg.supabaseAnonKey}` } : {}), "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`${fn} failed: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
};

const subs = await rpc("selah_list_subs", { token: priv });
let sent = 0, removed = 0, failed = 0;
for (const row of subs) {
  try {
    await webpush.sendNotification(row.sub, payload, { TTL: 6 * 3600 });
    sent++;
  } catch (err) {
    if (err.statusCode === 404 || err.statusCode === 410) { await rpc("selah_remove_sub", { token: priv, ep: row.endpoint }); removed++; }
    else { failed++; console.error(`Could not send (${err.statusCode || ""}): ${err.body || err.message}`); }
  }
}
console.log(`${slot} reminder: sent to ${sent} phone(s), removed ${removed} expired, ${failed} failed.`);
