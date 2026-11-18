import React from "react";
import { useCurrentFrame } from "remotion";
import { Box, C, Dot, Label, MONO, SANS, fade, lerp, tween } from "../theme";

// The same five payments, side by side. Today each waits for its own block (Zcash targets
// one every 75 s); with Zchan each is a signed state (17 ms median on testnet).
const START = 30;
// Left: a clock compressed to 75 s of chain time per second of video, so a block every 30
// frames. Payment i crosses, then waits for block i + 1.
const BLOCK = 30;
const SECONDS_PER_FRAME = 75 / BLOCK;
const CROSS = 10;
const confirmAt = (i: number) => START + BLOCK * (i + 1);
// Right: the five payments go through back to back, 8 frames each.
const FAST = 8;
const paidAt = (i: number) => START + FAST * (i + 1);
const TALLY = 196;

/** Frames, from the scene start, at which a payment completes (for the ticks). */
export const TICKS = [...[0, 1, 2, 3, 4].map(paidAt), ...[0, 1, 2, 3, 4].map(confirmAt)];

const PANELS = { left: 80, right: 980, width: 860, top: 180, height: 640 };
const ROW_Y = 220; // inside a panel
const CHAIN_Y = 380;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** A small transaction on a panel's chain row. */
const Tx: React.FC<{ x: number; title: string; sub: string; drop: number; tone: string; dim?: number }> = ({ x, title, sub, drop, tone, dim = 1 }) => (
  <div
    style={{
      position: "absolute", left: x, top: CHAIN_Y + 28 - (1 - drop) * 30, width: 138, boxSizing: "border-box", padding: "10px 12px",
      borderRadius: 9, background: C.card, border: `1.5px solid ${tone}`, opacity: drop * dim, display: "grid", gap: 4,
    }}
  >
    <div style={{ font: `500 18px/1 ${MONO}`, color: C.fg }}>{title}</div>
    <div style={{ font: `400 14px/1.2 ${MONO}`, color: C.fg2 }}>{sub}</div>
  </div>
);

const Tally: React.FC<{ items: [string, string][]; color: string; o: number }> = ({ items, color, o }) => (
  <div style={{ position: "absolute", left: 30, right: 30, top: 520, display: "flex", justifyContent: "space-around", opacity: o, transform: `translateY(${(1 - o) * 10}px)` }}>
    {items.map(([n, l]) => (
      <div key={l} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <span style={{ font: `500 40px/1 ${MONO}`, color }}>{n}</span>
        <span style={{ font: `400 18px/1 ${SANS}`, color: C.fg2 }}>{l}</span>
      </div>
    ))}
  </div>
);

/** The elapsed time, top right of a panel. */
const Clock: React.FC<{ text: string; color: string; running: boolean }> = ({ text, color, running }) => (
  <div style={{ position: "absolute", right: 34, top: 30, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
    <Label size={14} color={C.fg3}>elapsed</Label>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      {running && <span style={{ width: 9, height: 9, borderRadius: "50%", background: color }} />}
      <span style={{ font: `500 40px/1 ${MONO}`, color, fontVariantNumeric: "tabular-nums" }}>{text}</span>
    </div>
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

const ChainRow: React.FC<{ label: string; note?: React.ReactNode }> = ({ label, note }) => (
  <>
    <div style={{ position: "absolute", left: 34, right: 34, top: CHAIN_Y, display: "flex", justifyContent: "space-between" }}>
      <Label size={14} color={C.fg3}>{label}</Label>
      {note && <span style={{ font: `500 16px/1 ${MONO}`, color: C.fg2 }}>{note}</span>}
    </div>
    <div style={{ position: "absolute", left: 34, right: 34, top: CHAIN_Y + 22, height: 2, background: C.line }} />
  </>
);

export const Compare: React.FC = () => {
  const f = useCurrentFrame();
  const left = tween(f, 0, 14);
  const right = tween(f, 6, 20);
  const tally = tween(f, TALLY, TALLY + 20);
  const W = PANELS.width;
  const L = { a: 150, b: W - 150 };
  const R = { a: 120, s: W / 2, b: W - 120 };

  // Left: which payment is in flight, and how far its block wait has gone.
  const leftSeconds = Math.min(5 * 75, Math.max(0, (f - START) * SECONDS_PER_FRAME));
  const confirmed = [0, 1, 2, 3, 4].filter((i) => f >= confirmAt(i)).length;
  const cur = confirmed < 5 && f >= START ? confirmed : -1;
  const curStart = START + BLOCK * cur;
  const waitT = cur >= 0 ? tween(f, curStart + CROSS, confirmAt(cur)) : 0;

  // Right: payments done, and the clock at 17 ms each.
  const paid = [0, 1, 2, 3, 4].filter((i) => f >= paidAt(i)).length;

  return (
    <div style={{ position: "absolute", inset: 0, opacity: fade(f, 0, 300, 1, 12) }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 104, textAlign: "center", opacity: left }}>
        <Label size={20} color={C.fg2}>The same five payments of 2,000 zat</Label>
      </div>

      <Panel x={PANELS.left} label="Today" title="Every payment waits for a block." tone={C.line} o={left}>
        <Clock text={clock(leftSeconds)} color={C.red} running={f >= START && confirmed < 5} />
        <svg width={W} height={PANELS.height} style={{ position: "absolute", inset: 0 }}>
          <line x1={L.a + 90} y1={ROW_Y} x2={L.b - 90} y2={ROW_Y} stroke={C.line} strokeWidth={2} strokeDasharray="4 10" />
        </svg>
        <Box x={L.a} y={ROW_Y} w={180} h={84} title="agent" />
        <Box x={L.b} y={ROW_Y} w={180} h={84} title="paid API" />
        {cur >= 0 && f < curStart + CROSS && <Dot x={lerp(L.a + 90, L.b - 90, tween(f, curStart, curStart + CROSS))} y={ROW_Y} r={9} />}
        {cur >= 0 && f >= curStart + CROSS && (
          <div style={{ position: "absolute", left: L.a + 100, right: W - L.b + 100, top: ROW_Y + 56, display: "grid", gap: 8, justifyItems: "center" }}>
            <span style={{ font: `500 17px/1 ${MONO}`, color: C.red }}>payment {cur + 1} · waiting for a block…</span>
            <div style={{ width: "100%", height: 6, borderRadius: 3, background: C.card, overflow: "hidden" }}>
              <div style={{ width: `${waitT * 100}%`, height: "100%", background: C.red }} />
            </div>
          </div>
        )}
        <ChainRow label="Zcash chain · public" note={<>confirmed: <span style={{ color: C.red }}>{confirmed}</span> of 5</>} />
        {[0, 1, 2, 3, 4].map((i) => (
          <Tx key={i} x={34 + i * 160} title={`tx ${i + 1}`} sub="fee 10,000" drop={tween(f, confirmAt(i) - 6, confirmAt(i) + 4)} tone={tally > 0 ? `rgba(255,99,105,${0.3 + 0.6 * tally})` : C.lineHi} />
        ))}
        <Tally o={tally} color={C.red} items={[["6:15", "for 5 payments"], ["5", "transactions"], ["50,000", "zat in fees"], ["all", "public"]]} />
      </Panel>

      <Panel x={PANELS.right} label="With Zchan" title="Every payment is a signature." tone="rgba(244,188,69,.45)" o={right}>
        <Clock text={`${paid * 17} ms`} color={C.gold} running={f >= START && paid < 5} />
        <svg width={W} height={PANELS.height} style={{ position: "absolute", inset: 0 }}>
          <line x1={R.a + 80} y1={ROW_Y} x2={R.s - 80} y2={ROW_Y} stroke={C.gold} strokeOpacity={0.6} strokeWidth={2.5} />
          <line x1={R.s + 80} y1={ROW_Y} x2={R.b - 80} y2={ROW_Y} stroke={C.lineHi} strokeWidth={2} />
        </svg>
        <div style={{ position: "absolute", left: (R.a + R.s) / 2 - 100, width: 200, top: ROW_Y - 36, textAlign: "center" }}>
          <Label size={13} color={C.fg3}>one channel</Label>
        </div>
        <Box x={R.a} y={ROW_Y} w={160} h={84} title="agent" />
        <Box x={R.s} y={ROW_Y} w={160} h={84} title="solver" />
        <Box x={R.b} y={ROW_Y} w={160} h={84} title="paid API" />
        {[0, 1, 2, 3, 4].map((i) => {
          const t = tween(f, paidAt(i) - FAST, paidAt(i));
          if (!(t > 0 && t < 1)) return null;
          const x = t < 0.5 ? lerp(R.a + 80, R.s - 80, t * 2) : lerp(R.s + 80, R.b - 80, (t - 0.5) * 2);
          return <Dot key={i} x={x} y={ROW_Y} r={9} />;
        })}
        {paid === 5 && (
          <div style={{ position: "absolute", left: R.a, right: W - R.b, top: ROW_Y + 60, textAlign: "center", opacity: tween(f, paidAt(4), paidAt(4) + 10) }}>
            <span style={{ font: `500 17px/1 ${MONO}`, color: C.gold }}>all 5 paid · no block to wait for</span>
          </div>
        )}
        <ChainRow label="Zcash chain · shielded" note={<>payments off-chain: <span style={{ color: C.gold }}>{paid}</span></>} />
        <Tx x={34} title="open" sub="once" drop={tween(f, 14, 28)} tone="rgba(244,188,69,.6)" />
        <Tx x={34 + 160} title="close" sub="at the end" drop={tween(f, TALLY - 10, TALLY + 4)} dim={0.55} tone={C.lineHi} />
        <Tally o={tally} color={C.gold} items={[["85 ms", "for 5 payments"], ["2", "transactions, ever"], ["100", "zat a payment"], ["shielded", "open and close"]]} />
      </Panel>

      <div style={{ position: "absolute", left: 0, right: 0, top: 838, textAlign: "center", opacity: tally, font: `400 17px/1.4 ${SANS}`, color: C.fg3 }}>
        75-second Zcash blocks, one confirmation each · 17 ms median per Zchan payment, measured on testnet
      </div>
    </div>
  );
};
