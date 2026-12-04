# My Job Tracker (MERN)

A personal app that collects job postings from **ProtocolJobs**, scores each one against **your resume**, stores them in MongoDB, and gives you a dashboard to track your applications (New → Viewed → In Progress → Applied, plus notes).

```
job_project/
├── client/            React 18 + Vite + Tailwind dashboard
├── server/            Node.js + Express + Mongoose API
├── start-dev.bat      Starts both apps on Windows
└── README.md
```

---

## 1. Requirements

| Tool | Version | Check |
|------|---------|-------|
| Node.js | 18.17 or newer (tested on 22) | `node -v` |
| MongoDB | Local Community Server **or** an Atlas cluster | Windows service "MongoDB" running, or an Atlas URI |

## 2. First-time setup (Windows, PowerShell)

```powershell
cd D:\gopi\job_project\server
npm install
```

```powershell
cd D:\gopi\job_project\client
npm install
```

### Configure the server

`server/.env` already exists on this machine. To set it up somewhere else, copy the template and fill it in:

```powershell
Copy-Item D:\gopi\job_project\server\.env.example D:\gopi\job_project\server\.env
```

| Variable | Purpose |
|----------|---------|
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/company` (local) or your Atlas URI. Jobs go into the **`protocol_ai`** collection. |
| `MONGODB_DB_NAME` | Optional database name (`company`). Needed when the URI has no `/company` in it, as with an Atlas URI copied from Compass. |
| `JOB_ALLOWED_STATES` | States whose jobs are kept. Default `TAMIL_NADU,KERALA,KARNATAKA`. |
| `JOB_MAX_MIN_EXPERIENCE_YEARS` | Jobs whose minimum experience is above this are skipped. Default `2` (keeps 0–2, 1–3, 2–5; drops 3–5, 3–10). |
| `JOB_ALLOW_REMOTE` | Keep remote jobs outside those states. Default `true`. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Your login. The account is created (or its password updated) every time the server starts. Only a bcrypt hash is stored. |
| `JWT_SECRET` | Long random string that signs the login session. |
| `PROTOCOL_JOBS_COOKIE` | Optional. Your ProtocolJobs browser session (see step 4). Can also be pasted in the app. |
| `PROTOCOL_JOBS_DOMAINS` / `_EXPERIENCE_BANDS` / `_LOCATIONS` | Search filters sent to ProtocolJobs. Defaults: `fullstack,backend,frontend` / `zeroThree` / `BENGALURU,CHENNAI,COIMBATORE,KOCHI,TRIVANDRUM,ERODE` (the ProtocolJobs city codes in Tamil Nadu, Kerala and Karnataka). |
| `COLLECTION_*` | Page size (max 20), max pages, max run time, delay between pages, retries. |

Credentials live only in `server/.env`, which is git-ignored. The React app never sees them.

## 3. Run it

Double-click **`start-dev.bat`**, or start the two apps yourself in two terminals:

```powershell
cd D:\gopi\job_project\server; npm run dev
```

```powershell
cd D:\gopi\job_project\client; npm run dev
```

Open **http://localhost:5173** and sign in with the email and password from `server/.env`.

## 4. Connect ProtocolJobs (one time, then whenever the session expires)

ProtocolJobs' search API only answers signed-in users (otherwise it returns `401 Unauthorized user!`), and it authenticates with your **browser session cookie**:

1. Sign in at https://app.protocoljobs.ai and open the Jobs dashboard.
2. Press **F12**, open **Network**, type `search` in the filter box, then click **Load more roles** on the page.
3. Click the `jobs/search` request, then **Headers → Request Headers**, and copy the whole value of **`cookie`**.
4. In My Job Tracker, click **Setup → ProtocolJobs session**, paste it, **Save**, then **Test connection**.

The cookie is stored in your local MongoDB (`app_settings`) and is only ever sent to `api.protocoljobs.ai`. When collection fails with a 401/403 message, paste a fresh cookie.

## 5. Upload your resume

**Setup → Resume profile → Upload** (PDF, DOCX or TXT). The server extracts:

* skills grouped as languages, frontend, backend, frameworks, databases, cloud, DevOps, tools, testing, practices and AI tooling
* years of experience (from the date ranges in your Experience section), current title and company, and responsibilities
* projects, industry/domain experience and education

The profile is saved once (keyed by a hash of the resume text). Uploading the same file again reuses it. Uploading a new resume re-scores every stored job in the background.

## 6. Collect jobs

Click **Collect Data**. On the server:

1. Requests page 1 with `cursor: null`, then keeps requesting with `pageInfo.nextCursor` until the cursor is empty, a page is empty, or a page has only records already seen in this run. `totalCount` is shown for reference only and is never used as a stop condition.
2. **Saves every page to MongoDB before asking for the next one**, so a failure midway loses nothing. A failed or cancelled run can be continued with **Resume from last page**.
3. Retries network errors, 429 and 5xx responses with exponential backoff (1s, 2s, 4s… plus jitter) and honours `Retry-After`. 401/403 stop immediately with a clear message.
4. Tracks every cursor it has used, so a repeated cursor cannot cause an infinite loop. Also stops at `COLLECTION_MAX_PAGES` or `COLLECTION_MAX_DURATION_MINUTES`.
5. Requests are sequential, with a short delay between pages.
6. Runs in the server process: you can leave the page or close the tab, and the dashboard picks up progress again from `GET /api/collection/status`. Only one run can be active at a time.

At the end you get a summary: total fetched, new inserted, existing skipped/updated, **filtered out**, and the strong/moderate/low split of the relevant new jobs.

### Which jobs are stored

ProtocolJobs ignores most search filters and returns many jobs marked `beyondFilters` (other states, 5+ years). Each job is checked before it is saved:

* **Location:** at least one location in `JOB_ALLOWED_STATES` (Tamil Nadu, Kerala, Karnataka), or a remote job when `JOB_ALLOW_REMOTE=true`.
* **Experience:** the job's minimum experience (from `experience.minValue`, else the experience band) is at most `JOB_MAX_MIN_EXPERIENCE_YEARS` (2).

Jobs that fail are not stored and are counted as **Filtered out**. Jobs already in the database that fail are hidden from the list instead of deleted, unless you have changed their status or written insights; those always stay visible.

### Duplicate prevention

* Unique index `{ externalJobId: 1 }` on `protocol_ai`.
* Every page is written with `bulkWrite` `updateOne` + `upsert` keyed on `externalJobId`, so the same job can never be inserted twice, even if two writes race (a duplicate-key race is retried as an update).
* `$set` touches only API-owned data (`jobData`, publish timestamps, derived fields, resume analysis). Your `applicationTracking` (status, insights, `appliedAt`, history) and `collectedAt` are written with `$setOnInsert` and are never overwritten.
* `jobData` is replaced only when the API's copy actually changed (a hash comparison).

## 7. Dashboard

* **Freshness:** 1h · 5h (default) · 12h · 24h · 48h · 72h · 1w · 2w. It filters on `timestamps.firstPublishedEpoch`, the original posting time from the API, not when the job was collected.
* **Stats:** total, newly collected (last run), strong matches, viewed, in progress, applied. Click a card to filter the list.
* **Matched jobs / Unmatched jobs:** the main list shows only jobs that fit you: a target role, in Tamil Nadu / Kerala / Karnataka (or remote), not a senior/lead title, and a **minimum experience you already have** (with 1.3 yrs: 0–2, 0–3, 1–2, 1–4, 0–5 fit; 2–4 or 2+ do not). Everything else that was stored goes into the separate, collapsible **Unmatched jobs** box, with the reason on each card. Both use the same filters.
* **Filters:** text search (title, company, city, skills), company, location, domain, status, minimum resume match %, sort order. Results are paged on the server, 10 per page.
* **Job card:** logo, title, company, city, work mode, domain, experience, salary, posting time, API match vs. resume match, label and confidence, matching and missing skills, a "Why this score" breakdown, a status dropdown, an **Insights** box with Save, a link to the posting, and Delete.
* **Delete** offers two choices. **Remove** is a soft delete: the job is hidden and later collections do not bring it back. **Delete permanently** erases the document.

## 8. How the resume match works

The score runs from 0 to 100 and does **not** use ProtocolJobs' `matchScore` (that one is stored separately as the API match):

| Part | Points | What it checks |
|------|-------:|----------------|
| Role fit | 30 | Title against your target roles (Full Stack, .NET, React, Node.js, JavaScript, Backend, Frontend, Software Engineer). Different tracks (iOS, data science, QA, DevOps…) are flagged as off-track. |
| Skills | 35 | Skills found in the job, split into **mandatory** (must/required/strong…) and **optional** (nice to have/preferred/plus…). Close equivalents earn partial credit (React→Angular/Next.js, Azure→AWS, PostgreSQL→MySQL…). Missing optional skills never sink a job on their own. |
| Experience | 20 | The job's experience bands (e.g. `zeroThree` = 0–3 yrs) against your computed experience. Roles needing much more experience are penalised and capped. |
| Location | 10 | Chennai or Bengaluru get full points, anywhere else in Tamil Nadu / Kerala / Karnataka or remote gets 8. |
| Domain | 5 | fullstack, backend or frontend. |

Seniority words in the title (Senior, Lead, Architect, Principal) apply a penalty. A job outside the location or experience rules is capped at 40, and a job whose minimum experience is above yours is capped at 65; neither is ever a match. The label is **strong** at 75 or more, **moderate** at 55 or more, otherwise **low**.

The ProtocolJobs search response usually has **no full job description**. In that case the app does not invent requirements: it judges skills from the title and any listed fields only, marks the result **low confidence**, and says so in the explanation. Open the posting to confirm.

## 9. REST API

All routes except `/api/health` and `/api/auth/login` need the login session (an httpOnly cookie, or `Authorization: Bearer <token>`).

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/login` | `{ email, password }` sets the session cookie |
| POST | `/api/auth/logout` | Clears the session |
| GET | `/api/auth/me` | Current user |
| POST | `/api/collection/start` | Start a run (`{ "resumeFromLastCursor": true }` to continue a failed run). Returns 202, or 409 if one is already running. |
| GET | `/api/collection/status` | Live progress, or the last run |
| POST | `/api/collection/cancel` | Stop the current run (pages already saved are kept) |
| GET | `/api/collection/history` | Last 20 runs |
| GET | `/api/jobs` | `freshness, search, company, location, domain, status, label, minMatch, scope (matched | unmatched | all), runId, sort, page, limit` |
| GET | `/api/jobs/filters` | Distinct companies, cities and domains in the freshness window |
| GET | `/api/jobs/:id` | Full document, including the original API object |
| PATCH | `/api/jobs/:id/status` | `{ status: "new" \| "viewed" \| "in_progress" \| "applied" }` |
| PATCH | `/api/jobs/:id/insights` | `{ insights: "…" }` |
| DELETE | `/api/jobs/:id` | Soft delete; `?permanent=true` to erase |
| GET | `/api/dashboard/stats` | `?freshness=5h&scope=relevant`: counts for the window, all time, and the last run |
| POST | `/api/resume/upload` | multipart field `resume` (`?force=true` to re-parse the same file) |
| GET | `/api/resume/profile` | Extracted candidate profile |
| POST | `/api/resume/reanalyze` | Re-score all stored jobs |
| GET / PUT | `/api/settings/protocoljobs` | Session cookie status and search filters (the cookie value is never returned) |
| POST | `/api/settings/protocoljobs/test` | One small request to check the session works |

## 10. MongoDB collections (database `company`)

| Collection | Contents |
|------------|----------|
| `protocol_ai` | One document per job: `externalJobId`, `source`, **`jobData`** (the complete original API object, unmodified), `timestamps` (ISO + epoch ms for first/last published, collected, last seen), `derived` (normalised fields for filtering), `resumeAnalysis`, `applicationTracking`, `isDeleted` |
| `resume_profiles` | The parsed candidate profile (the active one has `isActive: true`) |
| `collection_runs` | Every collection run with progress, the per-page log, cursors and errors |
| `users` | The login account (bcrypt hash) |
| `app_settings` | ProtocolJobs cookie and filters saved from the UI |

Timestamps are converted with `Date.parse(iso)`, which handles the trailing `Z` as UTC. For example, `2026-12-03T11:22:16.683Z` becomes `1796296936683`.

## 11. Maintenance scripts

Run from `D:gopijob_projectserver`:

| Command | What it does |
|---------|--------------|
| `npm run reanalyze` | Re-parses your active resume with the current parser, re-scores every stored job and re-applies the location/experience rules. Tracking data is untouched. Run it after changing `JOB_*` settings or updating the app. |
| `npm run copy-data` | Copies your jobs (only those that pass the rules), resume profile, settings and run history from the local database (`mongodb://127.0.0.1:27017/company`) into the database in `MONGODB_URI`. Existing documents are never overwritten. Pass another source URI after `--` to copy from somewhere else. |

### Moving to MongoDB Atlas

1. In Compass, copy your Atlas connection string (the **…** menu on the connection → **Copy connection string**).
2. In `server/.env` set `MONGODB_URI=<that string>` and `MONGODB_DB_NAME=company`.
3. In Atlas → **Network Access**, allow your current IP address.
4. Restart the server, then run `npm run copy-data` and `npm run reanalyze`.

## 12. Deploy (Vercel + Render)

The React app goes on **Vercel**, the API on **Render**, the data stays in **MongoDB Atlas**. Vercel forwards every `/api/*` request to Render (`client/vercel.json`), so the browser sees one site and the httpOnly login cookie works without cross-site cookie problems.

### 0. Put the project on GitHub

Both services deploy from a GitHub repository. `server/.env` is git-ignored and must never be pushed.

```powershell
cd D:gopijob_project; git init; git add .; git commit -m "Job tracker"
```

Create an empty **private** repository on GitHub, then run the two commands GitHub shows (`git remote add origin …` and `git push -u origin main`).

### 1. MongoDB Atlas

**Network Access → Add IP Address → Allow access from anywhere (0.0.0.0/0).** Render's free plan has no fixed outbound IP. The database stays protected by its username and password.

### 2. API on Render

1. https://dashboard.render.com → **New → Blueprint** → connect the GitHub repository. Render reads `render.yaml` and creates the **job-tracker-api** web service (Node 22, root `server`, `npm ci --omit=dev`, `npm start`, health check `/api/health`).
2. It asks for the values that are not in git:

   | Variable | Value |
   |----------|-------|
   | `MONGODB_URI` | Your Atlas connection string (the one in `server/.env`) |
   | `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Your login |
   | `CLIENT_ORIGIN` | Your Vercel URL (fill in after step 3, e.g. `https://my-job-tracker.vercel.app`) |

   `JWT_SECRET` is generated by Render. `NODE_ENV=production`, `MONGODB_DB_NAME=company` and the `JOB_*` filters are already set.
3. After the deploy, open `https://<your-service>.onrender.com/api/health`; it should return `"db":"connected"`.
4. **Note the service URL.** If it is not exactly `https://job-tracker-api.onrender.com` (Render adds a suffix when the name is taken), put your URL in `client/vercel.json` (the `/api/:path*` destination), commit and push.

### 3. Client on Vercel

1. https://vercel.com/new → import the same repository.
2. **Root Directory: `client`**. Framework, build command (`npm run build`) and output (`dist`) come from `client/vercel.json`. No environment variables are needed: leave `VITE_API_BASE_URL` unset so the app calls `/api` on its own domain.
3. Deploy, then copy the URL into Render's `CLIENT_ORIGIN` and let Render redeploy.

### Things to know

* **Free Render instances sleep** after 15 minutes without requests; the first request then takes up to a minute (the app waits up to 90 s). A collection keeps the server awake while the page is open; if the server sleeps or redeploys mid-run, the run is marked *interrupted* and **Resume from last page** continues it.
* **ProtocolJobs session:** paste the cookie again in **Setup** on the deployed site if it is not already in the database, then **Test connection**. ProtocolJobs could treat requests from a cloud server differently from your PC; if the test fails there but works locally, collect locally (both use the same Atlas database).
* Every push to the main branch redeploys both services.
* Resume uploads go through Vercel's proxy, which accepts requests up to about 4.5 MB.

## 13. Adding another job source later

Each source gets its own collection:

1. Add it to `config.collections` in `server/src/config/env.js` (e.g. `linkedin: 'linkedin_jobs'`). `getJobModel('linkedin')` then works for every jobs route via `?source=linkedin`.
2. Add a client + collection service next to `server/src/services/protocoljobs/`.
3. Add a sidebar entry in `client/src/components/Sidebar.jsx` and a route in `client/src/App.jsx`.

## 14. Troubleshooting

| Symptom | Fix |
|---------|-----|
| `Cannot reach the server` in the browser | Start the API (`cd server; npm run dev`) and check port 5000 is free. |
| `MongoServerSelectionError` on start | Start the **MongoDB** Windows service (`services.msc`), or check `MONGODB_URI`. |
| Collection fails with 401/403 | The ProtocolJobs session expired. Paste a fresh cookie in Setup. |
| Collection stops with "Cursor repeated" or "only records already fetched" | The API has no more distinct pages for these filters. This is expected. |
| Resume text could not be read | The PDF is a scanned image. Upload the DOCX or a text-based PDF. |
| Compass shows 0 documents in `protocol_ai` | Compass is looking at a different database than the app. The server prints the host and database it uses when it starts. See *Moving to MongoDB Atlas*. |
| Jobs from other states or needing 3+ years | Restart the server with the current code and run `npm run reanalyze`. |
| Forgot the password | Change `ADMIN_PASSWORD` in `server/.env` and restart the server. |
