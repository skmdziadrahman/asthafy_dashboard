const { redis, guard } = require("./_lib");
const { syncAll } = require("./_sheet");
const parse = (v) => (typeof v === "string" ? JSON.parse(v) : v);

module.exports = async (req, res) => {
  const who = guard(req, res);
  if (!who) return;
  if (who.role !== "admin") return res.status(403).json({ error: "Admin only." });
  if (!process.env.SHEET_WEBHOOK_URL || !process.env.SHEET_SECRET) return res.status(400).json({ error: "Sheet is not connected yet. Add SHEET_WEBHOOK_URL and SHEET_SECRET in Vercel." });
  try {
    const u = Object.entries((await redis.hgetall("updates")) || {}).map(([id, v]) => [id, parse(v)]).sort((a, b) => a[1].ts - b[1].ts);
    const m = {};
    for (const [d, v] of Object.entries((await redis.hgetall("metrics")) || {})) m[d] = parse(v);
    const r = await syncAll(u, m);
    if (!r.ok) return res.status(502).json({ error: "The sheet did not accept the data. " + (r.error || "Check the Apps Script deployment and secret.") });
    return res.status(200).json({ ok: true, notes: u.length, days: Object.keys(m).length });
  } catch (e) {
    return res.status(500).json({ error: "Server error: " + e.message });
  }
};
