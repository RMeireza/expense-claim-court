import React, { useEffect, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import { PRESETS } from "./court.js";
import { CourtContext, courtLibrary } from "./openui-library.jsx";

function drawVerdictPng(result) {
  const lines = [
    "EXPENSE CLAIM COURT",
    `Case ${result.caseId} · mode ${result.mode}`,
    `Docket ${result.docketHash ?? ""} · ${result.issuedAt ?? ""}`,
    "-".repeat(38),
    `Claim: ${result.claim.text}`,
    `Category: ${result.claim.category}  Amount: ${result.claim.amount === null ? "unstated" : (result.claim.currency ?? "USD") + " " + result.claim.amount}`,
    "-".repeat(38),
    `Judge: ${result.arguments.judgeLine}`,
    `Prosecution: ${result.arguments.prosecution}`,
    `Defense: ${result.arguments.defense}`,
    "-".repeat(38),
    ...result.score.breakdown.map((l) => `${l.label}  ${l.points > 0 ? "+" : ""}${l.points}`),
    `SCORE ${result.score.total}/100`,
    `EXHIBIT A (Monid): ${result.evidence.tool ?? result.evidence.provider}`,
    `Query: ${result.evidence.query ?? ""}`,
    result.evidence.snippet ? `Returned: ${result.evidence.snippet}` : `Evidence: ${result.evidence.status}`,
    `Metered cost: ${result.evidence.actualCostUsd != null ? "$" + result.evidence.actualCostUsd.toFixed(4) : "not reported"}${result.evidence.callId ? " · call " + result.evidence.callId : ""}`,
    `Math: ${result.score.breakdown.map((l) => (l.points > 0 ? "+" : "") + l.points).join(" ")} = ${result.score.total}/100 (LLM argues, code scores)`,
    `Duplicate: ${result.duplicate?.detected ? "YES" : "no"} · Lang: ${result.nebius.langStatus ?? result.nebius.langSource}`,
    `Reasoning (Nebius): ${result.nebius.status}`,
    "-".repeat(38),
    `VERDICT: ${result.score.verdict}`,
    `Reimburse ${result.score.reimbursePct}%${result.score.approvedAmount !== null ? " = $" + result.score.approvedAmount.toFixed(2) : ""}`,
  ];
  const wrap = [];
  for (const line of lines) {
    let s = line;
    while (s.length > 38) {
      let cut = s.lastIndexOf(" ", 38);
      if (cut < 20) cut = 38;
      wrap.push(s.slice(0, cut)); s = "  " + s.slice(cut).trimStart();
    }
    wrap.push(s);
  }
  const canvas = document.createElement("canvas");
  canvas.width = 640; canvas.height = 90 + wrap.length * 30;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fffdf4"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#1a1a1a"; ctx.font = "24px monospace";
  wrap.forEach((l, i) => ctx.fillText(l, 36, 60 + i * 30));
  ctx.save();
  ctx.translate(430, canvas.height - 110); ctx.rotate(-0.18);
  ctx.strokeStyle = result.score.verdict === "DENIED" ? "#b91c1c" : "#15803d";
  ctx.lineWidth = 5; ctx.strokeRect(-150, -42, 300, 64);
  ctx.fillStyle = ctx.strokeStyle; ctx.font = "bold 30px monospace"; ctx.textAlign = "center";
  ctx.fillText(result.score.verdict, 0, 0);
  ctx.restore();
  // perforated tear edge
  ctx.strokeStyle = "#999"; ctx.setLineDash([8, 6]); ctx.beginPath();
  ctx.moveTo(16, canvas.height - 34); ctx.lineTo(canvas.width - 16, canvas.height - 34); ctx.stroke();
  return canvas.toDataURL("image/png");
}

export default function App() {
  const [claim, setClaim] = useState(PRESETS[1].text);
  const [phase, setPhase] = useState("idle"); // idle | hearing | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [step, setStep] = useState(0);
  const [presetId, setPresetId] = useState(PRESETS[1].id);
  const [elapsed, setElapsed] = useState(0);
  const [pngUrl, setPngUrl] = useState(null);
  const [langLines, setLangLines] = useState(0);
  const STEPS = ["Redacting PII before egress", "Monid evidence: pre-flight $0.01/hearing cap check", "Nebius argues + emits OpenUI Lang", "Deterministic gavel: code scores and stamps"];
  useEffect(() => {
    if (phase !== "hearing") return;
    setStep(0); setElapsed(0);
    const t0 = Date.now();
    const t = setInterval(() => { setStep((v) => Math.min(v + 1, STEPS.length - 1)); setElapsed((Date.now() - t0) / 1000); }, 250);
    return () => clearInterval(t);
  }, [phase]);
  // Lang print replay: reveal the emitted Lang line by line as the receipt
  // prints. Honest label in UI: model emits in one response; this replays it.
  useEffect(() => {
    if (!result) { setLangLines(0); return; }
    setLangLines(0);
    const total = result.openuiLang.split("\n").length;
    const t = setInterval(() => setLangLines((v) => { if (v >= total) { clearInterval(t); return v; } return v + 1; }), 420);
    return () => clearInterval(t);
  }, [result]);
  const paperRef = useRef(null);

  async function hear() {
    setPhase("hearing"); setError(""); setResult(null); setCopied(false); setPngUrl(null);
    try {
      const res = await fetch("/api/court", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ claimText: claim }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Court returned ${res.status}`);
      setResult(data); setPhase("done");
      setTimeout(() => paperRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    } catch (e) {
      setPhase("error"); setError(e.message);
    }
  }

  useEffect(() => { if (new URLSearchParams(window.location.search).has("auto")) hear(); }, []);
  const activePreset = PRESETS.find((p) => p.id === presetId);
  const presetEdited = activePreset && claim !== activePreset.text;
  function mutatePreset() {
    setClaim((c) => c.replace(/\$([\d,]+(?:\.\d{1,2})?)/, (m, n) => "$" + (Number(n.replace(/,/g, "")) + 40)) + " Plus a $40 tip added at the table.");
  }
  const modeBadge = result
    ? result.mode === "LIVE" ? "🟢 LIVE · Nebius reasoning + Monid evidence"
      : result.mode === "PARTIAL" ? "🟡 PARTIAL · one live service, one fallback (see receipt)"
      : "⚪ DEMO MODE · no live keys on server, $0 spent, nothing staged"
    : null;

  return (
    <main className="page">
      <header>
        <h1>🧾 Expense Claim Court</h1>
        <p className="tagline">
          Your expense claim, tried in a thermal-receipt courtroom. Nebius argues the case and
          emits the OpenUI Lang docket, Monid brings live evidence with a real cost receipt,
          and deterministic code — not the model — delivers the verdict.
          Every LLM answer should have to survive a thermal receipt printer.
          One structured docket replaces the 20-message finance back-and-forth.
          Structured/pasted claim text only — no receipt-photo OCR in this MVP.
        </p>
      </header>

      <section className="filing" aria-label="File a claim">
        <div className="presets">
          {PRESETS.map((p) => (
            <button key={p.id} type="button" className={presetId === p.id ? "preset-active" : ""} onClick={() => { setPresetId(p.id); setClaim(p.text); }}>{p.label}</button>
          ))}
        </div>
        <p className="mutate-row">
          <button type="button" onClick={mutatePreset}>✏️ Mutate preset live (+$40 tip)</button>
          <span>{presetEdited ? "✓ preset edited live — this hearing cannot be a cached preset" : "Edit one line or mutate, then call the court: proof it is not pre-recorded."}</span>
        </p>
        <label htmlFor="claim">…or paste your own claim (emails, phones and card numbers are redacted before anything leaves the server)</label>
        <textarea id="claim" rows={4} maxLength={1200} value={claim} onChange={(e) => setClaim(e.target.value)} />
        <button className="hear" type="button" disabled={phase === "hearing" || claim.trim().length < 8} onClick={hear}>
          {phase === "hearing" ? "⚖️ Court in session…" : "⚖️ Call the court"}
        </button>
        <p className="fineprint">
          Live evidence: one Monid call max, price inspected pre-flight, hard cap $0.01 per hearing total; displayed cost is provider-reported, never estimated.
          If server keys are absent, the court runs in clearly labeled demo mode and spends $0.
        </p>
        {phase === "error" && <p className="error" role="alert">Court adjourned: {error}</p>}
      </section>

      <section className="printer" aria-label="Receipt printer">
        <div className="printer-slot" aria-hidden="true"><span>🖨️ RECEIPT COURT · EST. 2026</span></div>
        <div className="paper-window" ref={paperRef}>
          {phase === "hearing" && (
            <ol className="printing" aria-live="polite">
              {STEPS.map((label, i) => <li key={label}>{i < step ? "✓" : i === step ? "⚖️" : "·"} {label}</li>)}
              <li>⏱️ elapsed {elapsed.toFixed(1)}s — live Monid + Nebius calls, no fake instant jump</li>
            </ol>
          )}
          {result && (
            <>
              <p className="mode-badge">{modeBadge}<br />
                <span>Nebius {result.nebius.model} argues both sides (prosecution vs defense) · issued {result.issuedAt}</span></p>
              <section className="exhibit" aria-label="Monid evidence exhibit">
                <h3>EXHIBIT A — MONID LIVE EVIDENCE</h3>
                <p><b>Tool:</b> {result.evidence.tool} · <b>status:</b> {result.evidence.status}</p>
                <p><b>Query:</b> “{result.evidence.query}”</p>
                {result.evidence.snippet && <p><b>Returned:</b> {result.evidence.snippet}</p>}
                {result.evidence.titles?.length > 0 && <p><b>Sources:</b> {result.evidence.titles.join(" · ")}</p>}
                <p><b>Metered cost:</b> {result.evidence.actualCostUsd != null ? `$${result.evidence.actualCostUsd.toFixed(4)}` : "not reported (no estimate)"}
                  {result.evidence.callId ? <> · <b>call:</b> {result.evidence.callId}</> : " · call id not returned by provider"}
                  {result.evidence.latencyMs != null ? ` · ${result.evidence.latencyMs}ms` : ""} · cap $0.01/hearing, price-checked pre-flight</p>
              </section>
              <div className="trial-grid">
              <div className="paper">
                <CourtContext.Provider value={result}>
                  <Renderer library={courtLibrary} response={result.openuiLang} isStreaming={langLines < result.openuiLang.split("\n").length} onError={() => {}} />
                </CourtContext.Provider>
              </div>
              <aside className="lang-stream" aria-label="OpenUI Lang printing the docket">
                <h3>OpenUI Lang printing this docket</h3>
                <pre>{result.openuiLang.split("\n").slice(0, langLines).join("\n")}{langLines < result.openuiLang.split("\n").length ? "\n▌" : ""}</pre>
                <p>{result.nebius.langSource === "model" ? "Emitted by Nebius, strict-validated, locked text verified." : "Deterministic template (model Lang failed validation — disclosed, not hidden)."} Replay is line-by-line; the model response arrives in one call.</p>
              </aside>
              </div>
              <div className="actions">
                <button type="button" onClick={() => setPngUrl(drawVerdictPng(result))}>🧾 Render verdict slip (PNG)</button>
                <button type="button" onClick={async () => {
                  await navigator.clipboard.writeText(
                    `Expense Claim Court ${result.caseId}: ${result.score.verdict} (${result.score.total}/100), reimburse ${result.score.reimbursePct}%. Judge: “${result.arguments.judgeLine}”`);
                  setCopied(true);
                }}>{copied ? "✓ Copied" : "📋 Copy verdict"}</button>
              </div>
              {pngUrl && (
                <figure className="png-payoff">
                  <img src={pngUrl} alt={`Verdict slip ${result.caseId}: ${result.score.verdict} ${result.score.total}/100`} />
                  <figcaption>Case {result.caseId} · docket {result.docketHash} · <a href={pngUrl} download={`verdict-${result.caseId}.png`}>download PNG</a></figcaption>
                </figure>
              )}
              <details className="lang-proof">
                <summary>Proof: the OpenUI Lang that rendered this receipt ({result.nebius.langSource === "model" ? "emitted by Nebius" : "deterministic template"})</summary>
                <pre>{result.openuiLang}</pre>
                <p>Lang status: {result.nebius.langStatus} · Nebius {result.nebius.status}
                  {result.nebius.model ? ` · model ${result.nebius.model}` : ""}
                  {result.nebius.error ? ` · error: ${result.nebius.error}` : ""}
                  {result.nebius.latencyMs != null ? ` · ${result.nebius.latencyMs}ms` : ""}
                  {result.nebius.usage ? ` · tokens ${result.nebius.usage.prompt_tokens ?? "?"}+${result.nebius.usage.completion_tokens ?? "?"}` : ""}
                  {" "}· Monid cap {result.evidence.capScope}, {result.evidence.capEnforcement}
                  {" "}· Duplicate scope: {result.duplicate?.scope}</p>
              </details>
            </>
          )}
          {!result && phase !== "hearing" && <p className="printing idle">the receipt machine waits for a claim…</p>}
        </div>
      </section>
    </main>
  );
}
