import React from "react";
import { useCurrentFrame } from "remotion";
import { C, Heading, fade, tween } from "../theme";
import { Diagram } from "./diagram";

// The channels draw in: the agent's one channel to the solver (its open is the only
// transaction so far), then the solver's channel to each merchant.
export const Topology: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", inset: 0, opacity: fade(f, 0) }}>
      <Heading label="One channel" title="Fund once. Pay anyone behind the solver." at={6} />
      <Diagram
        agent={fade(f, 4)}
        solver={fade(f, 24)}
        merchants={[0, 1, 2].map((i) => fade(f, 100 + 14 * i))}
        agentLine={tween(f, 40, 90)}
        merchantLines={[0, 1, 2].map((i) => tween(f, 120 + 16 * i, 170 + 16 * i))}
        merchantSubs={["weather", "news", "API · proxy"]}
        chain={fade(f, 30)}
        txs={[{ x: 120, title: "open", lines: ["agent → solver", "100,000 zat"], drop: tween(f, 88, 102), tone: "rgba(244,188,69,.6)" }]}
        chainNote={<span style={{ opacity: tween(f, 95, 110) }}>on-chain: <span style={{ color: C.gold }}>1 tx</span></span>}
      />
    </div>
  );
};
