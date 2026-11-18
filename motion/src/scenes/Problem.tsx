import React from "react";
import { useCurrentFrame } from "remotion";
import { Block, Box, C, Dot, Heading, Label, MONO, SANS, fade, lerp, tween } from "../theme";

// Five payments, each its own public transaction with its own fee (0–7 s),
// then the tally (7–11 s).
const PAY = [25, 55, 85, 115, 145];
const A = { x: 360, y: 450 };
const B = { x: 1560, y: 450 };

export const Problem: React.FC = () => {
  const f = useCurrentFrame();
  const tally = tween(f, 215, 240);
  const out = fade(f, 0, 330, 1, 14);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: out }}>
      <Heading label="Today" title="Every payment is a transaction." at={4} />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <line x1={A.x + 115} y1={A.y} x2={B.x - 115} y2={B.y} stroke={C.line} strokeWidth={2} strokeDasharray="4 10" opacity={fade(f, 10)} />
      </svg>
      <Box x={A.x} y={A.y} title="agent" sub="pays per request" opacity={fade(f, 8)} />
      <Box x={B.x} y={B.y} title="paid API" sub="2,000 zat a call" opacity={fade(f, 14)} />
      {PAY.map((p) => {
        const t = tween(f, p, p + 22);
        return t > 0 && t < 1 ? <Dot key={p} x={lerp(A.x + 115, B.x - 115, t)} y={A.y} /> : null;
      })}
      <div style={{ position: "absolute", left: 120, top: 640, opacity: fade(f, 20) }}>
        <Label color={C.fg3}>Zcash chain · public</Label>
      </div>
      <div style={{ position: "absolute", left: 120, right: 120, top: 690, height: 2, background: C.line, opacity: fade(f, 20) }} />
      {PAY.map((p, i) => (
        <Block
          key={p}
          x={120 + i * 340}
          y={720}
          drop={tween(f, p + 18, p + 30)}
          tone={tally > 0 ? `rgba(255,99,105,${0.25 + 0.6 * tally})` : C.lineHi}
          title={`tx ${i + 1}`}
          lines={["fee 10,000 zat", "amount: visible"]}
        />
      ))}
      <div
        style={{
          position: "absolute", left: 0, right: 0, top: 300, display: "flex", justifyContent: "center",
          opacity: tally, transform: `scale(${0.96 + 0.04 * tally})`,
        }}
      >
        <div style={{ display: "flex", gap: 44, padding: "22px 40px", borderRadius: 14, background: C.raise, border: `1.5px solid rgba(255,99,105,.5)` }}>
          {[
            ["5", "payments"],
            ["5", "transactions"],
            ["50,000", "zat in fees"],
            ["all", "public"],
          ].map(([n, l]) => (
            <div key={l} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <span style={{ font: `500 46px/1 ${MONO}`, color: C.red }}>{n}</span>
              <span style={{ font: `400 20px/1 ${SANS}`, color: C.fg2 }}>{l}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
