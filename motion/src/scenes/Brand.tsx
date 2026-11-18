import React from "react";
import { useCurrentFrame } from "remotion";
import { C, Label, Mark, fade, tween } from "../theme";

// The cut to the mark: its two dots pull apart into a channel, then the name.
export const Brand: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 34, opacity: fade(f, 0, 90, 4, 12) }}>
      <Mark scale={4.2} draw={tween(f, 6, 30)} text={tween(f, 22, 40)} />
      <div style={{ opacity: tween(f, 36, 52) }}>
        <Label size={22} color={C.sage}>Payment channels on Zcash</Label>
      </div>
    </div>
  );
};
