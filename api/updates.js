const { redis, AREAS, ALL, STATUSES, guard } = require("./_lib");
const { syncUpdate, deleteUpdate } = require("./_sheet");

const parse = (v) => (typeof v === "string" ? JSON.parse(v) : v);

module.exports = async (req, res) => {
  const who = guard(req, res);
  if (!who) return;
  const admin = who.role === "admin";
  try {
    if (req.method === "GET") {
      const all = (await redis.hgetall("updates")) || {};
      let items = Object.entries(all).map(([id, v]) => ({ id, ...parse(v) }));
      if (!admin) items = items.filter((u) => u.area === who.team || u.area === ALL);
      items.sort((a, b) => b.ts - a.ts);
      return res.status(200).json({ items: items.slice(0, 200), role: who.role, team: who.team || null });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    const b = req.body || {};
    const by = String(b.by || "").trim().slice(0, 60);
    if (!by) return res.status(400).json({ error: "Name is required." });

    if (b.action === "create" || b.action === "update") {
      const text = String(b.text || "").trim().slice(0, 2000);
      const area = admin ? b.area : who.team;
      if (!(AREAS.includes(area) || (admin && area === ALL))) return res.status(400).json({ error: "Unknown team." });
      if (!STATUSES.includes(b.status)) return res.status(400).json({ error: "Unknown status." });
      if (!text) return res.status(400).json({ error: "Update text is required." });

      if (b.action === "create") {
        const id = "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const created = { area, status: b.status, text, by, from: admin ? "admin" : "team", ts: Date.now() };
        await redis.hset("updates", { [id]: JSON.stringify(created) });
        await syncUpdate(id, created);
        return res.status(200).json({ ok: true, id });
      }
      const raw = await redis.hget("updates", String(b.id));
      if (!raw) return res.status(404).json({ error: "Update not found." });
      const old = parse(raw);
      const mine = old.from === "team" && old.area === who.team && String(old.by).toLowerCase() === by.toLowerCase();
      if (!admin && !mine) return res.status(403).json({ error: "You can only edit your own update." });
      const upd = { ...old, area: admin ? area : old.area, status: b.status, text, edited: true };
      await redis.hset("updates", { [b.id]: JSON.stringify(upd) });
      await syncUpdate(String(b.id), upd);
      return res.status(200).json({ ok: true });
    }

    if (b.action === "status") {
      if (!STATUSES.includes(b.status)) return res.status(400).json({ error: "Unknown status." });
      const raw = await redis.hget("updates", String(b.id));
      if (!raw) return res.status(404).json({ error: "Update not found." });
      const old = parse(raw);
      if (!admin && old.area !== who.team) return res.status(403).json({ error: "You can only change status on your own team's notes." });
      const st = { ...old, status: b.status, statusBy: by, statusTs: Date.now() };
      await redis.hset("updates", { [b.id]: JSON.stringify(st) });
      await syncUpdate(String(b.id), st);
      return res.status(200).json({ ok: true });
    }

    if (b.action === "reply" || b.action === "delreply") {
      const raw = await redis.hget("updates", String(b.id));
      if (!raw) return res.status(404).json({ error: "Update not found." });
      const old = parse(raw);
      if (!admin && old.area !== who.team && old.area !== ALL) return res.status(403).json({ error: "You can only reply to your own team's notes." });
      const replies = Array.isArray(old.replies) ? old.replies : [];
      if (b.action === "reply") {
        const text = String(b.text || "").trim().slice(0, 1000);
        if (!text) return res.status(400).json({ error: "Reply text is required." });
        if (replies.length >= 100) return res.status(400).json({ error: "Too many replies on this note." });
        replies.push({ rid: "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), by, text, from: admin ? "admin" : "team", ts: Date.now() });
      } else {
        const i = replies.findIndex((r) => r.rid === String(b.rid));
        if (i < 0) return res.status(200).json({ ok: true });
        if (!admin) return res.status(403).json({ error: "Replies cannot be deleted. Post another reply instead." });
        replies.splice(i, 1);
      }
      const rp = { ...old, replies };
      await redis.hset("updates", { [b.id]: JSON.stringify(rp) });
      await syncUpdate(String(b.id), rp);
      return res.status(200).json({ ok: true });
    }

    if (b.action === "delete") {
      const raw = await redis.hget("updates", String(b.id));
      if (!raw) return res.status(200).json({ ok: true });
      const old = parse(raw);
      const mine = old.from === "team" && old.area === who.team && String(old.by).toLowerCase() === by.toLowerCase();
      if (!admin && !mine) return res.status(403).json({ error: "You can only delete your own update." });
      await redis.hdel("updates", String(b.id));
      await deleteUpdate(String(b.id));
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: "Unknown action." });
  } catch (e) {
    return res.status(500).json({ error: "Server error: " + e.message });
  }
};
