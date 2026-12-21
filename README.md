# Asthafy team dashboard (Vercel)

Static page (`index.html`) plus two API functions (`api/updates.js`, `api/metrics.js`).
Data lives in Upstash Redis. Access is protected by one shared team code.

## Deploy
1. Put this folder in a Git repo (or use `vercel` CLI) and import it as a new Vercel project. No build settings needed.
2. In the Vercel project: Storage > Marketplace > Upstash Redis > create a free database and connect it to the project.
   This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` automatically.
3. Project Settings > Environment Variables: add `ADMIN_CODE` (your own code) and `TEAM_CODES` (one JSON line with each team code). Redeploy.
4. Settings > Domains: add `team.asthafy.com` and create the DNS record Vercel shows.
5. Share the link and the code with the team.

To change the code later, edit `TEAM_CODE` and redeploy.

## Google Sheet copy of all data (optional)
1. Open the Google Sheet, Extensions > Apps Script, paste `apps-script/Code.gs`, set `SECRET` to a long random text.
2. Deploy > New deployment > Web app > Execute as Me, access Anyone > Deploy. Authorize, copy the Web app URL.
3. In Vercel add `SHEET_WEBHOOK_URL` (that URL) and `SHEET_SECRET` (the same text as SECRET). Redeploy.
4. Open the dashboard as admin and click "Send all to Sheet" once to copy existing notes and numbers. After that every new note, reply, status change and daily number is copied automatically.
