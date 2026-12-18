# Fitted

A job-search workspace: a daily radar of entry-level SDE openings, a directory of top India tech careers pages, and an AI resume tailor that turns one master profile into a one-page, ATS-friendly PDF for any posting.

React 19 · TypeScript (strict) · Vite · Zod · Vitest · GitHub Actions → GitHub Pages. No backend.

## What it does

| Page | Purpose |
|---|---|
| **Openings** | The daily radar. Open a role and its resume is tailored automatically from the scanned description, with match score, gaps and PDF download. "Tailor new" does every listed role in one go. |
| **Companies** | Careers pages of employers hiring in India. Star, search, add your own. Shows open-role counts for companies the radar scans. |
| **Tailor** | The same tailoring flow for outside openings: paste a description or a link. |
| **Profile** | Your master resume, confirmed skills, "stretch" skills, a never-claim list and an extra-facts bank. Import from text, back up and restore. |

## Architecture

```
public/data/*.json  ◄── scripts/fetch_jobs.py (Python, daily GitHub Action)
        │
        ▼ fetch + zod validation
┌──────────────────────────────── src/ ────────────────────────────────┐
│ domain/     pure TypeScript, no I/O, no React                        │
│   schemas.ts      zod schemas = types for storage, feed, LLM output  │
│   guardrails.ts   enforce(): the model proposes, this code decides   │
│   coverage.ts     deterministic keyword score (model never grades)   │
│ services/   I/O behind small interfaces, dependency-injected         │
│   gemini/   client (key rotation, retry, error taxonomy),            │
│             prompts, tailorService (analyze → write → verify/repair) │
│   pdf/      text PDF layout, fits one A4 page, lazy-loaded jsPDF     │
│   jobs/     feed loader        storage in state/ (validated)         │
│ state/      persisted stores on useSyncExternalStore (cross-tab)     │
│ ui/         components (Sheet, Segmented, Toast…), tailor/, pages/   │
│ app/        router, nav, settings, composition root in services/     │
└──────────────────────────────────────────────────────────────────────┘
```

### How a resume is produced

1. **Read** the posting. The daily scan stores each opening's description, so listed jobs tailor on open with nothing to paste. For outside openings you paste it, or Gemini opens the link.
2. **Analyze** it into structured requirements: must-haves, weighted keywords with aliases, themes.
3. **Write** the resume from the profile in the posting's vocabulary.
4. **Verify**, in code, not in the prompt: employers, titles, dates and education are copied back from the profile; any number not present in the profile is flagged (and triggers one automatic repair pass); the never-claim list is checked.
5. **Score** keyword coverage deterministically, separating *on the resume*, *in your profile but left off*, and *real gaps*.

Typical cost is two model calls per resume (three when the repair pass runs).

### Design decisions

- **Model output is untrusted input.** Every response is parsed with zod; failures surface as typed errors, not broken UI.
- **Guardrails are plain functions** (`domain/guardrails.ts`) with unit tests, so honesty does not depend on prompt wording.
- **Local-first privacy.** The profile, results and API key live in `localStorage`. The repo contains no personal data; the starter profile is the resume already public in the portfolio and has no phone or email.
- **Text PDFs, not screenshots.** Selectable text with standard fonts, so applicant-tracking systems parse it. jsPDF is loaded on demand.
- **Key rotation.** Add more than one Gemini key and the client rotates automatically when one hits its quota.
- **Static hosting, relative base, hash routing**, so it deploys to any GitHub Pages path with no server config.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # typecheck + lint + tests
npm run build
```

Requires Node 20.19+.

## Gemini key

Open the app, press **Add Gemini key** (top right) and paste a key from <https://aistudio.google.com/apikey>. It is stored in this browser only. On Google's free tier, prompts may be used to improve its products, so your resume text is shared with Google when you tailor.

## Deploy and data

- `ci.yml` runs typecheck, lint, tests and build on every PR and push.
- `deploy.yml` builds and publishes to GitHub Pages on push to `main`.
- `daily-jobs.yml` runs the Python scanner at 09:30 IST, commits the refreshed JSON in `public/data/`, then calls `deploy.yml`.

In the repo settings, set **Pages → Source** to **GitHub Actions**.

The scanner and the company list are documented in [docs/radar.md](docs/radar.md).
