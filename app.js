'use strict';
const app = document.getElementById('app');
const q = document.getElementById('q');
const show = document.getElementById('show');

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};
let who = store.get('who', 'adult');

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// "*" marks a sentence that has not been checked.
const line = s => esc(s).replace(/(^|\s)\*(?=\S)/g, '$1<span class="nc" title="Not checked">?</span> ');
const byId = id => CARDS.find(c => c.id === id);
const german = id => { const p = PHRASES[id]; return who === 'adult' && p.sie ? p.sie : p.du; };

const SECTIONS = {
  teach: { title: 'Teach', icon: '🏂', sub: 'Lesson stages, adults and kids' },
  aid: { title: 'First aid', icon: '✚', sub: 'Numbers and steps' },
  safe: { title: 'Safeguarding', icon: '🛡', sub: 'Children and reporting' },
  german: { title: 'German', icon: '💬', sub: 'Say it or show it' },
  train: { title: 'Train', icon: '🔥', sub: 'Games, streak, levels' },
  notes: { title: 'My notes', icon: '✎', sub: 'Saved on this phone' },
};

function toggle() {
  return `<div class="toggle" role="group" aria-label="Teaching">
    ${['adult', 'kid'].map(w => `<button type="button" data-who="${w}" aria-pressed="${who === w}">${w === 'adult' ? 'Adults' : 'Kids'}</button>`).join('')}
  </div>`;
}

function phrase(id) {
  const p = PHRASES[id], de = german(id);
  return `<li class="phrase">
    <div><b lang="de">${esc(de)}</b><span>${esc(p.en)}</span><i>${esc(p.say)}</i></div>
    <button type="button" data-say="${esc(de)}" aria-label="Play">🔊</button>
    <button type="button" data-show="${id}" aria-label="Show to client">⛶</button>
  </li>`;
}

const list = (tag, items, cls = '') => `<${tag} class="${cls}">${items.map(i => `<li>${line(i)}</li>`).join('')}</${tag}>`;

function card(c) {
  let h = `<article><h1>${esc(c.title)}</h1>`;
  if (c.big) h += `<p class="big">${esc(c.big)}</p>`;
  if (c.metronome) h += `<button type="button" class="wide" data-metro>▶ Start compression beat (110/min)</button><p id="count" aria-live="off"></p>`;
  if (c.check) h += `<ul class="check">${c.check.map(i => `<li><label><input type="checkbox"><span>${line(i)}</span></label></li>`).join('')}</ul>`;
  if (c.steps) h += list('ol', c.steps);
  if (c.adult) h += toggle() + `<div class="say">${list('ul', c[who])}</div>`;
  if (c.scale) h += `<ul class="scale">${c.scale.map(([k, t, name, signs]) => `<li class="t-${k}"><b>${t}</b><strong>${name}</strong>${signs ? `<span>${esc(signs)}</span>` : ''}</li>`).join('')}</ul>`;
  if (c.points) h += list('ul', c.points);
  if (c.faults) h += `<h2>Common faults</h2><dl>${c.faults.map(([f, fix]) => `<dt>✖ ${line(f)}</dt><dd>➜ ${line(fix)}</dd>`).join('')}</dl>`;
  if (c.de) h += `<h2>In German</h2>${c.adult || !c.de.some(k => PHRASES[k].sie) ? '' : toggle()}<ul class="plain">${c.de.map(phrase).join('')}</ul>`;
  h += `<p class="tags">${c.src.map(s => `<span class="tag ${s}">${SRC[s].mark} ${SRC[s].label}${s === 'manual' && c.page ? `, p. ${c.page}` : ''}</span>`).join('')}</p>`;
  if (c.links) h += `<ul class="links">${c.links.map(k => `<li><a href="${LINKS[k][1]}" target="_blank" rel="noopener">${esc(LINKS[k][0])}</a></li>`).join('')}</ul>`;
  // next / previous within the section
  const sib = CARDS.filter(x => x.s === c.s), i = sib.indexOf(c);
  h += `<nav class="pager">${sib[i - 1] ? `<a href="#c/${sib[i - 1].id}">← ${esc(sib[i - 1].title)}</a>` : '<span></span>'}${sib[i + 1] ? `<a href="#c/${sib[i + 1].id}">${esc(sib[i + 1].title)} →</a>` : '<span></span>'}</nav>`;
  return h + '</article>';
}

const row = c => `<li><a href="#c/${c.id}"><span>${esc(c.title)}</span>${c.big ? `<em>${esc(c.big)}</em>` : ''}</a></li>`;

function section(s) {
  const groups = {};
  CARDS.filter(c => c.s === s).forEach(c => (groups[c.group] ||= []).push(c));
  return `<h1>${SECTIONS[s].title}</h1>` + Object.entries(groups).map(([g, cs]) => `<h2>${esc(g)}</h2><ul class="rows">${cs.map(row).join('')}</ul>`).join('');
}

const views = {
  home: () => `${statusBar()}<button type="button" class="go" data-run="mix">▶ Play a run<small>10 questions, about 2 minutes</small></button><a class="go alt" href="#c/gamestart">🎲 Kids games<small>For the start, middle and end of a lesson</small></a>${focusBox()}<div class="tiles">${Object.entries(SECTIONS).map(([k, s]) => `<a href="#${k}"><b aria-hidden="true">${s.icon}</b><strong>${s.title}</strong><span>${s.sub}</span></a>`).join('')}</div>
    <h2>Most needed</h2><ul class="rows">${['before', 'theme', 'bindings', 'slide', 'cpr', 'head', 'burns'].map(id => row(byId(id))).join('')}</ul>
    <h2>Card of the day</h2><ul class="rows">${row(CARDS[Math.floor(Date.now() / 864e5) % CARDS.length])}</ul>
    <p class="hint">A <span class="nc">?</span> means that line has not been checked yet. This is a memory aid, not a replacement for your training or your school's rules.</p>`,
  teach: () => section('teach'),
  aid: () => section('aid'),
  safe: () => section('safe'),
  german: () => `<h1>German</h1>${toggle()}<p class="hint">Kids get "du". Adults get the polite "Sie" form where it differs. 🔊 plays it, ⛶ shows it big.</p>` +
    GERMAN_GROUPS.map(([g, ids]) => `<h2>${g}</h2><ul class="plain">${ids.map(phrase).join('')}</ul>`).join(''),
  sos: () => `<h1>⚠ Emergency</h1>
    <div class="calls">
      <a href="tel:144"><b>144</b>Ambulance</a>
      <a href="tel:140"><b>140</b>Mountain rescue</a>
      <a href="tel:112"><b>112</b>Any emergency</a>
      <a href="tel:133"><b>133</b>Police</a>
    </div>
    <h2>Say this on the call</h2>
    <ol><li>Where: resort, piste number, lift or marker post</li><li>What happened</li><li>How many are hurt, and their age</li><li>Breathing? Awake?</li><li>Your phone number. Hang up last.</li></ol>
    <ul class="plain">${['little', 'english', 'ambulance', 'rescue', 'injured', 'unconscious', 'breathing', 'onpiste'].map(phrase).join('')}</ul>
    <h2>Now</h2><ul class="rows">${['scene', 'cpr', 'cprchild', 'bleed', 'choke', 'head', 'spine', 'anaph'].map(id => row(byId(id))).join('')}</ul>
    <p class="tags"><span class="tag official">✔ Numbers: oesterreich.gv.at</span></p>`,
  train: () => trainHome(),
  notes: () => `<h1>My notes</h1><p class="hint">Saved only on this phone. Not uploaded anywhere.</p>
    <label class="field">My focus (shows on the home screen)<textarea data-note="focus" rows="3" placeholder="One or two things you are working on.">${esc(store.get('focus', ''))}</textarea></label>
    <label class="field">Contacts and meeting point<textarea data-note="contacts" rows="4" placeholder="School number, safeguarding lead, first aid kit, meeting point…">${esc(store.get('contacts', ''))}</textarea></label>
    <label class="field">What I learnt<textarea data-note="learnt" rows="12" placeholder="After each lesson: one thing that worked, one thing to fix.">${esc(store.get('learnt', ''))}</textarea></label>
    <p id="saved" role="status"></p>`,
};

function focusBox() {
  const f = store.get('focus', '').trim();
  return f ? `<a class="focus" href="#notes"><small>My focus</small>${esc(f)}</a>` : '';
}

// ───────── search ─────────
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
const words = s => norm(s).split(/[^a-z0-9]+/).filter(Boolean);

const INDEX = CARDS.map(c => ({
  c,
  title: words([c.title, c.big, c.kw].filter(Boolean).join(' ')),
  body: words([c.group, ...(c.points || []), ...(c.steps || []), ...(c.check || []), ...(c.adult || []), ...(c.kid || []), ...(c.faults || []).flat(),
    ...(c.de || []).flatMap(id => [PHRASES[id].en, PHRASES[id].du])].join(' ')),
}));

// true if a and b differ by at most one edit (or one swapped pair)
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  return s.slice(i) === l.slice(i + 1);
}

function hit(term, list, fuzzy) {
  return list.some(w => w === term || (term.length > 2 && w.startsWith(term)) || (fuzzy && term.length > 3 && w.length > 3 && near(term, w)));
}

function search(text) {
  const terms = words(text).filter(t => t.length > 1 || /\d/.test(t));
  if (!terms.length) return [];
  const run = (fuzzy, need = terms.length) => INDEX.map(e => {
    let score = 0, matched = 0;
    for (const t of terms) {
      const syn = SYNONYMS.find(g => g.includes(t) || g.includes(t.replace(/s$/, ''))) || [];
      const s = hit(t, e.title, fuzzy) ? 10 : hit(t, e.body, fuzzy) ? 4
        : syn.some(x => hit(x, e.title)) ? 3 : syn.some(x => hit(x, e.body)) ? 1 : 0;
      if (s) matched++;
      score += s;
    }
    return { c: e.c, score, matched };
  }).filter(r => r.matched >= need).sort((a, b) => b.matched - a.matched || b.score - a.score);
  const exact = run(false);
  let found = exact.length ? exact : run(true);
  if (!found.length && terms.length > 1) found = run(true, 1); // better a partial hit than nothing
  return found.map(r => r.c);
}

function phraseHits(text) {
  const t = norm(text.trim());
  if (t.length < 3) return [];
  return Object.keys(PHRASES).filter(id => [PHRASES[id].en, PHRASES[id].du, PHRASES[id].sie || ''].some(v => (' ' + words(v).join(' ')).includes(' ' + t))).slice(0, 6);
}

function results(text) {
  const cards = search(text), ph = phraseHits(text);
  const sos = /\b(1[1-5][0-9]|emergency|ambulance|rescue|police|sos|notruf)\b/i.test(text)
    ? '<ul class="rows"><li><a href="#sos"><span>⚠ Emergency numbers</span><em>144 · 140 · 112</em></a></li></ul>' : '';
  if (!sos && !cards.length && !ph.length) return `<p>Nothing for “${esc(text)}”. Try one word, like <b>burn</b> or <b>heel</b>.</p>`;
  return sos + (cards.length ? `<h2>Cards</h2><ul class="rows">${cards.slice(0, 12).map(row).join('')}</ul>` : '') +
    (ph.length ? `<h2>German</h2><ul class="plain">${ph.map(phrase).join('')}</ul>` : '');
}

// ───────── compression beat ─────────
let beat = null, audio = null;
function stopBeat() { clearInterval(beat); beat = null; document.body.classList.remove('pulse'); }
function startBeat(btn) {
  if (beat) { stopBeat(); btn.textContent = '▶ Start compression beat (110/min)'; return; }
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  audio.resume();
  let n = 0;
  const tick = () => {
    n = n % 30 + 1;
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = n === 30 ? 1320 : 880;
    g.gain.setValueAtTime(0.5, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.08);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + 0.09);
    const el = document.getElementById('count');
    if (el) el.textContent = n === 30 ? '30: 2 breaths' : n;
    document.body.classList.toggle('pulse');
  };
  tick();
  beat = setInterval(tick, 60000 / 110);
  btn.textContent = '■ Stop';
}

// ───────── speech ─────────
function say(text) {
  if (window.NativeTTS) return NativeTTS.speak(text, 0.85); // Android app: phone's own voice
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  u.rate = 0.85;
  const v = speechSynthesis.getVoices().find(v => v.lang.startsWith('de'));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

// ───────── routing ─────────
function render(keepScroll) {
  stopBeat();
  quitTraining();
  if (q.value.trim()) { app.innerHTML = results(q.value); return; }
  const h = location.hash.slice(1);
  const c = h.startsWith('c/') && byId(h.slice(2));
  const y = scrollY;
  app.innerHTML = c ? card(c) : (views[h] || views.home)();
  scrollTo(0, keepScroll ? y : 0);
}

// swipe left or right on a card to move through the lesson
let touch = null;
app.addEventListener('touchstart', e => { touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
app.addEventListener('touchend', e => {
  if (!touch || !location.hash.startsWith('#c/') || q.value) return;
  const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1];
  if (Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) / 2) return;
  const c = byId(location.hash.slice(3)), sib = CARDS.filter(x => x.s === c?.s), to = sib[sib.indexOf(c) + (dx < 0 ? 1 : -1)];
  if (c && to) location.hash = 'c/' + to.id;
}, { passive: true });

addEventListener('hashchange', () => { q.value = ''; show.hidden = true; render(); });
q.addEventListener('input', () => { render(); scrollTo(0, 0); });
// A link to the address we are already on does not fire hashchange (search results, "Back to Train").
app.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (a && a.getAttribute('href') === location.hash) { q.value = ''; render(); }
});
document.querySelector('.home').addEventListener('click', () => { q.value = ''; if (!location.hash || location.hash === '#') render(); });

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (trainClick(b)) return;
  if (b.dataset.who) { who = b.dataset.who; store.set('who', who); render(true); }
  else if (b.dataset.say) say(b.dataset.say);
  else if (b.dataset.show) {
    show.querySelector('p').textContent = german(b.dataset.show);
    show.querySelector('small').textContent = PHRASES[b.dataset.show].en;
    show.hidden = false;
  }
  else if ('metro' in b.dataset) startBeat(b);
  else if (b.closest('#show')) show.hidden = true;
});

app.addEventListener('input', e => {
  const k = e.target.dataset.note;
  if (!k) return;
  document.getElementById('saved').textContent = store.set(k, e.target.value) ? '✔ Saved' : '✖ Could not save. Copy your text somewhere safe.';
});

render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // When a new version takes over, reload once so it shows straight away (never mid-game).
  const updating = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating && !game) location.reload(); });
  navigator.serviceWorker.register('sw.js');
}
