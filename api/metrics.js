const { redis, guard } = require("./_lib");
const { syncMetric } = require("./_sheet");

module.exports = async (req, res) => {
  const who = guard(req, res);
  if (!who) return;
  if (who.role !== "admin") return res.status(403).json({ error: "Daily numbers are for the admin only." });
  try {
    if (req.method === "GET") {
      const all = (await redis.hgetall("metrics")) || {};
      const items = {};
      for (const [d, v] of Object.entries(all)) items[d] = typeof v === "string" ? JSON.parse(v) : v;
      return res.status(200).json({ items });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    const b = req.body || {};
    const date = String(b.date || "");
    const nums = [b.orders, b.sales, b.ads].map(Number);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: "Bad date." });
    if (nums.some((n) => !Number.isFinite(n) || n < 0 || n > 1e9)) return res.status(400).json({ error: "Numbers must be 0 or more." });
    const row = { orders: nums[0], sales: nums[1], ads: nums[2], by: String(b.by || "Someone").slice(0, 60), ts: Date.now() };
    await redis.hset("metrics", { [date]: JSON.stringify(row) });
    await syncMetric(date, row);
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: "Server error: " + e.message });
  }
};
