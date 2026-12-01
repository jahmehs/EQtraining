'use strict';
/* EQtraining — free, offline EQ ear training. */

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');

/* ---------- Settings ---------- */
const QUESTIONS = 5;
const BANDS = [125, 250, 500, 1000, 2000, 4000, 8000];
// Difficulty = EQ bandwidth (Q) + boost amount
const LEVELS = [
  { q: 0.7, db: 15, w: 0 },
  { q: 1.0, db: 12, w: 1 },
  { q: 1.4, db: 10, w: 2 },
  { q: 2.0, db: 8, w: 2 },
  { q: 3.0, db: 6, w: 3 },
  { q: 4.3, db: 4, w: 4 },
];
const IDLE_MS = 3000;

/* ---------- Text (English / Japanese) ---------- */
const T = {
  en: {
    title: 'EQtraining',
    phones: '🎧 Use earphones or headphones — phone speakers can’t play the low frequencies.',
    q: 'Question {n} / {t}', level: 'Level {n}',
    widths: ['very wide', 'wide', 'medium', 'narrow', 'very narrow'],
    levelDesc: '+{db} dB boost · Q {q} ({w})',
    step1: '<b>1.</b> Press ▶ and slide the switch between Flat and EQ applied.',
    step2: '<b>2.</b> Which frequency is boosted?',
    flat: 'Flat', eq: 'EQ applied', playing: 'Playing — now hearing: {s}', paused: 'Press ▶ to play the music', loading: 'Loading music…',
    graphHint: 'Tap a frequency and its EQ curve is drawn here.', play: 'Play', pause: 'Pause',
    correct: 'Correct!', wrong: 'Not quite — it was {f}.',
    compare: 'Tap any frequency to hear it boosted and compare.',
    next: 'Next', score: 'See score',
    msgs: ['Keep practising — you’ll get there.', 'Keep practising — you’ll get there.', 'Keep practising — you’ll get there.', 'Good job!', 'Great ears!', 'Perfect!'],
    easier: 'Easier', again: 'Do it again', harder: 'Harder', maxed: 'Top level', minLvl: 'Easiest level',
    hintListen: 'Press <b>▶</b> to play the music, then slide the switch to <b>EQ applied</b> and back to <b>Flat</b> to compare.',
    warn: '🔊 Turn your volume down first — music will start playing.',
    hintAnswer: 'Which frequency sounds boosted? Tap your answer.',
    hintNext: 'Tap to go on.',
    hintScore: 'Choose how to continue.',
    credit: 'Music: “Groovin” from <a href="https://freepd.com" target="_blank" rel="noopener">FreePD.com</a> (CC0 public domain).',
    loadErr: 'Could not load the music. Check your connection and reload.',
  },
  ja: {
    title: 'EQtraining',
    phones: '🎧 イヤホンかヘッドホンを使ってください（スマホのスピーカーでは低音が聞こえません）。',
    q: '第{n}問 / 全{t}問', level: 'レベル {n}',
    widths: ['とても広い', '広い', '普通', '狭い', 'とても狭い'],
    levelDesc: '+{db} dB ブースト・Q {q}（帯域幅：{w}）',
    step1: '<b>1.</b> ▶を押して、スイッチを「フラット」と「EQあり」で切り替えましょう。',
    step2: '<b>2.</b> どの周波数がブーストされていますか？',
    flat: 'フラット', eq: 'EQあり', playing: '再生中 — 今の音：{s}', paused: '▶を押すと音楽が流れます', loading: '音楽を読み込み中…',
    graphHint: '周波数をタップすると、ここにEQカーブが表示されます。', play: '再生', pause: '一時停止',
    correct: '正解！', wrong: '残念、正解は {f} でした。',
    compare: '周波数をタップすると、その帯域をブーストした音を聴き比べできます。',
    next: '次へ', score: '結果を見る',
    msgs: ['練習を続けましょう！', '練習を続けましょう！', '練習を続けましょう！', 'よくできました！', 'いい耳です！', 'パーフェクト！'],
    easier: 'やさしくする', again: 'もう一度', harder: 'むずかしくする', maxed: '最高レベル', minLvl: '最もやさしいレベル',
    hintListen: '<b>▶</b>を押して音楽を再生し、スイッチを<b>EQあり</b>と<b>フラット</b>で切り替えて聴き比べましょう。',
    warn: '🔊 先に音量を下げてください。音楽が流れます。',
    hintAnswer: 'ブーストされているのはどの周波数？答えをタップしてください。',
    hintNext: 'タップして次へ進みましょう。',
    hintScore: '次にすることを選んでください。',
    credit: '音楽：<a href="https://freepd.com" target="_blank" rel="noopener">FreePD.com</a>「Groovin」（CC0 パブリックドメイン）',
    loadErr: '音楽を読み込めませんでした。接続を確認して再読み込みしてください。',
  },
};
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
const fmtF = f => f >= 1000 ? f / 1000 + ' kHz' : f + ' Hz';

function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }

let lang = load('eet.lang', (navigator.language || '').startsWith('ja') ? 'ja' : 'en');
let level = Math.min(Math.max(load('eet.level', 0), 0), LEVELS.length - 1);
const t = k => T[lang][k];

/* ---------- Audio ---------- */
const musicBytes = fetch('audio/groove.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });

const A = {
  ctx: null, buf: null, src: null, loading: false, on: false,
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    const C = window.AudioContext || window.webkitAudioContext;
    const c = this.ctx = new C();
    this.out = c.createGain(); this.out.gain.value = 0;
    this.eq = c.createBiquadFilter(); this.eq.type = 'peaking'; this.eq.gain.value = 0;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.15;
    this.eq.connect(this.out); this.out.connect(lim); lim.connect(c.destination);
    if (c.state !== 'running') c.resume();
  },
  async start() {
    this.init();
    if (!this.buf) {
      this.loading = true; render();
      const bytes = (await musicBytes).slice(0);
      this.buf = await new Promise((res, rej) => { const p = this.ctx.decodeAudioData(bytes, res, rej); if (p && p.then) p.then(res, rej); });
      normalize(this.buf, 0.1);
      this.loading = false;
    }
    if (!this.src) {
      const s = this.ctx.createBufferSource(); s.buffer = this.buf; s.loop = true;
      s.connect(this.eq); s.start(); this.src = s;
    }
  },
  ramp(p, v, tau = 0.015) { const n = this.ctx.currentTime; p.cancelScheduledValues(n); p.setTargetAtTime(v, n, tau); },
  set(freq, gainDb, q) { this.ramp(this.eq.frequency, freq); this.ramp(this.eq.gain, gainDb); this.ramp(this.eq.Q, q); },
  beep() {
    this.init();
    const c = this.ctx, n = c.currentTime;
    [[1046.5, 0], [1318.5, 0.11]].forEach(([f, d]) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, n + d);
      g.gain.exponentialRampToValueAtTime(0.1, n + d + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, n + d + 0.22);
      o.connect(g); g.connect(c.destination); o.start(n + d); o.stop(n + d + 0.25);
    });
    if (this.on) {                       // duck the music under the chime
      const g = this.out.gain; g.cancelScheduledValues(n);
      g.setTargetAtTime(0.35, n, 0.02); g.setTargetAtTime(1, n + 0.35, 0.08);
    }
  },
  play() { this.on = true; this.ramp(this.out.gain, 1, 0.03); },
  pause() { this.on = false; if (this.ctx) this.ramp(this.out.gain, 0, 0.03); },
};
function normalize(b, target) {
  let sum = 0, n = 0;
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i += 8) { sum += d[i] * d[i]; n++; } }
  const k = target / (Math.sqrt(sum / n) || 1);
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= k; }
}

/* ---------- Game state ---------- */
let screen = 'quiz';     // quiz | score
let qi = 0;              // question index
let results = [];        // true/false per question
let Q = null;            // { answer, picked, audition }
let ab = 'flat';         // switch position: starts on Flat, then remembered
let shownAb = 'flat';    // position last drawn, so the switch can animate
let heard = false;       // user has listened this question

function newRound() {
  round++; screen = 'quiz'; qi = 0; results = [];
  newQuestion();
}
function newQuestion() {
  const last = Q ? Q.answer : null;
  let f; do { f = BANDS[Math.floor(Math.random() * BANDS.length)]; } while (f === last);
  Q = { answer: f, picked: null, audition: null };
  heard = false;
  applyAudio();
}
function applyAudio() {
  if (!A.ctx) return;
  const L = LEVELS[level];
  const f = Q && Q.audition != null ? Q.audition : Q ? Q.answer : 1000;
  A.set(f, ab === 'eq' ? L.db : 0, L.q);
}

function togglePlay() {
  if (A.on) { A.pause(); render(); return; }
  heard = true; startPlay();
}
function flip() {
  ab = ab === 'flat' ? 'eq' : 'flat';
  if (ab === 'eq') Q.audition = null;        // "EQ applied" plays the question's EQ
  if (!A.on) { heard = true; startPlay(); return; }
  applyAudio(); render();
}
async function startPlay() {
  try { await A.start(); } catch (e) { A.loading = false; alert(t('loadErr')); render(); return; }
  applyAudio(); A.play(); render();
}

function pick(f) {
  if (Q.picked != null) {             // after answering: audition any band
    Q.audition = f; ab = 'eq'; heard = true;
    startPlay(); return;
  }
  Q.picked = f;
  results.push(f === Q.answer);
  if (navigator.vibrate) navigator.vibrate(f === Q.answer ? 15 : [30, 40, 30]);
  render();
}

function next() {
  if (qi + 1 >= QUESTIONS) { screen = 'score'; A.pause(); render(); return; }
  qi++; newQuestion(); A.beep(); render();
}

function setLevel(n) { level = Math.min(Math.max(n, 0), LEVELS.length - 1); save('eet.level', level); newRound(); A.beep(); render(); }

/* ---------- EQ graph (X32-style frequency scale) ---------- */
const GX = [20, 40, 60, 80, 100, 200, 300, 400, 500, 600, 800, 1000, 2000, 3000, 4000, 5000, 6000, 8000, 10000, 20000];
const GX_LABEL = new Set([20, 40, 60, 100, 200, 400, 1000, 2000, 4000, 10000, 20000]);
const G = { w: 360, h: 168, l: 30, r: 344, top: 10, bot: 144, db: 18 };
const gx = f => G.l + (G.r - G.l) * Math.log10(f / 20) / 3;
const gy = db => G.top + (G.bot - G.top) * (G.db - Math.max(-G.db, Math.min(G.db, db))) / (2 * G.db);
const kLabel = f => f >= 1000 ? f / 1000 + 'k' : String(f);

// Magnitude (dB) of an RBJ peaking EQ — the same filter the Web Audio API uses
function peakDb(f, f0, gain, q, fs = 48000) {
  const A = Math.pow(10, gain / 40), w0 = 2 * Math.PI * f0 / fs, al = Math.sin(w0) / (2 * q), cw = Math.cos(w0);
  const b = [1 + al * A, -2 * cw, 1 - al * A], a = [1 + al / A, -2 * cw, 1 - al / A];
  const w = 2 * Math.PI * f / fs;
  const mag = c => { const re = c[0] + c[1] * Math.cos(w) + c[2] * Math.cos(2 * w), im = -c[1] * Math.sin(w) - c[2] * Math.sin(2 * w); return re * re + im * im; };
  return 10 * Math.log10(mag(b) / mag(a));
}
function curvePath(f0, gain, q) {
  let d = '';
  for (let i = 0; i <= 180; i++) {
    const f = 20 * Math.pow(1000, i / 180);
    d += (i ? 'L' : 'M') + gx(f).toFixed(1) + ' ' + gy(peakDb(f, f0, gain, q)).toFixed(1);
  }
  return d;
}
function eqGraph() {
  const L = LEVELS[level];
  const curves = [];
  if (Q.picked != null) {
    if (Q.picked !== Q.answer) curves.push({ f: Q.picked, cls: 'c-no' });
    curves.push({ f: Q.answer, cls: 'c-ok' });
    if (Q.audition != null && Q.audition !== Q.answer && Q.audition !== Q.picked) curves.push({ f: Q.audition, cls: 'c-aud' });
  }
  let s = `<svg class="graph" viewBox="0 0 ${G.w} ${G.h}" role="img" aria-label="EQ curve">`;
  for (const db of [15, 10, 5, 0, -5, -10, -15]) {
    s += `<line class="gl ${db === 0 ? 'zero' : ''}" x1="${G.l}" x2="${G.r}" y1="${gy(db)}" y2="${gy(db)}"/>`;
    s += `<text class="ty" x="${G.l - 4}" y="${gy(db) + 3}">${db > 0 ? '+' + db : db}</text>`;
  }
  for (const f of GX) {
    s += `<line class="gl ${[100, 1000, 10000].includes(f) ? 'major' : ''}" x1="${gx(f)}" x2="${gx(f)}" y1="${G.top}" y2="${G.bot}"/>`;
    if (GX_LABEL.has(f)) s += `<text class="tx" x="${gx(f)}" y="${G.bot + 13}">${kLabel(f)}</text>`;
  }
  s += `<text class="tx unit" x="${G.r}" y="${G.bot + 24}">Hz</text>`;
  if (!curves.length) {
    s += `<path class="curve flat" d="M${G.l} ${gy(0)}H${G.r}"/>`;
    s += `<text class="ghint" x="${(G.l + G.r) / 2}" y="${gy(9)}">${t('graphHint')}</text>`;
  }
  for (const c of curves) {
    const d = curvePath(c.f, L.db, L.q);
    s += `<path class="area ${c.cls}" d="${d}L${G.r} ${gy(0)}L${G.l} ${gy(0)}Z"/><path class="curve ${c.cls}" d="${d}"/>`;
    const px = gx(c.f), py = gy(L.db);
    s += `<circle class="dot ${c.cls}" cx="${px}" cy="${py}" r="4"/>`;
    const tx = Math.min(Math.max(px, G.l + 22), G.r - 22);
    s += `<text class="peak ${c.cls}" x="${tx}" y="${Math.max(py - 8, 9)}">${fmtF(c.f)}</text>`;
  }
  return s + '</svg>';
}

/* ---------- Rendering ---------- */
function dots() {
  return '<div class="dots">' + Array.from({ length: QUESTIONS }, (_, i) =>
    `<i class="${i < results.length ? (results[i] ? 'ok' : 'no') : i === qi && screen === 'quiz' ? 'cur' : ''}"></i>`).join('') + '</div>';
}
function levelLine() {
  const L = LEVELS[level];
  return fill(t('level'), { n: level + 1 }) + ' · ' + fill(t('levelDesc'), { db: L.db, q: L.q.toFixed(1), w: t('widths')[L.w] });
}

function quizView() {
  const answered = Q.picked != null;
  const grid = BANDS.map(f => {
    let c = '';
    if (answered) { if (f === Q.answer) c = 'correct'; else if (f === Q.picked) c = 'wrong'; }
    if (answered && Q.audition === f && ab === 'eq' && A.on) c += ' aud';
    return `<button class="choice ${c}" data-pick="${f}">${fmtF(f)}</button>`;
  }).join('');
  let result = '';
  if (answered) {
    result = Q.picked === Q.answer ? `<b class="ok">✓ ${t('correct')}</b>` : `<b class="no">✗ ${fill(t('wrong'), { f: fmtF(Q.answer) })}</b>`;
    result += `<small>${t('compare')}</small>`;
  }
  return `<div class="qhead"><div class="qnum">${fill(t('q'), { n: qi + 1, t: QUESTIONS })}</div>${dots()}<div class="qlvl">${levelLine()}</div></div>
    <p class="step">${t('step1')}</p>
    <div class="ctrl" id="abBox">
      <button class="playbtn ${A.on ? 'on' : ''}" data-act="play" aria-label="${A.on ? t('pause') : t('play')}">${A.on ? '<span class="pz"></span>' : '<span class="tri"></span>'}</button>
      <button class="switch ${shownAb === 'eq' ? 'eq' : ''}" id="sw" data-act="switch" role="switch" aria-checked="${ab === 'eq'}">
        <span class="thumb"></span><span class="lbl l">${t('flat')}</span><span class="lbl r">${t('eq')}</span>
      </button>
    </div>
    <p class="status ${A.on ? 'live' : ''}">${A.loading ? t('loading') : A.on ? fill(t('playing'), { s: ab === 'eq' ? t('eq') : t('flat') }) : t('paused')}</p>
    <p class="step">${t('step2')}</p>
    ${eqGraph()}
    <div class="grid" id="grid">${grid}</div>
    <div class="result">${result}</div>
    ${answered ? `<button class="next" id="nextBtn" data-act="next">${qi + 1 >= QUESTIONS ? t('score') : t('next')} →</button>` : ''}`;
}

function recommended() {
  const s = results.filter(Boolean).length;
  if (s >= 4 && level < LEVELS.length - 1) return 'harder';
  if (s <= 2 && level > 0) return 'easier';
  return 'again';
}
function scoreView() {
  const s = results.filter(Boolean).length, rec = recommended();
  const btn = (k, dis, note) => `<button data-act="${k}" id="act-${k}" class="${rec === k ? 'rec' : ''}" ${dis ? 'disabled' : ''}>${t(k)}${note ? `<small>${note}</small>` : ''}</button>`;
  const nl = n => fill(t('level'), { n: n + 1 });
  return `<div class="score">
    <div class="big">${s}<span> / ${QUESTIONS}</span></div>
    <div class="msg">${t('msgs')[s]}</div>
    <div class="lvl">${levelLine()}</div>
    ${dots()}
    <div class="actions">
      ${btn('harder', level >= LEVELS.length - 1, level >= LEVELS.length - 1 ? t('maxed') : nl(level + 1))}
      ${btn('again', false, nl(level))}
      ${btn('easier', level <= 0, level <= 0 ? t('minLvl') : nl(level - 1))}
    </div></div>`;
}

function render() {
  document.documentElement.lang = lang;
  document.title = t('title');
  $('#title').textContent = t('title');
  $('#phones').textContent = t('phones');
  $('#credit').innerHTML = t('credit');
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
  app.innerHTML = screen === 'score' ? scoreView() : quizView();
  const sw = $('#sw');
  if (sw && shownAb !== ab) { void sw.offsetWidth; sw.classList.toggle('eq', ab === 'eq'); }
  shownAb = ab;
  if (spot) showSpot(true);   // keep spotlight on re-render
}

/* ---------- Idle tips: a glowing circle around the next thing to do ---------- */
const TIP_CHAIN_MS = 4000;      // still idle after the first tip -> fade to the next one
let idleTimer = null, spot = null, round = 0;
const seen = new Set();
function stage() {
  if (screen === 'score') return 'score';
  if (Q.picked != null) return 'next';
  return seen.has(`listen:${round}:${qi}:quiz`) ? 'answer' : 'listen';
}
function target(st) {
  if (st === 'listen') return { el: '#abBox', text: t('hintListen') + (A.on ? '' : `<span class="warn">${t('warn')}</span>`) };
  if (st === 'answer') return { el: '#grid', text: t('hintAnswer') };
  if (st === 'next') return { el: '#nextBtn', text: t('hintNext') };
  return { el: '#act-' + recommended(), text: t('hintScore') };
}
function showSpot(keep) {
  const tg = target(spot);
  const el = $(tg.el);
  if (!el) { hideSpot(); return; }
  el.classList.add('ring');
  if (keep) el.classList.add('ring-now');
  const hint = $('#hint');
  hint.innerHTML = tg.text;
  const r = el.getBoundingClientRect();
  const h = hint.offsetHeight || 90;
  const below = r.bottom + 16 + h < window.innerHeight;
  hint.style.top = (below ? r.bottom + 16 : Math.max(10, r.top - h - 16)) + 'px';
  if (!keep) hint.classList.add('show');
}
function hideSpot() {
  spot = null;
  $('#hint').classList.remove('show');
  document.querySelectorAll('.ring').forEach(e => e.classList.remove('ring', 'ring-now'));
}
function fireTip() {
  const st = stage();
  const key = `${st}:${round}:${qi}:${screen}`;
  if (seen.has(key)) return;          // each tip shows once per question, so it never nags
  seen.add(key);
  const show = () => { spot = st; showSpot(false); if (st === 'listen') idleTimer = setTimeout(fireTip, TIP_CHAIN_MS); };
  if (spot) { hideSpot(); idleTimer = setTimeout(show, 400); } else show();
}
function armIdle() { clearTimeout(idleTimer); idleTimer = setTimeout(fireTip, IDLE_MS); }
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (spot) hideSpot(); armIdle(); }, true));

/* ---------- Events ---------- */
app.addEventListener('click', e => {
  const el = e.target.closest('button');
  if (!el || el.disabled) return;
  if (el.dataset.act === 'play') togglePlay();
  else if (el.dataset.act === 'switch') flip();
  else if (el.dataset.pick) pick(Number(el.dataset.pick));
  else if (el.dataset.act === 'next') next();
  else if (el.dataset.act === 'again') { newRound(); A.beep(); render(); }
  else if (el.dataset.act === 'harder') setLevel(level + 1);
  else if (el.dataset.act === 'easier') setLevel(level - 1);
  armIdle();
});
document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
  lang = b.dataset.lang; save('eet.lang', lang); render();
}));
document.addEventListener('visibilitychange', () => { if (document.hidden && A.on) { A.pause(); render(); } });

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
}

newRound();
render();
armIdle();
