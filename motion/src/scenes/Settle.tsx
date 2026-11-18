import React from "react";
import { useCurrentFrame } from "remotion";
import { C, Heading, Label, MONO, SANS, fade, tween } from "../theme";
import { CHAIN_Y, Diagram } from "./diagram";

const OPEN = { x: 120, title: "open", lines: ["agent → solver", "100,000 zat"], drop: 1, tone: "rgba(244,188,69,.6)" };

/** A shielded note: its amount blurs out of sight. */
const Note: React.FC<{ f: number; at: number; to: string; amount: string }> = ({ f, at, to, amount }) => {
  const blur = tween(f, at + 20, at + 50);
  return (
    <div
      style={{
        display: "flex", alignItems: "center", gap: 14, padding: "12px 18px", borderRadius: 10,
        border: `1.5px solid ${C.sage}`, background: C.pine, opacity: fade(f, at),
      }}
    >
      <span style={{ font: `500 18px/1 ${MONO}`, color: C.sage }}>shielded</span>
      <span style={{ font: `400 20px/1 ${SANS}`, color: C.fg2 }}>{to}</span>
      <span style={{ font: `500 22px/1 ${MONO}`, color: C.fg, filter: `blur(${9 * blur}px)` }}>{amount}</span>
    </div>
  );
};

export const Settle: React.FC = () => {
  const f = useCurrentFrame();
  const collapse = tween(f, 16, 60, 1, 0);
  const big = tween(f, 170, 196);
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", inset: 0, opacity: 1 - 0.94 * big }}>
        <Heading label="Settle" title="One close settles every payment." at={2} />
        <Diagram
          agentSub="paid 22,600 zat"
          solverSub="fees 600 zat"
          merchantLineFade={collapse}
          agentGlow={tween(f, 40, 70)}
          txs={[
            OPEN,
            { x: 380, title: "close", lines: ["both sides", "to Ironwood"], drop: tween(f, 74, 88), tone: "rgba(244,188,69,.6)" },
          ]}
          chainNote={
            <span>
              on-chain: <span style={{ color: C.gold }}>{f >= 80 ? "2 tx" : "1 tx"}</span>
            </span>
          }
        />
        <div style={{ position: "absolute", left: 660, top: CHAIN_Y + 30, display: "flex", gap: 18 }}>
          <Note f={f} at={96} to="→ agent" amount="67,400 zat" />
          <Note f={f} at={108} to="→ solver" amount="12,600 zat" />
        </div>
      </div>
      <div
        style={{
          position: "absolute", left: 0, right: 0, top: 400, display: "flex", flexDirection: "column", alignItems: "center", gap: 26,
          opacity: big, transform: `translateY(${(1 - big) * 16}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 40, font: `500 96px/1 ${SANS}`, letterSpacing: "-0.04em", color: C.fg }}>
          <span>6 payments</span>
          <span style={{ color: C.fg3, fontWeight: 300 }}>·</span>
          <span style={{ color: C.gold }}>2 transactions</span>
        </div>
        <Label size={22} color={C.sage}>The chain sees a channel, not the payments.</Label>
      </div>
    </div>
  );
};
