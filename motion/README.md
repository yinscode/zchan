# Zchan motion video

A 75-second motion-graphics video of Zchan, made with [Remotion](https://www.remotion.dev/) in the landing page's colors and type. It renders to 1920×1080 at 30 fps.

```bash
npm install
```

```bash
npm run studio
```

`studio` opens a preview in the browser, where you can scrub frame by frame. To render (the MP4 goes to `video/motion/`, which git ignores):

```bash
npm run render
```

On macOS, rendering uses the installed Google Chrome (`remotion.config.ts`). Elsewhere, Remotion downloads its own headless Chrome on the first render.

## Beats

| # | Time | Scene | Voice-over (also the caption) |
|---|---|---|---|
| 1 | 0–7 s | Five payments, five public transactions | AI agents pay per request. On a blockchain, that's one public transaction per payment. |
| 2 | 7–14 s | The fee tally, then the Zchan mark | Fees add up, and everyone can see them. Zchan makes it one channel. |
| 3 | 14–24 s | The channels draw in; the open is the only transaction | An agent funds one channel to a solver. The solver keeps one channel to each merchant. |
| 4 | 24–38 s | Six payments through the solver; the chain stays still | Each payment is a newly signed channel state: seventeen milliseconds, no block, no network fee, over x402 or MPP. |
| 5 | 38–48 s | Proxy mode puts an API behind payment | Any API goes behind payment with one command, and no code changes. |
| 6 | 48–58 s | An assistant pays over MCP; the cap stops a costly call | Assistants pay through an MCP server, under a price cap and a budget the model can't raise. |
| 7 | 58–68 s | The close settles everything to shielded notes | At the end, one close settles everything, back to shielded Zcash. The chain sees a channel, not the payments. |
| 8 | 68–75 s | The refund guarantee and the end card | Funds can always come back. Try it at zchan.cash. |

The lines live in `src/Video.tsx` (`BEATS`). Changing one there changes its caption too.

## Adding the ElevenLabs voice-over

Generate one clip per beat, so each line starts with its scene however fast the voice reads:
1. In ElevenLabs, generate each beat's line as its own clip. Spell out what should be spoken differently from how it's written: "x four-oh-two", "M-P-P", "M-C-P", "A-P-I", "zchan dot cash".
2. Keep each clip a little under its beat's length (beat 1 under about 6 s, beat 4 under about 13 s). A clip that runs over is cut off when the next beat starts.
3. Save them as `public/vo/01.mp3` through `public/vo/08.mp3`. Git ignores this folder.
4. Render with the voice-over and without captions:

```bash
npm run render:vo
```

To keep the captions as well, render with `--props='{"vo":true}'`. Payments play a soft tick (`public/tick.wav`); turn it off with `"ticks":false`.

## Where the numbers come from

- **Prices:** the hosted playground's merchants (5,000, 4,000, 3,000 and 2,000 zat) and the solver's 100 zat fee.
- **17 ms:** the median payment time measured on testnet.
- **Close amounts:** the cooperative close fee as split in the Oct 28 testnet session.
- **MCP limits:** the server's defaults (a 5,000 zat price cap, a 50,000 zat budget).
