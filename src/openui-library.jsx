import React, { createContext, useContext } from "react";
import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod/v4";

// Authoritative court state from the server response. Components read every
// number from this context; OpenUI Lang props carry only courtroom text, so
// model-written Lang can never tamper with score, verdict, or costs.
export const CourtContext = createContext(null);

const fmtUsd = (n) => (n === null || n === undefined ? "not reported" : `$${Number(n).toFixed(4)}`);

const JudgeLine = defineComponent({
  name: "JudgeLine",
  description: "The judge's opening line on the receipt docket.",
  props: z.object({ line: z.string().max(220) }),
  component: ({ props }) => <p className="judge-line">⚖️ “{props.line}”</p>,
});

const ChargeLine = defineComponent({
  name: "ChargeLine",
  description: "The claim as filed. Text comes from authoritative court state.",
  props: z.object({ label: z.string().max(60).default("The claim as filed") }),
  component: ({ props }) => {
    const c = useContext(CourtContext);
    if (!c) return null;
    return (
      <div className="receipt-block">
        <h3>{props.label}</h3>
        <p>{c.claim.text}</p>
        <p className="receipt-meta">Case {c.caseId} · category {c.claim.category} · amount {c.claim.amount === null ? "unstated" : `$${c.claim.amount}`}</p>
      </div>
    );
  },
});

const ArgumentLine = defineComponent({
  name: "ArgumentLine",
  description: "One side's argument: PROSECUTION or DEFENSE.",
  props: z.object({ side: z.string().max(20), text: z.string().max(320) }),
  component: ({ props }) => (
    <div className={`receipt-block argument ${props.side.toLowerCase()}`}>
      <h3>{props.side}</h3>
      <p>{props.text}</p>
    </div>
  ),
});

const ScoreBoard = defineComponent({
  name: "ScoreBoard",
  description: "Deterministic score breakdown. Numbers from authoritative court state only.",
  props: z.object({ label: z.string().max(80).default("Deterministic score") }),
  component: ({ props }) => {
    const c = useContext(CourtContext);
    if (!c) return null;
    return (
      <div className="receipt-block score-board">
        <h3>{props.label}</h3>
        {c.score.breakdown.map((l, i) => (
          <div className={`score-line ${l.points < 0 ? "deduct" : ""}`} key={i}>
            <span>{l.label}{/Live evidence/.test(l.label) ? " [Exhibit A]" : ""}</span>
            <span>{l.points > 0 ? `+${l.points}` : l.points}</span>
          </div>
        ))}
        <p className="score-equation">{c.score.breakdown.map((l) => (l.points > 0 ? `+${l.points}` : `${l.points}`)).join(" ")} = {c.score.total}/100<br />LLM argues. Deterministic engine scores.</p>
        <div className="score-line total"><span>SCORE</span><span>{c.score.total} / 100</span></div>
        <p className="receipt-meta">
          Evidence via Monid ({c.evidence.provider} {c.evidence.endpoint}): {c.evidence.status}
          {c.evidence.status === "VERIFIED" ? ` · actual cost ${fmtUsd(c.evidence.actualCostUsd)}` : " · no live charge"}
          {" "}· Reasoning via Nebius: {c.nebius.status}{c.nebius.status === "VERIFIED" ? ` (${c.nebius.model})` : ""}
        </p>
        <p className="receipt-meta">{c.evidence.summary}</p>
      </div>
    );
  },
});

const VerdictStamp = defineComponent({
  name: "VerdictStamp",
  description: "The verdict stamp. Verdict and approved amount from authoritative state.",
  props: z.object({ label: z.string().max(60).default("The court has ruled") }),
  component: ({ props }) => {
    const c = useContext(CourtContext);
    if (!c) return null;
    return (
      <div className="verdict-wrap">
        <div className={`verdict-stamp ${c.score.verdict.startsWith("APPROVED") ? "ok" : c.score.verdict === "DENIED" ? "no" : "partial"}`}>
          {c.score.verdict}
        </div>
        <p className="receipt-meta">
          {props.label} · reimburse {c.score.reimbursePct}%
          {c.score.approvedAmount !== null ? ` = $${c.score.approvedAmount.toFixed(2)}` : ""}
          {" "}· mode {c.mode}
        </p>
      </div>
    );
  },
});

const CourtReceipt = defineComponent({
  name: "CourtReceipt",
  description: "Root thermal-receipt court docket. Children: JudgeLine, ChargeLine, two ArgumentLine, ScoreBoard, VerdictStamp.",
  props: z.object({
    title: z.string().max(60),
    children: z.array(z.union([JudgeLine.ref, ChargeLine.ref, ArgumentLine.ref, ScoreBoard.ref, VerdictStamp.ref])),
  }),
  component: ({ props, renderNode }) => (
    <section className="court-receipt">
      <h2>{props.title}</h2>
      <p className="receipt-sub">*** thermal docket · no chat windows were harmed ***</p>
      {renderNode(props.children)}
      <p className="receipt-sub">*** end of docket · thank you for expensing ***</p>
    </section>
  ),
});

export const courtLibrary = createLibrary({
  root: "CourtReceipt",
  components: [CourtReceipt, JudgeLine, ChargeLine, ArgumentLine, ScoreBoard, VerdictStamp],
  actions: [],
});
