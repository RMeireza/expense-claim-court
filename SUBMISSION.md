# Expense Claim Court — submission pack (prepared 2026-12-17, nothing submitted/posted yet)

Official source checked 2026-12-17: https://www.burnthechat.com/
- Multiple entries: "Yes, with different projects. Each needs its own post. Reusing the same source or demo doesn't count twice." ✅ This is a separate project from Dungeon Shopkeeper.
- Wildcard: "Put OpenUI somewhere surprising. Web and mobile count too… Runs live, no mockups. OpenUI as the UI or the inference format. Weird is good." Judged: originality, real demo, audience reaction. Prize: Apple Vision Pro M5 ($3,699).
- Wildcard hardware: not required; needs "a real surface outside a normal chat window: a printer works…" and the demo video must show OpenUI running live on it. Our surface: the thermal-receipt printer docket.
- Needed: name + one line, track, repo/package link, demo video ~1 minute (Wildcard: video on the real thing). Deployment optional.
- Entry counts only after: save build + public post on X or LinkedIn with @openuidev / OpenUI + project link, verified live.
- Best Use of Monid: any track, select on entry, show Monid in demo, $1,500 alongside track prize.
- Credits: Monid $10 = new accounts only (skip, duplicate-account risk). Nebius $50 Token Factory credits to every participant (promo claimed, key `expense-claim-court` created by azeriem Dec 17).
- Close: Dec 20, 2026 23:59 PT = Dec 21, 2026 14:59 WIB. Editable until close; changing repo link needs a new post + review. Winners Dec 22. $100 OpenUI Cloud credit is once per maker (already covered by first entry if accepted).

## Copy-ready fields (azeriem pastes; Atlas does not submit/post without his say-so)

Name:
```
Expense Claim Court
```

One line:
```
A thermal-receipt courtroom that tries your expense claims live: Nebius argues and emits the OpenUI Lang docket, Monid brings live evidence with a real cost receipt, deterministic code stamps the verdict. https://REPLACE-WITH-DEPLOYED-URL
```

Track: Wildcard · Bonus: Best Use of Monid (select it) · Leaderboard: keep selected (Hottest Build)

Description draft:
```
Expense Claim Court puts OpenUI somewhere surprising: inside a receipt printer. Pick a preset claim (a $380 client dinner with champagne and no receipt, an "ergonomic" gaming chair) or paste your own. Nebius Token Factory classifies the claim, writes the prosecution and defense, and emits the OpenUI Lang that renders the court docket. Monid (keenable search) brings live evidence, price-checked before it runs under a $0.01 hard cap, with the actual reported cost printed on the receipt. The verdict itself is deterministic, unit-tested code: every score point is printed line by line, then the stamp slams APPROVED, PARTIALLY APPROVED, or DENIED, and you can download the PNG verdict slip. PII is redacted server-side before anything reaches Nebius or Monid. No keys on the server? The court runs in clearly labeled demo mode and spends $0, nothing staged. The model argues; code judges.
```

X post draft (own post, required for this second entry; attach demo video):
```
My second @openuidev Burn The Chat build: Expense Claim Court 🧾⚖️

A receipt printer that tries your expense claims. Nebius argues + emits the OpenUI Lang docket, Monid brings live evidence with a real cost receipt, deterministic code stamps DENIED on that $380 champagne dinner.

Try it: https://REPLACE-WITH-DEPLOYED-URL
```

## Azeriem's exact minimal taps, one step at a time
1. Create the GitHub repo (e.g. `expense-claim-court`) and push this folder — or tell Atlas "push it" and Atlas prepares the exact commands. (Nothing published yet.)
2. Vercel: import the repo as a NEW project (do not touch dungeon-shopkeeper). Framework Vite, defaults fine.
3. Vercel → new project → Settings → Environment Variables: add `NEBIUS_API_KEY` (your `expense-claim-court` key) and `MONID_API_KEY` (from your password manager). Never paste either in chat.
4. Redeploy, open the URL on your phone, tap "Client dinner + wine" → Call the court. Confirm the badge says 🟢 LIVE and the receipt shows a real Monid actual cost. Screenshot it back to Atlas.
5. Record the 60–90s demo (script in README), upload public (YouTube Short/unlisted→public or X video).
6. BurnTheChat: new entry, Wildcard, select Best Use of Monid, paste fields above, repo + demo links, save.
7. Post the X draft with the demo video, then verify the entry shows as counted.

## Verification state at pack time
- `npm test`: 19/19 pass (scoring, redaction, Lang validation, Monid price/cost shapes, demo/live/fallback, plus adversarial: prompt injection, PII egress spy, cap-trip partial evidence, malformed Lang, duplicate normalization, IDR minor-unit parsing).
- `npm run build`: production build passes.
- Visual: `proof-demo-receipt.png` — demo-mode receipt rendered end-to-end (DENIED stamp, breakdown, honest DEMO labeling). Live Nebius/Monid not yet exercised: keys are azeriem's to add in Vercel; first live hearing is step 4 above.
