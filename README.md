# Ear Trainer

A free, offline ear-training app for audio technicians and sound engineers — a simple alternative to apps like Quiztones. No ads, no account, nothing to install from an app store.

**Open it on your phone:** https://jahmehs.github.io/ear-trainer/

Then use **Add to Home Screen** (Safari share menu on iPhone, or the ⋮ menu in Chrome on Android). It launches full-screen like a native app and works with no internet connection.

## Exercises

| Mode | What you do |
|---|---|
| **EQ Frequency** | A peaking EQ boosts or cuts one band. Toggle Flat / EQ, then name the band. Easy (4 bands), octave (10 bands, 31.5 Hz–16 kHz) or ⅓-octave (28 bands); ±3 to ±15 dB; boost, cut or both. |
| **Tone ID** | Name the frequency of a pure sine tone. |
| **Level (dB)** | Compare A and B and say how many dB louder or quieter B is (easy 3–6 dB, medium 1–3 dB, hard 0.5–2 dB). |
| **Explore** | Sweep a boost or cut with a slider to learn what each region sounds like. |
| **Progress** | Accuracy per mode and per band, so you can see which frequencies you mix up. |

After each answer, tap any button to hear that option and compare it with the right answer.

**Sounds:** pink noise, white noise, a built-in synthesized music loop, or any audio file on your phone (it stays on your device; nothing is uploaded).

## Tips

- Use good headphones — phone speakers can't reproduce 31.5–125 Hz.
- Start with the volume low; boosts of +12 dB and more are loud.
- On iPhone, if you hear nothing, check the volume and turn the silent switch off (iOS 17+ plays through it).

## How it's built

Plain HTML, CSS and JavaScript using the Web Audio API — no frameworks and no build step. A service worker caches the app for offline use. Progress is stored in your browser's local storage.

To run it locally: `python3 -m http.server` in this folder, then open http://localhost:8000.
