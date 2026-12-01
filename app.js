'use strict';
/* Ear Trainer — free, offline ear training for audio technicians. */

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const dbToGain = db => Math.pow(10, db / 20);

/* ---------- Data ---------- */
const BANDS = {
  easy: [125, 500, 2000, 8000],
  octave: [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
  third: [31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000],
};
const BAND_OPTS = [['easy', 'Easy · 4 bands'], ['octave', 'Octave · 10 bands'], ['third', '⅓ octave · 28 bands']];
const BAND_Q = { easy: 1.41, octave: 1.41, third: 4.32 };
const LEVELS = {
  easy: [-6, -3, 0, 3, 6],
  medium: [-3, -2, -1, 0, 1, 2, 3],
  hard: [-2, -1, -0.5, 0, 0.5, 1, 2],
};
const SOURCES = [['pink', 'Pink noise'], ['white', 'White noise'], ['music', 'Music loop'], ['file', 'My audio file']];
const fmtF = f => f >= 1000 ? (f / 1000).toFixed(2).replace(/\.?0+$/, '') + 'k' : String(f);
const fmtHz = f => f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 1 : 2).replace(/\.?0+$/, '') + ' kHz' : (Number.isInteger(f) ? f : Math.round(f * 10) / 10) + ' Hz';
const fmtDb = d => d === 0 ? 'Same' : (d > 0 ? '+' : '−') + Math.abs(d) + ' dB';

/* ---------- Storage ---------- */
function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
const DEFAULTS = { bands: 'octave', eqType: 'boost', gain: 12, source: 'pink', toneBands: 'octave', levelSet: 'easy', exType: 'boost', exQ: 1.41 };
const S = Object.assign({}, DEFAULTS, load('et.settings', {}));
let ST = load('et.stats', {});
const NUMERIC = new Set(['gain', 'exQ']);

/* ---------- Audio engine ---------- */
const A = {
  ctx: null, buffers: {}, src: null, srcFade: null, srcName: null, osc: null,
  playing: false, fileName: '',

  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    // Play through the iPhone silent switch (Safari 17+)
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    const C = window.AudioContext || window.webkitAudioContext;
    const ctx = this.ctx = new C();
    this.level = ctx.createGain(); this.level.gain.value = 1;
    this.eq = ctx.createBiquadFilter();
    this.eq.type = 'peaking'; this.eq.frequency.value = 1000; this.eq.Q.value = 1.41; this.eq.gain.value = 0;
    this.oscGain = ctx.createGain(); this.oscGain.gain.value = 0;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1;
    this.level.connect(this.eq); this.eq.connect(lim); this.oscGain.connect(lim); lim.connect(ctx.destination);
    if (ctx.state !== 'running') ctx.resume();
  },

  async getBuffer(name) {
    if (name === 'file' && !this.buffers.file) name = 'pink';
    if (!this.buffers[name]) {
      const b = name === 'music' ? await makeMusic(this.ctx.sampleRate) : makeNoise(this.ctx, name);
      normalize(b, 0.08);
      this.buffers[name] = b;
    }
    return { name, buf: this.buffers[name] };
  },

  async play(name, level = 1) {
    this.init();
    this.stopOsc();
    this.playing = true;
    const { name: real, buf } = await this.getBuffer(name);
    if (!this.playing) return;               // stopped while loading
    this.setLevel(level);
    if (this.src && this.srcName === real) return;
    this.stopSrc();
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    const fade = this.ctx.createGain(); fade.gain.setValueAtTime(0, t); fade.gain.setTargetAtTime(1, t, 0.02);
    s.connect(fade); fade.connect(this.level);
    const offset = real === 'file' ? Math.random() * Math.max(0, buf.duration - 15) : 0;
    s.start(t, offset);
    this.src = s; this.srcFade = fade; this.srcName = real;
  },

  setLevel(l) { const g = this.level.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(l, t, 0.012); },

  setEQ(freq, gainDb, q) {
    this.init();
    const t = this.ctx.currentTime, e = this.eq;
    [[e.frequency, freq], [e.gain, gainDb], [e.Q, q]].forEach(([p, v]) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, 0.015); });
  },

  stopSrc() {
    if (!this.src) return;
    const s = this.src, f = this.srcFade, t = this.ctx.currentTime;
    f.gain.cancelScheduledValues(t); f.gain.setTargetAtTime(0, t, 0.015);
    try { s.stop(t + 0.12); } catch (e) { }
    this.src = null; this.srcFade = null; this.srcName = null;
  },

  tone(freq) {
    this.init();
    this.stopSrc();
    this.playing = true;
    const ctx = this.ctx, t = ctx.currentTime, g = this.oscGain.gain;
    if (!this.osc) {
      this.osc = ctx.createOscillator(); this.osc.type = 'sine';
      this.osc.frequency.value = freq; this.osc.connect(this.oscGain); this.osc.start();
    }
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0, t, 0.01);
    this.osc.frequency.setValueAtTime(freq, t + 0.06);
    g.setTargetAtTime(0.12, t + 0.065, 0.02);
  },

  stopOsc() {
    if (!this.osc) return;
    const o = this.osc, t = this.ctx.currentTime;
    this.oscGain.gain.cancelScheduledValues(t); this.oscGain.gain.setTargetAtTime(0, t, 0.015);
    try { o.stop(t + 0.12); } catch (e) { }
    this.osc = null;
  },

  stopAll() { if (!this.ctx) { this.playing = false; return; } this.stopSrc(); this.stopOsc(); this.playing = false; },
};

function makeNoise(ctx, kind) {
  const sr = ctx.sampleRate, len = sr * 4, b = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') { d[i] = w; continue; }
      // Paul Kellet's pink noise filter
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
    }
  }
  return b;
}

function normalize(b, targetRms) {
  let sum = 0, n = 0;
  for (let ch = 0; ch < b.numberOfChannels; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < d.length; i += 4) { sum += d[i] * d[i]; n++; }
  }
  const k = targetRms / (Math.sqrt(sum / n) || 1);
  for (let ch = 0; ch < b.numberOfChannels; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] *= k;
  }
}

/* A small synthesized band loop (drums, bass, pad, arpeggio) so there's
   full-range "music" to train on without shipping copyrighted audio. */
async function makeMusic(sr) {
  const bpm = 96, beat = 60 / bpm, bars = 4, dur = bars * 4 * beat;
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const c = new OC(2, Math.ceil(sr * dur), sr);
  const out = c.createGain(); out.gain.value = 0.5; out.connect(c.destination);
  const noise = makeNoise(c, 'white');
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const pan = (node, p) => {
    if (!c.createStereoPanner) { node.connect(out); return; }
    const sp = c.createStereoPanner(); sp.pan.value = p; node.connect(sp); sp.connect(out);
  };
  const env = (g, t, peak, a, d) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  };
  const kick = t => {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    env(g, t, 1, 0.004, 0.45); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.5);
  };
  const nz = (t, type, f, q, peak, decay, p = 0) => {
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    env(g, t, peak, 0.002, decay); s.connect(fl); fl.connect(g); pan(g, p);
    s.start(t, Math.random() * 3); s.stop(t + decay + 0.05);
  };
  const snare = t => {
    nz(t, 'bandpass', 1800, 0.7, 0.8, 0.22);
    const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = 185;
    env(g, t, 0.5, 0.002, 0.12); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.15);
  };
  const hat = (t, open) => nz(t, 'highpass', 7500, 0.7, open ? 0.22 : 0.15, open ? 0.25 : 0.05, 0.3);
  const synth = (t, len, midi, type, cutoff, peak, p, detune = 0) => {
    const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = type; o.frequency.value = mtof(midi); o.detune.value = detune;
    f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    g.gain.setValueAtTime(peak, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(f); f.connect(g); pan(g, p); o.start(t); o.stop(t + len + 0.01);
  };
  const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
  const roots = [33, 29, 36, 31];
  for (let bar = 0; bar < bars; bar++) {
    const t0 = bar * 4 * beat;
    for (let i = 0; i < 8; i++) hat(t0 + i * beat / 2, i === 7);
    kick(t0); kick(t0 + 2 * beat); kick(t0 + 2.5 * beat);
    snare(t0 + beat); snare(t0 + 3 * beat);
    [[0, 1.4, 0], [1.5, 0.45, 0], [2, 0.45, 12], [2.5, 0.9, 0], [3.5, 0.45, 7]].forEach(([at, len, oct]) =>
      synth(t0 + at * beat, len * beat, roots[bar] + oct, 'sawtooth', 600, 0.35, 0));
    chords[bar].forEach((m, i) => {
      synth(t0, 4 * beat - 0.02, m, 'sawtooth', 1800, 0.05, -0.5, -7);
      synth(t0, 4 * beat - 0.02, m, 'sawtooth', 1800, 0.05, 0.5, 7);
    });
    for (let i = 0; i < 16; i++) {
      const m = chords[bar][i % 3] + 12 + (i % 6 === 5 ? 12 : 0);
      synth(t0 + i * beat / 4, beat / 4 * 0.9, m, 'square', 3500, 0.04, i % 2 ? 0.4 : -0.4);
    }
  }
  return await new Promise((res, rej) => {
    c.oncomplete = e => res(e.renderedBuffer);
    const p = c.startRendering();
    if (p && p.then) p.then(res, rej);
  });
}

function decodeAudio(ctx, ab) {
  return new Promise((res, rej) => {
    const p = ctx.decodeAudioData(ab, res, rej);
    if (p && p.then) p.then(res, rej);
  });
}

/* ---------- App state ---------- */
let view = 'home';
let Q = null;           // current question
let session = { n: 0, ok: 0, streak: 0 };
let ab = 'eq';          // eq | flat  (EQ mode)   A | B (level mode)
const EX = { freq: 1000, on: true };

const MODES = {
  eq: { title: 'EQ Frequency' },
  tone: { title: 'Tone ID' },
  level: { title: 'Level (dB)' },
  explore: { title: 'Explore' },
  stats: { title: 'Progress' },
};

function choices() {
  if (Q.mode === 'eq') return BANDS[S.bands].map(v => ({ v, label: fmtF(v) }));
  if (Q.mode === 'tone') return BANDS[S.toneBands].map(v => ({ v, label: fmtF(v) }));
  return LEVELS[S.levelSet].map(v => ({ v, label: fmtDb(v) }));
}

function newQuestion(autoplay) {
  const mode = view;
  const list = mode === 'eq' ? BANDS[S.bands] : mode === 'tone' ? BANDS[S.toneBands] : LEVELS[S.levelSet];
  const last = Q && Q.mode === mode ? Q.answer : null;
  let answer;
  do { answer = pick(list); } while (list.length > 1 && answer === last);
  const sign = S.eqType === 'both' ? (Math.random() < 0.5 ? 1 : -1) : S.eqType === 'cut' ? -1 : 1;
  Q = { mode, answer, sign, answered: false, picked: null, audition: null };
  ab = mode === 'level' ? 'A' : 'eq';
  if (autoplay) playCurrent(); else if (A.playing) playCurrent();
}

async function playCurrent() {
  if (!Q) return;
  const target = Q.audition != null ? Q.audition : Q.answer;
  if (Q.mode === 'eq') {
    A.setEQ(target, ab === 'flat' ? 0 : Q.sign * S.gain, BAND_Q[S.bands]);
    await A.play(S.source, 1);
  } else if (Q.mode === 'tone') {
    A.tone(target);
  } else {
    A.setEQ(1000, 0, 1);
    const base = 0.5;
    await A.play(S.source, ab === 'A' ? base : base * dbToGain(target));
  }
  render();
}

function answer(v) {
  if (Q.answered) {           // after answering: tap any choice to hear it
    Q.audition = v;
    ab = Q.mode === 'level' ? 'B' : 'eq';
    playCurrent();
    return;
  }
  Q.answered = true; Q.picked = v;
  const ok = v === Q.answer;
  session.n++; if (ok) { session.ok++; session.streak++; } else session.streak = 0;
  const st = ST[Q.mode] || (ST[Q.mode] = { n: 0, ok: 0, best: 0, bands: {} });
  st.n++; if (ok) st.ok++;
  st.best = Math.max(st.best, session.streak);
  const key = String(Q.answer);
  const b = st.bands[key] || (st.bands[key] = [0, 0]);
  b[0]++; if (ok) b[1]++;
  save('et.stats', ST);
  if (navigator.vibrate) navigator.vibrate(ok ? 15 : [30, 40, 30]);
  render();
}

/* ---------- Views ---------- */
function sel(key, label, opts) {
  return `<label class="field"><span>${label}</span><select data-set="${key}">` +
    opts.map(([v, t]) => `<option value="${v}"${String(S[key]) === String(v) ? ' selected' : ''}>${t}</option>`).join('') +
    `</select></label>`;
}
function sourceSel() {
  let h = sel('source', 'Sound', SOURCES);
  if (S.source === 'file') {
    h += `<button class="filebtn" data-act="file">${A.buffers.file ? '♫ ' + esc(A.fileName) + ' — tap to change' : '＋ Choose an audio file from your phone…'}</button>`;
  }
  return h;
}

function homeView() {
  const card = (go, ic, t, d) => `<button class="card" data-go="${go}"><span class="ic">${ic}</span><span><b>${t}</b><small>${d}</small></span></button>`;
  return `<p class="intro">Free ear training for sound engineers. Use good headphones and start with the volume low.</p>
  <div class="cards">
    ${card('eq', 'EQ', 'EQ Frequency', 'Hear a boost or cut — name the band')}
    ${card('tone', 'Hz', 'Tone ID', 'Name the frequency of a pure tone')}
    ${card('level', 'dB', 'Level (dB)', 'How much louder or quieter is B than A?')}
    ${card('explore', '∿', 'Explore', 'Sweep an EQ and learn how each band sounds')}
    ${card('stats', '%', 'Progress', 'Your accuracy by mode and by band')}
  </div>
  <p class="note">Tip: on your phone, use “Add to Home Screen” to install it. It then works offline, with no ads and no account.</p>`;
}

function quizView() {
  const m = Q.mode;
  let settings = '';
  if (m === 'eq') settings = sel('bands', 'Bands', BAND_OPTS) +
    sel('eqType', 'Type', [['boost', 'Boost'], ['cut', 'Cut'], ['both', 'Boost + cut']]) +
    sel('gain', 'Amount', [3, 6, 9, 12, 15].map(g => [g, '±' + g + ' dB'])) + sourceSel();
  if (m === 'tone') settings = sel('toneBands', 'Bands', BAND_OPTS);
  if (m === 'level') settings = sel('levelSet', 'Difficulty', [['easy', 'Easy · 3–6 dB'], ['medium', 'Medium · 1–3 dB'], ['hard', 'Hard · 0.5–2 dB']]) + sourceSel();

  const pct = session.n ? Math.round(100 * session.ok / session.n) + '%' : '—';
  const score = `<div class="score"><div><small>Score</small><span>${session.ok}/${session.n}</span></div><div><small>Accuracy</small><span>${pct}</span></div><div><small>Streak</small><span>${session.streak}</span></div></div>`;

  let abHtml = '';
  if (m === 'eq') abHtml = `<div class="ab"><button data-act="ab" data-v="flat" class="${ab === 'flat' ? 'on' : ''}">Flat</button><button data-act="ab" data-v="eq" class="${ab === 'eq' ? 'on' : ''}">EQ</button></div>`;
  if (m === 'level') abHtml = `<div class="ab"><button data-act="ab" data-v="A" class="${ab === 'A' ? 'on' : ''}">A · ref</button><button data-act="ab" data-v="B" class="${ab === 'B' ? 'on' : ''}">B</button></div>`;
  const transport = `<div class="transport"><button class="play ${A.playing ? 'stop' : ''}" data-act="toggle">${A.playing ? '■ Stop' : '▶ Play'}</button>${abHtml}</div>`;

  const prompt = m === 'eq'
    ? `Which band has the <em>${Q.sign > 0 ? '+' : '−'}${S.gain} dB ${Q.sign > 0 ? 'boost' : 'cut'}</em>?`
    : m === 'tone' ? 'Which frequency is this tone?' : 'How loud is <em>B</em> compared to <em>A</em>?';

  const items = choices();
  const grid = `<div class="grid ${items.length <= 4 ? 'big' : ''}">` + items.map(it => {
    let cls = '';
    if (Q.answered) { if (it.v === Q.answer) cls = 'correct'; else if (it.v === Q.picked) cls = 'wrong'; }
    if (Q.audition === it.v) cls += ' aud';
    return `<button class="choice ${cls}" data-act="pick" data-v="${it.v}">${it.label}</button>`;
  }).join('') + '</div>';

  const label = v => m === 'level' ? fmtDb(v) : fmtHz(v);
  let fb = '';
  if (Q.answered) {
    fb = Q.picked === Q.answer
      ? `<b class="ok">✓ Correct — ${label(Q.answer)}</b>`
      : `<b class="no">✗ It was ${label(Q.answer)}</b> <span>(you picked ${label(Q.picked)})</span>`;
    fb += `<small>Tap any button to hear it and compare.</small>`;
  }
  const next = Q.answered ? `<button class="next" data-act="next">Next →</button>` : '';
  return `<div class="settings">${settings}</div>${score}${transport}<p class="prompt">${prompt}</p>${grid}<div class="feedback">${fb}</div>${next}`;
}

const sliderToF = v => 20 * Math.pow(1000, v / 1000);
const fToSlider = f => Math.round(1000 * Math.log(f / 20) / Math.log(1000));

function exploreView() {
  const settings = sourceSel() +
    sel('exType', 'Type', [['boost', 'Boost'], ['cut', 'Cut']]) +
    sel('gain', 'Amount', [3, 6, 9, 12, 15].map(g => [g, '±' + g + ' dB'])) +
    sel('exQ', 'Width', [[0.7, 'Wide (Q 0.7)'], [1.41, 'Octave (Q 1.4)'], [4.32, '⅓ oct (Q 4.3)']]);
  const transport = `<div class="transport"><button class="play ${A.playing ? 'stop' : ''}" data-act="extoggle">${A.playing ? '■ Stop' : '▶ Play'}</button>
    <div class="ab"><button data-act="exab" data-v="0" class="${!EX.on ? 'on' : ''}">Flat</button><button data-act="exab" data-v="1" class="${EX.on ? 'on' : ''}">EQ</button></div></div>`;
  const grid = `<div class="grid">` + BANDS.octave.map(f => `<button class="choice ${Math.abs(EX.freq - f) < 0.5 ? 'aud' : ''}" data-act="exband" data-v="${f}">${fmtF(f)}</button>`).join('') + '</div>';
  return `<div class="settings">${settings}</div>${transport}
    <div class="freq" id="exfreq">${fmtHz(EX.freq)}</div>
    <input class="slider" id="exslider" type="range" min="0" max="1000" value="${fToSlider(EX.freq)}" aria-label="Frequency">
    <div class="scale"><span>20 Hz</span><span>200</span><span>2k</span><span>20 kHz</span></div>
    ${grid}
    <p class="note">Drag the slider while it plays to sweep the ${S.exType}. Toggle Flat / EQ to compare.</p>`;
}

function exploreApply() {
  if (!A.ctx) return;
  A.setEQ(EX.freq, EX.on ? (S.exType === 'cut' ? -1 : 1) * S.gain : 0, S.exQ);
}

function statsView() {
  const modes = [['eq', 'EQ Frequency', fmtF], ['tone', 'Tone ID', fmtF], ['level', 'Level (dB)', fmtDb]];
  let any = false;
  let h = modes.map(([k, t, f]) => {
    const st = ST[k];
    if (!st || !st.n) return '';
    any = true;
    const keys = Object.keys(st.bands).map(Number).sort((a, b) => a - b);
    const bars = keys.map(key => {
      const [n, ok] = st.bands[key]; const p = Math.round(100 * ok / n);
      return `<div class="bar"><span>${f(key)}</span><span class="track"><span class="fill ${p < 50 ? 'low' : p >= 80 ? 'high' : ''}" style="width:${Math.max(p, 2)}%"></span></span><span>${p}% · ${ok}/${n}</span></div>`;
    }).join('');
    return `<div class="stat"><h2>${t}</h2><div class="nums">${Math.round(100 * st.ok / st.n)}% correct · ${st.n} answered · best streak ${st.best}</div><div class="bars">${bars}</div></div>`;
  }).join('');
  if (!any) h = `<p class="empty">No answers yet. Do a few rounds and your accuracy for every band shows up here — red bands are the ones to practise.</p>`;
  else h += `<button class="reset" data-act="reset">Reset progress</button>`;
  return h;
}

function render() {
  const t = MODES[view] ? MODES[view].title : 'Ear Trainer';
  $('#title').textContent = t;
  $('#back').hidden = view === 'home';
  app.innerHTML = view === 'home' ? homeView()
    : view === 'explore' ? exploreView()
    : view === 'stats' ? statsView()
    : quizView();
  if (view === 'explore') {
    const sl = $('#exslider');
    sl.addEventListener('input', () => {
      EX.freq = Math.round(sliderToF(+sl.value));
      $('#exfreq').textContent = fmtHz(EX.freq);
      exploreApply();
    });
  }
}

function route() {
  A.stopAll();
  const v = location.hash.slice(1);
  view = MODES[v] ? v : 'home';
  if (['eq', 'tone', 'level'].includes(view)) {
    session = { n: 0, ok: 0, streak: 0 }; Q = null;
    newQuestion(false);
  }
  render();
  window.scrollTo(0, 0);
}

/* ---------- Events ---------- */
app.addEventListener('click', async e => {
  const el = e.target.closest('[data-go],[data-act]');
  if (!el) return;
  if (el.dataset.go) { location.hash = el.dataset.go; return; }
  const act = el.dataset.act, v = el.dataset.v;
  switch (act) {
    case 'toggle':
      if (A.playing) { A.stopAll(); render(); } else await playCurrent();
      break;
    case 'ab':
      ab = v;
      if (Q.mode === 'level') Q.audition = null;
      if (A.playing) await playCurrent(); else render();
      break;
    case 'pick': answer(Number(v)); break;
    case 'next': newQuestion(true); render(); break;
    case 'file': $('#file').click(); break;
    case 'extoggle':
      if (A.playing) { A.stopAll(); render(); break; }
      A.init(); exploreApply(); await A.play(S.source, 1); render();
      break;
    case 'exab':
      EX.on = v === '1'; exploreApply(); render();
      break;
    case 'exband':
      EX.freq = Number(v); A.init(); exploreApply();
      if (!A.playing) await A.play(S.source, 1);
      render();
      break;
    case 'reset':
      if (confirm('Reset all progress?')) { ST = {}; save('et.stats', ST); render(); }
      break;
  }
});

app.addEventListener('change', async e => {
  const el = e.target.closest('[data-set]');
  if (!el) return;
  const key = el.dataset.set;
  S[key] = NUMERIC.has(key) ? Number(el.value) : el.value;
  save('et.settings', S);
  if (view === 'explore') {
    exploreApply();
    if (A.playing && key === 'source') await A.play(S.source, 1);
    render();
    return;
  }
  if (key === 'source' && S.source === 'file' && !A.buffers.file) { render(); return; }
  if (key === 'gain' && Q && !Q.answered) { if (A.playing) await playCurrent(); render(); return; }
  newQuestion(false);
  render();
});

$('#file').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!f) return;
  A.init();
  try {
    const buf = await decodeAudio(A.ctx, await f.arrayBuffer());
    normalize(buf, 0.08);
    const wasPlaying = A.playing;
    if (A.srcName === 'file' || A.srcName === 'pink') A.stopSrc();
    A.buffers.file = buf; A.fileName = f.name;
    S.source = 'file'; save('et.settings', S);
    if (wasPlaying) { if (view === 'explore') await A.play('file', 1); else await playCurrent(); }
  } catch (err) {
    alert('Sorry, that file could not be decoded. Try an MP3, M4A/AAC or WAV file.');
  }
  render();
});

$('#back').addEventListener('click', () => { location.hash = ''; });
window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (document.hidden && A.playing) { A.stopAll(); render(); } });

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
}

route();
