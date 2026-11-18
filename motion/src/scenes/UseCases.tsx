import React from "react";
import { useCurrentFrame } from "remotion";
import { C, Heading, Label, MONO, SANS, tween } from "../theme";

// The landing page's use cases, with the meter each one runs on.
const GROUPS: { label: string; at: number; cards: [string, string, string][] }[] = [
  {
    label: "For agents",
    at: 22,
    cards: [
      ["Paid APIs", "GET /search?q=zec", "3,000 zat"],
      ["Paid MCP tools", "tools/call translate", "800 zat"],
      ["Metered infrastructure", "gpu · 40 s × 100", "4,000 zat"],
      ["Agents paying agents", "review PR #212", "2,500 zat"],
    ],
  },
  {
    label: "For commerce",
    at: 62,
    cards: [
      ["Counters and cafés", "QR · order A17", "60,000 zat"],
      ["Charging and vending", "charger · per kWh", "9,000 zat"],
      ["Media and tips", "stream · per minute", "200 zat"],
      ["Marketplaces", "seller 12 · 1,840 payments", "1 close"],
    ],
  },
];

export const UseCases: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", inset: 0, opacity: tween(f, 0, 10) }}>
      <Heading label="Use cases" title="Anything priced below an on-chain fee." at={2} />
      <div style={{ position: "absolute", left: 120, right: 120, top: 250, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 60 }}>
        {GROUPS.map((g) => (
          <div key={g.label} style={{ display: "grid", gap: 20, alignContent: "start" }}>
            <div style={{ opacity: tween(f, g.at - 8, g.at + 6) }}>
              <Label size={18} color={C.gold}>{g.label}</Label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              {g.cards.map(([title, meter, price], i) => {
                const o = tween(f, g.at + i * 7, g.at + i * 7 + 16);
                return (
                  <div
                    key={title}
                    style={{
                      height: 150, boxSizing: "border-box", padding: "22px 24px", borderRadius: 14, background: C.raise,
                      border: `1.5px solid ${C.line}`, opacity: o, transform: `translateY(${(1 - o) * 14}px)`,
                      display: "flex", flexDirection: "column", justifyContent: "space-between",
                    }}
                  >
                    <div style={{ font: `500 27px/1.15 ${SANS}`, color: C.fg, letterSpacing: "-0.01em" }}>{title}</div>
                    <div style={{ font: `400 19px/1.3 ${MONO}`, color: C.fg2 }}>
                      {meter} → <span style={{ color: C.gold, whiteSpace: "nowrap" }}>{price}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
