# Deploying ResearchMind: Vercel (website) + Render (API) + MongoDB Atlas (database)

## How the pieces fit

```
Browser ──▶ Vercel ───────────────▶ Render (Docker container)
            serves the React site     Express API + Python agents ──▶ OpenAI, Tavily
            forwards /api/* ────────▶                            └──▶ MongoDB Atlas
```

**Why Vercel forwards `/api/*` instead of the browser calling Render directly:** the login cookie belongs to one website address. If the site is on `vercel.app` and the API on `onrender.com`, browsers treat the cookie as "third-party" and Safari (and sometimes Chrome) silently drop it, so login would look broken for many visitors. With the forwarding rule, the browser only ever talks to your Vercel address, and the cookie works everywhere.

**Why Render uses Docker:** the API needs Node.js *and* Python in the same place. The `Dockerfile` in this repo sets up both.

You will do the steps in this order, because each one needs an address from the previous one:
**GitHub → MongoDB Atlas → Render → Vercel → one small update on Render.**

---

## 1. Put the project on GitHub

Both Vercel and Render deploy from a GitHub repository.

```bash
cd Multi-agent-research-system-main
git init
git add .
git commit -m "ResearchMind"
# create an empty repo on github.com, then:
git remote add origin https://github.com/<your-username>/researchmind.git
git branch -M main
git push -u origin main
```

Before you push, check that `git status` does **not** list any `.env` file. The `.gitignore` already excludes them. Your OpenAI and Tavily keys must never go on GitHub.

## 2. Create the database (MongoDB Atlas, free)

1. Create a free account at mongodb.com/atlas and create a **free (M0) cluster**.
2. **Database Access** → add a database user with a password (save it).
3. **Network Access** → add the IP address `0.0.0.0/0` ("allow from anywhere"). Render's free plan does not have a fixed IP address, so Atlas cannot be told which one to allow. The database user and password are what protect it.
4. **Connect → Drivers** → copy the connection string. It looks like:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`
   Put `/researchmind` before the `?` so it names the database, and replace `PASSWORD` with your real one (special characters in the password must be URL-encoded):
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/researchmind?retryWrites=true&w=majority`

## 3. Deploy the API on Render

1. On render.com: **New → Blueprint**, connect your GitHub repo. Render reads `render.yaml` and proposes a web service called `researchmind-api`.
2. Render asks you for four values (they are secrets, so they are not stored in the repo):

   | Name | What to enter |
   |---|---|
   | `MONGODB_URI` | the connection string from step 2 |
   | `OPENAI_API_KEY` | your OpenAI key |
   | `TAVILY_API_KEY` | your Tavily key |
   | `CLIENT_ORIGIN` | `https://placeholder.example` for now (you will fix it in step 5) |

   `JWT_SECRET` is generated for you automatically.
3. Click deploy and wait for the first build (several minutes: it installs Python and Node packages).
4. Open `https://<your-service>.onrender.com/api/health` in a browser. You should see `{"ok":true,"db":true}`.
   - `"db":false` means the database connection failed: re-check `MONGODB_URI` and Atlas Network Access.
5. Copy your service address. If the name `researchmind-api` was already taken, Render adds letters to it.

## 4. Deploy the website on Vercel

1. In your repo, open `client/vercel.json` and replace `YOUR-RENDER-SERVICE` with your Render service name, so it reads for example:
   `"destination": "https://researchmind-api.onrender.com/api/:path*"`
   Commit and push. (If you forget, the Vercel build stops with a message telling you exactly this.)
2. On vercel.com: **Add New → Project**, import the repo.
3. Set **Root Directory** to `client`. Vercel detects Vite automatically. You do not need any environment variables.
4. Deploy. Your site is at `https://<project>.vercel.app`.

## 5. Final touch on Render

In Render → your service → **Environment**, change `CLIENT_ORIGIN` to your real Vercel address (for example `https://researchmind.vercel.app`, no trailing slash). Render redeploys. Everyday traffic does not depend on this value because the browser goes through Vercel, but it keeps the API's cross-origin rules correct.

## 6. Test like a visitor

- [ ] Open the Vercel address, create an account, and sign out and back in.
- [ ] Start a research and watch the four stages. Try **Stop** on one run.
- [ ] Refresh the page in the middle of a run: it should pick up where it was.
- [ ] Open the site in a second browser, create another account, and confirm you cannot see the first account's history.
- [ ] Try it on your phone, and in Safari if you can.

---

## What to expect on the free plans

| Behaviour | What happens | What the app does |
|---|---|---|
| Render sleeps after 15 minutes without traffic | The next visit waits about a minute for it to wake | The loading screen explains it and keeps retrying |
| Render may restart a free service at any time | A research in progress is lost | On restart the run is marked failed, and the user can press "Run it again" |
| Render's disk is wiped on every restart | Nothing important is lost | All data is in MongoDB Atlas, not on the server's disk |
| Free instance hours: 750 per month | One service running all month fits | None needed |
| Memory is small on the free plan (commonly stated as 512 MB; check your dashboard) | A heavy run could crash the container | If you see out-of-memory crashes in the Render logs, move the service to a paid plan |

If the one-minute wake-up bothers you for a live demo, you can open the site yourself a minute before showing it. A free uptime monitor pinging `/api/health` every 10 minutes also keeps it awake; one always-on service fits within the monthly free hours.

## Protecting your wallet

Every research run spends OpenAI and Tavily credits, and anyone can create an account on a public site. Layers of protection that are already built in:

- Each account can start at most **10 runs per hour**.
- The whole site stops accepting new runs after **100 per rolling 24 hours** (`MAX_RUNS_PER_DAY` in `render.yaml`; change it, or set `0` to remove the limit).
- Sign-in is limited to 10 failed attempts per account per 15 minutes.

Two things only you can do: **set a monthly spending limit in your OpenAI account dashboard**, and check your usage after you first share the link. If anything looks wrong, delete the API keys in Render's Environment page and the app stops spending immediately.

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Vercel build fails with "placeholder" message | You did not edit `client/vercel.json` (step 4.1) |
| Site loads but sign-in says "Request failed (404)" | `vercel.json` has the wrong Render address, or Vercel's Root Directory is not `client` |
| Sign-in works but you are signed out on the next page load | The cookie is not being kept. Check that you are using the Vercel address (not the Render address) and that `COOKIE_SAMESITE` is `lax` |
| `/api/health` shows `"db":false` | Wrong `MONGODB_URI`, wrong password, or `0.0.0.0/0` missing in Atlas Network Access |
| Every run fails at the first stage | Check `OPENAI_API_KEY` / `TAVILY_API_KEY` in Render, and your OpenAI billing and limits |
| "Too many attempts" for everyone at once | `TRUST_PROXY` is wrong for your setup. It must be `2` with Vercel in front of Render (`1` if Render only) |
| Render build fails while installing Python packages | Open the build log. Versions are pinned in `requirements-server.txt`, so a failure usually means a temporary network problem: redeploy |

## What was and was not verified

Verified while preparing this: the Python dependencies install and the pipeline imports on Python 3.11 (the version in the Docker image); the Node server dependencies install from the lockfile; Node correctly starts the Python pipeline from the container's folder layout; the server's tests, the cold-start and stream-fallback behaviour in a real browser, and the Vercel placeholder check.

**Not verified:** the Docker image itself was not built (there is no Docker in the environment where this was prepared) and nothing was deployed to Render, Vercel or Atlas. If the first Render build fails, the build log will say which line of the `Dockerfile` failed. Also not tested: a real research run with live OpenAI and Tavily keys, the login cookie passing back through Vercel's forwarding (this is standard proxy behaviour, but it is the first thing to check if sign-in misbehaves), and Vercel forwarding the live progress stream for a full run. If that stream is cut, the page automatically falls back to checking for progress every few seconds, so a run still completes on screen.

## Optional hardening (later)

Vercel can attach a secret header to every forwarded request so your API can refuse anyone who calls the Render address directly. See "Restricting your origin to Vercel traffic" in Vercel's rewrites documentation.

