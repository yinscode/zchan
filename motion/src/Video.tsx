import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { C, SANS, fade } from "./theme";
import { Intro } from "./scenes/Intro";
import { Compare, TICKS as COMPARE_TICKS } from "./scenes/Compare";
import { Topology } from "./scenes/Topology";
import { Payments, PAYMENTS, START, EVERY } from "./scenes/Payments";
import { UseCases } from "./scenes/UseCases";
import { Checkout, APPROVE } from "./scenes/Checkout";
import { Proxy } from "./scenes/Proxy";
import { Assistant } from "./scenes/Assistant";
import { Settle } from "./scenes/Settle";
import { EndCard } from "./scenes/EndCard";

const S = 30; // fps

/** The beats: each scene, when it runs (in seconds), and its voice-over line (also its caption). */
export const BEATS: { from: number; to: number; scene: React.FC; vo: string }[] = [
  { from: 0, to: 7, scene: Intro, vo: "Zchan: instant, private payments on Zcash, for AI agents and for the checkout." },
  { from: 7, to: 17, scene: Compare, vo: "Today, every payment waits for its own block and fee, in public. With Zchan, the same payments finish in milliseconds." },
  { from: 17, to: 24, scene: Topology, vo: "The solver keeps a channel to each merchant, so one channel pays them all." },
  { from: 24, to: 36, scene: Payments, vo: "Each payment is a newly signed channel state: seventeen milliseconds, no block, no network fee, over x402 or MPP." },
  { from: 36, to: 44, scene: UseCases, vo: "That opens up anything priced below an on-chain fee, for agents and for people." },
  { from: 44, to: 55, scene: Checkout, vo: "At the counter, the till shows a QR code. Your phone shows the amount and fee, and pays when you approve." },
  { from: 55, to: 63, scene: Proxy, vo: "Any API goes behind payment with one command, and no code changes." },
  { from: 63, to: 72, scene: Assistant, vo: "Assistants pay over MCP, under a price cap and a budget the model can't raise." },
  { from: 72, to: 81, scene: Settle, vo: "One close settles everything, back to shielded Zcash. However many payments, the chain sees just two transactions." },
  { from: 81, to: 88, scene: EndCard, vo: "Funds can always come back. Try it at zchan.cash." },
];

export const TOTAL = 88 * S;

const at = (scene: React.FC) => BEATS.find((b) => b.scene === scene)!.from * S;

/** Frames, from the start of the video, at which a payment ticks. */
const TICKS = [
  ...COMPARE_TICKS.map((t) => at(Compare) + t),
  at(Topology) + 57,
  ...PAYMENTS.map((_, i) => at(Payments) + START + EVERY * i + 36),
  at(Checkout) + APPROVE + 30,
  at(Proxy) + 128,
  at(Assistant) + 70,
  at(Settle) + 80,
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

export const Video: React.FC<{ captions: boolean; vo: boolean; ticks: boolean; music: boolean }> = ({ captions, vo, ticks, music }) => {
  // Music sits lower under a voice-over, and fades over the first and last two seconds.
  const level = vo ? 0.3 : 0.85;
  const musicVolume = (f: number) =>
    level * interpolate(f, [0, 2 * S, TOTAL - 2 * S, TOTAL], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily: SANS }}>
      {BEATS.map((b, i) => {
        const Scene = b.scene;
        const len = (b.to - b.from) * S;
        return (
          <Sequence key={i} from={b.from * S} durationInFrames={len} layout="none">
            <AbsoluteFill>
              <Scene />
            </AbsoluteFill>
            {captions && <Caption text={b.vo} len={len} />}
            {vo && <Audio src={staticFile(`vo/${String(i + 1).padStart(2, "0")}.mp3`)} />}
          </Sequence>
        );
      })}
      {music && <Audio src={staticFile("music.mp3")} volume={musicVolume} />}
      {ticks &&
        TICKS.map((f) => (
          <Sequence key={f} from={f} durationInFrames={6} layout="none">
            <Audio src={staticFile("tick.wav")} volume={0.35} />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
};
