// Optional mirror of dashboard data into one Google Sheet through an Apps Script web app.
// Does nothing unless SHEET_WEBHOOK_URL and SHEET_SECRET are set in Vercel.
const LABEL = { inprogress: "In progress", ontrack: "In progress", running: "Running", done: "Done", completed: "Completed", weekly: "Weekly Done", risk: "At risk", blocked: "Blocked" };
const dt = (ts) => (ts ? new Date(ts).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : "");

function updateRow(id, u) {
  const replies = Array.isArray(u.replies) ? u.replies : [];
  const last = Math.max(u.ts || 0, u.statusTs || 0, replies.length ? replies[replies.length - 1].ts || 0 : 0);
  return {
    id,
    team: u.area,
    from: u.from === "admin" ? "Admin" : "Team",
    by: u.by || "",
    status: LABEL[u.status] || u.status,
    statusBy: u.statusBy || "",
    note: u.text,
    posted: dt(u.ts),
    lastChange: dt(last),
    edited: u.edited ? "Yes" : "",
    replyCount: replies.length,
    replies: replies.map((r) => dt(r.ts) + " | " + r.by + ": " + r.text).join("\n"),
  };
}
const metricRow = (date, m) => ({ date, orders: m.orders, sales: m.sales, ads: m.ads, by: m.by || "", entered: dt(m.ts) });

async function send(payload, ms) {
  const url = process.env.SHEET_WEBHOOK_URL, secret = process.env.SHEET_SECRET;
  if (!url || !secret) return { skipped: true };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 8000);
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "text/plain;charset=utf-8" }, body: JSON.stringify({ secret, ...payload }), signal: ctl.signal });
    const txt = await r.text();
    let j = null;
    try { j = JSON.parse(txt); } catch (e) {}
    if (r.ok && j && j.ok) return { ok: true };
    let why = "HTTP " + r.status;
    if (j && j.error) why += ", script says: " + j.error;
    else if (!j) why += ", the reply was not from the script (" + txt.replace(/\s+/g, " ").slice(0, 80) + "). The web app access must be set to Anyone.";
    return { ok: false, error: why };
  } catch (e) {
    return { error: String(e.message || e) };
  } finally {
    clearTimeout(t);
  }
}
module.exports = {
  syncUpdate: (id, u) => send({ type: "update", row: updateRow(id, u) }),
  deleteUpdate: (id) => send({ type: "delete", id }),
  syncMetric: (date, m) => send({ type: "metric", row: metricRow(date, m) }),
  syncAll: (updates, metrics) => send({ type: "bulk", updates: updates.map(([id, u]) => updateRow(id, u)), metrics: Object.entries(metrics).map(([d, m]) => metricRow(d, m)) }, 55000),
};
