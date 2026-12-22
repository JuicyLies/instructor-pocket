'use strict';
// Training games. Progress lives only in this phone's storage.

const LEVELS = [[0, 'First chair', '🎿'], [300, 'Nursery slope', '🌱'], [900, 'Side-slipper', '↔'], [2000, 'Falling leaf', '🍃'],
  [3500, 'Linked turns', '〰'], [5500, 'All mountain', '⛰'], [8000, 'Head instructor', '★']];
const DAY_GOAL = 80;
const TOPICS = { teach: 'Teaching', aid: 'First aid', safe: 'Safeguarding', german: 'German' };

const today = (offset = 0) => { const d = new Date(Date.now() + offset * 864e5); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

function progress() {
  const p = store.get('prog', {});
  p.xp ||= 0; p.days ||= {}; p.box ||= {}; p.best ||= {};
  return p;
}
const save = p => store.set('prog', p);

function streak(p) {
  let n = 0, i = p.days[today()] ? 0 : -1; // today not played yet does not break the run
  while (p.days[today(i)]) { n++; i--; }
  return n;
}
const level = xp => { let i = 0; while (LEVELS[i + 1] && xp >= LEVELS[i + 1][0]) i++; return { i, name: LEVELS[i][1], icon: LEVELS[i][2], from: LEVELS[i][0], to: LEVELS[i + 1]?.[0] }; };

// Every question, including German ones built from the phrase list.
function bank() {
  const qs = Q.map(([card, text, right, ...wrong]) => ({ id: text, topic: byId(card).s, card, text, right, wrong }));
  const ids = Object.keys(PHRASES);
  ids.forEach(id => {
    const others = shuffle(ids.filter(x => x !== id)).slice(0, 3);
    qs.push({ id: 'de:' + id, topic: 'german', text: `In German: "${PHRASES[id].en}"`, right: PHRASES[id].du, wrong: others.map(x => PHRASES[x].du), speak: PHRASES[id].du });
    qs.push({ id: 'ear:' + id, topic: 'german', text: 'What did you hear?', hear: PHRASES[id].du, right: PHRASES[id].en, wrong: others.map(x => PHRASES[x].en) });
  });
  return qs;
}

// Weak and unseen questions first. Box 0 = got it wrong, 4 = solid.
function pick(topic, n) {
  const p = progress(), now = Date.now();
  let pool = bank().filter(q => topic === 'mix' ? !q.id.startsWith('ear:') : topic === 'ear' ? q.id.startsWith('ear:') : q.topic === topic && !q.id.startsWith('ear:'));
  if (topic === 'mix') pool = [...pool.filter(q => q.topic !== 'german'), ...shuffle(pool.filter(q => q.topic === 'german')).slice(0, 12)];
  const rank = q => { const b = p.box[q.id]; if (!b) return 2 + Math.random(); return b[0] === 0 ? Math.random() : b[1] <= now ? 1 + Math.random() : 3 + b[0] + Math.random(); };
  return pool.map(q => [rank(q), q]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
}

function record(id, ok, combo) {
  const p = progress();
  const box = ok ? Math.min(4, (p.box[id]?.[0] ?? 0) + 1) : 0;
  p.box[id] = [box, Date.now() + [0, 1, 2, 4, 9][box] * 864e5];
  const xp = ok ? 10 + Math.min(combo, 5) * 2 : 2;
  p.xp += xp;
  p.days[today()] = (p.days[today()] || 0) + xp;
  save(p);
  return xp;
}

function mastery(topic) {
  const p = progress(), ids = bank().filter(q => q.topic === topic && !q.id.startsWith('ear:')).map(q => q.id);
  return Math.round(ids.reduce((s, id) => s + (p.box[id]?.[0] || 0), 0) / (ids.length * 4) * 100);
}

// ───────── screens ─────────
let game = null, clock = null;

function statusBar() {
  const p = progress(), l = level(p.xp), done = Math.min(100, Math.round((p.days[today()] || 0) / DAY_GOAL * 100)), s = streak(p);
  return `<a class="status" href="#train">
    <span class="flame"><b>${s}</b>day${s === 1 ? '' : 's'}</span>
    <span class="meter"><strong>${l.icon} ${l.name} · ${p.xp} XP</strong>
      <span class="bar"><i style="width:${done}%"></i></span>
      <small>${done >= 100 ? '✔ Daily goal done' : `Today ${p.days[today()] || 0} / ${DAY_GOAL} XP`}</small></span>
  </a>`;
}

function trainHome() {
  const p = progress(), l = level(p.xp);
  const week = [-6, -5, -4, -3, -2, -1, 0].map(i => { const d = new Date(Date.now() + i * 864e5); return `<li class="${p.days[today(i)] ? 'on' : ''}"><span>${'SMTWTFS'[d.getDay()]}</span><b>${p.days[today(i)] ? '✔' : '·'}</b></li>`; }).join('');
  return `<h1>Train</h1>${statusBar()}
    <ul class="week" aria-label="Last 7 days">${week}</ul>
    ${l.to ? `<p class="hint">${l.to - p.xp} XP to the next level.</p>` : ''}
    <button type="button" class="go" data-run="mix">▶ Quick run<small>10 questions, weakest first</small></button>
    <div class="modes">
      <button type="button" data-run="blitz">⏱ 60 second blitz<small>Best: ${p.best.blitz || 0}</small></button>
      <button type="button" data-run="ear">👂 German by ear<small>Hear it, pick it</small></button>
    </div>
    <h2>By topic</h2>
    <ul class="plain">${Object.entries(TOPICS).map(([k, t]) => { const m = mastery(k); return `<li><button type="button" class="topic" data-run="${k}"><span>${t}</span><em>${m}%</em><span class="bar"><i style="width:${m}%"></i></span></button></li>`; }).join('')}</ul>
    <h2>Tap it in order</h2>
    <ul class="plain">${ORDERS.map((o, i) => `<li><button type="button" class="topic" data-order="${i}"><span>${esc(o[1])}</span><em>${p.best['o' + i] ? '✔' : o[2].length + ' steps'}</em></button></li>`).join('')}</ul>`;
}

function startRun(mode) {
  const blitz = mode === 'blitz';
  game = { mode, list: pick(blitz ? 'mix' : mode, blitz ? 60 : 10), i: 0, right: 0, combo: 0, xp: 0, missed: [], end: blitz ? Date.now() + 60000 : 0 };
  clearInterval(clock);
  if (blitz) clock = setInterval(() => {
    const el = document.getElementById('time');
    if (!el || !game) return clearInterval(clock);
    const left = Math.ceil((game.end - Date.now()) / 1000);
    el.textContent = Math.max(0, left) + 's';
    if (left <= 0) finish();
  }, 250);
  question();
}

function question() {
  const q = game.list[game.i];
  if (!q || (game.end && Date.now() >= game.end)) return finish();
  game.options = shuffle([q.right, ...q.wrong]);
  game.answered = false;
  app.innerHTML = `<div class="hud"><button type="button" data-quit aria-label="Stop">✕</button>
      ${game.end ? `<strong id="time">${Math.ceil((game.end - Date.now()) / 1000)}s</strong>` : `<span class="bar"><i style="width:${game.i / game.list.length * 100}%"></i></span>`}
      <strong>${game.combo > 1 ? '🔥×' + game.combo : ''}</strong></div>
    <h1 class="qtext">${esc(q.text)}</h1>
    ${q.hear ? `<button type="button" class="wide" data-say="${esc(q.hear)}">🔊 Play again</button>` : ''}
    <div class="opts">${game.options.map((o, i) => `<button type="button" data-ans="${i}">${esc(o)}</button>`).join('')}</div>
    <div id="after"></div>`;
  scrollTo(0, 0);
  if (q.hear) say(q.hear);
}

function answer(i) {
  if (game.answered) return;
  game.answered = true;
  const q = game.list[game.i], ok = game.options[i] === q.right;
  game.combo = ok ? game.combo + 1 : 0;
  if (ok) game.right++; else game.missed.push(q);
  const gained = record(q.id, ok, game.combo);
  game.xp += gained;
  navigator.vibrate?.(ok ? 30 : [60, 60, 60]);
  app.querySelectorAll('[data-ans]').forEach((b, n) => {
    b.disabled = true;
    if (game.options[n] === q.right) { b.classList.add('right'); b.insertAdjacentText('afterbegin', '✔ '); }
    else if (n === i) { b.classList.add('wrong'); b.insertAdjacentText('afterbegin', '✖ '); }
  });
  if (q.speak) say(q.speak);
  // right answers in a blitz move on by themselves
  if (game.end && ok) { const g = game; setTimeout(() => { if (game === g) next(); }, 450); return; }
  document.getElementById('after').innerHTML = `<p class="verdict" role="status">${ok ? `✔ +${gained} XP` : `✖ It was: ${esc(q.right)}`}</p>
    ${!ok && q.card ? `<p><a href="#c/${q.card}">Read the card: ${esc(byId(q.card).title)}</a></p>` : ''}
    <button type="button" class="go" data-next>Next →</button>`;
  document.querySelector('[data-next]').scrollIntoView({ block: 'nearest' });
}

function next() { game.i++; question(); }

function finish() {
  clearInterval(clock);
  const g = game;
  if (!g) return;
  game = null;
  const p = progress(), answered = g.right + g.missed.length;
  const record_ = g.mode === 'blitz' && g.right > (p.best.blitz || 0);
  if (record_) { p.best.blitz = g.right; save(p); }
  app.innerHTML = `<h1>${g.mode === 'blitz' ? (record_ ? '★ New best!' : 'Time!') : g.right === answered ? '★ Clean run!' : 'Run done'}</h1>
    <p class="big">${g.right} / ${answered}</p>
    <p class="verdict">+${g.xp} XP</p>${statusBar()}
    <button type="button" class="go" data-run="${g.mode}">↻ Go again</button>
    ${g.missed.length ? `<h2>Worth another look</h2><ul class="rows">${g.missed.map(q => q.card ? `<li><a href="#c/${q.card}"><span>${esc(q.text)}</span><em>${esc(q.right)}</em></a></li>` : `<li class="miss">${esc(q.text)} <b>${esc(q.right)}</b></li>`).join('')}</ul>` : ''}
    <p><a href="#train">Back to Train</a></p>`;
  scrollTo(0, 0);
}

// ───────── tap in order ─────────
function startOrder(i) {
  const [card, title, steps] = ORDERS[i];
  game = { order: i, card, title, steps, pool: shuffle(steps), at: 0, slips: 0 };
  drawOrder();
}

function drawOrder(bad) {
  const g = game;
  app.innerHTML = `<div class="hud"><button type="button" data-quit aria-label="Stop">✕</button><span class="bar"><i style="width:${g.at / g.steps.length * 100}%"></i></span></div>
    <h1>${esc(g.title)}</h1><p class="hint">Tap the steps in order.</p>
    <ol>${g.steps.slice(0, g.at).map(s => `<li>✔ ${esc(s)}</li>`).join('')}</ol>
    <div class="opts">${g.pool.map((s, n) => `<button type="button" data-step="${n}" class="${bad === n ? 'wrong' : ''}">${bad === n ? '✖ ' : ''}${esc(s)}</button>`).join('')}</div>`;
}

function tapStep(n) {
  const g = game;
  if (g.pool[n] !== g.steps[g.at]) { g.slips++; navigator.vibrate?.([60, 60, 60]); return drawOrder(n); }
  g.pool.splice(n, 1);
  g.at++;
  navigator.vibrate?.(20);
  if (g.at < g.steps.length) return drawOrder();
  const p = progress(), xp = Math.max(5, g.steps.length * 4 - g.slips * 3);
  p.xp += xp;
  p.days[today()] = (p.days[today()] || 0) + xp;
  if (!g.slips) p.best['o' + g.order] = 1;
  save(p);
  game = null;
  app.innerHTML = `<h1>${g.slips ? 'Got there' : '★ Perfect order'}</h1><ol>${g.steps.map(s => `<li>✔ ${esc(s)}</li>`).join('')}</ol>
    <p class="verdict">+${xp} XP</p>${statusBar()}
    <button type="button" class="go" data-order="${(g.order + 1) % ORDERS.length}">Next drill →</button>
    <p><a href="#c/${g.card}">Read the card</a> · <a href="#train">Back to Train</a></p>`;
}

function quitTraining() { clearInterval(clock); game = null; }

function trainClick(b) {
  if (b.dataset.run) startRun(b.dataset.run);
  else if (b.dataset.order) startOrder(+b.dataset.order);
  else if (b.dataset.ans) answer(+b.dataset.ans);
  else if (b.dataset.step) tapStep(+b.dataset.step);
  else if ('next' in b.dataset) next();
  else if ('quit' in b.dataset) { quitTraining(); render(); }
  else return false;
  return true;
}
