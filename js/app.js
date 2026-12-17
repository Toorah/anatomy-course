import { MODULES, LESSONS, lessonById } from './course.js';
import { renderDiagram } from './diagrams.js';
import { Viewer, LAYER_NAMES } from './viewer.js';

// ───────────── progress (localStorage) ─────────────
const KEY = 'anatomy.progress.v1';
const P = Object.assign({ seen: {}, quiz: {}, last: null }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(P));
const seenSet = id => new Set(P.seen[id] || []);
function markSeen(id, i) { const s = seenSet(id); s.add(i); P.seen[id] = [...s]; P.last = { id, i }; save(); }
const lessonPct = l => Math.round(100 * seenSet(l.id).size / l.steps.length);
const isDone = l => seenSet(l.id).size >= l.steps.length;
const totalPct = () => {
  const all = LESSONS.reduce((a, l) => a + l.steps.length, 0);
  const seen = LESSONS.reduce((a, l) => a + Math.min(seenSet(l.id).size, l.steps.length), 0);
  return Math.round(100 * seen / all);
};

// ───────────── dom helpers ─────────────
const $ = s => document.querySelector(s);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const strip = h => h.replace(/<[^>]+>/g, '');
const main = $('#main'), nav = $('#nav'), stage = $('#stage'), stageHome = $('#stage-home');

// ───────────── 3D viewer (one instance, moved between views) ─────────────
let viewer, noGL = false;
try { viewer = new Viewer($('#viewer')); }
catch (e) {
  // No WebGL (disabled, or very old device): lessons and diagrams still work.
  noGL = true;
  const nop = () => {};
  viewer = { mode: 'fade', load: async () => false, availableLayers: () => [], setLayers: nop, visibleLayers: () => [],
    setMode: nop, setFocus: nop, frame: nop, resetView: nop, resize: nop, find: () => [], loadAll: nop };
}
if (window.__dbg) window.viewer = viewer;
let modelOk = false;
const modelPromise = viewer.load().then(ok => { modelOk = ok; buildLayerChips(); route(); });

function buildLayerChips() {
  const box = $('#layers');
  if (!modelOk) {
    $('#nomodel').hidden = false; box.innerHTML = '';
    if (noGL) $('#nomodel').innerHTML = '3D view is not available in this browser (WebGL is off).<br><small>The lessons and diagrams still work.</small>';
    return;
  }
  $('#nomodel').hidden = true;
  box.innerHTML = viewer.availableLayers().map(k =>
    `<button class="chip" data-layer="${k}">${LAYER_NAMES[k] || k}</button>`).join('');
  box.onclick = e => {
    const b = e.target.closest('[data-layer]'); if (!b) return;
    const vis = new Set(viewer.visibleLayers());
    vis.has(b.dataset.layer) ? vis.delete(b.dataset.layer) : vis.add(b.dataset.layer);
    viewer.setLayers([...vis]); syncChips();
  };
}
function syncChips() {
  const vis = new Set(viewer.visibleLayers());
  document.querySelectorAll('#layers .chip').forEach(c => c.classList.toggle('on', vis.has(c.dataset.layer)));
  document.querySelectorAll('#modes .chip').forEach(c => c.classList.toggle('on', c.dataset.mode === viewer.mode));
}
$('#modes').onclick = e => { const b = e.target.closest('[data-mode]'); if (b) { viewer.setMode(b.dataset.mode); syncChips(); } };
$('#reset').onclick = () => viewer.resetView();
$('#toolsbtn').onclick = () => stage.classList.toggle('toolsopen');
viewer.onFocus = (n, asked) => {
  $('#focusinfo').textContent = n < 0 ? 'Loading model…' : asked ? (n ? `${n} part${n > 1 ? 's' : ''} highlighted` : 'Not in this model') : '';
  syncChips();
};
viewer.onPick = part => {
  const el = $('#picked');
  if (!part) { el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = `<b>${esc(part.name)}</b> <span class="muted">${LAYER_NAMES[part.layer] || part.layer}</span>
    <a href="#/search?q=${encodeURIComponent(searchKeyFor(part.name))}">find in lessons</a>`;
};
// "Right biceps brachii" -> "biceps brachii"
const searchKeyFor = n => n.toLowerCase().replace(/\b(left|right|of|the)\b/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ');

function placeStage(target) {
  if (stage.parentElement !== target) target.appendChild(stage);
  viewer.resize();
}
function applyStep3D(step) {
  if (!modelOk) return;
  const layers = step.show || viewer.visibleLayers();
  viewer.setLayers(layers.length ? layers : ['skeleton']);
  viewer.setFocus(step.focus || []);
  syncChips();
}

// ───────────── navigation sidebar ─────────────
function renderNav() {
  nav.innerHTML = `
    <a href="#/" class="navhome">Overview</a>
    <a href="#/explore" class="navhome">Explore 3D</a>
    <a href="#/index" class="navhome">Index</a>
    ${MODULES.map((m, mi) => `
      <div class="navmod"><div class="navmodt">${m.icon} ${mi}. ${esc(m.title)}</div>
      ${m.lessons.map(l => `<a href="#/lesson/${l.id}" class="navl ${isDone(l) ? 'done' : ''}" data-id="${l.id}">
        <span class="tick">${isDone(l) ? '✓' : lessonPct(l) ? '◐' : '○'}</span>${esc(l.title)}</a>`).join('')}
      </div>`).join('')}
    <a href="#/backup" class="navhome small">Progress backup</a>`;
  $('#pct').textContent = totalPct() + '%';
  $('#pctbar').style.width = totalPct() + '%';
}

// ───────────── views ─────────────
function viewHome() {
  placeStage(stageHome); // keeps it alive but hidden
  const next = P.last ? lessonById(P.last.id) : LESSONS[0];
  const firstUndone = LESSONS.find(l => !isDone(l)) || LESSONS[0];
  main.innerHTML = `<section class="home">
    <h1>Anatomy for practice</h1>
    <p class="lead">Short steps, one idea each. Bones first, then what moves them, what controls them, what keeps them alive, and finally how it applies to the Tanren Kata.</p>
    <div class="cta">
      ${P.last ? `<a class="btn primary" href="#/lesson/${next.id}/${P.last.i}">Continue: ${esc(next.title)}</a>` : ''}
      <a class="btn ${P.last ? '' : 'primary'}" href="#/lesson/${firstUndone.id}">${P.last ? 'Next unfinished' : 'Start'}: ${esc(firstUndone.title)}</a>
    </div>
    <div class="modgrid">${MODULES.map((m, mi) => {
      const done = m.lessons.filter(isDone).length;
      return `<a class="modcard" href="#/lesson/${m.lessons[0].id}">
        <div class="modicon">${m.icon}</div><div><h3>${mi}. ${esc(m.title)}</h3><p>${esc(m.why)}</p>
        <div class="bar"><i style="width:${100 * done / m.lessons.length}%"></i></div>
        <small>${done}/${m.lessons.length} lessons</small></div></a>`;
    }).join('')}</div></section>`;
}

function viewLesson(id, i = 0) {
  const l = lessonById(id); if (!l) return viewHome();
  i = Math.max(0, Math.min(l.steps.length - 1, i | 0));
  const s = l.steps[i];
  markSeen(id, i); renderNav();
  const li = LESSONS.indexOf(l), prevL = LESSONS[li - 1], nextL = LESSONS[li + 1];
  const prevHref = i > 0 ? `#/lesson/${id}/${i - 1}` : prevL ? `#/lesson/${prevL.id}/${prevL.steps.length - 1}` : null;
  const nextHref = i < l.steps.length - 1 ? `#/lesson/${id}/${i + 1}` : nextL ? `#/lesson/${nextL.id}` : '#/';
  const nextLabel = i < l.steps.length - 1 ? 'Next' : nextL ? `Next lesson: ${nextL.title}` : 'Finish';

  main.innerHTML = `<section class="lesson">
    <div class="stagewrap" id="stage-lesson"></div>
    <article class="card fadein">
      <div class="crumb">${l.module.icon} ${esc(l.module.title)} › ${esc(l.title)}</div>
      <div class="dots">${l.steps.map((_, k) => `<a href="#/lesson/${id}/${k}" class="dot ${k === i ? 'cur' : ''} ${seenSet(id).has(k) ? 'seen' : ''}" aria-label="Step ${k + 1}"></a>`).join('')}</div>
      <h2>${esc(s.t)}</h2>
      ${s.dia ? `<div class="diagram">${renderDiagram(s.dia)}</div>` : ''}
      ${s.b ? `<div class="body">${s.b}</div>` : ''}
      ${s.quiz ? quizHtml(id, i, s.quiz) : ''}
      ${s.prac ? `<aside class="prac"><b>In practice</b><div>${s.prac}</div></aside>` : ''}
      <div class="navbtns">
        ${prevHref ? `<a class="btn" href="${prevHref}">Back</a>` : '<span></span>'}
        <a class="btn primary" href="${nextHref}">${esc(nextLabel)}</a>
      </div>
    </article></section>`;
  placeStage($('#stage-lesson'));
  applyStep3D(s);
  bindQuiz(id, i, s.quiz);
}

function quizHtml(id, i, q) {
  const prev = P.quiz[`${id}/${i}`];
  return `<div class="quiz" data-answered="${prev != null}"><p class="q">${esc(q.q)}</p>
    ${q.a.map((a, k) => `<button class="opt ${prev != null ? (k === q.c ? 'right' : k === prev ? 'wrong' : '') : ''}" data-k="${k}">${esc(a)}</button>`).join('')}
    <p class="why" ${prev != null ? '' : 'hidden'}>${esc(q.why)}</p></div>`;
}
function bindQuiz(id, i, q) {
  if (!q) return;
  main.querySelector('.quiz').onclick = e => {
    const b = e.target.closest('.opt'); if (!b) return;
    const k = +b.dataset.k;
    P.quiz[`${id}/${i}`] = k; save();
    main.querySelectorAll('.opt').forEach((o, j) => o.className = 'opt ' + (j === q.c ? 'right' : j === k ? 'wrong' : ''));
    main.querySelector('.why').hidden = false;
  };
}

function viewExplore() {
  main.innerHTML = `<section class="explore">
    <div class="stagewrap big" id="stage-explore"></div>
    <div class="card"><h2>Explore</h2>
      <input id="partq" type="search" placeholder="Find a part, e.g. femur, sciatic, deltoid" autocomplete="off">
      <div id="partres" class="partres"></div></div></section>`;
  placeStage($('#stage-explore'));
  if (!modelOk) return;
  if (!viewer.visibleLayers().length) viewer.setLayers(['skeleton']);
  viewer.setFocus([], { frame: false });
  viewer.loadAll();
  syncChips();
  const q = $('#partq'), res = $('#partres');
  q.oninput = () => {
    const v = q.value.trim().toLowerCase();
    if (v.length < 2) { res.innerHTML = ''; viewer.setFocus([], { frame: false }); return; }
    const names = [...new Set(viewer.find(v).map(m => m.userData.part.name))].slice(0, 40);
    res.innerHTML = names.map(n => `<button class="chip" data-n="${esc(n)}">${esc(n)}</button>`).join('') || '<p class="muted">No match in the model.</p>';
    viewer.setFocus([v]);
  };
  res.onclick = e => { const b = e.target.closest('[data-n]'); if (b) viewer.setFocus([b.dataset.n.toLowerCase()]); };
}

// ───────────── search index ─────────────
const INDEX = LESSONS.flatMap(l => l.steps.map((s, i) => ({
  l, i, title: s.t, text: strip([s.t, s.b || '', s.kw || '', s.prac || '', s.quiz?.q || ''].join(' ')).toLowerCase(),
})));
function search(q) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return INDEX.map(e => {
    let score = 0;
    for (const t of terms) {
      if (!e.text.includes(t)) return null;
      score += (e.title.toLowerCase().includes(t) ? 5 : 0) + (e.l.title.toLowerCase().includes(t) ? 3 : 0) + e.text.split(t).length - 1;
    }
    return { ...e, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 40);
}
function viewIndex() {
  placeStage(stageHome);
  main.innerHTML = `<section class="searchv"><h2>Index</h2><p class="muted">Every key term, linked to the step that introduces it. Use the search box for anything else.</p><div class="topics">${topicIndex()}</div></section>`;
}
function viewSearch(q) {
  placeStage(stageHome);
  const r = search(q);
  const snip = e => {
    const t = e.text, k = t.indexOf(q.toLowerCase().split(/\s+/)[0]);
    return esc(t.slice(Math.max(0, k - 60), k + 100));
  };
  main.innerHTML = `<section class="searchv"><h2>Search: “${esc(q)}”</h2>
    ${r.length ? r.map(e => `<a class="hit" href="#/lesson/${e.l.id}/${e.i}"><b>${esc(e.title)}</b>
      <small>${e.l.module.icon} ${esc(e.l.module.title)} › ${esc(e.l.title)}</small><p>…${snip(e)}…</p></a>`).join('')
      : '<p class="muted">Nothing found. Try a bone, muscle or nerve name.</p>'}
    <p><a href="#/index">Browse the full index →</a></p></section>`;
}
// Index of key terms: every bolded term, linked to the step that introduces it.
function topicIndex() {
  const terms = new Map();
  for (const e of INDEX) {
    for (const m of (e.l.steps[e.i].b || '').matchAll(/<b>(.*?)<\/b>/g)) {
      const t = strip(m[1]).replace(/[:,.]$/, '').trim();
      const k = t.toLowerCase();
      if (t.length > 2 && t.length < 40 && !terms.has(k)) terms.set(k, { t, e });
    }
  }
  const sorted = [...terms.values()].sort((a, b) => a.t.localeCompare(b.t, undefined, { sensitivity: 'base' }));
  let out = '', letter = '';
  for (const { t, e } of sorted) {
    const L = t[0].toUpperCase();
    if (L !== letter) { letter = L; out += `<h4 class="letter">${esc(L)}</h4>`; }
    out += `<a class="chip" href="#/lesson/${e.l.id}/${e.i}" title="${esc(e.l.title)}">${esc(t)}</a>`;
  }
  return out;
}
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') location.hash = '#/search?q=' + encodeURIComponent(e.target.value); });

// ───────────── backup ─────────────
function viewBackup() {
  placeStage(stageHome);
  main.innerHTML = `<section class="card backup"><h2>Progress backup</h2>
    <p>Progress is stored on this device only. To move it to another device (Mac → PC → phone), copy this code and paste it there.</p>
    <textarea id="code" rows="5" readonly>${btoa(unescape(encodeURIComponent(JSON.stringify(P))))}</textarea>
    <button class="btn" id="copy">Copy</button>
    <h3>Restore</h3><textarea id="incode" rows="5" placeholder="Paste a code here"></textarea>
    <button class="btn primary" id="restore">Restore progress</button>
    <h3>Reset</h3><button class="btn" id="wipe">Clear all progress on this device</button>
    <p class="muted small">3D model: Z-Anatomy (z-anatomy.com), based on BodyParts3D © DBCLS, CC BY-SA 4.0, simplified for the web. three.js (MIT).</p></section>`;
  $('#copy').onclick = () => navigator.clipboard?.writeText($('#code').value);
  $('#restore').onclick = () => {
    try { const d = JSON.parse(decodeURIComponent(escape(atob($('#incode').value.trim())))); Object.assign(P, d); save(); renderNav(); alert('Restored.'); }
    catch { alert('That code could not be read.'); }
  };
  $('#wipe').onclick = () => { if (confirm('Clear all progress?')) { localStorage.removeItem(KEY); location.reload(); } };
}

// ───────────── router ─────────────
function route() {
  const h = location.hash.slice(1) || '/';
  document.body.classList.remove('navopen');
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'lesson') viewLesson(parts[1], +parts[2] || 0);
  else if (parts[0] === 'explore') viewExplore();
  else if (parts[0] === 'search') viewSearch(new URLSearchParams(qs).get('q') || '');
  else if (parts[0] === 'backup') viewBackup();
  else if (parts[0] === 'index') viewIndex();
  else viewHome();
  renderNav();
  main.scrollTop = 0; window.scrollTo(0, 0);
}
addEventListener('hashchange', route);
$('#menu').onclick = () => document.body.classList.toggle('navopen');
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) return;
  if (e.key === 'ArrowRight') main.querySelector('.navbtns .primary')?.click();
  if (e.key === 'ArrowLeft') main.querySelector('.navbtns .btn:not(.primary)')?.click();
});
route();

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
