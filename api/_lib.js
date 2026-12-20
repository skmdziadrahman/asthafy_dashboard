const { Redis } = require("@upstash/redis");

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
});

const AREAS = ["Marketing","Content Team","Accountant & HR Team","Operations Team","Vendor Acquisition Team","Customer Support Team","Delivery Team","Purchase Team"];
const ALL = "All teams";
const STATUSES = ["inprogress", "running", "done", "completed", "weekly", "risk", "blocked", "ontrack"];

function teamCodes() {
  try { return JSON.parse(process.env.TEAM_CODES || "{}"); } catch (e) { return null; }
}

// Returns { role: "admin" } or { role: "team", team } or null after sending an error.
function guard(req, res) {
  const codes = teamCodes();
  if (!process.env.ADMIN_CODE || !codes || !Object.keys(codes).length) {
    res.status(500).json({ error: "ADMIN_CODE or TEAM_CODES is missing or not valid JSON in Vercel environment variables." });
    return null;
  }
  const given = req.headers["x-team-code"];
  if (given && given === process.env.ADMIN_CODE) return { role: "admin" };
  if (given) {
    for (const [team, code] of Object.entries(codes)) {
      if (AREAS.includes(team) && given === code) return { role: "team", team };
    }
  }
  res.status(401).json({ error: "Wrong or missing code." });
  return null;
}

module.exports = { redis, AREAS, ALL, STATUSES, guard };
