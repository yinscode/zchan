import React from "react";
import { useCurrentFrame } from "remotion";
import { C, Heading, Label, MONO, SANS, fade, tween, zat } from "../theme";

const BUDGET = 50_000;
const CAP = 5_000;
const SPENT = 3_100; // 3,000 for the search plus the solver's 100

const Tool: React.FC<{ f: number; at: number; url: string; result: string; resultAt: number; bad?: boolean }> = ({ f, at, url, result, resultAt, bad }) => (
  <div
    style={{
      alignSelf: "flex-start", width: 900, boxSizing: "border-box", padding: "16px 20px", borderRadius: 12,
      background: C.pine, border: `1.5px solid ${C.line}`, opacity: fade(f, at), display: "grid", gap: 10,
    }}
  >
    <div style={{ display: "flex", gap: 14, alignItems: "baseline" }}>
      <Label size={15} color={C.gold}>zchan_fetch</Label>
      <span style={{ font: `400 21px/1 ${MONO}`, color: C.fg2 }}>{url}</span>
    </div>
    <div style={{ font: `500 21px/1.35 ${MONO}`, color: bad ? C.red : C.fg, opacity: fade(f, resultAt, Infinity, 8) }}>{result}</div>
  </div>
);

export const Assistant: React.FC = () => {
  const f = useCurrentFrame();
  const left = BUDGET - SPENT * tween(f, 72, 84);
  const wall = tween(f, 178, 190);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: fade(f, 0) }}>
      <Heading label="Assistants · MCP" title="Your assistant pays. You set the limits." at={4} />
      {/* The conversation. */}
      <div style={{ position: "absolute", left: 120, top: 240, width: 1000, display: "flex", flexDirection: "column", gap: 18 }}>
        <div
          style={{
            alignSelf: "flex-end", maxWidth: 640, padding: "14px 20px", borderRadius: 14, background: C.card,
            border: `1.5px solid ${C.line}`, font: `400 24px/1.4 ${SANS}`, color: C.fg, opacity: fade(f, 8),
          }}
        >
          Find today's Zcash news and summarize it.
        </div>
        <Tool f={f} at={40} url="api.example/search?q=zcash" resultAt={70} result={`200 · paid ${zat(SPENT)} zat · budget left ${zat(BUDGET - SPENT)}`} />
        <div style={{ font: `400 24px/1.45 ${SANS}`, color: C.fg2, opacity: fade(f, 96), maxWidth: 900 }}>
          Here's what happened in Zcash today…
        </div>
        <Tool
          f={f}
          at={146}
          url="api.example/premium-report"
          resultAt={180}
          bad
          result={"price 12,000 zat is above the cap of 5,000 zat; nothing was paid"}
        />
      </div>
      {/* The limits, set by the person who starts the server. */}
      <div
        style={{
          position: "absolute", left: 1260, top: 240, width: 540, boxSizing: "border-box", padding: "24px 26px", borderRadius: 14,
          background: C.raise, border: `1.5px solid ${wall > 0 ? `rgba(255,99,105,${0.3 + 0.6 * wall})` : C.lineHi}`,
          opacity: fade(f, 20), display: "grid", gap: 22,
        }}
      >
        <Label size={15}>Set by you, not the model</Label>
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ font: `400 20px/1 ${MONO}`, color: C.fg2 }}>--budget</span>
            <span style={{ font: `500 22px/1 ${MONO}`, color: C.fg }}>{zat(left)} / {zat(BUDGET)}</span>
          </div>
          <div style={{ height: 12, borderRadius: 6, background: C.card, overflow: "hidden" }}>
            <div style={{ width: `${(left / BUDGET) * 100}%`, height: "100%", background: C.gold }} />
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ font: `400 20px/1 ${MONO}`, color: C.fg2 }}>--max-price</span>
          <span style={{ font: `500 22px/1 ${MONO}`, color: wall > 0 ? C.red : C.fg }}>{zat(CAP)} zat</span>
        </div>
        <div style={{ font: `400 20px/1.4 ${SANS}`, color: C.fg3 }}>Nothing the model reads can raise them.</div>
      </div>
    </div>
  );
};
