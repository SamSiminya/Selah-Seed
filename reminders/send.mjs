// Sends Selah Seed reminders. Runs every 15 minutes; each phone on the list has its own
// times and time zone, and gets a reminder on the first run after each of its times.
// The list lives in Supabase (see config.json); only this sender, holding the private
// VAPID key from the SELAH_VAPID_PRIVATE secret, can read it.
import webpush from "web-push";
import { readFileSync } from "node:fs";

const cfg = JSON.parse(readFileSync(new URL("./config.json", import.meta.url)));
const priv = process.env.SELAH_VAPID_PRIVATE;

const MESSAGES = {
  morning: ["Good morning", "Your verse for today is waiting. Thank God for one thing and give Him your day."],
  midday: ["Midday pause", "Selah. Take a breath and ask God for help with what's in front of you."],
  evening: ["Evening reflection", "Look back on today, pray, and write a line or two. Your plant is waiting."]
};
// Phones that haven't chosen times get the original three.
const DEFAULT_TIMES = [{ s: "morning", t: "06:15" }, { s: "midday", t: "12:15" }, { s: "evening", t: "20:15" }];
const DEFAULT_TZ = "Africa/Johannesburg";
// A reminder is sent on the first run within this many minutes after its time
// (GitHub sometimes starts scheduled runs late or skips one).
const WINDOW = 50;
const payloadFor = slot => { const [title, body] = MESSAGES[slot] || MESSAGES.morning; return JSON.stringify({ title, body, tag: "selah-" + slot }); };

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

// Local date and minutes since midnight in a time zone.
const now = process.env.NOW ? new Date(process.env.NOW) : new Date();
function localParts(date, tz) {
  let parts;
  try { parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date); }
  catch { return null; }
  const g = t => parts.find(p => p.type === t).value;
  return { day: `${g("year")}-${g("month")}-${g("day")}`, min: +g("hour") * 60 + +g("minute") };
}
// Which of this phone's reminders are due now: [{slot, day}]
function due(row) {
  const tz = row.tz || DEFAULT_TZ;
  const here = localParts(now, tz) || localParts(now, DEFAULT_TZ);
  const earlier = localParts(new Date(now - 24 * 3600e3), tz) || here;
  const times = Array.isArray(row.times) ? row.times : DEFAULT_TIMES;
  const out = [];
  for (const x of times) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(x && x.t || "");
    if (!m || !MESSAGES[x.s]) continue;
    const target = +m[1] * 60 + +m[2];
    let diff = here.min - target, day = here.day;
    if (diff < 0) { diff += 1440; day = earlier.day; } // a late-evening time checked just after midnight
    if (diff <= WINDOW && (row.sent || {})[x.s] !== day) out.push({ slot: x.s, day });
  }
  return out;
}

const forced = process.env.SLOT && process.env.SLOT !== "auto" ? process.env.SLOT : null;
const subs = await rpc("selah_list_subs", { token: priv });
let sent = 0, removed = 0, failed = 0;
for (const row of subs) {
  const jobs = forced ? [{ slot: forced, day: null }] : due(row);
  if (!jobs.length) continue;
  const mark = { ...(row.sent || {}) };
  let gone = false;
  for (const job of jobs.slice(-1)) { // if several are due at once, send just the latest
    try {
      await webpush.sendNotification(row.sub, payloadFor(job.slot), { TTL: 3 * 3600, urgency: "high" });
      sent++;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) { await rpc("selah_remove_sub", { token: priv, ep: row.endpoint }); removed++; gone = true; }
      else { failed++; console.error(`Could not send (${err.statusCode || ""}): ${err.body || err.message}`); }
    }
  }
  if (!forced && !gone) {
    for (const job of jobs) mark[job.slot] = job.day; // don't send the skipped ones later either
    await rpc("selah_mark_sent", { token: priv, ep: row.endpoint, s: mark });
  }
}
console.log(`${forced ? forced + " test" : "Scheduled check"}: sent ${sent}, removed ${removed} expired, ${failed} failed, ${subs.length} phone(s) on the list.`);
