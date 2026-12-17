# 🧾 Expense Claim Court

**Your expense claim, tried in a thermal-receipt courtroom.** Pick a preset claim or paste your own. Nebius argues the case and emits the OpenUI Lang docket, Monid brings live evidence with a real per-call cost receipt, deterministic code delivers the verdict, and the whole hearing prints as an animated thermal receipt with a verdict stamp and a downloadable PNG verdict slip.

Built for **Burn The Chat: the OpenUI Buildathon — Wildcard track** ("put OpenUI somewhere surprising; web and mobile count too; OpenUI as the UI or the inference format; runs live, no mockups"). The surprising surface here is a receipt printer: the model's answer is not a chat bubble, it is a court docket that physically prints, line by line, and gets stamped.

Live: https://expense-claim-court.vercel.app

## How it works

```
claim text ──► PII redaction (email / phone / card / id stripped server-side)
           ──► Monid evidence: inspect ─► PER_CALL price check (hard cap $0.01) ─► run
           │     keenable /v1/search, real reported cost on the receipt
           ──► Nebius Token Factory: classification + prosecution + defense
           │     + the OpenUI Lang that renders the receipt
           ──► deterministic scoring function (src/court.js, unit-tested)
           ──► OpenUI Renderer prints the docket; verdict stamp; PNG slip
```

### Nebius (reasoning + OpenUI Lang inference)
- Server calls Nebius Token Factory's OpenAI-compatible `POST /v1/chat/completions` (`NEBIUS_API_KEY`, optional `NEBIUS_MODEL` / `NEBIUS_BASE_URL`; default model `zai-org/GLM-5.4`, default regional base `https://api.tokenfactory.eu-south1.nebius.com/v1`).
- The model returns JSON: category, judge line, prosecution, defense, and `openuiLang` — OpenUI Lang in the exact component shape of this app's library (`CourtReceipt`, `JudgeLine`, `ChargeLine`, `ArgumentLine`, `ScoreBoard`, `VerdictStamp`).
- Model Lang is validated (required components, no URLs, size cap). Invalid Lang falls back to a deterministic template carrying the model's arguments; the receipt's proof panel says which source rendered it.
- The model never states a score, verdict, or amount, and Lang props carry text only: every number on the receipt is read by components from authoritative server state.

### Monid (live evidence, Best Use of Monid)
- Evidence endpoint: `keenable /v1/search` (realtime), chosen from a prior live spike; quoted $0.004/call.
- Every hearing re-inspects the endpoint live (`POST /v1/inspect`), refuses to run unless the inspected price is PER_CALL and ≤ **$0.01 hard cap**, then runs (`POST /v1/run`) and prints the **actual reported cost** from Monid's billing response (micro-dollar shape handled; if unreported, the receipt says so instead of inventing $0).
- Evidence corroboration is worth at most +5 deterministic score points (≥3 results) or +2 (1–2). Failure = honest FALLBACK, zero evidence points, no staged numbers.

### Deterministic verdict (the model argues, code judges)
`scoreClaim()` in `src/court.js` starts at 50 and applies auditable rules, each printed on the receipt: receipt/invoice +15 or no receipt −18, business purpose +12, date +8/−6, personal use −15, alcohol −12, luxury −10, amount >$500 −10, >$2,000 −15, suspiciously round amount −8, category adjustment (−10 entertainment … +5 transport/meals/travel/software), live-evidence points 0/+2/+5. Clamped 0–100.
**≥70 APPROVED (100%) · 45–69 PARTIALLY APPROVED (reimburse = score %) · <45 DENIED (0%).**

### Honest demo mode
With no server keys (or an upstream failure), the court still hears the claim: deterministic arguments from the same claim features, template OpenUI Lang, and a receipt that plainly says **DEMO / FALLBACK — no live charge**. Nothing is staged: no fake costs, no fake evidence. Mode badge: 🟢 LIVE (Nebius + Monid verified) · 🟡 PARTIAL · ⚪ DEMO.

### Privacy
Claim text is PII-redacted server-side (emails, phone numbers, card numbers, SSN-shaped ids) before it is sent to Nebius or Monid. Presets are synthetic. Keys live only in server environment variables and are never returned to the browser.

## Run it

```bash
npm install
npm test          # 24 unit/integration + adversarial tests, no keys needed
npm run build     # production build
```

Deploy on Vercel (framework: Vite; `api/court.js` is the serverless endpoint). Then in **Vercel → Project → Settings → Environment Variables** add, yourself:

| Variable | Required | Notes |
|---|---|---|
| `NEBIUS_API_KEY` | for live mode | Nebius Token Factory key |
| `MONID_API_KEY` | for live mode | Monid API key |
| `NEBIUS_MODEL` | optional | default `zai-org/GLM-5.4` |
| `NEBIUS_BASE_URL` | optional | default `https://api.tokenfactory.eu-south1.nebius.com/v1` (eu-south1 processing region per console; global `https://api.tokenfactory.nebius.com/v1` also routes) |

Redeploy after adding variables. Without them the deployed app runs in labeled demo mode.

Local dev note: `npm run dev` serves the UI; `/api/court` needs a serverless runtime (e.g. `vercel dev`) or the deployed URL. `?auto=1` auto-hears the default claim (handy for recording).

## Demo script (60–90 seconds)
1. (0–10s) "This is Expense Claim Court. No chat window — a receipt printer that tries your expense claims." Show the printer slot.
2. (10–25s) Tap **Client dinner + wine, $380**, hit **Call the court**. Receipt prints: judge line, prosecution (no receipt, alcohol, luxury), defense.
3. (25–45s) Zoom the score breakdown: every point is deterministic code, printed line by line. Point at the Monid evidence line: provider, endpoint, **actual cost**, and the Nebius model name. "The model argues; code judges."
4. (45–60s) Verdict stamp slams: **DENIED**. Download the PNG verdict slip and show it.
5. (60–80s) Tap **Airport taxi, $46**, call the court again: **APPROVED**, 100%. Open the "Proof: the OpenUI Lang" panel: "Nebius emitted this Lang; the renderer printed it."
6. (80–90s) "Wildcard: OpenUI, live, on a receipt printer. Court adjourned."

## Architecture
- `src/court.js` — deterministic core shared by browser + server: presets, PII redaction, feature extraction, scoring, Lang template/validation, demo arguments.
- `api/court.js` — serverless endpoint: Monid inspect/run with price cap + real cost parsing, Nebius chat completion, mode labeling. Injectable `fetch` for tests.
- `src/openui-library.jsx` — OpenUI component library; numbers come from `CourtContext` (server state), never Lang props.
- `src/App.jsx` — filing UI, printer, PNG verdict slip (canvas), copy verdict, Lang proof panel.
- `test/court.test.js` — scoring, redaction, Lang validation, Monid price/cost shapes, demo/live/fallback integration with mocked upstreams.

## Submission checklist (mapped to official rules, burnthechat.com, checked 2026-12-17)
- [x] Multiple entries allowed: "Yes, with different projects. Each needs its own post." This is a different project/source/demo from Dungeon Shopkeeper.
- [x] Wildcard: OpenUI as the inference format (Nebius emits OpenUI Lang) on a surprising surface (thermal receipt printer), runs live, no mockups; web counts.
- [x] Judged on originality / real demo / audience reaction — demo must show it running live on the receipt surface.
- [x] Best Use of Monid ($1,500, any track, alongside track prize): select it on this entry and show Monid evidence + cost receipt in the demo.
- [x] Nebius: $50 Token Factory credits to every participant — used via `NEBIUS_API_KEY` server env.
- [ ] Name + one-liner, track = Wildcard, repo link, ~1-minute demo video (see `SUBMISSION.md`).
- [ ] Save the build, then post publicly on X or LinkedIn tagging @openuidev / OpenUI with the project link (entry only counts once the post is live/verified).
- [ ] Entries close Dec 20, 2026 23:59 PT (= Dec 21, 14:59 WIB); editable until close. Deployment optional but recommended so judges can try it.

MIT licensed. Forensic theater, not accounting advice.


## Trust model (honest scope)

- **Deterministic rubric aggregation, not end-to-end determinism.** Category
  may come from Nebius and evidence points from live Monid results; the
  numeric total, verdict enum, stamp, reimburse %, and PNG are computed and
  locked in code. Model prose is stripped of verdict/score/cost claims
  (`lockArguments`) and can never override them.
- **OpenUI Lang allowlist.** Model Lang must match exactly seven known
  assignments/components and carry exactly the locked argument text, else a
  distinct `malformed-openui-lang-template-used` state renders the template.
  The proof panel shows the Lang, its status, model, latency, and tokens.
- **PII pre-egress.** Email, IBAN, NPWP, card PAN/last-4, tax-id context, and
  international phones are redacted before Nebius/Monid, logs, or PNG.
- **Monid cap.** One call max per hearing; inspected PER_CALL price must be
  ≤ $0.01 **per hearing total**, checked pre-flight before dispatch. Displayed
  cost is provider-reported billed cost; if unreported, none is estimated.
  Cap/429/outage = partial-evidence fallback, zero evidence points.
- **Duplicates.** Normalized key (date + integer minor amount + canonical
  merchant words) in a per-server-instance ledger; no shared DB in MVP, so
  cold starts/incognito reset it. Disclosed in every response.
- **Scope.** Structured/pasted claim text only, no receipt-photo OCR. USD and
  IDR amounts parsed in integer minor units (Rp 250.000 = 250000).

## Gallery captions
1. Thermal-receipt courtroom — Nebius argues, deterministic code stamps DENIED 40/100
2. EXHIBIT A: Monid tool + query + returned snippet + real metered cost, price-checked under a $0.01 cap
3. OpenUI Lang prints line by line beside the receipt it renders; deductions sum audibly to the score
4. Downloadable PNG verdict slip
