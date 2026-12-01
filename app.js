'use strict';
/* Easy EQ Training — free, offline EQ ear training. */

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
    title: 'Easy EQ Training',
    phones: '🎧 Use earphones or headphones — phone speakers can’t play the low frequencies.',
    q: 'Question {n} / {t}', level: 'Level {n}',
    widths: ['very wide', 'wide', 'medium', 'narrow', 'very narrow'],
    levelDesc: '+{db} dB boost · {w} band',
    step1: '<b>1.</b> Switch between the two buttons and listen.',
    step2: '<b>2.</b> Which frequency is boosted?',
    flat: 'Flat', eq: 'EQ applied', playing: 'playing', paused: 'tap to play', loading: 'loading…',
    correct: 'Correct!', wrong: 'Not quite — it was {f}.',
    compare: 'Tap any frequency to hear it boosted and compare.',
    next: 'Next', score: 'See score',
    msgs: ['Keep practising — you’ll get there.', 'Keep practising — you’ll get there.', 'Keep practising — you’ll get there.', 'Good job!', 'Great ears!', 'Perfect!'],
    easier: 'Easier', again: 'Do it again', harder: 'Harder', maxed: 'Top level', minLvl: 'Easiest level',
    hintListen: 'Tap <b>EQ applied</b> to start, then switch to <b>Flat</b> to compare.',
    warn: '🔊 Turn your volume down first — music will start playing.',
    hintAnswer: 'Which frequency sounds boosted? Tap your answer.',
    hintNext: 'Tap to go on.',
    hintScore: 'Choose how to continue.',
    credit: 'Music: “Groovin” from <a href="https://freepd.com" target="_blank" rel="noopener">FreePD.com</a> (CC0 public domain).',
    loadErr: 'Could not load the music. Check your connection and reload.',
  },
  ja: {
    title: 'かんたんEQトレーニング',
    phones: '🎧 イヤホンかヘッドホンを使ってください（スマホのスピーカーでは低音が聞こえません）。',
    q: '第{n}問 / 全{t}問', level: 'レベル {n}',
    widths: ['とても広い', '広い', '普通の', '狭い', 'とても狭い'],
    levelDesc: '+{db} dB ブースト・{w}帯域',
    step1: '<b>1.</b> 2つのボタンを切り替えて聴き比べましょう。',
    step2: '<b>2.</b> どの周波数がブーストされていますか？',
    flat: 'フラット', eq: 'EQあり', playing: '再生中', paused: 'タップで再生', loading: '読み込み中…',
    correct: '正解！', wrong: '残念、正解は {f} でした。',
    compare: '周波数をタップすると、その帯域をブーストした音を聴き比べできます。',
    next: '次へ', score: '結果を見る',
    msgs: ['練習を続けましょう！', '練習を続けましょう！', '練習を続けましょう！', 'よくできました！', 'いい耳です！', 'パーフェクト！'],
    easier: 'やさしくする', again: 'もう一度', harder: 'むずかしくする', maxed: '最高レベル', minLvl: '最もやさしいレベル',
    hintListen: '<b>EQあり</b>をタップして再生し、<b>フラット</b>と切り替えて聴き比べましょう。',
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
let ab = null;           // null (nothing played yet) | 'flat' | 'eq'
let heard = false;       // user has listened this question

function newRound() {
  screen = 'quiz'; qi = 0; results = [];
  newQuestion();
}
function newQuestion() {
  const last = Q ? Q.answer : null;
  let f; do { f = BANDS[Math.floor(Math.random() * BANDS.length)]; } while (f === last);
  Q = { answer: f, picked: null, audition: null };
  heard = false;
  if (ab) ab = 'eq';          // music keeps going; switch to the new EQ
  applyAudio();
}
function applyAudio() {
  if (!A.ctx) return;
  const L = LEVELS[level];
  const f = Q && Q.audition != null ? Q.audition : Q ? Q.answer : 1000;
  A.set(f, ab === 'eq' ? L.db : 0, L.q);
}

async function pressAB(which) {
  if (A.on && ab === which) { A.pause(); render(); return; }   // tap the lit button again to pause
  ab = which; heard = true;
  if (which === 'eq') Q.audition = null;                       // "EQ applied" always plays the question
  await startPlay();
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
  if (qi + 1 >= QUESTIONS) { screen = 'score'; A.pause(); ab = null; render(); return; }
  qi++; newQuestion(); render();
}

function setLevel(n) { level = Math.min(Math.max(n, 0), LEVELS.length - 1); save('eet.level', level); newRound(); render(); }

/* ---------- Rendering ---------- */
function dots() {
  return '<div class="dots">' + Array.from({ length: QUESTIONS }, (_, i) =>
    `<i class="${i < results.length ? (results[i] ? 'ok' : 'no') : i === qi && screen === 'quiz' ? 'cur' : ''}"></i>`).join('') + '</div>';
}
function levelLine() {
  const L = LEVELS[level];
  return fill(t('level'), { n: level + 1 }) + ' · ' + fill(t('levelDesc'), { db: L.db, w: t('widths')[L.w] });
}

function quizView() {
  const sub = which => A.loading && ab === which ? t('loading') : A.on && ab === which ? t('playing') : t('paused');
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
  return `<div class="meta"><span>${fill(t('q'), { n: qi + 1, t: QUESTIONS })}</span>${dots()}</div>
    <div class="meta"><span>${levelLine()}</span></div>
    <p class="step">${t('step1')}</p>
    <div class="ab" id="abBox">
      <button data-ab="flat" class="${ab === 'flat' && A.on ? 'on' : ''}">${t('flat')}<small>${sub('flat')}</small></button>
      <button data-ab="eq" class="${ab === 'eq' && A.on ? 'on' : ''}">${t('eq')}<small>${sub('eq')}</small></button>
    </div>
    <p class="step">${t('step2')}</p>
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
  if (spot) showSpot(true);   // keep spotlight on re-render
}

/* ---------- Idle spotlight ---------- */
let idleTimer = null, spot = null, shownFor = '';
function stage() {
  if (screen === 'score') return 'score';
  if (Q.picked != null) return 'next';
  return heard ? 'answer' : 'listen';
}
function target(st) {
  if (st === 'listen') return { el: '#abBox', text: t('hintListen') + `<span class="warn">${t('warn')}</span><span class="ph">${t('phones')}</span>` };
  if (st === 'answer') return { el: '#grid', text: t('hintAnswer') };
  if (st === 'next') return { el: '#nextBtn', text: t('hintNext') };
  return { el: '#act-' + recommended(), text: t('hintScore') };
}
function showSpot(keep) {
  const tg = target(spot);
  const el = $(tg.el);
  if (!el) { hideSpot(); return; }
  el.classList.add('spot', 'pulse');
  const hint = $('#hint');
  hint.innerHTML = tg.text;
  const r = el.getBoundingClientRect();
  const h = hint.offsetHeight || 90;
  const below = r.bottom + 14 + h < window.innerHeight;
  hint.style.top = (below ? r.bottom + 14 : Math.max(10, r.top - h - 14)) + 'px';
  if (!keep) { $('#shade').classList.add('show'); hint.classList.add('show'); }
}
function hideSpot() {
  spot = null;
  $('#shade').classList.remove('show');
  $('#hint').classList.remove('show');
  document.querySelectorAll('.spot').forEach(e => e.classList.remove('spot', 'pulse'));
}
function armIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    const st = stage();
    const key = st + ':' + qi + ':' + screen;
    if (shownFor === key) return;      // show each hint once per step, so it never nags
    shownFor = key; spot = st; showSpot(false);
  }, IDLE_MS);
}
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (spot) hideSpot(); armIdle(); }, true));

/* ---------- Events ---------- */
app.addEventListener('click', e => {
  const el = e.target.closest('button');
  if (!el || el.disabled) return;
  if (el.dataset.ab) pressAB(el.dataset.ab);
  else if (el.dataset.pick) pick(Number(el.dataset.pick));
  else if (el.dataset.act === 'next') next();
  else if (el.dataset.act === 'again') { newRound(); render(); }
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
