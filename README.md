# ðŸ”¬ ResearchMind â€” Multi-Agent Research Assistant (MERN + LangChain)

Type a topic and four cooperating AI agents **search the web, read the best source, write a structured report, and critique it** â€” streamed live to a React dashboard and saved to MongoDB.

## Architecture

```
React (Vite)  â”€â”€REST + SSEâ”€â”€â–¶  Express API  â”€â”€spawn + stdin/stdoutâ”€â”€â–¶  runner.py (LangChain)
   UI / history                 MongoDB (Mongoose)                      search â†’ read â†’ write â†’ critic
```

| Layer | Tech | Responsibility |
|---|---|---|
| Client | React 18, Vite, react-markdown | Live pipeline progress, markdown report, history, export |
| Server | Node, Express, Mongoose | Validation, rate limiting, run orchestration, SSE streaming, persistence |
| AI | Python, LangChain, OpenAI `gpt-4o-mini`, Tavily | Search agent, reader agent, writer chain, critic chain |

**How the pieces talk:** `POST /api/research` creates a run and spawns `runner.py`. The runner prints one JSON event per pipeline step; Express saves each event to MongoDB and pushes the updated run to the browser over Server-Sent Events (`GET /api/research/:id/stream`).

## Features
- **JWT authentication** - register / login / logout; each user sees only their own research history
- Live 4-step pipeline view with a running timer on the active step, and progress in the browser tab title
- **Stop** a research while it runs (the Python process is actually killed, so it stops costing API credits)
- Every report has its own URL (`#/run/<id>`): refresh, Back/Forward and bookmarks all keep your place
- Search your history, inline confirmation before deleting, `/` to jump to the question box
- **Print or save as PDF** with a clean print layout (report only, on white, links spelled out)
- Rendered markdown report, critic review with parsed **score /10**, raw research tab
- Extracted source links, copy and download-as-`.md`
- Persistent history (MongoDB) with reopen and delete
- Input validation, per-user rate limiting (10 runs/hour), login rate limiting, 5-minute run timeout, crash recovery on restart
- `MOCK_PIPELINE=1` mode to demo the UI without API keys
- Original CLI (`pipeline.py`) and Streamlit app (`app.py`) still work

## Deploy

Step-by-step guide for Vercel (client) + Render (API, Docker) + MongoDB Atlas: see **[DEPLOYMENT.md](DEPLOYMENT.md)**. Includes a daily run cap and per-user limits to protect your API credits, and handling for free-tier cold starts.

## Design

The interface is built around a student's workflow rather than a generic dashboard: find sources, read, write, get marked.
- A single accent, **highlighter yellow**, appears only where work is happening (the active stage, the review score, text selection).
- The reviewer's feedback sits **in the margin** beside the report, like peer-review comments.
- Progress stages show real results as they finish (sources found, words read, report length, score).
- **Light and dark themes**: follows the system setting by default, with a toggle that remembers your choice (applied before first paint, so there's no flash). Dark mode keeps the same depth order and uses a translucent marker so text stays readable.
- Literata (reading serif) for the report, Hanken Grotesk for the interface; no cards, gradients or shadows. Keyboard focus is visible, reduced-motion is respected, and the layout works down to phone width.

## Run it locally

**Prerequisites:** Node 18+, Python 3.10+, MongoDB running locally (or an Atlas URI).

```bash
# 1. Python dependencies + keys (project root)
pip install -r requirements.txt
# create .env in the project root:
#   OPENAI_API_KEY=...
#   TAVILY_API_KEY=...

# 2. Backend
cd server
cp .env.example .env        # set MONGODB_URI, PYTHON_BIN (python3 on macOS/Linux)
# set JWT_SECRET (required, 32+ chars). Generate one with:
#   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
npm install
npm run dev                 # http://localhost:5000

# 3. Frontend (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

No API keys yet? Set `MOCK_PIPELINE=1` in `server/.env` to see the whole UI with fake data.

## Authentication design

- Passwords are hashed with **bcrypt** (cost 12); the hash is never returned by the API (`select: false`).
- On login the server signs a **JWT** and sets it as an **httpOnly, SameSite cookie** - JavaScript cannot read it, which limits the damage of an XSS bug. Cookies also let the browser's `EventSource` (live updates) authenticate, which a Bearer header cannot.
- `requireAuth` middleware protects every `/api/research` route; queries are always scoped by `{ user: req.userId }`, so another user's run returns **404**, never its data.
- Login responses are identical for "unknown email" and "wrong password", and bcrypt still runs for unknown emails (no user enumeration by message or timing).
- Sign-in is limited per account (10 failed attempts / 15 min) with a looser per-IP limit on all auth calls; the server refuses to start without a strong `JWT_SECRET`.
- **Deploying on Vercel + Render?** Vercel forwards `/api/*` to the API, so the browser only talks to one domain and the cookie stays first-party (cross-site cookies are blocked by Safari). See `DEPLOYMENT.md`.

## API

All `/api/research` routes require a signed-in user.

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account `{ name, email, password }` and sign in |
| POST | `/api/auth/login` | Sign in `{ email, password }` |
| POST | `/api/auth/logout` | Clear the session cookie |
| GET | `/api/auth/me` | Current user (used to restore a session on page load) |
| POST | `/api/research/:id/cancel` | Stop a running research (`202`; `409` if it is not running) |
| POST | `/api/research` | Start a run `{ topic }` â†’ `202 { id }` |
| GET | `/api/research` | Recent runs |
| GET | `/api/research/:id` | One run with steps, report, critic feedback |
| GET | `/api/research/:id/stream` | SSE stream of live run updates |
| DELETE | `/api/research/:id` | Delete a run |
| GET | `/api/health` | Health check |

## Resume bullets (pick 2â€“3)
- Built a full-stack **MERN** application that orchestrates a 4-stage **multi-agent LangChain pipeline** (search, scrape, write, critique) and streams progress to a React UI in real time using **Server-Sent Events**.
- Designed a **Node â†” Python bridge** (child process + JSON event protocol) so the Express API persists every agent step to **MongoDB** and exposes a REST API for history, retrieval and deletion.
- Implemented **JWT authentication** (bcrypt-hashed passwords, httpOnly SameSite cookies, protected routes) with per-user data isolation, so every user's research history is private.
- Hardened the API with input validation, per-user and login **rate limiting**, subprocess timeouts and crash recovery to control LLM API costs and keep runs reliable.

## Ideas to extend
email verification and password reset Â· deploy (Vercel/Render + MongoDB Atlas) Â· parallel scraping of the top 3 URLs Â· token and cost tracking per run.

