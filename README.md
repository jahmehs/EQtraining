# EQtraining

A free, simple EQ ear-training app for audio technicians. It runs in the phone's browser, installs to the home screen and works offline. No ads, no account.

**Open it on your phone:** https://jahmehs.github.io/EQtraining/

## How it works

1. Press ▶ and slide the switch between **Flat** and **EQ applied** while a full-band mix plays. The switch starts on Flat and stays where you leave it; a short chime marks each new question.
2. Tap the frequency you think is boosted (125 Hz – 8 kHz). You find out right away, and the EQ curve is drawn on a graph with the same frequency grid as a Behringer X32. Tap any band to hear and see it.
3. After 5 questions you get your score. Choose **Harder**, **Do it again** or **Easier**.

If nothing happens for 3 seconds, a glowing circle highlights the switch with a tip and a volume warning. If you're still idle, it moves on to the answer buttons.

There's an English / 日本語 switch at the top right. The app remembers your language and level.

### Levels

Difficulty combines the EQ bandwidth (Q) with the size of the boost:

| Level | Boost | Q | Bandwidth |
|---|---|---|---|
| 1 | +15 dB | 0.7 | very wide |
| 2 | +12 dB | 1.0 | wide |
| 3 | +10 dB | 1.4 | medium (≈1 octave) |
| 4 | +8 dB | 2.0 | medium |
| 5 | +6 dB | 3.0 | narrow |
| 6 | +4 dB | 4.3 | very narrow (≈⅓ octave) |

To change the levels, edit `LEVELS` in `app.js`.

## Music license

`audio/groove.mp3` is a 60-second excerpt of **"Groovin"** from [FreePD.com](https://freepd.com), released under the [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) public domain dedication. You can copy, modify, distribute and sell it without permission or attribution. A credit is shown in the app as a courtesy.

## Tech

Plain HTML/CSS/JS and the Web Audio API (a peaking biquad filter on the music), with no build step. A service worker caches everything for offline use. When you change files, bump `CACHE` in `sw.js` so installed copies update.

Run it locally with `python3 -m http.server`, then open http://localhost:8000.
