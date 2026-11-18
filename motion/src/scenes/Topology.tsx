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
      <Heading label="One channel" title="Fund once. Pay anyone behind the solver." at={4} />
      <Diagram
        agent={fade(f, 2)}
        solver={fade(f, 12)}
        merchants={[0, 1, 2].map((i) => fade(f, 60 + 10 * i))}
        agentLine={tween(f, 18, 52)}
        merchantLines={[0, 1, 2].map((i) => tween(f, 72 + 12 * i, 112 + 12 * i))}
        merchantSubs={["weather", "news", "API · proxy"]}
        chain={fade(f, 16)}
        txs={[{ x: 120, title: "open", lines: ["agent → solver", "100,000 zat"], drop: tween(f, 48, 62), tone: "rgba(244,188,69,.6)" }]}
        chainNote={<span style={{ opacity: tween(f, 54, 68) }}>on-chain: <span style={{ color: C.gold }}>1 tx</span></span>}
      />
    </div>
  );
};
