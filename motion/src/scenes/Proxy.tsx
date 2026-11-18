import React from "react";
import { useCurrentFrame } from "remotion";
import { C, Heading, Label, MONO, SANS, fade, tween } from "../theme";

const CMD = [
  "$ zchan-merchant --name forecast-api \\",
  "    --upstream http://localhost:3000 \\",
  "    --routes '/api/forecast=2000'",
];
const TYPE_FROM = 12;
const TYPE_TO = 110;

/** The command, typed out character by character. */
const typed = (f: number) => {
  const all = CMD.join("\n");
  const n = Math.floor(tween(f, TYPE_FROM, TYPE_TO, 0, all.length));
  return all.slice(0, n);
};

const Row: React.FC<{ at: number; req: string; steps: { at: number; text: string; gold?: boolean }[]; f: number }> = ({ at, req, steps, f }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 16, opacity: fade(f, at) }}>
    <span style={{ font: `500 24px/1 ${MONO}`, color: C.fg, minWidth: 300 }}>{req}</span>
    {steps.map((s) => (
      <React.Fragment key={s.text}>
        <span style={{ color: C.fg3, font: `400 22px/1 ${MONO}`, opacity: fade(f, s.at, Infinity, 8) }}>→</span>
        <span
          style={{
            padding: "7px 14px", borderRadius: 8, font: `500 22px/1 ${MONO}`, opacity: fade(f, s.at, Infinity, 8),
            color: s.gold ? C.bg : C.fg, background: s.gold ? C.gold : "transparent", border: `1.5px solid ${s.gold ? C.gold : C.lineHi}`,
          }}
        >
          {s.text}
        </span>
      </React.Fragment>
    ))}
  </div>
);

export const Proxy: React.FC = () => {
  const f = useCurrentFrame();
  const frame = tween(f, 118, 136);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: fade(f, 0) }}>
      <Heading label="Proxy mode" title="Any API, behind payment, in one command." at={4} />
      {/* Terminal. */}
      <div
        style={{
          position: "absolute", left: 120, top: 250, width: 900, height: 300, boxSizing: "border-box", padding: "26px 30px",
          borderRadius: 14, background: C.pine, border: `1.5px solid ${C.line}`, opacity: fade(f, 4),
        }}
      >
        <div style={{ display: "flex", gap: 8, marginBottom: 22 }}>
          {[0, 1, 2].map((i) => (
            <span key={i} style={{ width: 12, height: 12, borderRadius: "50%", background: C.lineHi }} />
          ))}
        </div>
        <pre style={{ margin: 0, font: `400 26px/1.5 ${MONO}`, color: C.fg, whiteSpace: "pre-wrap" }}>
          {typed(f)}
          <span style={{ opacity: f < TYPE_TO + 6 && Math.floor(f / 8) % 2 === 0 ? 1 : 0, color: C.gold }}>▍</span>
        </pre>
        <div style={{ marginTop: 14, font: `400 22px/1.4 ${MONO}`, color: C.sage, opacity: fade(f, 120) }}>
          listening · /api/forecast priced at 2,000 zat
        </div>
      </div>
      {/* The API, then the proxy around it. */}
      <div
        style={{
          position: "absolute", left: 1180, top: 250, width: 620, height: 300, boxSizing: "border-box",
          borderRadius: 18, border: `2px solid rgba(244,188,69,${frame})`, transform: `scale(${1.08 - 0.08 * frame})`, opacity: frame,
          boxShadow: `0 0 50px rgba(244,188,69,${0.18 * frame})`,
        }}
      >
        <div style={{ position: "absolute", top: -16, left: 24, padding: "3px 12px", borderRadius: 6, background: C.bg }}>
          <Label size={15} color={C.gold}>zchan-merchant · proxy</Label>
        </div>
      </div>
      <div
        style={{
          position: "absolute", left: 1210, top: 280, width: 560, height: 240, boxSizing: "border-box", padding: "24px 28px",
          borderRadius: 12, background: C.raise, border: `1.5px solid ${C.lineHi}`, opacity: fade(f, 10),
          display: "flex", flexDirection: "column", gap: 14,
        }}
      >
        <Label size={15} color={C.fg3}>your API · Express · port 3000</Label>
        <div style={{ font: `500 26px/1 ${MONO}`, color: C.fg }}>GET /api/forecast</div>
        <div style={{ font: `500 26px/1 ${MONO}`, color: C.fg }}>GET /health</div>
        <div style={{ font: `400 20px/1.3 ${SANS}`, color: C.fg2 }}>no payment code</div>
      </div>
      {/* Requests through the proxy. */}
      <div style={{ position: "absolute", left: 120, top: 610, display: "flex", flexDirection: "column", gap: 26 }}>
        <Row
          f={f}
          at={146}
          req="GET /api/forecast"
          steps={[
            { at: 158, text: "402 · 2,000 zat", gold: true },
            { at: 172, text: "paid" },
            { at: 192, text: '200 {"tempC": 21}' },
          ]}
        />
        <Row f={f} at={214} req="GET /health" steps={[{ at: 226, text: "200 · free" }]} />
      </div>
    </div>
  );
};
