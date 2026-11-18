import React from "react";
import { useCurrentFrame } from "remotion";
import { Box, C, Dot, Label, MONO, SANS, fade, lerp, tween } from "../theme";

// The same five payments, side by side: one transaction each today, one channel with Zchan.
export const PAY = [34, 64, 94, 124, 154];
const LEG = 22; // frames a payment takes to cross
const TALLY = 186;

const PANELS = { left: 80, right: 980, width: 860, top: 180, height: 640 };
const ROW_Y = 400;
const CHAIN_Y = 560;

/** A small transaction on a panel's chain row. */
const Tx: React.FC<{ x: number; title: string; sub: string; drop: number; tone: string; dim?: number }> = ({ x, title, sub, drop, tone, dim = 1 }) => (
  <div
    style={{
      position: "absolute", left: x, top: CHAIN_Y + 22 - (1 - drop) * 30, width: 138, boxSizing: "border-box", padding: "10px 12px",
      borderRadius: 9, background: C.card, border: `1.5px solid ${tone}`, opacity: drop * dim, display: "grid", gap: 4,
    }}
  >
    <div style={{ font: `500 18px/1 ${MONO}`, color: C.fg }}>{title}</div>
    <div style={{ font: `400 14px/1.2 ${MONO}`, color: C.fg2 }}>{sub}</div>
  </div>
);

const Tally: React.FC<{ items: [string, string][]; color: string; o: number }> = ({ items, color, o }) => (
  <div style={{ position: "absolute", left: 30, right: 30, top: 530, display: "flex", justifyContent: "space-around", opacity: o, transform: `translateY(${(1 - o) * 10}px)` }}>
    {items.map(([n, l]) => (
      <div key={l} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <span style={{ font: `500 40px/1 ${MONO}`, color }}>{n}</span>
        <span style={{ font: `400 18px/1 ${SANS}`, color: C.fg2 }}>{l}</span>
      </div>
    ))}
  </div>
);

const Panel: React.FC<{ x: number; label: string; title: string; tone: string; children: React.ReactNode; o: number }> = ({ x, label, title, tone, children, o }) => (
  <div
    style={{
      position: "absolute", left: x, top: PANELS.top, width: PANELS.width, height: PANELS.height, boxSizing: "border-box",
      borderRadius: 18, background: C.raise, border: `1.5px solid ${tone}`, opacity: o, overflow: "hidden",
    }}
  >
    <div style={{ position: "absolute", left: 34, top: 30 }}>
      <Label size={17} color={tone === C.line ? C.fg3 : C.gold}>{label}</Label>
      <div style={{ marginTop: 10, font: `500 36px/1.15 ${SANS}`, letterSpacing: "-0.02em", color: C.fg }}>{title}</div>
    </div>
    {children}
  </div>
);

export const Compare: React.FC = () => {
  const f = useCurrentFrame();
  const left = tween(f, 0, 14);
  const right = tween(f, 6, 20);
  const tally = tween(f, TALLY, TALLY + 20);
  const done = PAY.filter((p) => f >= p + LEG).length;
  const W = PANELS.width;
  // Left: agent → API. Right: agent → solver → API. Positions are inside each panel.
  const L = { a: 150, b: W - 150 };
  const R = { a: 120, s: W / 2, b: W - 120 };
  return (
    <div style={{ position: "absolute", inset: 0, opacity: fade(f, 0, 300, 1, 12) }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 104, textAlign: "center", opacity: left }}>
        <Label size={20} color={C.fg2}>The same five payments of 2,000 zat</Label>
      </div>

      <Panel x={PANELS.left} label="Today" title="Every payment is a transaction." tone={C.line} o={left}>
        <svg width={W} height={PANELS.height} style={{ position: "absolute", inset: 0 }}>
          <line x1={L.a + 90} y1={ROW_Y - PANELS.top} x2={L.b - 90} y2={ROW_Y - PANELS.top} stroke={C.line} strokeWidth={2} strokeDasharray="4 10" />
        </svg>
        <Box x={L.a} y={ROW_Y - PANELS.top} w={180} h={84} title="agent" />
        <Box x={L.b} y={ROW_Y - PANELS.top} w={180} h={84} title="paid API" />
        {PAY.map((p) => {
          const t = tween(f, p, p + LEG);
          return t > 0 && t < 1 ? <Dot key={p} x={lerp(L.a + 90, L.b - 90, t)} y={ROW_Y - PANELS.top} r={9} /> : null;
        })}
        <div style={{ position: "absolute", left: 34, right: 34, top: CHAIN_Y - PANELS.top - 4, display: "flex", justifyContent: "space-between" }}>
          <Label size={14} color={C.fg3}>Zcash chain · public</Label>
        </div>
        <div style={{ position: "absolute", left: 34, right: 34, top: CHAIN_Y - PANELS.top + 18, height: 2, background: C.line }} />
        <div style={{ position: "absolute", left: 0, top: -PANELS.top + 6, width: W }}>
          {PAY.map((p, i) => (
            <Tx key={p} x={34 + i * 160} title={`tx ${i + 1}`} sub="fee 10,000" drop={tween(f, p + LEG - 4, p + LEG + 8)} tone={tally > 0 ? `rgba(255,99,105,${0.3 + 0.6 * tally})` : C.lineHi} />
          ))}
        </div>
        <Tally o={tally} color={C.red} items={[["5", "transactions"], ["50,000", "zat in fees"], ["5", "waits for a block"], ["all", "public"]]} />
      </Panel>

      <Panel x={PANELS.right} label="With Zchan" title="Every payment is a signature." tone="rgba(244,188,69,.45)" o={right}>
        <svg width={W} height={PANELS.height} style={{ position: "absolute", inset: 0 }}>
          <line x1={R.a + 80} y1={ROW_Y - PANELS.top} x2={R.s - 80} y2={ROW_Y - PANELS.top} stroke={C.gold} strokeOpacity={0.6} strokeWidth={2.5} />
          <line x1={R.s + 80} y1={ROW_Y - PANELS.top} x2={R.b - 80} y2={ROW_Y - PANELS.top} stroke={C.lineHi} strokeWidth={2} />
        </svg>
        <div style={{ position: "absolute", left: (R.a + R.s) / 2 - 100, width: 200, top: ROW_Y - PANELS.top - 36, textAlign: "center" }}>
          <Label size={13} color={C.fg3}>one channel</Label>
        </div>
        <Box x={R.a} y={ROW_Y - PANELS.top} w={160} h={84} title="agent" />
        <Box x={R.s} y={ROW_Y - PANELS.top} w={160} h={84} title="solver" />
        <Box x={R.b} y={ROW_Y - PANELS.top} w={160} h={84} title="paid API" />
        {PAY.map((p) => {
          const t = tween(f, p, p + LEG);
          if (!(t > 0 && t < 1)) return null;
          const x = t < 0.5 ? lerp(R.a + 80, R.s - 80, t * 2) : lerp(R.s + 80, R.b - 80, (t - 0.5) * 2);
          return <Dot key={p} x={x} y={ROW_Y - PANELS.top} r={9} />;
        })}
        <div style={{ position: "absolute", left: 34, right: 34, top: CHAIN_Y - PANELS.top - 4, display: "flex", justifyContent: "space-between" }}>
          <Label size={14} color={C.fg3}>Zcash chain · shielded</Label>
          <span style={{ font: `500 16px/1 ${MONO}`, color: C.fg2 }}>
            payments off-chain: <span style={{ color: C.gold }}>{done}</span>
          </span>
        </div>
        <div style={{ position: "absolute", left: 34, right: 34, top: CHAIN_Y - PANELS.top + 18, height: 2, background: C.line }} />
        <div style={{ position: "absolute", left: 0, top: -PANELS.top + 6, width: W }}>
          <Tx x={34} title="open" sub="once" drop={tween(f, 14, 28)} tone="rgba(244,188,69,.6)" />
          <Tx x={34 + 160} title="close" sub="at the end" drop={tween(f, TALLY - 10, TALLY + 4)} dim={0.55} tone={C.lineHi} />
        </div>
        <Tally o={tally} color={C.gold} items={[["2", "transactions, ever"], ["100", "zat a payment"], ["0", "block waits per payment"], ["shielded", "open and close"]]} />
      </Panel>
    </div>
  );
};
