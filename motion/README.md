# Zchan motion video

An 88-second motion-graphics video of Zchan, made with [Remotion](https://www.remotion.dev/) in the landing page's colors and type. It renders to 1920×1080 at 30 fps.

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
| 1 | 0–7 s | Overview: the mark, one line, three points | Zchan: instant, private payments on Zcash, for AI agents and for the checkout. |
| 2 | 7–17 s | Side by side: the same five payments today (a 75-second block each: 6:15, five public transactions, 50,000 zat in fees) and with Zchan (85 ms over one channel, off-chain) | Today, every payment waits for its own block and fee, in public. With Zchan, the same payments finish in milliseconds. |
| 3 | 17–24 s | The solver's channels to the merchants draw in | The solver keeps a channel to each merchant, so one channel pays them all. |
| 4 | 24–36 s | Six payments through the solver; the chain stays still | Each payment is a newly signed channel state: seventeen milliseconds, no block, no network fee, over x402 or MPP. |
| 5 | 36–44 s | Use cases for agents and for commerce | That opens up anything priced below an on-chain fee, for agents and for people. |
| 6 | 44–55 s | POS checkout: QR on the till, approve on the phone, paid | At the counter, the till shows a QR code. Your phone shows the amount and fee, and pays when you approve. |
| 7 | 55–63 s | Proxy mode puts an API behind payment | Any API goes behind payment with one command, and no code changes. |
| 8 | 63–72 s | An assistant pays over MCP; the cap stops a costly call | Assistants pay over MCP, under a price cap and a budget the model can't raise. |
| 9 | 72–81 s | The close settles everything to shielded notes; the payment count climbs from 6 to 60,000 while the transactions stay at two (open and close) | One close settles everything, back to shielded Zcash. However many payments, the chain sees just two transactions. |
| 10 | 81–88 s | The refund guarantee and the end card | Funds can always come back. Try it at zchan.cash. |

The lines live in `src/Video.tsx` (`BEATS`). Changing one there changes its caption too.

## Adding the ElevenLabs voice-over

Generate one clip per beat, so each line starts with its scene however fast the voice reads:
1. In ElevenLabs, generate each beat's line as its own clip. Spell out what should be spoken differently from how it's written: "A-I", "x four-oh-two", "M-P-P", "M-C-P", "A-P-I", "Q-R", "zchan dot cash".
2. Keep each clip a little under its beat's length (beat 1 under about 6.5 s, beat 2 under about 9.5 s, beat 4 under about 11.5 s). A clip that runs over is cut off when the next beat starts.
3. Save them as `public/vo/01.mp3` through `public/vo/10.mp3`. Git ignores this folder.
4. Render with the voice-over and without captions:

```bash
npm run render:vo
```

To keep the captions as well, render with `--props='{"vo":true}'`. Payments play a soft tick (`public/tick.wav`); turn it off with `"ticks":false`.

## Music

`public/music.mp3` is an original ambient track made by `scripts/music.py` (Am9, Fmaj7, Cmaj7, G6 at 96 bpm: a pad, a sub bass, a plucked arpeggio and a soft pulse), so it carries no licence. It's normalized to -16 LUFS and plays at 0.85 volume, dropping to 0.3 under a voice-over, fading in and out over two seconds. Turn it off with `"music":false`, or remake it at another length:

```bash
python3 scripts/music.py 88 public/music.mp3
```

## Where the numbers come from

- **Use cases:** the landing page's eight cards and their meters.
- **Checkout:** the real QR flow. The till's QR carries only the invoice link; the customer's own agent checks the signed invoice and pays on approval.
- **Prices:** the hosted playground's merchants (5,000, 4,000, 3,000 and 2,000 zat) and the solver's 100 zat fee.
- **17 ms:** the median payment time measured on testnet.
- **Close amounts:** the cooperative close fee as split in the Oct 28 testnet session.
- **MCP limits:** the server's defaults (a 5,000 zat price cap, a 50,000 zat budget).
