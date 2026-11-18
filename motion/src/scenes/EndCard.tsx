import React from "react";
import { useCurrentFrame } from "remotion";
import { C, Label, MONO, Mark, SANS, fade, tween } from "../theme";

// The refund guarantee, then the end card.
export const EndCard: React.FC = () => {
  const f = useCurrentFrame();
  const card = tween(f, 72, 92);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: fade(f, 0, 210, 10, 20) }}>
      <div
        style={{
          position: "absolute", left: 0, right: 0, top: 380, display: "flex", flexDirection: "column", alignItems: "center", gap: 18,
          opacity: fade(f, 4, 74, 14, 12),
        }}
      >
        <svg width={64} height={64} viewBox="0 0 24 24" fill="none" stroke={C.gold} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        <div style={{ font: `500 56px/1.1 ${SANS}`, letterSpacing: "-0.03em", color: C.fg }}>Refund signed before funding.</div>
        <div style={{ font: `400 26px/1.4 ${SANS}`, color: C.fg2 }}>If the solver disappears, the agent's funds return at the lock height.</div>
      </div>
      <div
        style={{
          position: "absolute", left: 0, right: 0, top: 300, display: "flex", flexDirection: "column", alignItems: "center", gap: 26,
          opacity: card, transform: `translateY(${(1 - card) * 14}px)`,
        }}
      >
        <Mark scale={3.2} />
        <div style={{ font: `400 32px/1.3 ${SANS}`, color: C.fg2 }}>Instant, private payments for agents on Zcash.</div>
        <div style={{ font: `500 54px/1 ${SANS}`, letterSpacing: "-0.02em", color: C.gold, marginTop: 10 }}>zchan.cash</div>
        <div style={{ font: `400 24px/1 ${MONO}`, color: C.fg3 }}>github.com/yinscode/zchan</div>
        <div style={{ marginTop: 6 }}>
          <Label size={16}>Live on Zcash testnet</Label>
        </div>
      </div>
    </div>
  );
};
