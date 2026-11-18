import React from "react";
import { useCurrentFrame } from "remotion";
import { C, Label, Mark, SANS, fade, tween } from "../theme";

// What Zchan is, in one line and three points, before the problem it solves.
const POINTS = [
  ["One channel", "pays any merchant behind the solver"],
  ["Milliseconds", "no block wait, no fee per payment"],
  ["Shielded", "funded from and settled to Ironwood"],
];

export const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const up = tween(f, 26, 46);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: fade(f, 0, 210, 6, 14) }}>
      <div
        style={{
          position: "absolute", left: 0, right: 0, top: 250, display: "flex", flexDirection: "column", alignItems: "center", gap: 30,
          transform: `translateY(${-30 * up}px)`,
        }}
      >
        <Mark scale={4} draw={tween(f, 4, 26)} text={tween(f, 16, 32)} />
        <div style={{ font: `500 54px/1.15 ${SANS}`, letterSpacing: "-0.03em", color: C.fg, opacity: tween(f, 32, 50), textAlign: "center" }}>
          Instant, private payments on Zcash.
        </div>
        <div style={{ opacity: tween(f, 44, 60) }}>
          <Label size={22}>For AI agents and for the checkout</Label>
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 640, display: "flex", justifyContent: "center", gap: 28 }}>
        {POINTS.map(([title, sub], i) => {
          const o = tween(f, 72 + i * 12, 90 + i * 12);
          return (
            <div
              key={title}
              style={{
                width: 430, boxSizing: "border-box", padding: "22px 26px", borderRadius: 14, background: C.raise,
                border: `1.5px solid ${C.line}`, opacity: o, transform: `translateY(${(1 - o) * 16}px)`,
                display: "flex", gap: 16, alignItems: "flex-start",
              }}
            >
              <span style={{ marginTop: 9, width: 12, height: 12, borderRadius: "50%", background: C.gold, flex: "none", boxShadow: "0 0 14px rgba(244,188,69,.5)" }} />
              <div style={{ display: "grid", gap: 6 }}>
                <div style={{ font: `500 28px/1.1 ${SANS}`, color: C.fg }}>{title}</div>
                <div style={{ font: `400 21px/1.35 ${SANS}`, color: C.fg2 }}>{sub}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
