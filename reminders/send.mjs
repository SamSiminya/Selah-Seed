// Sends one Selah Seed reminder to the phone saved in the SELAH_PUSH secret.
import webpush from "web-push";

const raw = process.env.SELAH_PUSH;
if (!raw) {
  console.log("SELAH_PUSH secret is not set yet. Turn on reminders in the app and follow its setup steps.");
  process.exit(0);
}
const cfg = JSON.parse(raw);
webpush.setVapidDetails("https://samsiminya.github.io/Selah-Seed-/", cfg.publicKey, cfg.privateKey);

// Pick the slot from the input, or from the time of day in South Africa (UTC+2).
const hour = (new Date().getUTCHours() + 2) % 24;
const slot = process.env.SLOT && process.env.SLOT !== "auto" ? process.env.SLOT : hour < 10 ? "morning" : hour < 16 ? "midday" : "evening";

const MESSAGES = {
  morning: ["Good morning", "Your verse for today is waiting. Thank God for one thing and give Him your day."],
  midday: ["Midday pause", "Selah. Take a breath and ask God for help with what's in front of you."],
  evening: ["Evening reflection", "Look back on today, pray, and write a line or two. Your plant is waiting to be watered."]
};
const [title, body] = MESSAGES[slot] || MESSAGES.morning;

try {
  const res = await webpush.sendNotification(cfg.subscription, JSON.stringify({ title, body, tag: "selah-" + slot }), { TTL: 6 * 3600 });
  console.log(`Sent ${slot} reminder (status ${res.statusCode}).`);
} catch (err) {
  console.error(`Could not send (${err.statusCode || ""}): ${err.body || err.message}`);
  if (err.statusCode === 404 || err.statusCode === 410) console.error("The phone's subscription has expired. Turn reminders on again in the app and update SELAH_PUSH.");
  process.exit(1);
}
