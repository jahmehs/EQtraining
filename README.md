# EQtraining

A free, simple EQ ear-training app for audio technicians. It runs in the phone's browser, installs to the home screen and works offline. No ads, no account.

**Open it on your phone:** https://jahmehs.github.io/EQtraining/

## How it works

1. Press ▶ and slide the switch between **Flat** and **EQ applied** while a full-band song plays. The switch starts on Flat and stays where you leave it.
2. Drag the frequency slider under the graph. Your choice is drawn as a **grey** EQ curve on an X32-style frequency grid. Press **Submit**: the curve turns **green** if you're right; if you're wrong, your pick turns **red** and the correct curve appears in green. After that, drag the slider to hear any frequency boosted and compare.
3. After 5 questions you get your score. Choose **Harder**, **Do it again** or **Easier**.

The music fades in over 3 seconds every time you press ▶.

If nothing happens for 3 seconds, a glowing circle highlights the next step with a tip, starting with the play button and switch (plus a volume warning). Each tip has **Got it** and **Don't show tips again**; you can turn tips back on in the main menu.

**‹ Menu** (top left) opens the main menu, where you can pick a level, see your best score for each level and turn tips on or off. The app opens straight into training. There's an English / 日本語 switch at the top right.

### Levels

The app opens on the main menu. Levels unlock one at a time: a perfect 5/5 round on a level opens the next one.


Difficulty combines the EQ bandwidth (Q) with the size of the boost. At levels 1–3 the slider snaps to 7 octave bands (125 Hz–8 kHz). At levels 4–6 the slider moves freely, the boosted frequency can be any ⅓-octave centre from 100 Hz to 8 kHz, and an answer counts as right if it's close enough.

| Level | Boost | Q | Slider |
|---|---|---|---|
| 1 | +15 dB | 1.0 (wide) | snaps |
| 2 | +12 dB | 1.0 (wide) | snaps |
| 3 | +10 dB | 1.4 (medium) | snaps |
| 4 | +8 dB | 2.0 (medium) | free, within ±⅓ octave |
| 5 | +6 dB | 3.0 (narrow) | free, within ±⅓ octave |
| 6 | +4 dB | 4.3 (very narrow) | free, within ±⅙ octave |

To change the levels, edit `LEVELS` in `app.js`.

## Music license

All music is from [FreePD.com](https://freepd.com) and released under the [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) public domain dedication. You can copy, modify, distribute and sell it without permission or attribution. The app shows a credit anyway as a courtesy. Each file in `audio/` is a 60-second excerpt:

| File | Song | Excerpt |
|---|---|---|
| `groovin.mp3` | Groovin | 2:20–3:20 |
| `take-the-ride.mp3` | Take the Ride | 2:44–3:44 |
| `pump-up.mp3` | Pump up your Graduation | 2:09–3:09 |
| `funshine.mp3` | Funshine | 0:58–1:58 |

Tap **♫ … · Change song** (or use the main menu) to switch songs. To add a song, put a 60-second MP3 in `audio/`, add it to `SONGS` in `app.js` and to `ASSETS` in `sw.js`.

## Versions

The version is shown at the bottom of the app (**v1.2.001 · What's new**); tap it for the changelog. `VERSION` and `BUILD` are at the top of `app.js`, and `CHANGELOG` lists each version in English and Japanese. Commit messages start with the build number, e.g. `v1.2.001: …`.

## Tech

Plain HTML/CSS/JS and the Web Audio API (a peaking biquad filter on the music), with no build step. A service worker caches everything for offline use. When you change files, bump `CACHE` in `sw.js`. The service worker loads from the network first, so updates show up on the next open; the cached copy is used offline.

Run it locally with `python3 -m http.server`, then open http://localhost:8000.
