// Expense Claim Court — deterministic core, shared by browser and server.
// The model argues; this code judges. Score, verdict and approved amount are
// computed here from claim features + evidence signal, never taken from a
// model or provider payload.

export const MONID_PRICE_CAP_USD = 0.01; // per hearing, total
export const MONID_MAX_CALLS_PER_HEARING = 1;
export const CATEGORIES = ["transport", "meals", "travel", "software", "lodging", "entertainment", "other"];
const CATEGORY_POINTS = { transport: 5, meals: 5, travel: 5, software: 5, lodging: 3, entertainment: -10, other: 0 };

export const PRESETS = [
  {
    id: "taxi",
    label: "🚕 Airport taxi, $46",
    text: "Taxi to the airport for the client meeting on 2026-12-10, $46. Receipt attached, flight boarding pass saved.",
  },
  {
    id: "dinner",
    label: "🍷 Client dinner + wine, $380",
    text: "Client dinner with two partners, $380 including a bottle of premium champagne. No receipt, paid cash, sometime last week.",
  },
  {
    id: "chair",
    label: "🎮 \"Ergonomic\" gaming chair, $650",
    text: "Ergonomic gaming chair for home office, $650. Invoice attached. Also great for weekend gaming with family.",
  },
  {
    id: "lunch",
    label: "🥪 Team lunch, $92",
    text: "Team lunch after the sprint review meeting on 2026-12-15, $92 for six people. Itemized receipt attached.",
  },
];

// Strip PII deterministically BEFORE any egress to Nebius/Monid/logs/PNG.
// Covers email, IBAN, NPWP, card PAN + last-4 context, SSN/tax-id context,
// international phones. Merchant names/domains and amounts are preserved so
// evidence lookup and arithmetic still work.
export function redactPII(text) {
  return String(text ?? "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email redacted]")
    .replace(/\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}\b/gi, "[iban redacted]")
    .replace(/\b\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}\b/g, "[npwp redacted]")
    .replace(/\b(?:\d[ -]?){13,19}\b/g, "[card redacted]")
    .replace(/\b(?:card|visa|mastercard|amex|ending(?: in)?|last ?4)\D{0,12}\d{4}\b/gi, "[card redacted]")
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, "[id redacted]")
    .replace(/\b(?:npwp|tin|tax id|passport|nik|ktp)\s*[:#]?\s*[A-Z0-9.-]{6,}\b/gi, "[id redacted]")
    .replace(/(\+?\d[\d\s-]{7,}\d)/g, (m) => (m.replace(/\D/g, "").length >= 9 ? "[phone redacted]" : m))
    .slice(0, 1200);
}

// Money in integer minor units. IDR uses dot thousands / comma decimals
// (Rp 250.000 = 250000 rupiah, minor = sen); USD dot decimals.
export function parseMoney(text) {
  const t = String(text);
  const idr = t.match(/\b(?:rp|idr)\s?([\d.]+(?:,\d{1,2})?)/i);
  if (idr) {
    const [whole, frac = ""] = idr[1].split(",");
    const minor = Number(whole.replace(/\./g, "")) * 100 + Number(frac.padEnd(2, "0") || 0);
    if (Number.isFinite(minor) && minor > 0) return { amount: minor / 100, currency: "IDR", minor };
  }
  const m = t.match(/\$\s?([\d,]+(?:\.\d{1,2})?)/) || t.match(/\b([\d,]+(?:\.\d{1,2})?)\s?(?:usd|dollars)\b/i);
  if (!m) return null;
  const minor = Math.round(Number(m[1].replace(/,/g, "")) * 100);
  return Number.isFinite(minor) && minor > 0 ? { amount: minor / 100, currency: "USD", minor } : null;
}
export function parseAmount(text) { return parseMoney(text)?.amount ?? null; }

// Normalized duplicate key: date + integer minor amount + canonical merchant
// words. Whitespace/case/punctuation edits still collide; different date or
// amount does not. Never contains raw claim text beyond merchant words.
export function duplicateKey(text) {
  const t = String(text).toLowerCase();
  const date = t.match(/\b20\d{2}-\d{2}-\d{2}\b/)?.[0] ?? "nodate";
  const money = parseMoney(text);
  const stop = new Set("the a an for with and receipt invoice attached paid cash claim expense team client meeting office".split(" "));
  const merchant = t.replace(/[^a-z0-9 ]/g, " ").split(/\s+/)
    .filter((w) => w.length > 2 && !stop.has(w) && !/^\d+$/.test(w)).slice(0, 6).join("-");
  return `${date}|${money ? money.currency + money.minor : "noamount"}|${merchant}`;
}

const has = (text, re) => re.test(text);

export function classifyDeterministic(text) {
  const t = text.toLowerCase();
  if (has(t, /taxi|uber|grab|train|bus|flight|fuel|parking|toll/)) return "transport";
  if (has(t, /hotel|lodging|airbnb|room/)) return "lodging";
  if (has(t, /dinner|lunch|breakfast|coffee|meal|restaurant|food/)) return "meals";
  if (has(t, /software|subscription|license|saas|hosting|domain/)) return "software";
  if (has(t, /conference|travel|trip|visa/)) return "travel";
  if (has(t, /gaming|concert|movie|game|party|champagne|wine|beer/)) return "entertainment";
  return "other";
}

export function claimFeatures(text) {
  const t = String(text).toLowerCase();
  const money = parseMoney(text);
  return {
    amount: money?.amount ?? null,
    currency: money?.currency ?? null,
    amountMinor: money?.minor ?? null,
    noReceipt: has(t, /no receipt|paid cash|lost the receipt/),
    hasReceipt: has(t, /receipt|invoice|itemized|boarding pass/) && !has(t, /no receipt|paid cash|lost the receipt/),
    businessPurpose: has(t, /client|team|meeting|office|conference|sprint|work|partner/),
    hasDate: has(t, /\b20\d{2}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\b|yesterday|last week|today/),
    personal: has(t, /vacation|family|birthday|personal|weekend|holiday/),
    alcohol: has(t, /wine|champagne|beer|whisky|vodka|cocktail/),
    luxury: has(t, /first class|five-star|5-star|designer|premium|luxury|suite/),
    gaming: has(t, /gaming|console|game/),
  };
}

// evidenceSignal: 0..5 points from live Monid corroboration (0 in demo/fallback).
export function scoreClaim(text, { category, evidencePoints = 0, duplicate = false } = {}) {
  const f = claimFeatures(text);
  const cat = CATEGORIES.includes(category) ? category : classifyDeterministic(text);
  const lines = [];
  const add = (label, points) => { if (points !== 0) lines.push({ label, points }); };
  let total = 50;
  lines.push({ label: "Court opens the docket", points: 50 });

  const receiptPts = f.hasReceipt && !f.noReceipt ? 15 : -18;
  add(f.hasReceipt && !f.noReceipt ? "Receipt / invoice on file" : "No receipt produced", receiptPts); total += receiptPts;
  if (f.businessPurpose) { add("Business purpose stated", 12); total += 12; }
  if (f.hasDate) { add("Date of expense stated", 8); total += 8; } else { add("No date stated", -6); total -= 6; }
  if (f.personal) { add("Personal use admitted", -15); total -= 15; }
  if (f.alcohol) { add("Alcohol on the bill", -12); total -= 12; }
  if (f.luxury) { add("Luxury upgrade", -10); total -= 10; }
  if (f.gaming && cat === "entertainment") { add("Entertainment, not equipment", -8); total -= 8; }
  if (duplicate) { add("Duplicate of an earlier docket entry", -12); total -= 12; }
  if (f.amount !== null) {
    const big = f.currency === "IDR" ? 8000000 : 500;
    const huge = f.currency === "IDR" ? 32000000 : 2000;
    const roundUnit = f.currency === "IDR" ? 500000 : 50;
    if (f.amount > big) { add("Large amount needs pre-approval", -10); total -= 10; }
    if (f.amount > huge) { add("Very large amount", -15); total -= 15; }
    if (f.amount >= roundUnit * 2 && f.amount % roundUnit === 0) { add("Suspiciously round amount", -8); total -= 8; }
  } else { add("No amount stated", -10); total -= 10; }
  const catPts = CATEGORY_POINTS[cat] ?? 0;
  add(`Category: ${cat}`, catPts); total += catPts;
  const ev = Math.max(0, Math.min(5, Math.round(evidencePoints) || 0));
  if (ev > 0) { add("Live evidence corroborates the claim type", ev); total += ev; }

  total = Math.max(0, Math.min(100, total));
  const verdict = total >= 70 ? "APPROVED" : total >= 45 ? "PARTIALLY APPROVED" : "DENIED";
  const reimbursePct = verdict === "APPROVED" ? 100 : verdict === "PARTIALLY APPROVED" ? total : 0;
  const approvedAmount = f.amountMinor === null ? null : Math.round(f.amountMinor * reimbursePct / 100) / 100;
  return { total, verdict, reimbursePct, approvedAmount, amount: f.amount, currency: f.currency, amountMinor: f.amountMinor, duplicate, category: cat, breakdown: lines, features: f };
}

// Argument length contract, shared by prompt, lock, and Lang template.
// Live 2026-12-17: defense rendered ending "...not proo" because prompt
// allowed 220, server kept 260, and esc() sliced Lang props at 220 mid-word.
// One limit everywhere, and lockArguments trims to complete sentences, so
// no layer ever cuts a word.
export const ARG_LIMITS = { judgeLine: 110, prosecution: 200, defense: 200 };
const esc = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ");

// Deterministic OpenUI Lang template. Used in demo mode and whenever live
// model Lang fails validation. Text props only; every number is read by the
// components from authoritative court state (context), never from Lang.
export function buildOpenUILang({ judgeLine, prosecution, defense }) {
  return [
    `root = CourtReceipt("EXPENSE CLAIM COURT", [judge, charge, prosecution, defense, score, stamp])`,
    `judge = JudgeLine("${esc(judgeLine)}")`,
    `charge = ChargeLine("The claim as filed")`,
    `prosecution = ArgumentLine("PROSECUTION", "${esc(prosecution)}")`,
    `defense = ArgumentLine("DEFENSE", "${esc(defense)}")`,
    `score = ScoreBoard("Deterministic score, computed in code")`,
    `stamp = VerdictStamp("The court has ruled")`,
  ].join("\n");
}

// Strict allowlist: exactly the seven known assignments, known components,
// PROSECUTION/DEFENSE sides only, no URLs/HTML/other calls. Anything else is
// malformed Lang and the caller falls back to the deterministic template.
export function validateOpenUILang(lang) {
  if (typeof lang !== "string" || lang.length > 4000) return false;
  if (/https?:\/\/|</.test(lang)) return false;
  const lines = lang.trim().split(/\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length !== 7) return false;
  const str = '"(?:[^"\\\\]|\\\\.)*"';
  const patterns = [
    /^root = CourtReceipt\("EXPENSE CLAIM COURT", \[judge, charge, prosecution, defense, score, stamp\]\)$/,
    new RegExp(`^judge = JudgeLine\\(${str}\\)$`),
    /^charge = ChargeLine\("The claim as filed"\)$/,
    new RegExp(`^prosecution = ArgumentLine\\("PROSECUTION", ${str}\\)$`),
    new RegExp(`^defense = ArgumentLine\\("DEFENSE", ${str}\\)$`),
    /^score = ScoreBoard\("Deterministic score, computed in code"\)$/,
    /^stamp = VerdictStamp\("The court has ruled"\)$/,
  ];
  return lines.every((l, i) => patterns[i].test(l));
}

// Extract text props from strict-valid Lang, unescaping \" and \\. Model Lang
// counts as carrying locked text when props match exactly after unescape and
// whitespace normalization; byte equality was too strict (spacing/escaping
// differences flagged honest model Lang as unlocked). Paraphrase still fails.
export function langCarriesLockedText(lang, { judgeLine, prosecution, defense }) {
  if (!validateOpenUILang(lang)) return false;
  const lines = lang.trim().split(/\n/).map((l) => l.trim()).filter(Boolean);
  const prop = (line) => {
    const m = line.match(/"((?:[^"\\]|\\.)*)"\)$/);
    return m ? m[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\").replace(/\s+/g, " ").trim() : null;
  };
  const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
  return prop(lines[1]) === norm(judgeLine)
    && prop(lines[3]) === norm(prosecution)
    && prop(lines[4]) === norm(defense);
}

// Trim to complete sentences within limit: keep whole sentences that fit;
// if none fit, cut at a word boundary and close with a period. Never mid-word.
export function completeSentences(text, max) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max && /[.!?…]["')\]]?$/.test(t)) return t;
  const sentences = t.match(/[^.!?…]+[.!?…]+["')\]]?/g) ?? [];
  let out = "";
  for (const s of sentences) {
    const next = out ? `${out} ${s.trim()}` : s.trim();
    if (next.length > max) break;
    out = next;
  }
  if (out) return out;
  const cut = t.slice(0, max - 1);
  const word = cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:—-]+$/, "");
  return word ? `${word}.` : t.slice(0, max);
}

// Verdict lock: model prose may argue, never rule. Strip verdict/score/cost
// claims from model arguments; a judge line that tries to rule is replaced
// with the deterministic one. Score/verdict/stamp/PNG read code state only.
export function lockArguments(args, score) {
  const strip = (t, max) => completeSentences(String(t ?? "")
    .replace(/\b(APPROVED|DENIED|PARTIALLY APPROVED|APPROVE|REJECT|REVIEW)\b/gi, "[court decides]")
    .replace(/\b\d{1,3}\s*\/\s*100\b/g, "[score in code]")
    .replace(/\$\s?0\.00\b/g, "[cost on receipt]"), max);
  const demo = demoArguments("", score);
  const judgeLine = /APPROV|DENIED|REJECT|\d+\s*\/\s*100/i.test(args.judgeLine ?? "")
    ? demo.judgeLine : strip(args.judgeLine, ARG_LIMITS.judgeLine);
  return {
    judgeLine,
    prosecution: strip(args.prosecution, ARG_LIMITS.prosecution),
    defense: strip(args.defense, ARG_LIMITS.defense),
  };
}

// Honest demo arguments: derived from the same deterministic features, labeled
// DEMO by the caller. No staged costs, no fake live evidence.
export function demoArguments(text, score) {
  const f = score.features;
  const prosecution = [
    f.noReceipt || !f.hasReceipt ? "No receipt was produced for this claim." : "The paperwork is present, but paperwork can be theater.",
    f.alcohol ? "Alcohol rode along on the company bill." : null,
    f.personal ? "Personal use was admitted in the filing itself." : null,
    f.luxury ? "A luxury upgrade was chosen without pre-approval." : null,
  ].filter(Boolean).join(" ");
  const defense = [
    f.businessPurpose ? "A business purpose is stated plainly." : "The claimant asks the court for mercy.",
    f.hasReceipt ? "Documentation was attached." : null,
    f.hasDate ? "The date is on the record." : null,
  ].filter(Boolean).join(" ");
  const judgeLine = score.verdict === "APPROVED"
    ? "Clean claim. The receipt machine approves."
    : score.verdict === "DENIED"
      ? "This claim is denied. The docket does not lie."
      : "Part business, part wishful thinking. Partial approval.";
  return { judgeLine, prosecution, defense };
}
