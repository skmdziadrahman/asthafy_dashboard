const { Redis } = require("@upstash/redis");

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
});

const AREAS = ["Marketing","Content Team","Accountant & HR Team","Operations Team","Vendor Acquisition Team","Customer Support Team","Delivery Team","Purchase Team"];
const STATUSES = ["ontrack", "done", "risk", "blocked"];

function roleOf(req) {
  const given = req.headers["x-team-code"];
  if (!given) return null;
  if (process.env.ADMIN_CODE && given === process.env.ADMIN_CODE) return "admin";
  if (process.env.TEAM_CODE && given === process.env.TEAM_CODE) return "member";
  return null;
}

// Returns the role ("admin" or "member"), or null after sending an error response.
function guard(req, res) {
  if (!process.env.TEAM_CODE) {
    res.status(500).json({ error: "TEAM_CODE is not set in Vercel environment variables." });
    return null;
  }
  const role = roleOf(req);
  if (!role) {
    res.status(401).json({ error: "Wrong or missing code." });
    return null;
  }
  return role;
}

module.exports = { redis, AREAS, STATUSES, guard };
