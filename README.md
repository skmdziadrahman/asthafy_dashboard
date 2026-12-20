# Asthafy team dashboard (Vercel)

Static page (`index.html`) plus two API functions (`api/updates.js`, `api/metrics.js`).
Data lives in Upstash Redis. Access is protected by one shared team code.

## Deploy
1. Put this folder in a Git repo (or use `vercel` CLI) and import it as a new Vercel project. No build settings needed.
2. In the Vercel project: Storage > Marketplace > Upstash Redis > create a free database and connect it to the project.
   This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` automatically.
3. Project Settings > Environment Variables: add `TEAM_CODE` (the code your team types) and `ADMIN_CODE` (your own code, gives edit and delete rights on every update). Redeploy.
4. Settings > Domains: add `team.asthafy.com` and create the DNS record Vercel shows.
5. Share the link and the code with the team.

To change the code later, edit `TEAM_CODE` and redeploy.
