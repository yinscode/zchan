import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { loadFont as loadSans } from "@remotion/google-fonts/Geist";
import { loadFont as loadMono } from "@remotion/google-fonts/GeistMono";

// The landing page's dark palette and type.
export const C = {
  bg: "#000000",
  raise: "#0A0A0A",
  card: "#121212",
  pine: "#0B1210",
  line: "rgba(255,255,255,.14)",
  lineHi: "rgba(255,255,255,.28)",
  fg: "#EDEDED",
  fg2: "#A1A1A1",
  fg3: "#878787",
  sage: "#8FA39A",
  gold: "#F4BC45",
  red: "#FF6369",
};

export const SANS = loadSans("normal", { weights: ["300", "400", "500", "600"], subsets: ["latin"] }).fontFamily;
export const MONO = loadMono("normal", { weights: ["400", "500"], subsets: ["latin"] }).fontFamily;

const EASE = Easing.bezier(0.4, 0, 0.2, 1);

/** Eased, clamped interpolation over [a, b] frames. */
export const tween = (f: number, a: number, b: number, from = 0, to = 1) =>
  interpolate(f, [a, b], [from, to], { easing: EASE, extrapolateLeft: "clamp", extrapolateRight: "clamp" });

/** Fade in over `inF` frames from `start`; fade out over `outF` frames ending at `end`. */
export const fade = (f: number, start: number, end = Infinity, inF = 12, outF = 12) =>
  Math.min(tween(f, start, start + inF), end === Infinity ? 1 : tween(f, end - outF, end, 1, 0));

export const zat = (n: number) => Math.round(n).toLocaleString("en-US");

export const Label: React.FC<{ children: React.ReactNode; color?: string; size?: number }> = ({ children, color = C.sage, size = 18 }) => (
  <div style={{ font: `500 ${size}px/1.2 ${MONO}`, letterSpacing: "0.1em", textTransform: "uppercase", color }}>{children}</div>
);

/** A scene's heading: an uppercase label over a headline, top left. */
export const Heading: React.FC<{ label: string; title: string; at?: number }> = ({ label, title, at = 0 }) => {
  const f = useCurrentFrame();
  const o = tween(f, at, at + 18);
  return (
    <div style={{ position: "absolute", left: 120, top: 96, opacity: o, transform: `translateY(${(1 - o) * 14}px)` }}>
      <Label>{label}</Label>
      <div style={{ marginTop: 14, font: `500 52px/1.1 ${SANS}`, letterSpacing: "-0.03em", color: C.fg }}>{title}</div>
    </div>
  );
};

/** The Zchan mark: two gold dots joined by a channel line, then the name. */
export const Mark: React.FC<{ scale?: number; draw?: number; text?: number }> = ({ scale = 1, draw = 1, text = 1 }) => {
  const w = 34 * scale, h = 10 * scale, d = 8 * scale;
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 14 * scale }}>
      <b style={{ font: `600 ${22 * scale}px/1 ${SANS}`, letterSpacing: "-0.04em", color: C.fg, opacity: text }}>Zchan</b>
      <span style={{ position: "relative", width: w, height: h, display: "inline-block" }}>
        <span style={{ position: "absolute", left: 4 * scale, top: 4.5 * scale, height: Math.max(1, scale), width: (w - 8 * scale) * draw, background: C.fg3 }} />
        <span style={{ position: "absolute", left: 0, top: scale, width: d, height: d, borderRadius: "50%", background: C.gold }} />
        <span style={{ position: "absolute", left: (w - d) * draw, top: scale, width: d, height: d, borderRadius: "50%", background: C.gold }} />
      </span>
    </div>
  );
};

/** A party in a diagram, centered on (x, y). */
export const Box: React.FC<{
  x: number; y: number; w?: number; h?: number; title: string; sub?: React.ReactNode;
  opacity?: number; accent?: number; tag?: string;
}> = ({ x, y, w = 230, h = 100, title, sub, opacity = 1, accent = 0, tag }) => (
  <div
    style={{
      position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h, boxSizing: "border-box",
      borderRadius: 14, background: C.raise, opacity,
      border: `1.5px solid ${accent > 0 ? `rgba(244,188,69,${0.3 + 0.7 * accent})` : C.lineHi}`,
      boxShadow: accent > 0 ? `0 0 ${40 * accent}px rgba(244,188,69,${0.25 * accent})` : "none",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6,
    }}
  >
    {tag && <div style={{ position: "absolute", top: -12, padding: "2px 10px", borderRadius: 6, background: C.bg, border: `1px solid ${C.line}` }}><Label size={13}>{tag}</Label></div>}
    <div style={{ font: `500 26px/1 ${SANS}`, color: C.fg, letterSpacing: "-0.02em" }}>{title}</div>
    {sub !== undefined && <div style={{ font: `400 18px/1 ${MONO}`, color: C.fg2 }}>{sub}</div>}
  </div>
);

/** The gold payment dot, with a soft glow. */
export const Dot: React.FC<{ x: number; y: number; r?: number; opacity?: number }> = ({ x, y, r = 11, opacity = 1 }) => (
  <div
    style={{
      position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%",
      background: C.gold, opacity, boxShadow: `0 0 24px 6px rgba(244,188,69,.45)`,
    }}
  />
);

/** A transaction on the chain row. */
export const Block: React.FC<{ x: number; y: number; title: string; lines: string[]; opacity?: number; drop?: number; tone?: string }> = ({
  x, y, title, lines, opacity = 1, drop = 1, tone = C.lineHi,
}) => (
  <div
    style={{
      position: "absolute", left: x, top: y - (1 - drop) * 40, width: 210, boxSizing: "border-box", padding: "14px 16px",
      borderRadius: 10, background: C.card, border: `1.5px solid ${tone}`, opacity: opacity * drop,
      display: "flex", flexDirection: "column", gap: 6,
    }}
  >
    <div style={{ font: `500 20px/1 ${MONO}`, color: C.fg }}>{title}</div>
    {lines.map((l) => (
      <div key={l} style={{ font: `400 16px/1.2 ${MONO}`, color: C.fg2 }}>{l}</div>
    ))}
  </div>
);

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
