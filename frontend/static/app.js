/* Copiloto Español — frontend.
 * Sections: helpers · progress (XP, streak, stars) · effects · home · voice · scene · hints & phrasebook · init
 */

// ── Helpers ───────────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem('copiloto.' + key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem('copiloto.' + key, JSON.stringify(value)); } catch {} },
};
const dayString = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const firstName = character => character.split(',')[0];

async function api(path, body) {
  const res = await fetch(path, body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  } : undefined);
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : `Server error (${res.status})`);
  return data;
}

// ── State ─────────────────────────────────────────────────────────────────────
const catalog = { categories: [], scenarios: [], countries: [], levels: [], survival: [] };
const prefs = {
  country: store.get('country', 'cr'),
  level: store.get('level', 'beginner'),
  handsFree: store.get('handsFree', false),
  sound: store.get('sound', true),
};
let scene = null;
let filter = 'all';
let query = '';

const countryOf = () => catalog.countries.find(c => c.id === prefs.country) || catalog.countries[0];
const levelOf = () => catalog.levels.find(l => l.id === prefs.level) || catalog.levels[0];
const categoryOf = id => catalog.categories.find(c => c.id === id);

// ── Progress: XP, ranks, streak, stars ────────────────────────────────────────
const XP = { goal: 10, finishPerDifficulty: 20, noHints: 10, daily: 50, custom: 20 };
const RANKS = [
  { xp: 0, name: 'Turista', emoji: '🧳' },
  { xp: 100, name: 'Viajero', emoji: '🎒' },
  { xp: 300, name: 'Explorador', emoji: '🧭' },
  { xp: 700, name: 'Aventurero', emoji: '🏄' },
  { xp: 1500, name: 'Casi local', emoji: '🏡' },
  { xp: 3000, name: 'Local', emoji: '🌟' },
  { xp: 6000, name: 'Leyenda', emoji: '👑' },
];

const progress = Object.assign(
  { xp: 0, streak: 0, bestStreak: 0, lastDay: null, dailyDone: null, scenes: {}, phrasebook: [] },
  store.get('progress', {}),
);
// Carry over completions saved by the first version of the app.
for (const id of store.get('completed', [])) {
  if (!progress.scenes[id]) progress.scenes[id] = { stars: 2, plays: 1 };
}
const saveProgress = () => store.set('progress', progress);

const rankFor = xp => [...RANKS].reverse().find(r => xp >= r.xp);
const starsFor = id => progress.scenes[id]?.stars || 0;
const isDone = id => starsFor(id) >= 2;

function currentStreak() {
  if (!progress.lastDay) return 0;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return progress.lastDay === dayString() || progress.lastDay === dayString(yesterday) ? progress.streak : 0;
}

function addXp(amount) {
  if (amount <= 0) return;
  const before = rankFor(progress.xp);
  progress.xp += amount;

  const today = dayString();
  if (progress.lastDay !== today) {
    progress.streak = currentStreak() + 1;
    progress.lastDay = today;
    progress.bestStreak = Math.max(progress.bestStreak, progress.streak);
    if (progress.streak > 1) toast(`🔥 ${progress.streak}-day streak!`);
  }
  saveProgress();

  const after = rankFor(progress.xp);
  if (after !== before) {
    toast(`${after.emoji} New rank: ${after.name}!`);
    confetti();
    play('levelup');
  }
}

// ── Effects: toasts, sounds, confetti ─────────────────────────────────────────
function toast(text, green = false) {
  const node = el('div', 'toast' + (green ? ' green' : ''), text);
  $('toasts').append(node);
  setTimeout(() => node.remove(), 2700);
}

let audioCtx = null;
const TUNES = {
  goal: [[660, 0], [880, 0.09]],
  finish: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32]],
  levelup: [[523, 0], [784, 0.12], [1047, 0.24], [1319, 0.36], [1568, 0.48]],
};
function play(name) {
  if (!prefs.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    for (const [freq, at] of TUNES[name]) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const t = audioCtx.currentTime + at;
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  } catch {}
}

function confetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = $('confetti');
  const ctx = canvas.getContext('2d');
  const w = canvas.width = window.innerWidth;
  const h = canvas.height = window.innerHeight;
  const colors = ['#ffc53d', '#7c6cff', '#ff7a59', '#3ddc84', '#ff6bb5', '#4cc9f0'];
  const bits = Array.from({ length: 140 }, () => ({
    x: w / 2 + (Math.random() - 0.5) * w * 0.4,
    y: h * 0.35,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 14 - 4,
    size: 5 + Math.random() * 6,
    color: colors[Math.floor(Math.random() * colors.length)],
    spin: Math.random() * Math.PI,
    vs: (Math.random() - 0.5) * 0.4,
  }));
  const start = performance.now();
  (function frame(now) {
    const age = now - start;
    ctx.clearRect(0, 0, w, h);
    if (age > 2800) return;
    ctx.globalAlpha = Math.max(0, 1 - age / 2800);
    for (const b of bits) {
      b.vy += 0.35; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.spin += b.vs;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.spin);
      ctx.fillStyle = b.color;
      ctx.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66);
      ctx.restore();
    }
    requestAnimationFrame(frame);
  })(start);
}

// ── Home ──────────────────────────────────────────────────────────────────────
function renderHeader() {
  const streak = currentStreak();
  $('streakNum').textContent = streak;
  $('streakChip').classList.toggle('lit', streak > 0);
  $('xpNum').textContent = progress.xp;
  $('phraseNum').textContent = progress.phrasebook.length;

  const rank = rankFor(progress.xp);
  const next = RANKS[RANKS.indexOf(rank) + 1];
  const hour = new Date().getHours();
  $('greeting').textContent = hour < 12 ? '¡Buenos días!' : hour < 19 ? '¡Buenas tardes!' : '¡Buenas noches!';
  $('rankBadge').textContent = rank.emoji;
  $('rankName').textContent = rank.name;
  $('rankBar').style.width = next ? `${Math.round(100 * (progress.xp - rank.xp) / (next.xp - rank.xp))}%` : '100%';
  $('rankNext').textContent = next ? `${next.xp - progress.xp} XP to ${next.emoji} ${next.name}` : 'Top rank reached. ¡Increíble!';

  const ids = new Set(catalog.scenarios.map(s => s.id));
  const played = Object.entries(progress.scenes).filter(([id]) => ids.has(id));
  $('statScenes').textContent = `${played.filter(([, v]) => v.stars >= 2).length}/${catalog.scenarios.length}`;
  $('statStars').textContent = played.reduce((sum, [, v]) => sum + (v.stars || 0), 0);
  $('statBest').textContent = progress.bestStreak;
}

// Beginners aren't sent to the hardest scenes by the daily pick or "next for you".
const maxDifficulty = () => (prefs.level === 'beginner' ? 2 : 3);

function dailyScenario() {
  const pool = catalog.scenarios.filter(s => s.difficulty <= maxDifficulty());
  const seed = [...dayString()].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return pool[seed % pool.length];
}

function nextScenario(afterId) {
  const open = catalog.scenarios.filter(s => !isDone(s.id) && s.id !== afterId);
  if (!open.length) return null;
  // After a scene, stay in the same category if there's more to do there.
  const current = catalog.scenarios.find(s => s.id === afterId);
  const sameCategory = current && open.filter(s => s.category === current.category);
  const pool = sameCategory?.length ? sameCategory : open;
  const doneIn = cat => catalog.scenarios.filter(s => s.category === cat && isDone(s.id)).length;
  const fits = pool.filter(s => s.difficulty <= maxDifficulty());
  return [...(fits.length ? fits : pool)].sort((a, b) => a.difficulty - b.difficulty || doneIn(a.category) - doneIn(b.category))[0];
}

function renderSpotlight() {
  const daily = dailyScenario();
  const card = $('dailyCard');
  const done = progress.dailyDone === dayString();
  card.style.setProperty('--h', categoryOf(daily.category).hue);
  card.classList.toggle('done', done);
  $('dailyEmoji').textContent = daily.emoji;
  $('dailyTitle').textContent = daily.title;
  $('dailySub').textContent = done ? 'Done for today. Come back tomorrow!' : `Talk to ${firstName(daily.character)}`;
  card.querySelector('.daily-go').textContent = done ? '✓' : '▶';
  card.onclick = () => openBrief(daily);

  const next = nextScenario();
  $('continueBtn').hidden = !next;
  if (next) {
    $('continueSub').textContent = next.title;
    $('continueBtn').onclick = () => openBrief(next);
  }
  $('spotlight').hidden = false;
}

function starsText(n) {
  const wrap = el('span', 'stars');
  for (let i = 1; i <= 3; i++) wrap.append(el('span', i <= n ? '' : 'off', '★'));
  return wrap;
}

function scenarioCard(s) {
  const card = el('button', 'card');
  card.dataset.scenario = s.id;
  card.style.setProperty('--h', categoryOf(s.category).hue);
  const dots = el('span', 'dots');
  dots.title = ['Easy', 'Medium', 'Hard'][s.difficulty - 1];
  for (let i = 1; i <= 3; i++) dots.append(el('i', i <= s.difficulty ? 'on' : ''));
  const foot = el('div', 'card-foot');
  foot.append(dots);
  const stars = starsFor(s.id);
  if (stars) foot.append(starsText(stars));
  card.append(
    el('div', 'card-emoji', s.emoji),
    el('div', 'card-title', s.title),
    el('div', 'card-sub', `with ${firstName(s.character)}`),
    foot,
  );
  if (isDone(s.id)) card.append(el('div', 'card-check', '✓'));
  card.addEventListener('click', () => openBrief(s));
  return card;
}

function renderFilters() {
  const root = $('filters');
  root.replaceChildren();
  const add = (id, label, hue) => {
    const chip = el('button', 'filter' + (filter === id ? ' active' : ''), label);
    chip.dataset.filter = id;
    chip.style.setProperty('--h', hue);
    chip.addEventListener('click', () => { filter = id; renderFilters(); renderCatalog(); });
    root.append(chip);
  };
  add('all', '✨ All', 250);
  catalog.categories.forEach(c => add(c.id, `${c.emoji} ${c.name}`, c.hue));
}

function renderCatalog() {
  const root = $('catalog');
  root.replaceChildren();
  const q = query.trim().toLowerCase();
  const matches = s => !q || [s.title, s.character, s.intro, ...s.goals, categoryOf(s.category).name]
    .some(text => text.toLowerCase().includes(q));

  if (filter === 'all' && !q) {
    // Browse mode: one horizontal row per category.
    for (const cat of catalog.categories) {
      const items = catalog.scenarios.filter(s => s.category === cat.id);
      const head = el('div', 'cat-head');
      const all = el('button', 'cat-all', 'See all');
      all.addEventListener('click', () => { filter = cat.id; renderFilters(); renderCatalog(); $('browse').scrollIntoView({ behavior: 'smooth' }); });
      head.append(
        el('h2', null, `${cat.emoji} ${cat.name}`),
        el('span', 'cat-count', `${items.filter(s => isDone(s.id)).length}/${items.length}`),
        all,
      );
      const row = el('div', 'row');
      items.forEach(s => row.append(scenarioCard(s)));
      root.append(head, row);
    }
    return;
  }

  const items = catalog.scenarios.filter(s => (filter === 'all' || s.category === filter) && matches(s));
  const head = el('div', 'cat-head');
  const cat = categoryOf(filter);
  head.append(
    el('h2', null, cat ? `${cat.emoji} ${cat.name}` : 'Results'),
    el('span', 'cat-count', `${items.length} situation${items.length === 1 ? '' : 's'}`),
  );
  root.append(head);
  if (!items.length) {
    root.append(el('div', 'empty', 'Nothing matches. Try another word, or describe your own situation below.'));
    return;
  }
  const grid = el('div', 'grid');
  items.forEach(s => grid.append(scenarioCard(s)));
  root.append(grid);
}

function renderHome() {
  renderHeader();
  if (!catalog.scenarios.length) return;
  renderSpotlight();
  renderFilters();
  renderCatalog();
  $('browse').hidden = false;
}

function fillSelect(select, items, current, label) {
  select.replaceChildren();
  for (const item of items) {
    const opt = el('option', null, label(item));
    opt.value = item.id;
    opt.selected = item.id === current;
    select.append(opt);
  }
}

function showView(name) {
  $('home').hidden = name !== 'home';
  $('scene').hidden = name !== 'scene';
  window.scrollTo(0, 0);
}

// ── Voice out (text-to-speech) ────────────────────────────────────────────────
const synth = window.speechSynthesis;
let voices = [];
function loadVoices() { voices = synth ? synth.getVoices() : []; }
if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }

function pickVoice(lang) {
  const norm = v => v.lang.replace('_', '-').toLowerCase();
  const spanish = voices.filter(v => norm(v).startsWith('es'));
  const by = code => spanish.find(v => norm(v) === code.toLowerCase());
  // Exact country first; otherwise a Latin American voice for Latin America, a Spain voice for Spain.
  return by(lang) || (lang === 'es-ES' ? by('es-ES') : by('es-MX') || by('es-US') || by('es-419')) || spanish[0] || null;
}

let speakSeq = 0;
function speak(text, { slow = false, onDone, asCharacter = false } = {}) {
  if (!synth) { onDone?.(); return; }
  synth.cancel();
  const lang = countryOf().lang;
  const u = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(lang);
  if (voice) u.voice = voice;
  u.lang = voice ? voice.lang : lang;
  u.rate = slow ? 0.6 : levelOf().tts_rate;
  // Only the most recent utterance may trigger its callback (a cancelled one must not).
  const seq = ++speakSeq;
  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    $('whoAvatar').classList.remove('speaking');
    if (seq === speakSeq) onDone?.();
  };
  u.onend = done;
  u.onerror = done;
  if (asCharacter) $('whoAvatar').classList.add('speaking');
  synth.speak(u);
}

function stopSpeaking() {
  speakSeq++;
  synth?.cancel();
  $('whoAvatar').classList.remove('speaking');
}

// ── Voice in (speech recognition) ─────────────────────────────────────────────
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const SILENCE_MS = 2200;   // learners pause mid-sentence; wait this long before sending
let rec = null;
let heard = '';
let silenceTimer = null;

function startListening() {
  if (!SpeechRecognition || !scene?.started || scene.busy || scene.ended || rec) return;
  stopSpeaking();
  heard = '';
  rec = new SpeechRecognition();
  rec.lang = countryOf().lang;
  rec.continuous = true;
  rec.interimResults = true;

  rec.onresult = (event) => {
    let finals = '', interim = '';
    for (const result of event.results) {
      if (result.isFinal) finals += result[0].transcript + ' ';
      else interim += result[0].transcript;
    }
    heard = (finals + interim).trim();
    $('interim').textContent = heard;
    clearTimeout(silenceTimer);
    if (heard) silenceTimer = setTimeout(stopListening, SILENCE_MS);
  };

  rec.onerror = (event) => {
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      addSystem('Microphone access is blocked. Allow it in your browser, or type instead.', true);
      showTyping(true);
    } else if (event.error === 'no-speech') {
      nudgeHint();
    }
  };

  rec.onend = () => {
    clearTimeout(silenceTimer);
    rec = null;
    const text = heard.trim();
    heard = '';
    $('interim').textContent = '';
    setTalkUI();
    if (text && scene && !scene.ended) sendTurn(text);
  };

  try { rec.start(); } catch { rec = null; }
  setTalkUI();
}

function stopListening() {
  clearTimeout(silenceTimer);
  if (rec) { try { rec.stop(); } catch {} }
}

function abortListening() {
  heard = '';
  clearTimeout(silenceTimer);
  if (rec) { try { rec.abort(); } catch {} }
}

function setTalkUI() {
  const btn = $('talkBtn');
  const listening = !!rec;
  btn.classList.toggle('listening', listening);
  btn.classList.toggle('busy', !!scene?.busy && !listening);
  btn.disabled = !SpeechRecognition || !scene || scene.ended || (scene.busy && !listening);
  $('talkLabel').textContent = !SpeechRecognition ? 'Voice needs Chrome, Edge or Safari. Type instead.'
    : listening ? 'Listening… tap to send'
    : scene?.busy ? `${scene.name} is thinking…`
    : 'Tap to speak';
}

// ── Scene: briefing ───────────────────────────────────────────────────────────
function openBrief(scenario, customText = '') {
  const country = countryOf();
  const cat = categoryOf(scenario.category);
  scene = {
    scenario,
    custom: customText,
    history: [],
    goalsDone: [],
    hints: scenario.starter_hints || null,      // null = ask the server when first needed
    phrases: scenario.phrases || cat?.phrases || catalog.survival,
    name: scenario.character ? firstName(scenario.character) : 'Local',
    avatar: scenario.avatar || '🧑',
    isDaily: scenario.id === dailyScenario()?.id && progress.dailyDone !== dayString(),
    started: false, busy: false, ended: false, finishShown: false,
    hintsUsed: 0, xp: 0,
  };

  $('scene').style.setProperty('--h', cat ? cat.hue : 250);
  $('briefAvatar').textContent = scene.avatar;
  $('briefTitle').textContent = scenario.title;
  $('briefWho').textContent = scenario.character ? `You'll talk to ${scenario.character}` : 'The AI will pick who you talk to';
  $('briefIntro').textContent = scenario.intro || customText;

  const meta = $('briefMeta');
  meta.replaceChildren(el('span', 'tag', `${country.flag} ${country.name}`), el('span', 'tag', levelOf().name));
  if (scenario.difficulty) meta.append(el('span', 'tag', ['Easy', 'Medium', 'Hard'][scenario.difficulty - 1]));
  if (scene.isDaily) meta.append(el('span', 'tag', '☀️ 2× XP'));

  const goals = $('briefGoals');
  goals.replaceChildren(...scenario.goals.map(g => el('li', null, g)));
  $('briefGoalsWrap').hidden = !scenario.goals.length;

  $('brief').hidden = false;
  $('talkView').hidden = true;
  showView('scene');
  $('briefStart').focus({ preventScroll: true });
}

// ── Scene: conversation ───────────────────────────────────────────────────────
function beginScene() {
  if (!scene || scene.started) return;
  const { scenario } = scene;
  const country = countryOf();
  scene.started = true;

  $('whoAvatar').textContent = scene.avatar;
  $('whoName').textContent = scene.name;
  $('whoSub').textContent = `${scenario.title} · ${country.flag} ${country.name}`;
  $('chat').replaceChildren();
  $('interim').textContent = '';
  $('endBtn').hidden = false;
  $('talkView').classList.remove('ended');
  $('tracker').setAttribute('aria-expanded', 'false');
  $('brief').hidden = true;
  $('talkView').hidden = false;
  renderTracker();
  closeHints();
  showTyping(!SpeechRecognition);
  setTalkUI();

  $('chat').append(el('div', 'scene-note', scenario.intro || scene.custom));

  if (scenario.opening) {
    addThem(scenario.opening.es, scenario.opening.en);
    speak(scenario.opening.es, { onDone: afterTheySpeak, asCharacter: true });
  } else {
    requestTurn('');   // custom scene: the AI opens
  }
}

function leaveScene() {
  abortListening();
  stopSpeaking();
  scene = null;
  renderHome();
  showView('home');
}

function renderTracker() {
  const goals = scene.scenario.goals;
  $('tracker').hidden = !goals.length;
  if (!goals.length) return;
  const isGoalDone = i => scene.goalsDone.includes(i + 1);
  $('trackerSteps').replaceChildren(...goals.map((_, i) => el('i', isGoalDone(i) ? 'done' : '')));
  const nextIndex = goals.findIndex((_, i) => !isGoalDone(i));
  const next = $('trackerNext');
  next.replaceChildren();
  if (nextIndex === -1) next.append(el('b', null, 'Mission complete! '), 'Say goodbye, or tap Finish.');
  else next.append(el('b', null, 'Next: '), goals[nextIndex]);
  $('trackerList').replaceChildren(...goals.map((g, i) => el('li', isGoalDone(i) ? 'done' : '', `${isGoalDone(i) ? '✓' : '○'} ${g}`)));
}

function scrollChat() { const chat = $('chat'); chat.scrollTop = chat.scrollHeight; }

function addUser(text) {
  const msg = el('div', 'msg user');
  msg.append(el('div', 'bubble', text));
  $('chat').append(msg);
  scrollChat();
  return msg;
}

function addThem(text, translation) {
  const msg = el('div', 'msg them');
  const body = el('div');
  const bubble = el('div', 'bubble', text);
  const tools = el('div', 'msg-tools');
  const tool = (label, onClick) => {
    const btn = el('button', 'tool', label);
    btn.addEventListener('click', onClick);
    tools.append(btn);
  };
  tool('🔊 Replay', () => { abortListening(); speak(text, { asCharacter: true }); });
  tool('🐢 Slow', () => { abortListening(); speak(text, { slow: true, asCharacter: true }); });
  if (translation) {
    const tr = el('div', 'translation', translation);
    tr.hidden = true;
    bubble.append(tr);
    tool('🌐 English', () => { tr.hidden = !tr.hidden; scrollChat(); });
  }
  body.append(bubble, tools);
  msg.append(el('div', 'msg-avatar', scene.avatar), body);
  $('chat').append(msg);
  scrollChat();
}

function addSystem(text, isError = false) {
  $('chat').append(el('div', 'sys' + (isError ? ' error' : ''), text));
  scrollChat();
}

function sceneRequest() {
  return {
    scenario_id: scene.scenario.id,
    custom: scene.custom,
    country: prefs.country,
    level: prefs.level,
    history: scene.history,
  };
}

function sendTurn(text) {
  if (!scene?.started || scene.busy || scene.ended) return;
  closeHints();
  requestTurn(text, addUser(text));
}

async function requestTurn(text, userBubble) {
  const current = scene;
  current.busy = true;
  setTalkUI();
  const typing = el('div', 'typing');
  typing.append(el('i'), el('i'), el('i'));
  $('chat').append(typing);
  scrollChat();

  try {
    const data = await api('/api/chat', { ...sceneRequest(), text, goals_done: current.goalsDone });
    if (scene !== current) return;   // user left the scene meanwhile

    if (text) current.history.push({ role: 'user', content: text });
    current.history.push({ role: 'assistant', content: data.reply });
    current.hints = data.hints;

    const goals = current.scenario.goals;
    const fresh = data.goals_done.filter(g => !current.goalsDone.includes(g));
    current.goalsDone = data.goals_done;
    for (const g of fresh) {
      current.xp += XP.goal;
      addXp(XP.goal);
      toast(`✓ ${goals[g - 1]}  +${XP.goal} XP`, true);
    }
    if (fresh.length) play('goal');

    if (data.correction && userBubble) userBubble.append(el('div', 'coach', '✏️ ' + data.correction));
    typing.remove();
    addThem(data.reply, data.translation);
    renderTracker();

    const allDone = goals.length > 0 && current.goalsDone.length >= goals.length;
    if ((allDone || data.done) && !current.finishShown) showFinish(allDone);

    current.busy = false;
    setTalkUI();
    speak(data.reply, { onDone: afterTheySpeak, asCharacter: true });
  } catch (err) {
    if (scene !== current) return;
    typing.remove();
    userBubble?.remove();
    addSystem(`${err.message} ${text ? 'Your last message was not sent. Try again.' : ''}`, true);
    current.busy = false;
    setTalkUI();
  }
}

function afterTheySpeak() {
  if (scene?.started && prefs.handsFree && !scene.busy && !scene.ended && !scene.finishShown && $('hints').hidden) {
    startListening();
  }
}

function showFinish(allDone) {
  scene.finishShown = true;
  const box = el('div', 'finish');
  box.append(el('p', null, allDone ? '🎉 You did everything you came to do!' : 'The conversation has wrapped up.'));
  const btn = el('button', 'btn primary', 'See how you did');
  btn.addEventListener('click', endScene);
  box.append(btn);
  $('chat').append(box);
  scrollChat();
  if (allDone) { confetti(); play('finish'); }
}

// ── Scene: results & review ───────────────────────────────────────────────────
function scoreScene(current) {
  const { scenario } = current;
  const goals = scenario.goals.length;
  const allDone = goals > 0 && current.goalsDone.length >= goals;
  const userTurns = current.history.filter(t => t.role === 'user').length;
  const bonuses = [];

  if (allDone) {
    bonuses.push(['Scene complete', XP.finishPerDifficulty * (scenario.difficulty || 1)]);
    if (current.hintsUsed === 0) bonuses.push(['No hints', XP.noHints]);
    if (current.isDaily) { bonuses.push(['Scene of the day', XP.daily]); progress.dailyDone = dayString(); }
  } else if (!goals && userTurns >= 3) {
    bonuses.push(['Conversation', XP.custom]);
  }

  const stars = !goals ? 0 : allDone ? (current.hintsUsed <= 1 ? 3 : 2) : current.goalsDone.length ? 1 : 0;
  if (scenario.id !== 'custom') {
    const saved = progress.scenes[scenario.id] || { stars: 0, plays: 0 };
    progress.scenes[scenario.id] = { stars: Math.max(saved.stars, stars), plays: saved.plays + 1 };
  }
  const bonusXp = bonuses.reduce((sum, [, xp]) => sum + xp, 0);
  current.xp += bonusXp;
  saveProgress();
  addXp(bonusXp);
  return { stars, allDone, bonuses, goals };
}

async function endScene() {
  if (!scene?.started || scene.ended) return;
  const current = scene;
  abortListening();
  stopSpeaking();
  closeHints();

  if (!current.history.some(t => t.role === 'user')) { leaveScene(); return; }

  current.ended = true;
  $('endBtn').hidden = true;
  $('talkView').classList.add('ended');
  $('chat').querySelector('.finish')?.remove();
  setTalkUI();

  const score = scoreScene(current);
  renderResult(current, score);

  const loading = el('div', 'loading-note', 'Your coach is reviewing the conversation…');
  $('chat').append(loading);
  loading.scrollIntoView({ block: 'end', behavior: 'smooth' });

  let data = null, error = null;
  try { data = await api('/api/feedback', sceneRequest()); } catch (err) { error = err; }
  if (scene !== current) return;
  loading.remove();
  renderReview(current, data, error);
}

function renderResult(current, score) {
  const box = el('div', 'result');
  if (score.goals) {
    const stars = el('div', 'result-stars');
    for (let i = 1; i <= 3; i++) stars.append(el('span', i <= score.stars ? 'on' : '', '★'));
    box.append(stars);
  }
  const title = score.stars === 3 ? '¡Perfecto!' : score.allDone ? '¡Muy bien!' : score.stars ? '¡Buen intento!' : '¡Bien hecho!';
  box.append(el('h3', null, title));
  box.append(el('div', 'result-sub', score.goals
    ? `${current.goalsDone.length} of ${score.goals} goals with ${current.name}`
    : 'You practiced your own situation'));
  const pills = el('div', 'result-xp');
  pills.append(el('span', 'pill gold', `+${current.xp} XP`));
  score.bonuses.forEach(([label, xp]) => pills.append(el('span', 'pill', `${label} +${xp}`)));
  if (score.goals && score.stars === 2) pills.append(el('span', 'pill', 'Use at most one hint for ★★★'));
  box.append(pills);
  $('chat').append(box);
  if (score.allDone && !current.finishShown) { confetti(); play('finish'); }
}

function renderReview(current, data, error) {
  const box = el('div', 'review');
  if (error) {
    box.append(el('p', null, `Couldn't get feedback: ${error.message}`));
  } else {
    if (data.summary) box.append(el('h4', null, 'Coach'), el('p', null, data.summary));
    if (data.went_well.length) {
      box.append(el('h4', null, 'What went well'));
      const ul = el('ul');
      data.went_well.forEach(item => ul.append(el('li', null, '✓ ' + item)));
      box.append(ul);
    }
    if (data.improve.length) {
      box.append(el('h4', null, 'Say it better next time'));
      const ul = el('ul');
      for (const fix of data.improve) {
        const li = el('li', 'fix');
        if (fix.said) li.append(el('s', null, fix.said), ' → ');
        li.append(el('b', null, fix.better));
        if (fix.why) li.append(el('span', 'why', fix.why));
        ul.append(li);
      }
      box.append(ul);
    }
    if (data.phrases.length) {
      box.append(el('h4', null, 'Worth memorizing'));
      data.phrases.forEach(p => box.append(phraseRow(p)));
    }
  }

  const actions = el('div', 'review-actions');
  const { scenario, custom } = current;
  const next = nextScenario(scenario.id);
  if (next) {
    const go = el('button', 'btn primary', `Next: ${next.emoji} ${next.title}`);
    go.addEventListener('click', () => openBrief(next));
    actions.append(go);
  }
  const again = el('button', 'btn ghost', 'Try again');
  again.addEventListener('click', () => openBrief(scenario, custom));
  const home = el('button', 'btn ghost', 'All scenes');
  home.addEventListener('click', leaveScene);
  actions.append(again, home);
  box.append(actions);
  $('chat').append(box);
  box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ── Hints & phrasebook ────────────────────────────────────────────────────────
let hintTab = 'say';
const isSaved = phrase => progress.phrasebook.some(p => p.es === phrase.es);

function phraseRow(phrase, { onChange } = {}) {
  const row = el('div', 'phrase');
  const main = el('button', 'phrase-main');
  main.type = 'button';
  const text = el('div', 'phrase-text');
  text.append(el('div', 'phrase-es', phrase.es), el('div', 'phrase-en', phrase.en));
  main.append(text, el('span', 'phrase-play', '🔊'));
  main.addEventListener('click', () => { abortListening(); speak(phrase.es, { slow: prefs.level === 'beginner' }); });

  const save = el('button', 'phrase-save');
  save.type = 'button';
  const paint = () => {
    save.textContent = isSaved(phrase) ? '★' : '☆';
    save.classList.toggle('saved', isSaved(phrase));
    save.setAttribute('aria-label', isSaved(phrase) ? 'Remove from phrasebook' : 'Save to phrasebook');
  };
  save.addEventListener('click', () => {
    if (isSaved(phrase)) progress.phrasebook = progress.phrasebook.filter(p => p.es !== phrase.es);
    else progress.phrasebook.unshift({ es: phrase.es, en: phrase.en });
    saveProgress();
    $('phraseNum').textContent = progress.phrasebook.length;
    paint();
    onChange?.();
  });
  paint();
  row.append(main, save);
  return row;
}

function renderHints() {
  $('tabSay').classList.toggle('active', hintTab === 'say');
  $('tabPhrases').classList.toggle('active', hintTab === 'phrases');
  const list = $('hintList');
  list.replaceChildren();
  if (hintTab === 'phrases') { scene.phrases.forEach(p => list.append(phraseRow(p))); return; }
  if (scene.hints) { scene.hints.forEach(p => list.append(phraseRow(p))); return; }
  list.append(el('div', 'loading-note', 'Thinking of what you could say…'));
  loadHints();
}

async function loadHints() {
  const current = scene;
  if (current.hintsLoading) return;
  current.hintsLoading = true;
  const turn = current.history.length;
  let hints;
  try { hints = (await api('/api/hints', sceneRequest())).hints; } catch { hints = current.phrases.slice(0, 3); }
  current.hintsLoading = false;
  if (scene !== current) return;
  // If the conversation moved on while loading, the newer hints from that turn win.
  if (!current.hints && current.history.length === turn) current.hints = hints;
  if (!$('hints').hidden) renderHints();
}

function openHints() {
  if (!scene?.started || scene.ended) return;
  abortListening();
  hintTab = 'say';
  scene.hintsUsed++;
  renderHints();
  $('hints').hidden = false;
  $('hintBtn').classList.add('on');
  $('hintBtn').classList.remove('nudge');
}

function closeHints() {
  $('hints').hidden = true;
  $('hintBtn').classList.remove('on');
}

function nudgeHint() {
  const btn = $('hintBtn');
  btn.classList.remove('nudge');
  void btn.offsetWidth;   // restart the animation
  btn.classList.add('nudge');
}

function showTyping(show) {
  $('typeRow').hidden = !show;
  $('typeBtn').classList.toggle('on', show);
  if (show && SpeechRecognition) $('typeInput').focus();
}

function openPhrasebook() {
  const list = $('phrasebookList');
  const render = () => {
    list.replaceChildren();
    if (!progress.phrasebook.length) {
      list.append(el('div', 'empty', 'No saved phrases yet. Tap ☆ next to any hint or phrase to keep it here.'));
      return;
    }
    progress.phrasebook.forEach(p => list.append(phraseRow(p, { onChange: render })));
  };
  render();
  $('phrasebook').hidden = false;
}

// ── Events ────────────────────────────────────────────────────────────────────
$('countrySel').addEventListener('change', e => { prefs.country = e.target.value; store.set('country', prefs.country); });
$('levelSel').addEventListener('change', e => { prefs.level = e.target.value; store.set('level', prefs.level); renderSpotlight(); });
$('handsFree').addEventListener('change', e => { prefs.handsFree = e.target.checked; store.set('handsFree', prefs.handsFree); });
$('soundOn').addEventListener('change', e => { prefs.sound = e.target.checked; store.set('sound', prefs.sound); });
$('searchInput').addEventListener('input', e => { query = e.target.value; renderCatalog(); });
$('randomBtn').addEventListener('click', () => {
  const pool = catalog.scenarios.filter(s => s.difficulty <= maxDifficulty());
  openBrief(pool[Math.floor(Math.random() * pool.length)]);
});
$('customStart').addEventListener('click', () => {
  const text = $('customText').value.trim();
  if (!text) { $('customText').focus(); return; }
  openBrief({ id: 'custom', category: 'custom', emoji: '✨', avatar: '🧑', title: 'Your own situation', goals: [], intro: text }, text);
});

$('phrasebookBtn').addEventListener('click', openPhrasebook);
$('phrasebookClose').addEventListener('click', () => { $('phrasebook').hidden = true; });
$('phrasebook').addEventListener('click', e => { if (e.target === $('phrasebook')) $('phrasebook').hidden = true; });

$('briefBack').addEventListener('click', leaveScene);
$('briefStart').addEventListener('click', beginScene);
$('backBtn').addEventListener('click', leaveScene);
$('endBtn').addEventListener('click', endScene);
$('tracker').addEventListener('click', () => {
  const tracker = $('tracker');
  tracker.setAttribute('aria-expanded', tracker.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
});
$('talkBtn').addEventListener('click', () => { rec ? stopListening() : startListening(); });
$('hintBtn').addEventListener('click', () => { $('hints').hidden ? openHints() : closeHints(); });
$('hintsClose').addEventListener('click', closeHints);
$('tabSay').addEventListener('click', () => { hintTab = 'say'; renderHints(); });
$('tabPhrases').addEventListener('click', () => { hintTab = 'phrases'; renderHints(); });
$('typeBtn').addEventListener('click', () => showTyping($('typeRow').hidden));

$('typeRow').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('typeInput');
  const text = input.value.trim();
  if (!text || !scene?.started || scene.busy || scene.ended) return;
  input.value = '';
  abortListening();
  stopSpeaking();
  sendTurn(text);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { $('phrasebook').hidden = true; closeHints(); return; }
  if ($('talkView').hidden || $('scene').hidden || e.target.matches('input, textarea, select, button') || e.repeat) return;
  if (e.key === ' ') { e.preventDefault(); $('talkBtn').click(); }
  if (e.key === 'h' || e.key === 'H') $('hintBtn').click();
});

// ── Init ──────────────────────────────────────────────────────────────────────
async function init() {
  $('handsFree').checked = prefs.handsFree;
  $('soundOn').checked = prefs.sound;
  renderHeader();
  try {
    const data = await api('/api/scenarios');
    Object.assign(catalog, {
      categories: data.categories, scenarios: data.scenarios,
      countries: data.countries, levels: data.levels, survival: data.survival_phrases,
    });
    $('keyNotice').hidden = data.llm_configured;
  } catch {
    $('loadError').hidden = false;
    return;
  }
  $('searchInput').placeholder = `Search ${catalog.scenarios.length} situations…`;
  fillSelect($('countrySel'), catalog.countries, prefs.country, c => `${c.flag} ${c.name}`);
  fillSelect($('levelSel'), catalog.levels, prefs.level, l => l.name);
  renderHome();
}

init();
