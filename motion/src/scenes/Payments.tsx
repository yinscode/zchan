import React from "react";
import { useCurrentFrame } from "remotion";
import { C, Dot, Heading, Label, MONO, fade, zat } from "../theme";
import { Diagram, dotAt } from "./diagram";

const FEE = 100;
// The playground's merchants and prices.
export const PAYMENTS: { m: number; price: number; proto: "x402" | "MPP" }[] = [
  { m: 0, price: 5000, proto: "x402" },
  { m: 1, price: 4000, proto: "MPP" },
  { m: 2, price: 3000, proto: "x402" },
  { m: 2, price: 2000, proto: "MPP" },
  { m: 0, price: 5000, proto: "x402" },
  { m: 2, price: 3000, proto: "MPP" },
];
export const START = 24;
export const EVERY = 52;
// 402 from the merchant, quote from the solver, the agent signs (the dot's first leg),
// the solver pays the merchant (its second leg), then the merchant serves.
const STEPS = [
  ["402", 0, 6],
  ["quote", 6, 12],
  ["sign", 12, 18],
  ["pay", 18, 36],
  ["200", 36, 52],
] as const;

export const Payments: React.FC = () => {
  const f = useCurrentFrame();
  const done = PAYMENTS.filter((_, i) => f >= START + EVERY * i + 36);
  const paid = done.reduce((s, p) => s + p.price + FEE, 0);
  const got = [0, 1, 2].map((m) => done.filter((p) => p.m === m).reduce((s, p) => s + p.price, 0));
  const cur = Math.max(-1, Math.min(PAYMENTS.length - 1, Math.floor((f - START) / EVERY)));
  const t = f - START - EVERY * cur;
  const active = cur >= 0 && t < EVERY;

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <Heading label="Payments" title="A payment is a signature, not a transaction." at={2} />
      <Diagram
        agentSub={`paid ${zat(paid)} zat`}
        solverSub={`fees ${zat(done.length * FEE)} zat`}
        merchantSubs={got.map((g, i) => (g > 0 ? `+${zat(g)} zat` : ["weather", "news", "API · proxy"][i]))}
        txs={[{ x: 120, title: "open", lines: ["agent → solver", "100,000 zat"], drop: 1, tone: "rgba(244,188,69,.6)" }]}
        chainNote={
          <span>
            on-chain: <span style={{ color: C.gold }}>1 tx</span>
            <span style={{ color: C.fg3 }}> · payments since: </span>
            <span style={{ color: C.gold }}>0 tx</span>
          </span>
        }
      />
      {PAYMENTS.map((p, i) => {
        const k = f - START - EVERY * i;
        if (k < 0 || k > 36) return null;
        const d = dotAt(k, p.m);
        return <Dot key={i} x={d.x} y={d.y} />;
      })}
      {/* The steps of the current payment, and its protocol. */}
      <div style={{ position: "absolute", left: 120, top: 220, display: "flex", alignItems: "center", gap: 12, opacity: fade(f, 18) }}>
        <div style={{ padding: "6px 14px", borderRadius: 8, border: `1.5px solid ${C.gold}`, font: `500 20px/1 ${MONO}`, color: C.gold, minWidth: 60, textAlign: "center" }}>
          {PAYMENTS[Math.max(0, cur)].proto}
        </div>
        {STEPS.map(([s, a, b], i) => {
          const on = active && t >= a && t < b;
          const past = active && t >= b;
          return (
            <React.Fragment key={s}>
              {i > 0 && <span style={{ color: C.fg3, font: `400 20px/1 ${MONO}` }}>→</span>}
              <div
                style={{
                  padding: "6px 14px", borderRadius: 8, font: `500 20px/1 ${MONO}`,
                  background: on ? C.gold : "transparent", color: on ? C.bg : past ? C.fg : C.fg3,
                  border: `1.5px solid ${on ? C.gold : C.line}`,
                }}
              >
                {s}
              </div>
            </React.Fragment>
          );
        })}
      </div>
      {/* Counters. */}
      <div style={{ position: "absolute", left: 120, top: 292, display: "flex", gap: 44, opacity: fade(f, 24) }}>
        {[
          ["payments", String(done.length), C.fg],
          ["median time", "17 ms", C.fg],
          ["new transactions", "0", C.gold],
        ].map(([k, v, col]) => (
          <div key={k} style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
            <Label size={15} color={C.fg3}>{k}</Label>
            <span style={{ font: `500 30px/1 ${MONO}`, color: col }}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
