import React from "react";
import { useCurrentFrame } from "remotion";
import { C, Dot, Heading, Label, MONO, SANS, fade, lerp, tween } from "../theme";

// The QR checkout: the till shows a QR of the invoice link; the customer's phone hands it
// to their own agent, which shows the amount and fee and pays on approval.
const SCAN = [34, 70];
const APPROVAL = 92;
export const APPROVE = 176; // the tap, in frames from the scene start
const PAID = 206;

/** A QR-like grid of 25×25 modules with the three finder squares; the same every frame. */
const QR: React.FC<{ size: number }> = ({ size }) => {
  const n = 25, m = size / n;
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const finder = (x: number, y: number) => {
    const inF = (fx: number, fy: number) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7;
    for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      if (inF(fx, fy)) {
        const dx = x - fx, dy = y - fy;
        return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4) ? 1 : 0;
      }
      if (x >= fx - 1 && x <= fx + 7 && y >= fy - 1 && y <= fy + 7) return 0;
    }
    return -1;
  };
  const cells: React.ReactNode[] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const fv = finder(x, y);
      const on = fv === -1 ? rnd() < 0.48 : fv === 1;
      if (on) cells.push(<rect key={`${x}-${y}`} x={x * m} y={y * m} width={m + 0.3} height={m + 0.3} fill={C.bg} />);
    }
  return (
    <svg width={size} height={size} style={{ background: C.fg, borderRadius: 8, padding: 12, boxSizing: "content-box" }}>
      {cells}
    </svg>
  );
};

export const Checkout: React.FC = () => {
  const f = useCurrentFrame();
  const scan = tween(f, SCAN[0], SCAN[1]);
  const phoneIn = tween(f, 18, 40);
  const approval = tween(f, APPROVAL, APPROVAL + 14);
  const press = f >= APPROVE && f < APPROVE + 8 ? 0.96 : 1;
  const paid = tween(f, PAID, PAID + 10);
  const dotT = tween(f, APPROVE + 6, PAID - 2);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: tween(f, 0, 10) }}>
      <Heading label="Checkout · POS" title="At the counter: scan, approve, paid." at={2} />
      {/* The till. */}
      <div
        style={{
          position: "absolute", left: 160, top: 230, width: 640, height: 640, boxSizing: "border-box", padding: "28px 34px",
          borderRadius: 20, background: C.raise, border: `1.5px solid ${paid > 0 ? `rgba(244,188,69,${0.35 + 0.65 * paid})` : C.lineHi}`,
          display: "flex", flexDirection: "column", gap: 18,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <Label size={16} color={C.fg3}>merchant-a · till</Label>
          <span style={{ font: `400 18px/1 ${MONO}`, color: C.fg3 }}>order A17</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", font: `500 30px/1 ${SANS}`, color: C.fg }}>
          <span>Coffee</span>
          <span style={{ fontFamily: MONO, fontWeight: 500 }}>30,000 zat</span>
        </div>
        <div style={{ position: "relative", alignSelf: "center", marginTop: 6 }}>
          <QR size={250} />
          {scan > 0 && scan < 1 && (
            <div style={{ position: "absolute", left: 0, right: 0, top: 12 + 250 * scan, height: 3, background: C.gold, boxShadow: "0 0 18px 4px rgba(244,188,69,.6)" }} />
          )}
        </div>
        <div style={{ alignSelf: "center", font: `400 17px/1 ${MONO}`, color: C.fg3 }}>QR = invoice link only</div>
        <div
          style={{
            marginTop: "auto", alignSelf: "center", padding: "12px 26px", borderRadius: 999, font: `500 24px/1 ${SANS}`,
            background: paid > 0 ? C.gold : "transparent", color: paid > 0 ? C.bg : C.fg2, border: `1.5px solid ${paid > 0 ? C.gold : C.lineHi}`,
          }}
        >
          {paid > 0 ? "Paid ✓" : "Waiting for payment"}
        </div>
      </div>
      {/* The phone. */}
      <div
        style={{
          position: "absolute", left: 1180, top: 200, width: 400, height: 660, boxSizing: "border-box", padding: 14,
          borderRadius: 52, background: "#050505", border: `2px solid ${C.lineHi}`,
          opacity: phoneIn, transform: `translateX(${(1 - phoneIn) * 120}px)`,
        }}
      >
        <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: 40, background: C.raise, overflow: "hidden" }}>
          {/* Camera view while scanning. */}
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", opacity: 1 - approval }}>
            <div style={{ position: "relative", width: 220, height: 220 }}>
              {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => (
                <span
                  key={`${x}${y}`}
                  style={{
                    position: "absolute", width: 44, height: 44, left: x ? undefined : 0, right: x ? 0 : undefined, top: y ? undefined : 0, bottom: y ? 0 : undefined,
                    borderColor: C.gold, borderStyle: "solid", borderWidth: 0,
                    borderLeftWidth: x ? 0 : 4, borderRightWidth: x ? 4 : 0, borderTopWidth: y ? 0 : 4, borderBottomWidth: y ? 4 : 0,
                  }}
                />
              ))}
              <div style={{ position: "absolute", left: 0, right: 0, bottom: -60, textAlign: "center", font: `400 20px/1 ${SANS}`, color: C.fg2 }}>Scanning…</div>
            </div>
          </div>
          {/* The customer's own agent, asking for approval. */}
          <div style={{ position: "absolute", inset: 0, padding: "54px 30px 30px", display: "flex", flexDirection: "column", gap: 16, opacity: approval }}>
            <Label size={15}>Your agent</Label>
            <div style={{ font: `500 30px/1.15 ${SANS}`, color: C.fg }}>Pay merchant-a</div>
            <div style={{ font: `400 21px/1 ${SANS}`, color: C.fg2 }}>Coffee · order A17</div>
            <div style={{ marginTop: 14, font: `500 46px/1 ${MONO}`, color: C.fg }}>30,000</div>
            <div style={{ font: `400 20px/1 ${MONO}`, color: C.fg2 }}>zat · + 100 zat fee</div>
            <div style={{ font: `400 19px/1.35 ${SANS}`, color: C.fg3, marginTop: 6 }}>Signed invoice checked. Paid from your channel.</div>
            <div
              style={{
                marginTop: "auto", height: 64, borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center",
                font: `600 26px/1 ${SANS}`, transform: `scale(${press})`,
                background: f >= PAID ? "transparent" : C.gold, color: f >= PAID ? C.gold : C.bg, border: `2px solid ${C.gold}`,
              }}
            >
              {f >= PAID ? "Paid ✓" : "Approve"}
            </div>
          </div>
        </div>
      </div>
      {dotT > 0 && dotT < 1 && <Dot x={lerp(1180, 800, dotT)} y={lerp(800, 780, dotT)} />}
      <div style={{ position: "absolute", left: 830, width: 320, top: 540, textAlign: "center", opacity: fade(f, APPROVAL + 20) }}>
        <div style={{ font: `400 20px/1.4 ${SANS}`, color: C.fg3 }}>No card network, and no transaction per sale.</div>
      </div>
    </div>
  );
};
