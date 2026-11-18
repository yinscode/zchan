import React from "react";
import { useCurrentFrame } from "remotion";
import { C, Heading, Label, MONO, SANS, fade, tween } from "../theme";
import { CHAIN_Y, Diagram } from "./diagram";

const OPEN = { x: 120, title: "open", lines: ["agent → solver", "100,000 zat"], drop: 1, tone: "rgba(244,188,69,.6)" };

// The closing statement: the payment count climbs by tens while the transactions stay at two.
const BIG = 134;
const COUNTS = [6, 60, 600, 6_000, 60_000];
const STEP_FROM = 158;
const STEP = 10;
const ANY = STEP_FROM + STEP * COUNTS.length;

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
  const big = tween(f, BIG, BIG + 22);
  const step = Math.max(0, Math.min(COUNTS.length - 1, Math.floor((f - STEP_FROM) / STEP) + 1));
  const bump = f >= STEP_FROM ? 1 - tween(f, STEP_FROM + STEP * (step - 1), STEP_FROM + STEP * (step - 1) + 8) : 0;
  const any = tween(f, ANY, ANY + 14);
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", inset: 0, opacity: 1 - big }}>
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
          position: "absolute", left: 0, right: 0, top: 300, display: "flex", flexDirection: "column", alignItems: "center", gap: 40,
          opacity: big, transform: `translateY(${(1 - big) * 16}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: 70 }}>
          <div style={{ width: 620, display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            <span style={{ font: `500 120px/1 ${MONO}`, color: C.fg, fontVariantNumeric: "tabular-nums", transform: `scale(${1 + 0.06 * bump})` }}>
              {COUNTS[step].toLocaleString("en-US")}
            </span>
            <span style={{ font: `400 34px/1 ${SANS}`, color: C.fg2 }}>payments</span>
          </div>
          <span style={{ font: `300 100px/1 ${SANS}`, color: C.fg3, marginTop: 6 }}>→</span>
          <div style={{ width: 620, display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            <span style={{ font: `500 120px/1 ${MONO}`, color: C.gold }}>2</span>
            <span style={{ font: `400 34px/1 ${SANS}`, color: C.fg2 }}>transactions</span>
            <div style={{ display: "flex", gap: 14, marginTop: 8 }}>
              {["open", "close"].map((t) => (
                <span key={t} style={{ padding: "8px 18px", borderRadius: 9, border: `1.5px solid rgba(244,188,69,.6)`, font: `500 22px/1 ${MONO}`, color: C.fg }}>{t}</span>
              ))}
            </div>
          </div>
        </div>
        <div style={{ opacity: any, transform: `translateY(${(1 - any) * 10}px)`, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div style={{ font: `500 44px/1.2 ${SANS}`, letterSpacing: "-0.02em", color: C.fg }}>
            Any number of payments. <span style={{ color: C.gold }}>Only the open and the close reach the chain.</span>
          </div>
          <Label size={20} color={C.sage}>The chain sees a channel, not the payments.</Label>
        </div>
      </div>
    </div>
  );
};
