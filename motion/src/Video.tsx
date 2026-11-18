import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { C, SANS, fade } from "./theme";
import { Problem } from "./scenes/Problem";
import { Brand } from "./scenes/Brand";
import { Topology } from "./scenes/Topology";
import { Payments, PAYMENTS } from "./scenes/Payments";
import { Proxy } from "./scenes/Proxy";
import { Assistant } from "./scenes/Assistant";
import { Settle } from "./scenes/Settle";
import { EndCard } from "./scenes/EndCard";

const S = 30; // fps

/** The eight beats: when each starts and ends, and its voice-over line (also the caption). */
export const BEATS = [
  { from: 0, to: 7, vo: "AI agents pay per request. On a blockchain, that's one public transaction per payment." },
  { from: 7, to: 14, vo: "Fees add up, and everyone can see them. Zchan makes it one channel." },
  { from: 14, to: 24, vo: "An agent funds one channel to a solver. The solver keeps one channel to each merchant." },
  { from: 24, to: 38, vo: "Each payment is a newly signed channel state: seventeen milliseconds, no block, no network fee, over x402 or MPP." },
  { from: 38, to: 48, vo: "Any API goes behind payment with one command, and no code changes." },
  { from: 48, to: 58, vo: "Assistants pay through an MCP server, under a price cap and a budget the model can't raise." },
  { from: 58, to: 68, vo: "At the end, one close settles everything, back to shielded Zcash. The chain sees a channel, not the payments." },
  { from: 68, to: 75, vo: "Funds can always come back. Try it at zchan.cash." },
];

export const TOTAL = 75 * S;

/** Where the scenes start, in frames. The problem runs through beat 2 until the cut to the mark. */
const SCENES: [number, number, React.FC][] = [
  [0, 11 * S, Problem],
  [11 * S, 14 * S, Brand],
  [14 * S, 24 * S, Topology],
  [24 * S, 38 * S, Payments],
  [38 * S, 48 * S, Proxy],
  [48 * S, 58 * S, Assistant],
  [58 * S, 68 * S, Settle],
  [68 * S, 75 * S, EndCard],
];

/** Frames, from the start of the video, at which a payment ticks. */
const TICKS = [
  ...[25, 55, 85, 115, 145].map((f) => f + 22),
  14 * S + 95,
  ...PAYMENTS.map((_, i) => 24 * S + 30 + 60 * i + 36),
  38 * S + 172,
  48 * S + 75,
  58 * S + 80,
];

const Caption: React.FC<{ text: string; len: number }> = ({ text, len }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 56, display: "flex", justifyContent: "center", opacity: fade(f, 6, len - 4, 10, 10) }}>
      <div style={{ maxWidth: 1500, padding: "10px 22px", borderRadius: 10, background: "rgba(0,0,0,.72)", font: `400 32px/1.35 ${SANS}`, color: C.fg, textAlign: "center", textWrap: "balance" } as React.CSSProperties}>
        {text}
      </div>
    </div>
  );
};

export const Video: React.FC<{ captions: boolean; vo: boolean; ticks: boolean }> = ({ captions, vo, ticks }) => (
  <AbsoluteFill style={{ background: C.bg, fontFamily: SANS }}>
    {SCENES.map(([from, to, Scene]) => (
      <Sequence key={from} from={from} durationInFrames={to - from} layout="none">
        <AbsoluteFill>
          <Scene />
        </AbsoluteFill>
      </Sequence>
    ))}
    {BEATS.map((b, i) => (
      <Sequence key={i} from={b.from * S} durationInFrames={(b.to - b.from) * S} layout="none">
        {captions && <Caption text={b.vo} len={(b.to - b.from) * S} />}
        {vo && <Audio src={staticFile(`vo/${String(i + 1).padStart(2, "0")}.mp3`)} />}
      </Sequence>
    ))}
    {ticks &&
      TICKS.map((f) => (
        <Sequence key={f} from={f} durationInFrames={6} layout="none">
          <Audio src={staticFile("tick.wav")} volume={0.35} />
        </Sequence>
      ))}
  </AbsoluteFill>
);
