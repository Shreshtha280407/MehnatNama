# MehnatNama — Deployment Verification (Phase 3)

**Status: Gate G (Render deployment) = BLOCKED. Gate H (production end-to-end) = BLOCKED as a consequence.**

Blocked on **access**, not on code or configuration. No Render CLI (`render`), no `RENDER_*` environment variable, and no connected Render MCP/session exist in the sandboxed environment this Phase 3 session ran in. No deployment was attempted, and no public URL, deploy ID, or health-check result is reported below, because none exist. Do not read the absence of a failure as evidence of success.

## What was verified without Render access

| Check | Result |
| --- | --- |
| Candidate commit | `4d50c5f6d34959827dc435554fa3306344e12529` — confirmed identical to `origin/main` (no local work ahead of the remote) |
| Corresponding GitHub CI run | [46448347122](https://github.com/Shreshtha280407/MehnatNama/actions/runs/46448347122) — both `verify` and `docker` jobs green, confirmed live via `gh run view` in this session |
| Docker image builds from this exact commit | Yes — `docker build .` succeeds locally; see `phase3-release-report.md` §8 for the full container smoke test (`/api/healthz`, all routes, non-root user, no leaked `.env`) |
| Does an existing MehnatNama Render service already exist? | **Unknown** — cannot be checked without Render account access. Do not create a second service without first checking the Render dashboard yourself. |
| Render Free plan limitations understood and represented accurately | Yes — see README.md "Render configuration" section, which already states free services can spin down after inactivity and that there is no persistent server-side store. |
| Does the app require a Groq key to run? | No — confirmed by source review: nothing in `src/` reads `process.env`, so `GROQ_API_KEY` being unset has zero effect on the keyless build. |
| Does the app depend on a writable server filesystem? | No — all persistence is client-side IndexedDB (Dexie); the Next.js standalone server is stateless. |
| `render.yaml` is release-ready | Yes, reviewed: `runtime: docker`, `plan: free`, `region: singapore`, `healthCheckPath: /api/healthz`, `GROQ_API_KEY` declared with `sync: false` (never required, never silently populated). |

## Exact manual steps to deploy this commit (for whoever has Render access)

1. Log into the Render dashboard with the account that owns (or will own) this service.
2. **Check first** whether a service named `mehnatnama` (or similar) already exists for `https://github.com/Shreshtha280407/MehnatNama`. If one exists, decide deliberately whether to redeploy it or intentionally create a second — do not create a duplicate by accident.
3. If creating new: **New → Web Service → Build and deploy from a Git repository** → connect `Shreshtha280407/MehnatNama` → select branch `main`.
4. Render should auto-detect `render.yaml` and propose: runtime Docker, plan Free, region Singapore, health check path `/api/healthz`. Confirm these match — do not change the plan to a paid tier.
5. Leave `GROQ_API_KEY` unset (it is optional, server-side only, and the app runs fully without it). Only set it later if a team member explicitly wants the future Groq-backed provider and has a key to provide — do not add it "just in case."
6. Deploy. Render will build the Dockerfile exactly as verified locally in this session (§8 of `phase3-release-report.md`).
7. Once live, verify in this order, with a throwaway/incognito browser profile (never a real worker's existing data):
   - `GET https://<service>.onrender.com/api/healthz` → expect `{"status":"ok","service":"mehnatnama"}`
   - `GET /` , `/app`, `/demo`, `/app/records`, `/app/settings` → expect 200, no console errors
   - Run the typed version of the acceptance scenario from `phase3-release-report.md` §3 end-to-end on the live URL
   - Refresh the tab and confirm the saved entry is still there (IndexedDB survives a refresh on the same origin)
   - Confirm demo and real data stay separate on the live origin
8. Expect a cold start (several seconds) on the first request after a period of inactivity on Render Free — this is normal spin-down behavior, not a crash. Do not set up a scheduled keep-alive ping to mask it; the brief explicitly disallows that, and the README already discloses the limitation honestly.
9. Record the actual resulting `https://*.onrender.com` URL once deployed, and update this document (or the brief's final report) with it. **Do not invent a URL in the meantime.**

## What remains unverified until the above is actually run

- A real public HTTPS URL and its health-check response.
- Microphone permission behavior over a real HTTPS origin (as opposed to `localhost`).
- Cold-start latency on the actual Render Free tier.
- Whether an existing MehnatNama Render service already has real user data that a redeploy could appear to affect (it would not, since all data is client-side — but this should still be confirmed with whoever owns the account before deploying).
