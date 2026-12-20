const { redis, AREAS, STATUSES, guard } = require("./_lib");

module.exports = async (req, res) => {
  const role = guard(req, res);
  if (!role) return;
  try {
    if (req.method === "GET") {
      const all = (await redis.hgetall("updates")) || {};
      const items = Object.entries(all)
        .map(([id, v]) => ({ id, ...(typeof v === "string" ? JSON.parse(v) : v) }))
        .sort((a, b) => b.ts - a.ts)
        .slice(0, 200);
      return res.status(200).json({ items, role });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    const b = req.body || {};
    const by = String(b.by || "").trim().slice(0, 60);
    if (!by) return res.status(400).json({ error: "Name is required." });

    if (b.action === "create" || b.action === "update") {
      const text = String(b.text || "").trim().slice(0, 2000);
      if (!AREAS.includes(b.area)) return res.status(400).json({ error: "Unknown team." });
      if (!STATUSES.includes(b.status)) return res.status(400).json({ error: "Unknown status." });
      if (!text) return res.status(400).json({ error: "Update text is required." });

      if (b.action === "create") {
        const id = "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        await redis.hset("updates", { [id]: JSON.stringify({ area: b.area, status: b.status, text, by, ts: Date.now() }) });
        return res.status(200).json({ ok: true, id });
      }
      const raw = await redis.hget("updates", String(b.id));
      if (!raw) return res.status(404).json({ error: "Update not found." });
      const old = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (role !== "admin" && String(old.by).toLowerCase() !== by.toLowerCase()) return res.status(403).json({ error: "You can only edit your own update." });
      await redis.hset("updates", { [b.id]: JSON.stringify({ ...old, area: b.area, status: b.status, text, edited: true }) });
      return res.status(200).json({ ok: true });
    }

    if (b.action === "delete") {
      const raw = await redis.hget("updates", String(b.id));
      if (!raw) return res.status(200).json({ ok: true });
      const old = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (role !== "admin" && String(old.by).toLowerCase() !== by.toLowerCase()) return res.status(403).json({ error: "You can only delete your own update." });
      await redis.hdel("updates", String(b.id));
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: "Unknown action." });
  } catch (e) {
    return res.status(500).json({ error: "Server error: " + e.message });
  }
};
