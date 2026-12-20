const { Redis } = require("@upstash/redis");

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
});

const AREAS = ["Marketing","Content Team","Accountant & HR Team","Operations Team","Vendor Acquisition Team","Customer Support Team","Delivery Team","Purchase Team"];
const STATUSES = ["ontrack", "done", "risk", "blocked"];

function authed(req) {
  const code = process.env.TEAM_CODE;
  return !!code && req.headers["x-team-code"] === code;
}

function guard(req, res) {
  if (!process.env.TEAM_CODE) {
    res.status(500).json({ error: "TEAM_CODE is not set in Vercel environment variables." });
    return false;
  }
  if (!authed(req)) {
    res.status(401).json({ error: "Wrong or missing team code." });
    return false;
  }
  return true;
}

module.exports = { redis, AREAS, STATUSES, guard };
