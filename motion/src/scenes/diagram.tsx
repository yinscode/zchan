import React from "react";
import { Block, Box, C, Label, MONO } from "../theme";

// One agent, the solver, three merchants, and the chain underneath.
export const AG = { x: 300, y: 460 };
export const SV = { x: 960, y: 460 };
export const MS = [
  { x: 1620, y: 260, name: "merchant-a", what: "weather" },
  { x: 1620, y: 460, name: "merchant-b", what: "news" },
  { x: 1620, y: 660, name: "merchant-d", what: "API · proxy" },
];
export const HALF = 115; // half a box's width
export const CHAIN_Y = 770;

export type ChainTx = { x: number; title: string; lines: string[]; drop: number; tone?: string };

export const Diagram: React.FC<{
  agent?: number; solver?: number; merchants?: number[];
  agentLine?: number; merchantLines?: number[]; agentGlow?: number; merchantLineFade?: number;
  agentSub?: React.ReactNode; solverSub?: React.ReactNode; merchantSubs?: React.ReactNode[];
  chain?: number; txs?: ChainTx[]; chainNote?: React.ReactNode;
}> = ({
  agent = 1, solver = 1, merchants = [1, 1, 1], agentLine = 1, merchantLines = [1, 1, 1], agentGlow = 0, merchantLineFade = 1,
  agentSub = "100,000 zat", solverSub = "fee 100 zat", merchantSubs, chain = 1, txs = [], chainNote,
}) => (
  <>
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
      <path
        d={`M ${AG.x + HALF} ${AG.y} L ${SV.x - HALF} ${SV.y}`}
        pathLength={1} strokeDasharray={1} strokeDashoffset={1 - agentLine}
        stroke={agentGlow > 0 ? C.gold : C.lineHi} strokeWidth={2 + 2 * agentGlow} fill="none"
        style={{ filter: agentGlow > 0 ? `drop-shadow(0 0 ${12 * agentGlow}px rgba(244,188,69,.7))` : undefined }}
      />
      {MS.map((m, i) => (
        <path
          key={m.name}
          d={`M ${SV.x + HALF} ${SV.y} L ${m.x - HALF} ${m.y}`}
          pathLength={1} strokeDasharray={1} strokeDashoffset={1 - merchantLines[i]}
          stroke={C.lineHi} strokeWidth={2} fill="none" opacity={merchantLineFade}
        />
      ))}
    </svg>
    <div style={{ position: "absolute", left: (AG.x + SV.x) / 2 - 160, width: 320, top: AG.y - 46, textAlign: "center", opacity: agentLine }}>
      <Label size={15} color={C.fg3}>channel</Label>
    </div>
    <Box x={AG.x} y={AG.y} title="agent" sub={agentSub} opacity={agent} accent={agentGlow} />
    <Box x={SV.x} y={SV.y} title="solver" sub={solverSub} opacity={solver} />
    {MS.map((m, i) => (
      <Box key={m.name} x={m.x} y={m.y} title={m.name} sub={merchantSubs?.[i] ?? m.what} opacity={merchants[i] * (0.35 + 0.65 * merchantLineFade)} />
    ))}
    <div style={{ position: "absolute", left: 120, right: 120, top: CHAIN_Y - 34, display: "flex", justifyContent: "space-between", opacity: chain }}>
      <Label color={C.fg3}>Zcash chain</Label>
      {chainNote && <div style={{ font: `500 18px/1 ${MONO}`, color: C.fg2 }}>{chainNote}</div>}
    </div>
    <div style={{ position: "absolute", left: 120, right: 120, top: CHAIN_Y, height: 2, background: C.line, opacity: chain }} />
    {txs.map((t) => (
      <Block key={t.title} x={t.x} y={CHAIN_Y + 20} title={t.title} lines={t.lines} drop={t.drop} tone={t.tone} />
    ))}
  </>
);

/** Where a payment dot is, `t` frames into a payment to merchant `m`: agent → solver, then solver → merchant. */
export const dotAt = (t: number, m: number) => {
  const leg = 18;
  if (t < leg) {
    const k = t / leg;
    return { x: AG.x + HALF + (SV.x - HALF - AG.x - HALF) * k, y: AG.y };
  }
  const k = Math.min(1, (t - leg) / leg);
  const to = MS[m];
  return { x: SV.x + HALF + (to.x - HALF - SV.x - HALF) * k, y: SV.y + (to.y - SV.y) * k };
};
