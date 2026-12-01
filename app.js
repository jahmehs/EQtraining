'use strict';
/* EQtraining — free, offline EQ ear training. */

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');

/* ---------- Version ---------- */
const VERSION = '1.2', BUILD = '1.2.001';
// [version, date, English notes, Japanese notes]
const CHANGELOG = [
  ['1.2', '2026-12-01',
    ['The app now opens on the main menu', 'Levels unlock one at a time: get 5/5 on a level to open the next one', 'Levels 1 and 2 both use Q 1.0 (Q 0.7 was too wide to pin down)'],
    ['起動するとメインメニューが表示されるように', 'レベルは順番に解放：5問全問正解で次のレベルへ', 'レベル1と2はどちらもQ 1.0に（Q 0.7は広すぎてわかりにくかったため）']],
  ['1.1', '2026-12-01',
    ['Change song: choose from 4 tracks (all CC0 from FreePD.com) with the ♫ button or in the menu', 'Version number and this “What’s new” list', 'No more chime between questions'],
    ['曲を変えられるように：♫ボタンかメニューから4曲（すべてFreePD.comのCC0）を選べます', 'バージョン番号とこの更新履歴', '問題の間のチャイムを廃止']],
  ['1.0', '2026-12-01',
    ['Frequency slider instead of buttons: snaps to 7 bands at levels 1–3, free at levels 4–6', 'Submit button: your choice shows as a grey curve first, then turns green (right) or red (wrong)', 'Music fades in over 3 seconds when you press play', 'Tips have “Got it” and “Don’t show tips again”', 'Main menu: pick a level, see best scores, turn tips on or off', 'New music loop; updates now show up right away'],
    ['ボタンの代わりに周波数スライダー：レベル1〜3は7バンドにスナップ、4〜6はフリー', '決定ボタン：選んだ周波数はまずグレーのカーブで表示され、正解なら緑、不正解なら赤に', '再生時に音楽が3秒かけてフェードイン', 'ヒントに「OK」と「今後ヒントを表示しない」', 'メインメニュー：レベル選択、ベストスコア、ヒントのオン・オフ', '音楽ループを変更。アップデートがすぐ反映されるように']],
  ['0.4', '2026-12-01',
    ['Renamed to EQtraining', 'Centred, top-to-bottom layout with a big question number', 'Exact Q shown for each level', 'Two-step tips with a glowing circle (no more darkened screen)'],
    ['名前をEQtrainingに変更', '中央揃えで上から下へ読めるレイアウト、問題番号を大きく', '各レベルのQの値を表示', 'ヒントは2段階、光る円で表示（画面は暗くしない）']],
  ['0.3', '2026-12-01',
    ['Flat / EQ applied slide switch', 'A chime when the question changes', 'EQ graph with the same frequency grid as a Behringer X32'],
    ['フラット／EQありのスライドスイッチ', '問題が変わるとチャイム', 'Behringer X32と同じ周波数目盛りのEQグラフ']],
  ['0.2', '2026-12-01',
    ['Easy EQ Training: 5-question rounds with a score screen and 6 levels', 'Full-band music, idle tips, English / 日本語'],
    ['かんたんEQトレーニング：1ラウンド5問、スコア画面、6レベル', 'フルバンドの音楽、ヒント表示、英語／日本語']],
  ['0.1', '2026-12-01',
    ['First version: EQ, tone and level ear-training quizzes'],
    ['最初のバージョン：EQ・トーン・音量の聴き取りクイズ']],
];

/* ---------- Music (all CC0 public domain, from FreePD.com) ---------- */
const SONGS = [
  { id: 'groovin', title: 'Groovin' },
  { id: 'take-the-ride', title: 'Take the Ride' },
  { id: 'pump-up', title: 'Pump up your Graduation' },
  { id: 'funshine', title: 'Funshine' },
];

/* ---------- Settings ---------- */
const QUESTIONS = 5;
const BANDS = [125, 250, 500, 1000, 2000, 4000, 8000];
// Difficulty = EQ bandwidth (Q) + boost amount
// Levels 1-3: slider snaps to the 7 octave bands. Levels 4-6: free slider, answers on 1/3-octave
// centres, correct if within `tol` octaves.
const LEVELS = [
  { q: 1.0, db: 15, w: 1, snap: true },
  { q: 1.0, db: 12, w: 1, snap: true },
  { q: 1.4, db: 10, w: 2, snap: true },
  { q: 2.0, db: 8, w: 2, snap: false, tol: 1 / 3 },
  { q: 3.0, db: 6, w: 3, snap: false, tol: 1 / 3 },
  { q: 4.3, db: 4, w: 4, snap: false, tol: 1 / 6 },
];
const THIRDS = [100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000];
const FREE_MIN = 80, FREE_MAX = 12500;
const IDLE_MS = 3000;

/* ---------- Text (English / Japanese) ---------- */
const T = {
  en: {
    title: 'EQtraining',
    q: 'Question {n} / {t}', level: 'Level {n}',
    widths: ['very wide', 'wide', 'medium', 'narrow', 'very narrow'],
    levelDesc: '+{db} dB boost · Q {q} ({w})',
    step1: '<b>1.</b> Press ▶ and slide the switch between Flat and EQ applied.',
    step2: '<b>2.</b> Which frequency is boosted?',
    flat: 'Flat', eq: 'EQ applied', playing: 'Playing — now hearing: {s}', paused: 'Press ▶ to play the music', loading: 'Loading music…',
    graphHint: 'Drag the slider below — your choice is drawn here in grey.', play: 'Play', pause: 'Pause',
    yourAnswer: 'Your answer: <b>{f}</b>', dragHint: 'Drag the slider to choose a frequency.', submit: 'Submit',
    youChose: 'You chose {p}.', itWas: 'It was {f}.', freeDesc: ' · no snap, ±{tol} octave counts',
    hintSubmit: 'Check the grey curve, then press <b>Submit</b>.',
    correct: 'Correct!', wrong: 'Not quite — it was {f}.',
    compare: 'Drag the slider to hear any frequency boosted and compare.',
    next: 'Next', score: 'See score',
    msgs: ['Keep practising — you’ll get there.', 'Keep practising — you’ll get there.', 'Keep practising — you’ll get there.', 'Good job!', 'Great ears!', 'Perfect!'],
    easier: 'Easier', again: 'Do it again', harder: 'Harder', maxed: 'Top level', minLvl: 'Easiest level',
    locked: '🔒 Get 5/5 on Level {n} to unlock', lockedShort: '🔒 Get 5/5 to unlock', unlocked: '🔓 Level {n} unlocked!',
    hintListen: 'Press <b>▶</b> to play the music, then slide the switch to <b>EQ applied</b> and back to <b>Flat</b> to compare.',
    warn: '🔊 Turn your volume down first — music will start playing.',
    hintAnswer: 'Which frequency sounds boosted? Drag the slider to it.',
    hintNext: 'Tap to go on.',
    hintScore: 'Choose how to continue.',
    gotIt: 'Got it', noTips: 'Don’t show tips again', menu: 'Menu', mainMenu: 'Main menu',
    tagline: 'Compare Flat and EQ, then find the boosted frequency. 5 questions per round.',
    chooseLevel: 'Choose a level', start: 'Start', showTips: 'Show tips', best: 'Best {s}/5',
    snaps: 'snaps to 7 bands', free: 'free slider',
    credit: 'Music: “{s}” from <a href="https://freepd.com" target="_blank" rel="noopener">FreePD.com</a> (CC0 public domain).',
    song: 'Song', changeSong: 'Change song', news: 'What’s new', close: 'Close',
    loadErr: 'Could not load the music. Check your connection and reload.',
  },
  ja: {
    title: 'EQtraining',
    q: '第{n}問 / 全{t}問', level: 'レベル {n}',
    widths: ['とても広い', '広い', '普通', '狭い', 'とても狭い'],
    levelDesc: '+{db} dB ブースト・Q {q}（帯域幅：{w}）',
    step1: '<b>1.</b> ▶を押して、スイッチを「フラット」と「EQあり」で切り替えましょう。',
    step2: '<b>2.</b> どの周波数がブーストされていますか？',
    flat: 'フラット', eq: 'EQあり', playing: '再生中 — 今の音：{s}', paused: '▶を押すと音楽が流れます', loading: '音楽を読み込み中…',
    graphHint: '下のスライダーを動かすと、選んだ周波数がグレーで表示されます。', play: '再生', pause: '一時停止',
    yourAnswer: 'あなたの答え：<b>{f}</b>', dragHint: 'スライダーを動かして周波数を選んでください。', submit: '決定',
    youChose: 'あなたの答えは {p} でした。', itWas: '正解は {f} です。', freeDesc: '・スナップなし（±{tol}オクターブ以内で正解）',
    hintSubmit: 'グレーのカーブを確認して<b>決定</b>を押してください。',
    correct: '正解！', wrong: '残念、正解は {f} でした。',
    compare: 'スライダーを動かすと、どの周波数でもブーストした音を聴き比べできます。',
    next: '次へ', score: '結果を見る',
    msgs: ['練習を続けましょう！', '練習を続けましょう！', '練習を続けましょう！', 'よくできました！', 'いい耳です！', 'パーフェクト！'],
    easier: 'やさしくする', again: 'もう一度', harder: 'むずかしくする', maxed: '最高レベル', minLvl: '最もやさしいレベル',
    locked: '🔒 レベル{n}で5問全問正解すると解放', lockedShort: '🔒 5問全問正解で解放', unlocked: '🔓 レベル{n}が解放されました！',
    hintListen: '<b>▶</b>を押して音楽を再生し、スイッチを<b>EQあり</b>と<b>フラット</b>で切り替えて聴き比べましょう。',
    warn: '🔊 先に音量を下げてください。音楽が流れます。',
    hintAnswer: 'ブーストされているのはどの周波数？スライダーを動かして選んでください。',
    hintNext: 'タップして次へ進みましょう。',
    hintScore: '次にすることを選んでください。',
    gotIt: 'OK', noTips: '今後ヒントを表示しない', menu: 'メニュー', mainMenu: 'メインメニュー',
    tagline: 'フラットとEQを聴き比べて、ブーストされた周波数を当てよう。1ラウンド5問です。',
    chooseLevel: 'レベルを選ぶ', start: 'スタート', showTips: 'ヒントを表示する', best: 'ベスト {s}/5',
    snaps: '7バンドにスナップ', free: 'フリースライダー',
    credit: '音楽：<a href="https://freepd.com" target="_blank" rel="noopener">FreePD.com</a>「{s}」（CC0 パブリックドメイン）',
    song: '曲', changeSong: '曲を変える', news: '更新履歴', close: '閉じる',
    loadErr: '音楽を読み込めませんでした。接続を確認して再読み込みしてください。',
  },
};
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
const fmtF = f => f >= 1000 ? +(f / 1000).toFixed(f >= 10000 ? 1 : 2) + ' kHz' : Math.round(f) + ' Hz';
const nice = v => { const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; }; // 2 significant digits

function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }

let lang = load('eet.lang', (navigator.language || '').startsWith('ja') ? 'ja' : 'en');
let level = Math.min(Math.max(load('eet.level', 0), 0), LEVELS.length - 1);
const t = k => T[lang][k];

/* ---------- Audio ---------- */
let songId = load('eet.song', 'groovin');
if (!SONGS.some(s => s.id === songId)) songId = 'groovin';
const songTitle = () => SONGS.find(s => s.id === songId).title;
const bytes = {};                       // song id -> Promise<ArrayBuffer>
const getBytes = id => bytes[id] || (bytes[id] = fetch(`audio/${id}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(e => { delete bytes[id]; throw e; }));
getBytes(songId);                       // start downloading the current song right away

const A = {
  ctx: null, bufs: {}, src: null, srcSong: null, loading: false, on: false,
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
    const id = songId;
    if (!this.bufs[id]) {
      this.loading = true; render();
      try {
        const data = (await getBytes(id)).slice(0);
        const buf = await new Promise((res, rej) => { const p = this.ctx.decodeAudioData(data, res, rej); if (p && p.then) p.then(res, rej); });
        normalize(buf, 0.1);
        this.bufs[id] = buf;
      } finally { this.loading = false; }
    }
    if (this.src && this.srcSong !== id) {           // song changed: drop the old one
      const old = this.src, n = this.ctx.currentTime;
      this.on = false; this.ramp(this.out.gain, 0, 0.02);
      try { old.stop(n + 0.1); } catch (e) { }
      this.src = null;
    }
    if (!this.src) {
      const s = this.ctx.createBufferSource(); s.buffer = this.bufs[id]; s.loop = true;
      s.connect(this.eq); s.start(this.ctx.currentTime + (this.srcSong && this.srcSong !== id ? 0.1 : 0));
      this.src = s; this.srcSong = id;
    }
  },
  ramp(p, v, tau = 0.015) { const n = this.ctx.currentTime; p.cancelScheduledValues(n); p.setTargetAtTime(v, n, tau); },
  set(freq, gainDb, q) { this.ramp(this.eq.frequency, freq); this.ramp(this.eq.gain, gainDb); this.ramp(this.eq.Q, q); },
  fadeEnd: 0,
  play() {                              // 3-second fade-in so the music never blasts
    this.on = true;
    const g = this.out.gain, n = this.ctx.currentTime, from = g.value, dur = 3;
    const curve = new Float32Array(64);
    for (let i = 0; i < 64; i++) { const x = i / 63; curve[i] = from + (1 - from) * x * x; }
    g.cancelScheduledValues(n);
    try { g.setValueCurveAtTime(curve, n, dur); } catch (e) { g.setValueAtTime(from, n); g.linearRampToValueAtTime(1, n + dur); }
    this.fadeEnd = n + dur;
  },
  pause() { this.on = false; this.fadeEnd = 0; if (this.ctx) this.ramp(this.out.gain, 0, 0.03); },
};
function normalize(b, target) {
  let sum = 0, n = 0;
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i += 8) { sum += d[i] * d[i]; n++; } }
  const k = target / (Math.sqrt(sum / n) || 1);
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= k; }
}

/* ---------- Game state ---------- */
let screen = 'quiz';     // menu | quiz | score
let tipsOff = load('eet.noTips', false);
const best = load('eet.best', {});
let unlocked = load('eet.unlocked', 0);        // highest playable level index
for (let i = 0; i < 6; i++) if (best[i] === 5) unlocked = Math.max(unlocked, i + 1);
let justUnlocked = false;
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
  const pool = LEVELS[level].snap ? BANDS : THIRDS;
  let f; do { f = pool[Math.floor(Math.random() * pool.length)]; } while (f === last);
  Q = { answer: f, sel: null, picked: null, ok: null, audition: null };
  heard = false;
  applyAudio();
}
function applyAudio() {
  if (!A.ctx) return;
  const L = LEVELS[level];
  const f = Q && Q.audition != null ? Q.audition : Q ? Q.answer : 1000;
  A.set(f, ab === 'eq' ? L.db : 0, L.q);
}

function changeSong(id) {
  songId = id || SONGS[(SONGS.findIndex(s => s.id === songId) + 1) % SONGS.length].id;
  save('eet.song', songId);
  getBytes(songId).catch(() => { });
  if (A.on) startPlay(); else render();          // new song fades in over 3 s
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
async function startPlay(quiet) {
  try { await A.start(); } catch (e) { A.loading = false; alert(t('loadErr')); render(); return; }
  applyAudio(); if (!A.on) A.play(); if (!quiet) render();
}

/* ---------- Frequency slider ---------- */
function quantize(f) {
  const L = LEVELS[level];
  if (L.snap) return BANDS.reduce((b, c) => Math.abs(Math.log(c / f)) < Math.abs(Math.log(b / f)) ? c : b);
  return nice(Math.min(FREE_MAX, Math.max(FREE_MIN, f)));
}
let pickerDirty = false;   // audio state changed during a drag; re-render on release
function setSel(raw) {
  const f = quantize(raw);
  if (Q.picked == null) {
    if (f !== Q.sel && Q.sel != null && LEVELS[level].snap && navigator.vibrate) navigator.vibrate(4);
    Q.sel = f;
  } else {                                  // after submitting: audition any frequency
    if (Q.audition === f && A.on && ab === 'eq') return;
    Q.audition = f; heard = true;
    if (ab !== 'eq' || !A.on) { ab = 'eq'; pickerDirty = true; startPlay(true); } else applyAudio();
  }
  updatePicker();
}
function submit() {
  if (Q.sel == null || Q.picked != null) return;
  const L = LEVELS[level];
  Q.picked = Q.sel;
  Q.ok = L.snap ? Q.picked === Q.answer : Math.abs(Math.log2(Q.picked / Q.answer)) <= L.tol + 1e-6;
  results.push(Q.ok);
  if (navigator.vibrate) navigator.vibrate(Q.ok ? 15 : [30, 40, 30]);
  render();
}
const pct = f => (Math.log10(f / 20) / 3 * 100).toFixed(2) + '%';
function pickerHTML() {
  const L = LEVELS[level], answered = Q.picked != null;
  const cur = answered ? (Q.audition != null ? Q.audition : Q.picked) : Q.sel;
  const ticks = L.snap ? BANDS.map(f => `<i class="tick" style="left:${pct(f)}"></i><span class="tl" style="left:${pct(f)}">${kLabel(f)}</span>`).join('')
    : `<span class="range" style="left:${pct(FREE_MIN)};right:${(100 - parseFloat(pct(FREE_MAX))).toFixed(2)}%"></span>`;
  return `<div class="picker" id="picker" tabindex="0" role="slider" aria-label="Frequency" aria-valuemin="20" aria-valuemax="20000" aria-valuenow="${cur || 1000}">
    ${eqGraph()}
    <div class="track" style="margin:0 ${((G.w - G.r) / G.w * 100).toFixed(2)}% 0 ${(G.l / G.w * 100).toFixed(2)}%">
      <div class="rail"></div>${ticks}
      <div class="knob ${cur == null ? 'ghost' : ''} ${answered ? (Q.audition != null ? 'aud' : Q.ok ? 'ok' : 'no') : ''}" style="left:${pct(cur || 1000)}"></div>
    </div></div>`;
}
function updatePicker() {
  const el = $('#picker'); if (!el) return;
  const tmp = document.createElement('div'); tmp.innerHTML = pickerHTML();
  const fresh = tmp.firstElementChild;
  el.replaceChild(fresh.querySelector('svg'), el.querySelector('svg'));
  el.replaceChild(fresh.querySelector('.track'), el.querySelector('.track'));
  el.setAttribute('aria-valuenow', fresh.getAttribute('aria-valuenow'));
  const ro = $('#readout'); if (ro && Q.picked == null) ro.innerHTML = Q.sel ? fill(t('yourAnswer'), { f: fmtF(Q.sel) }) : t('dragHint');
  const sb = $('#submitBtn'); if (sb) sb.disabled = Q.sel == null;
}
function bindPicker(el) {
  const fromX = x => {
    const r = el.querySelector('.track').getBoundingClientRect();
    const fr = Math.min(1, Math.max(0, (x - r.left) / r.width));
    return 20 * Math.pow(1000, fr);
  };
  let drag = false;
  el.addEventListener('pointerdown', e => { drag = true; try { el.setPointerCapture(e.pointerId); } catch (_) { } setSel(fromX(e.clientX)); });
  el.addEventListener('pointermove', e => { if (drag) setSel(fromX(e.clientX)); });
  const end = () => { drag = false; if (pickerDirty) { pickerDirty = false; render(); } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    const cur = (Q.picked != null ? (Q.audition || Q.picked) : Q.sel) || 1000;
    if (LEVELS[level].snap) { const i = BANDS.indexOf(quantize(cur)); setSel(BANDS[Math.min(BANDS.length - 1, Math.max(0, i + dir))]); }
    else setSel(cur * Math.pow(2, dir / 12));
    end();
  });
}

function next() {
  if (qi + 1 >= QUESTIONS) {
    screen = 'score'; A.pause();
    const s = results.filter(Boolean).length;
    if (!(best[level] >= s)) { best[level] = s; save('eet.best', best); }
    justUnlocked = false;
    if (s === QUESTIONS && level === unlocked && unlocked < LEVELS.length - 1) { unlocked++; justUnlocked = true; }
    save('eet.unlocked', unlocked);
    render(); return;
  }
  qi++; newQuestion(); render();
}

function setLevel(n) { level = Math.min(Math.max(n, 0), unlocked, LEVELS.length - 1); save('eet.level', level); newRound(); render(); }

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
  if (Q.picked == null) {
    if (Q.sel != null) curves.push({ f: Q.sel, cls: 'c-sel' });            // what you're about to submit
  } else {
    if (Q.picked !== Q.answer) curves.push({ f: Q.picked, cls: Q.ok ? 'c-ok' : 'c-no', nolabel: Q.ok });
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
    if (!c.nolabel) s += `<text class="peak ${c.cls}" x="${tx}" y="${Math.max(py - 8, 9)}">${fmtF(c.f)}</text>`;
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
  return fill(t('level'), { n: level + 1 }) + ' · ' + fill(t('levelDesc'), { db: L.db, q: L.q.toFixed(1), w: t('widths')[L.w] }) +
    (L.snap ? '' : fill(t('freeDesc'), { tol: L.tol > 0.3 ? '⅓' : '⅙' }));
}

function quizView() {
  const answered = Q.picked != null;
  let result = '';
  if (answered) {
    result = Q.ok
      ? `<b class="ok">✓ ${t('correct')}</b>${Q.picked !== Q.answer ? ' ' + fill(t('itWas'), { f: fmtF(Q.answer) }) : ''}`
      : `<b class="no">✗ ${fill(t('wrong'), { f: fmtF(Q.answer) })}</b> <span>${fill(t('youChose'), { p: fmtF(Q.picked) })}</span>`;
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
    <button class="songbtn" data-act="song">♫ ${songTitle()} <span>· ${t('changeSong')} ›</span></button>
    <p class="step">${t('step2')}</p>
    ${pickerHTML()}
    ${answered
      ? `<div class="result">${result}</div><button class="next" id="nextBtn" data-act="next">${qi + 1 >= QUESTIONS ? t('score') : t('next')} →</button>`
      : `<div class="readout" id="readout">${Q.sel ? fill(t('yourAnswer'), { f: fmtF(Q.sel) }) : t('dragHint')}</div>
         <button class="submit" id="submitBtn" data-act="submit" ${Q.sel == null ? 'disabled' : ''}>${t('submit')}</button>`}`;
}

function menuView() {
  const rows = LEVELS.map((L, i) => i > unlocked
    ? `<button class="lvlrow locked" disabled>
      <span class="ln">${fill(t('level'), { n: i + 1 })}</span>
      <span class="ld">${fill(t('locked'), { n: i })}</span><span class="lb"></span></button>`
    : `<button class="lvlrow ${i === level ? 'on' : ''}" data-lvl="${i}">
      <span class="ln">${fill(t('level'), { n: i + 1 })}</span>
      <span class="ld">+${L.db} dB · Q ${L.q.toFixed(1)} · ${L.snap ? t('snaps') : t('free')}</span>
      <span class="lb">${best[i] != null ? fill(t('best'), { s: best[i] }) : ''}</span></button>`).join('');
  return `<div class="menu">
    <p class="tag">${t('tagline')}</p>
    <h2>${t('chooseLevel')}</h2>
    <div class="levels">${rows}</div>
    <h2>${t('song')}</h2>
    <div class="songs">${SONGS.map(s => `<button class="songrow ${s.id === songId ? 'on' : ''}" data-song="${s.id}">♫ ${s.title}</button>`).join('')}</div>
    <button class="next" id="startBtn" data-act="start">${t('start')} ▶</button>
    <label class="chk big"><input type="checkbox" id="tipsChk" ${tipsOff ? '' : 'checked'}> ${t('showTips')}</label>
  </div>`;
}
function goMenu() { A.pause(); hideSpot(); screen = 'menu'; render(); window.scrollTo(0, 0); }

function recommended() {
  const s = results.filter(Boolean).length;
  if (level < unlocked) return s >= 4 ? 'harder' : s <= 2 && level > 0 ? 'easier' : 'again';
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
    ${justUnlocked ? `<div class="unlock">${fill(t('unlocked'), { n: level + 2 })}</div>` : ''}
    <div class="lvl">${levelLine()}</div>
    ${dots()}
    <div class="actions">
      ${btn('harder', level >= unlocked, level >= LEVELS.length - 1 ? t('maxed') : level >= unlocked ? t('lockedShort') : nl(level + 1))}
      ${btn('again', false, nl(level))}
      ${btn('easier', level <= 0, level <= 0 ? t('minLvl') : nl(level - 1))}
      <button class="linkbtn" data-act="menu">‹ ${t('mainMenu')}</button>
    </div></div>`;
}

function render() {
  document.documentElement.lang = lang;
  document.title = t('title');
  $('#title').textContent = t('title');
  $('#credit').innerHTML = fill(t('credit'), { s: songTitle() });
  $('#verBtn').textContent = `v${BUILD} · ${t('news')}`;
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
  $('#menuBtn').hidden = screen === 'menu';
  $('#menuBtn').textContent = '‹ ' + t('menu');
  app.innerHTML = screen === 'menu' ? menuView() : screen === 'score' ? scoreView() : quizView();
  const sw = $('#sw');
  if (sw && shownAb !== ab) { void sw.offsetWidth; sw.classList.toggle('eq', ab === 'eq'); }
  shownAb = ab;
  const pk = $('#picker'); if (pk) bindPicker(pk);
  if (spot) showSpot(true);   // keep spotlight on re-render
}

/* ---------- Idle tips: a glowing circle around the next thing to do ---------- */
const TIP_CHAIN_MS = 4000;      // still idle after the first tip -> fade to the next one
let idleTimer = null, spot = null, round = 0;
const seen = new Set();
function stage() {
  if (screen === 'menu') return 'menu';
  if (screen === 'score') return 'score';
  if (Q.picked != null) return 'next';
  if (Q.sel != null) return 'submit';
  return seen.has(`listen:${round}:${qi}:quiz`) ? 'answer' : 'listen';
}
function target(st) {
  if (st === 'listen') return { el: '#abBox', text: t('hintListen') + (A.on ? '' : `<span class="warn">${t('warn')}</span>`) };
  if (st === 'answer') return { el: '#picker', text: t('hintAnswer') };
  if (st === 'submit') return { el: '#submitBtn', text: t('hintSubmit') };
  if (st === 'next') return { el: '#nextBtn', text: t('hintNext') };
  if (st === 'menu') return { el: '#startBtn', text: '' };
  return { el: '#act-' + recommended(), text: t('hintScore') };
}
function showSpot(keep) {
  const tg = target(spot);
  const el = $(tg.el);
  if (!el) { hideSpot(); return; }
  el.classList.add('ring');
  if (keep) el.classList.add('ring-now');
  const hint = $('#hint');
  hint.innerHTML = tg.text + `<div class="hint-actions">
    <label class="chk"><input type="checkbox" id="noTips"> ${t('noTips')}</label>
    <button class="gotit" id="gotIt">${t('gotIt')}</button></div>`;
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
  if (tipsOff) return;
  const st = stage();
  if (st === 'menu') return;
  const key = `${st}:${round}:${qi}:${screen}`;
  if (seen.has(key)) return;          // each tip shows once per question, so it never nags
  seen.add(key);
  const show = () => { spot = st; showSpot(false); if (st === 'listen') idleTimer = setTimeout(fireTip, TIP_CHAIN_MS); };
  if (spot) { hideSpot(); idleTimer = setTimeout(show, 400); } else show();
}
function armIdle() { clearTimeout(idleTimer); idleTimer = setTimeout(fireTip, IDLE_MS); }
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, e => {
  if (e.target.closest && e.target.closest('#hint')) return;     // using the tip itself
  if (spot) hideSpot(); armIdle();
}, true));
$('#hint').addEventListener('click', e => {
  if (!e.target.closest('#gotIt')) return;
  if ($('#noTips') && $('#noTips').checked) { tipsOff = true; save('eet.noTips', true); }
  hideSpot(); armIdle();
});

/* ---------- Events ---------- */
app.addEventListener('click', e => {
  const el = e.target.closest('button');
  if (!el || el.disabled) return;
  if (el.dataset.act === 'play') togglePlay();
  else if (el.dataset.act === 'switch') flip();
  else if (el.dataset.act === 'submit') submit();
  else if (el.dataset.act === 'next') next();
  else if (el.dataset.act === 'again') { newRound(); render(); }
  else if (el.dataset.act === 'harder') setLevel(level + 1);
  else if (el.dataset.act === 'easier') setLevel(level - 1);
  else if (el.dataset.act === 'menu') goMenu();
  else if (el.dataset.act === 'song') changeSong();
  else if (el.dataset.song) changeSong(el.dataset.song);
  else if (el.dataset.act === 'start') { newRound(); render(); window.scrollTo(0, 0); }
  else if (el.dataset.lvl != null && Number(el.dataset.lvl) <= unlocked) { level = Number(el.dataset.lvl); save('eet.level', level); render(); }
  armIdle();
});
app.addEventListener('change', e => {
  if (e.target.id === 'tipsChk') { tipsOff = !e.target.checked; save('eet.noTips', tipsOff); if (!tipsOff) seen.clear(); }
});
$('#menuBtn').addEventListener('click', goMenu);
function openNews() {
  const ja = lang === 'ja';
  $('#newsBody').innerHTML = `<h2>${t('news')}</h2>` + CHANGELOG.map(([v, d, en, jp]) =>
    `<h3>v${v}<small>${d}</small></h3><ul>${(ja ? jp : en).map(i => `<li>${i}</li>`).join('')}</ul>`).join('');
  $('#newsClose').textContent = t('close');
  $('#news').hidden = false;
}
$('#verBtn').addEventListener('click', openNews);
$('#newsClose').addEventListener('click', () => { $('#news').hidden = true; });
$('#news').addEventListener('click', e => { if (e.target.id === 'news') $('#news').hidden = true; });
document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
  lang = b.dataset.lang; save('eet.lang', lang); render();
}));
document.addEventListener('visibilitychange', () => { if (document.hidden && A.on) { A.pause(); render(); } });

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
}

level = Math.min(level, unlocked);
newRound();
screen = 'menu';
render();
armIdle();
