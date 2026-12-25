import { $, $$, h, raw, render, icon, toast, sheet, menu, confirmSheet, download, pickFiles, applyTheme, segmented, isTyping, registerServiceWorker } from './ui.js';
import { openDb } from './idb.js';
import { todayKey, uid, fmtDate, fromKey, pad } from './dates.js';
import { createVault, memoryDb, strength } from './vault.js';
import { moon, moonName, moonSvg } from './moon.js';
import { MOODS, wordCount, titleOf, bodyOf, newest, search, snippet, lookBack, stats, constellation, tagsOf, readTags, allTags, monthGrid, moodTrends, toMarkdown, promptFor, example } from './journal.js';
import { makeZip } from './zip.js';
import { chart } from './charts.js';
import { setupTour, tourRow } from './tour.js';
import { TOUR } from './steps.js';

const real = createVault(openDb('nightjar', ['v']));
let vault = real; let demo = false;
const app = $('#app');
// Only harmless preferences live outside the vault.
const prefs = { theme: 'auto', lock: 5, south: false, ...JSON.parse(localStorage['nightjar.prefs'] || '{}') };
const setPref = (k, v) => { prefs[k] = v; try { localStorage['nightjar.prefs'] = JSON.stringify(prefs); } catch { /* preferences are a nicety */ } };
const go = (path) => { if (location.hash !== `#/${path}`) history.pushState(null, '', `#/${path}`); scrollTo(0, 0); return route(); };
const all = () => [...vault.entries.values()];
const noon = (day) => new Date(fromKey(day).getTime() + 75600000); // the moon that evening
const COLORS = ['#7F8AE6', '#A9ACEB', '#D8CDEB', '#F9CBA0', '#FFE58F'];

/* ---------- Pictures ---------- */
const GLYPH = ['<path d="M7 14a4 4 0 01.6-8A5.5 5.5 0 0118 7.5a3.3 3.3 0 010 6.5M13 11l-3 5h4l-3 5"/>', '<path d="M7 14a4 4 0 01.6-8A5.5 5.5 0 0118 7.5a3.3 3.3 0 010 6.5zM8 18l-1 2.5M12.5 18l-1 2.5M17 18l-1 2.5"/>', '<path d="M7 18a4 4 0 01.6-8A5.5 5.5 0 0118 11.5a3.3 3.3 0 010 6.5z"/>', '<path d="M8 19a3.5 3.5 0 01.5-7 4.7 4.7 0 019 1.3A2.9 2.9 0 0117.5 19zM5 11.5A4.5 4.5 0 0112.5 7M8.5 2.5v1.3M2 9l1.3.2M13.5 4l-.8 1"/>', '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'];
const wx = (m) => raw(`<svg class="wx" viewBox="0 0 24 24" aria-hidden="true">${GLYPH[m - 1]}</svg>`);
const LAND = '<svg class="land" viewBox="0 0 1200 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="#2C2A66" opacity=".75" d="M0 92c140-46 260-34 380-8s230 14 330-22 300-46 490 6v102H0z"/><path fill="#15163A" d="M0 128c170-34 330-24 480-4s250 18 380-4 230-26 340-8v58H0z"/><path fill="none" stroke="#15163A" stroke-width="7" stroke-linecap="round" d="M880 122c14-20 20-46 18-72M897 70c14-6 26-16 34-30M893 88c-14-4-26-14-34-28M899 50c-4-10-10-18-18-24"/><path fill="#15163A" d="M905 71c4-15 18-23 34-23 9 0 14-5 22-5 7 0 12 4 13 10l10 3-10 3c-4 12-17 19-34 19-11 0-19 1-35-7z"/></svg>';
const STARS = `<svg class="stars" viewBox="0 0 1200 500" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${Array.from({ length: 70 }, (_, i) => { const r = (n) => { const x = Math.sin(i * 91.7 + n * 47.3) * 9999; return x - Math.floor(x); }; return `<circle cx="${(r(1) * 1200).toFixed(0)}" cy="${(r(2) ** 1.5 * 300).toFixed(0)}" r="${(0.6 + r(3) * 1.3).toFixed(1)}" fill="#fff" opacity="${(0.25 + r(4) * 0.6).toFixed(2)}"/>`; }).join('')}</svg>`;
const hourSky = (n = new Date().getHours()) => (n >= 20 || n < 5 ? 'night' : n < 9 ? 'dawn' : n < 16 ? 'day' : 'dusk');
const theMoon = () => raw(moonSvg(moon(new Date()), prefs.south));

/* ---------- The lock ---------- */
async function lockScreen() {
  document.title = 'Nightjar';
  const has = await vault.exists();
  render(app, h`<div class="sky lock ${has ? hourSky() : 'dusk'}">${raw(STARS)}${raw(LAND)}${theMoon()}<h1>${has ? 'Nightjar is locked' : 'A journal with a real lock'}</h1>${has ? '' : h`<p>What you write is encrypted on this device before it’s stored. Only your passphrase opens it.</p>`}
    <form id="lf">${has ? h`<label class="field"><span>Passphrase</span><input type="password" name="p" autocomplete="current-password" required></label>` : h`<label class="field"><span>Choose a passphrase</span><input type="password" name="p" autocomplete="new-password" minlength="8" required placeholder="A few words you’ll remember"></label><div class="strength" aria-hidden="true"><i style="width:0"></i></div><label class="field"><span>Once more</span><input type="password" name="p2" autocomplete="new-password" required></label><label class="ck"><input type="checkbox" name="ok" required><span>I understand that if I forget it, nobody can get my journal back.</span></label>`}
    <div class="err" role="alert"></div><button class="btn">${has ? 'Unlock' : 'Start my journal'}</button></form>
    <div class="box" style="margin-top:4px">${has ? '' : h`<button class="btn quiet" data-do="demo">Look around first</button>`}<button class="btn quiet" data-do="${has ? 'forgot' : 'restore'}">${has ? 'I’ve forgotten it' : 'Restore a backup'}</button></div></div>`);
  const f = $('#lf');
  f.p.focus();
  f.p.addEventListener('input', () => { const i = $('.strength i'); if (i) i.style.width = `${strength(f.p.value) * 100}%`; $('.err').textContent = ''; });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = $('button', f); const say = (t) => { $('.err').textContent = t; };
    if (!has && f.p.value !== f.p2.value) { say('Those two don’t match.'); f.p2.select(); return; }
    b.disabled = true; b.textContent = has ? 'Unlocking…' : 'Making your lock…';
    try {
      if (has) await vault.unlock(f.p.value); else { await vault.create(f.p.value); navigator.storage?.persist?.(); }
      touched = Date.now(); await route();
      if (vault.damaged) toast(`${vault.damaged} ${vault.damaged === 1 ? 'entry' : 'entries'} couldn’t be read. A backup may still have them.`, { timeout: 9000 });
    } catch (err) { b.disabled = false; b.textContent = has ? 'Unlock' : 'Start my journal'; say(err.message === 'wrong-passphrase' ? 'That isn’t the passphrase. Try again.' : 'This browser wouldn’t open its storage. Private windows sometimes block it.'); f.p.select(); }
  });
}
async function lock() { await flush(); $$('dialog[open]').forEach((d) => d.close()); vault.lock(); freeUrls(); editing = null; if (demo) { demo = false; vault = real; } history.replaceState(null, '', '#/'); lockScreen(); }
let touched = Date.now();
const checkIdle = () => { if (vault.open && !demo && prefs.lock && Date.now() - touched > prefs.lock * 60000) lock(); };
['pointerdown', 'keydown', 'scroll'].forEach((n) => addEventListener(n, () => { checkIdle(); touched = Date.now(); }, { passive: true, capture: true }));
setInterval(checkIdle, 10000);

/* ---------- Pages ---------- */
function chrome(tab, body) {
  render(app, h`<div class="shell"><header class="top"><a class="brand" href="#/">Nightjar</a><nav class="tabs" aria-label="Pages">${[['', 'Today', 'moon'], ['entries', 'Entries', 'list'], ['calendar', 'Calendar', 'calendar'], ['year', 'Year', 'star']].map(([k, l, i]) => h`<a href="#/${k}" ${k === tab ? raw('aria-current="page"') : ''}>${icon(i)}${l}</a>`)}</nav><button class="btn primary" data-do="new">${icon('edit')}Write</button><button class="icon-btn" data-do="lock" aria-label="Lock" title="Lock (L)">${icon('lock')}</button><button class="icon-btn" data-do="settings" aria-label="Settings" title="Settings">${icon('gear')}</button></header>${demo ? h`<div class="demo"><p>You’re looking at an example. Nothing here is saved.</p><button class="btn small" data-do="lock">Start my own</button></div>` : ''}<main>${body}</main></div>`);
}
const row = (e, { q = '', ago } = {}) => h`<a class="ent" href="#/e/${e.id}"><span class="d"><b>${Number(e.day.slice(8))}</b>${fmtDate(e.day, { month: 'short' })}</span><span><span class="t">${titleOf(e)}</span><p>${q ? snippet(e.text, q).map((x) => (x.hit ? h`<mark>${x.t}</mark>` : x.t)) : bodyOf(e)}</p>${ago || tagsOf(e).length ? h`<small class="muted">${[ago, tagsOf(e).map((t) => `#${t}`).join(' ')].filter(Boolean).join('. ')}</small>` : ''}</span><span class="side">${e.photos.length ? icon('image') : ''}${raw(moonSvg(moon(noon(e.day)), prefs.south, 'tiny'))}${e.mood ? h`<span title="${MOODS[e.mood - 1]}">${wx(e.mood)}</span><span class="vh">${MOODS[e.mood - 1]}</span>` : ''}</span></a>`;
let skip = 0;
function home() {
  const today = todayKey(); const hr = new Date().getHours(); const list = all(); const m = moon(new Date()); const st = stats(list, today);
  const back = lookBack(list, today); const seen = new Set(back.map((b) => b.e.id));
  chrome('', h`<section class="sky ${hourSky()}">${raw(STARS)}${raw(LAND)}${theMoon()}<h1>${hr < 5 ? 'Still up?' : hr < 12 ? 'Good morning.' : hr < 18 ? 'Good afternoon.' : 'Good evening.'}</h1><p class="q">${promptFor(today, skip)}</p><div class="row wrap"><button class="btn" data-do="answer">Write about it</button><button class="btn quiet" data-do="skip">Another question</button></div><span class="cap">${moonName(m)}, ${Math.round(m.lit * 100)}% lit</span></section>
    ${back.length ? h`<h2>Looking back</h2>${back.map((b) => row(b.e, { ago: b.ago }))}` : ''}
    ${list.length ? h`<h2>Lately</h2>${st.run > 1 ? h`<p class="muted">${st.run} days in a row.</p>` : ''}${newest(list).filter((e) => !seen.has(e.id)).slice(0, 6).map((e) => row(e))}` : h`<h2>Nothing here yet</h2><p class="muted">Write one line about today. It counts.</p>`}`);
}
let q = ''; let mood = null; let tag = null; let shown = 60;
const moodRow = (now) => h`<div class="moods" role="group" aria-label="How was the day?">${MOODS.map((l, i) => h`<button type="button" data-mood="${i + 1}" aria-pressed="${now === i + 1}" title="${l}" aria-label="${l}">${wx(i + 1)}<span>${l}</span></button>`)}</div>`;
function entries() {
  chrome('entries', h`<div class="tools"><input type="search" id="q" value="${q}" placeholder="Search everything you’ve written" aria-label="Search entries">${moodRow(mood)}</div><div class="tagrow" id="tags"></div><div id="list"></div>`);
  drawList();
}
function drawList() {
  const tags = allTags(all()); if (tag && !tags.some((t) => t.tag === tag)) tag = null;
  render($('#tags'), tags.slice(0, 14).map((t) => h`<button data-tag="${t.tag}" aria-pressed="${t.tag === tag}">#${t.tag} <small>${t.n}</small></button>`));
  const list = search(all(), q, mood, tag); let m = '';
  render($('#list'), list.length ? h`${q || mood || tag ? h`<p class="muted" style="margin-top:16px">${list.length} ${list.length === 1 ? 'entry' : 'entries'}</p>` : ''}${list.slice(0, shown).map((e) => { const k = e.day.slice(0, 7); const head = k !== m; m = k; return h`${head ? h`<h2>${fmtDate(e.day, { month: 'long', year: 'numeric' })}</h2>` : ''}${row(e, { q })}`; })}${list.length > shown ? h`<p style="margin-top:18px"><button class="btn" data-do="more">Show more</button></p>` : ''}` : h`<p class="muted" style="margin-top:24px">${vault.entries.size ? 'Nothing matches.' : 'Nothing written yet.'}</p>`);
}
const nowMonth = () => todayKey().slice(0, 7);
let calMonth = nowMonth();
function calendar() {
  const [y, m] = calMonth.split('-').map(Number); const today = todayKey(); const by = new Map(); newest(all()).forEach((e) => { if (e.day.startsWith(calMonth)) by.set(e.day, [...(by.get(e.day) || []), e]); });
  const names = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i)); const n = [...by.values()].flat().length;
  chrome('calendar', h`<div class="yr"><button class="icon-btn" data-cal="-1" aria-label="Previous month">${icon('left')}</button><h1>${fmtDate(`${calMonth}-01`, { month: 'long', year: 'numeric' })}</h1><button class="icon-btn" data-cal="1" aria-label="Next month" ${calMonth >= nowMonth() ? 'disabled' : ''}>${icon('right')}</button></div><p class="muted" style="margin-left:14px">${n ? `${n} ${n === 1 ? 'entry' : 'entries'}. ` : ''}Press an empty day to write about it.</p>
    <div class="cal" role="grid" aria-label="${fmtDate(`${calMonth}-01`, { month: 'long', year: 'numeric' })}"><div role="row">${names.map((d) => h`<span role="columnheader" class="wd">${d.toLocaleDateString(undefined, { weekday: 'short' })}</span>`)}</div>${monthGrid(y, m).map((w) => h`<div role="row">${w.map((day) => { if (!day) return h`<span role="gridcell"></span>`; const l = by.get(day); const e = l?.[0]; const num = Number(day.slice(8));
      return h`<span role="gridcell">${e ? h`<a class="day has ${day === today ? 'today' : ''}" href="#/e/${e.id}" aria-label="${fmtDate(day)}: ${titleOf(e)}${e.mood ? `, ${MOODS[e.mood - 1]}` : ''}"><b>${num}</b>${e.mood ? wx(e.mood) : ''}<span class="tt">${titleOf(e)}${l.length > 1 ? `, and ${l.length - 1} more` : ''}</span></a>` : day <= today ? h`<button class="day ${day === today ? 'today' : ''}" data-day="${day}" aria-label="Write about ${fmtDate(day)}"><b>${num}</b></button>` : h`<span class="day later"><b>${num}</b></span>`}</span>`; })}</div>`)}</div>`);
}
/** Mood by month, weekday and tag, under the year's stars. */
function moodPart(t) {
  if (t.count < 5) return h`<h2>Mood</h2><p class="muted">Pick a mood on a few more entries and patterns will show here.</p>`;
  const bars = (rows, name) => h`<div class="mb">${rows.map((r) => h`<span>${name(r.key)}</span><i><u style="width:${((r.avg - 1) / 4) * 100}%"></u></i><span class="muted">${MOODS[Math.round(r.avg) - 1]}, ${r.n} ${r.n === 1 ? 'entry' : 'entries'}</span>`)}</div>`;
  return h`<h2>Mood</h2><p class="muted">${MOODS[Math.round(t.avg) - 1]} on average, over ${t.count} entries.</p>${t.months.length > 1 ? h`<figure class="chart" id="mt"></figure>` : ''}<div class="mcols">${t.days.length > 1 ? h`<section><h3>By day of the week</h3>${bars(t.days, (k) => new Date(2024, 0, 7 + k).toLocaleDateString(undefined, { weekday: 'long' }))}</section>` : ''}${t.tags.length ? h`<section><h3>By tag</h3>${bars(t.tags.slice(0, 8), (k) => `#${k}`)}</section>` : ''}</div>`;
}
let year = Number(todayKey().slice(0, 4));
function yearPage() {
  const by = new Map(); newest(all()).reverse().forEach((e) => by.set(e.day, e)); const mine = all().filter((e) => e.day.startsWith(`${year}-`)); const st = stats(mine, todayKey()); const trend = moodTrends(mine, year); const now = Number(todayKey().slice(0, 4));
  chrome('year', h`<div class="yr"><button class="icon-btn" data-year="-1" aria-label="Previous year">${icon('left')}</button><h1>${year}</h1><button class="icon-btn" data-year="1" aria-label="Next year" ${year >= now ? 'disabled' : ''}>${icon('right')}</button></div><p class="muted" style="margin-left:14px">${mine.length ? `${st.count} ${st.count === 1 ? 'entry' : 'entries'} on ${st.days} ${st.days === 1 ? 'day' : 'days'}, ${st.words.toLocaleString()} words. Each star is a day you wrote. Longer entries shine brighter.` : 'No stars this year.'}</p>
    <div class="field-sky">${Array.from({ length: 12 }, (_, i) => { const pts = constellation(year, i + 1); const lit = pts.filter((p) => by.has(p.day)); return h`<section><h3>${fromKey(pts[0].day).toLocaleDateString(undefined, { month: 'long' })}</h3><svg viewBox="0 0 300 180" role="group" aria-label="${lit.length} days written"><path class="path" d="${lit.map((p, k) => `${k ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')}"/>${pts.filter((p) => !by.has(p.day)).map((p) => h`<circle class="dust" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="1.1"/>`)}${lit.map((p) => { const e = by.get(p.day); const r = 2.8 + Math.min(4.4, Math.sqrt(wordCount(e.text)) * 0.55); return h`<a href="#/e/${e.id}" aria-label="${fmtDate(e.day)}: ${titleOf(e)}"><title>${fmtDate(e.day)}: ${titleOf(e)}</title><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(r * 2).toFixed(1)}" fill="${COLORS[(e.mood || 3) - 1]}" opacity=".18"/><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r.toFixed(1)}" fill="${COLORS[(e.mood || 3) - 1]}"/><circle class="hit" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="10"/></a>`; })}</svg></section>`; })}</div>
    <div class="legend">${MOODS.map((l, i) => h`<span><i style="--c:${COLORS[i]}"></i>${l}</span>`)}</div>${mine.length ? moodPart(trend) : ''}`);
  if ($('#mt')) chart($('#mt'), { type: 'line', rows: trend.months.map((x) => ({ at: (x.key - 1) / 11, label: new Date(year, x.key - 1, 1).toLocaleDateString(undefined, { month: 'short' }), value: Number(x.avg.toFixed(2)), tip: `${new Date(year, x.key - 1, 1).toLocaleDateString(undefined, { month: 'long' })}: ${MOODS[Math.round(x.avg) - 1]}, from ${x.n} ${x.n === 1 ? 'entry' : 'entries'}` })), label: `Average mood by month, ${year}`, whole: true, min: 1, max: 5, fmt: (v) => MOODS[Math.round(v) - 1] || '' });
}

/* ---------- Writing ---------- */
let editing = null; let timer = null; let saving = Promise.resolve();
const status = (t) => { const el = $('.status'); if (el) el.textContent = t; };
const blank = (e) => !e.text.trim() && !e.photos.length;
/** Save what's on screen. An entry with nothing in it isn't kept. */
function flush() {
  clearTimeout(timer); timer = null;
  const e = editing;
  if (!e?.dirty || !vault.open) return saving;
  e.dirty = false;
  const { dirty, ...copy } = e; const box = vault;
  saving = saving.then(async () => {
    try { if (blank(copy)) { if (box.entries.has(copy.id)) await box.remove(copy.id); } else await box.save(copy); if (editing === e && !e.dirty) status(blank(copy) ? '' : 'Saved'); }
    catch { e.dirty = true; status('Not saved'); toast('Couldn’t save. The device may be out of space.', { timeout: 8000 }); }
  });
  return saving;
}
function change() { editing.dirty = true; status('Saving…'); clearTimeout(timer); timer = setTimeout(flush, 600); }
const urls = new Map();
const freeUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); };
async function photoUrl(id) { if (!urls.has(id)) { const b = await vault.photo(id); if (!b) return ''; urls.set(id, URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }))); } return urls.get(id); }
function write(e) {
  editing = e;
  render(app, h`<div class="write"><header class="top"><button class="icon-btn" data-do="back" aria-label="Back">${icon('left')}</button><span class="status" role="status"></span><button class="icon-btn" data-do="photo" aria-label="Add photos" title="Add photos">${icon('image')}</button><button class="icon-btn" data-do="entrymenu" aria-label="More">${icon('more')}</button></header>
    <h1>${fmtDate(e.day, { weekday: 'long', day: 'numeric', month: 'long', ...(e.day.slice(0, 4) === todayKey().slice(0, 4) ? {} : { year: 'numeric' }) })}</h1><div class="meta">${raw(moonSvg(moon(noon(e.day)), prefs.south, 'tiny'))}<span>${moonName(moon(noon(e.day)))}</span><span id="wc"></span></div>${moodRow(e.mood)}${e.prompt ? h`<p class="q"><span class="grow">${e.prompt}</span><button class="icon-btn" data-do="noprompt" aria-label="Remove the question">${icon('close')}</button></p>` : ''}
    <textarea id="t" aria-label="Your entry" placeholder="${e.prompt ? '' : 'What happened?'}" spellcheck="true"></textarea><div class="tagbox"></div><div class="pics"></div></div>`);
  const ta = $('#t'); ta.value = e.text;
  const fit = () => { const y = scrollY; ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight}px`; scrollTo(0, y); const n = wordCount(ta.value); $('#wc').textContent = n ? `${n} ${n === 1 ? 'word' : 'words'}` : ''; };
  fit(); document.fonts?.ready.then(() => { if (ta.isConnected) fit(); });
  ta.addEventListener('input', () => { e.text = ta.value; fit(); change(); });
  if (!e.text) ta.focus();
  drawPics(); drawTags();
}
function drawTags(focus) {
  const e = editing; const have = tagsOf(e); const more = allTags(all()).map((t) => t.tag).filter((t) => !have.includes(t));
  render($('.tagbox'), h`${have.map((t) => h`<button type="button" data-untag="${t}" aria-label="Remove tag ${t}">#${t}${icon('close')}</button>`)}<input id="tg" list="tgl" placeholder="${have.length ? 'Another tag' : 'Add tags'}" aria-label="Add a tag" autocomplete="off" autocapitalize="off" maxlength="60"><datalist id="tgl">${more.map((t) => h`<option value="${t}"></option>`)}</datalist>`);
  const i = $('#tg'); if (focus) i.focus();
  // Adding on blur as well means a half-finished tag isn't lost when you press Back.
  const add = (again) => { const t = readTags([...tagsOf(e), i.value].join(',')); i.value = ''; if (t.length === tagsOf(e).length) return; e.tags = t; change(); if (editing === e) drawTags(again); };
  i.addEventListener('keydown', (x) => { if (x.key === 'Enter' || x.key === ',') { x.preventDefault(); add(true); } if (x.key === 'Backspace' && !i.value && tagsOf(e).length) { e.tags = tagsOf(e).slice(0, -1); change(); drawTags(true); } });
  i.addEventListener('change', () => { if (i.value.trim()) add(false); });
}
async function drawPics() { const e = editing; const list = await Promise.all(e.photos.map(async (id) => [id, await photoUrl(id)])); if (editing === e && $('.pics')) render($('.pics'), list.map(([id, u]) => h`<button data-pic="${id}" aria-label="Open photo"><img src="${u}" alt=""></button>`)); }
/** Redraw as a JPEG no larger than 1800 pixels. That also drops the location and camera details in the file. */
async function shrink(file) {
  const img = await createImageBitmap(file); const k = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); img.close();
  return new Uint8Array(await (await (await fetch(c.toDataURL('image/jpeg', 0.85))).blob()).arrayBuffer());
}
async function addPhotos(files) {
  const e = editing; let bad = 0; if (!e) return;
  for (const f of files) { try { const id = uid(); await vault.addPhoto(id, await shrink(f)); e.photos.push(id); } catch { bad += 1; } }
  if (editing === e) { change(); drawPics(); }
  if (bad) toast(`${bad} ${bad === 1 ? 'file' : 'files'} couldn’t be added`);
}
const start = (prompt = null, day = todayKey()) => { fresh = { id: uid(), day, at: Date.now(), text: '', mood: null, tags: [], prompt, photos: [] }; go(`e/${fresh.id}`); };
let fresh = null;

/* ---------- Settings ---------- */
function settings() {
  const sh = sheet({ title: 'Settings', body: h`<div class="settings">${tourRow}<div class="setting"><b>Theme</b>${segmented('theme', prefs.theme, [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']])}</div><div class="setting"><b>Lock after</b>${segmented('lock', prefs.lock, [[1, '1 min'], [5, '5 min'], [15, '15 min'], [0, 'Never']])}</div><div class="setting"><b>Moon as seen from</b>${segmented('south', prefs.south, [[false, 'North'], [true, 'South']])}</div>
    ${demo ? '' : h`<div class="setting"><div><b>Backup</b><p>One file with everything in it, still encrypted. Your passphrase opens it.</p></div><div class="row"><button class="btn small" data-x="backup">Back up</button><button class="btn small" data-x="restore">Restore</button></div></div><div class="setting"><b>Passphrase</b><button class="btn small" data-x="pass">Change</button></div>`}
    <div class="setting"><div><b>Export to read elsewhere</b><p>A zip of Markdown files and photos. Anyone who has the file can read it.</p></div><button class="btn small" data-x="zip">Export</button></div>${demo ? '' : h`<div class="setting"><div><b>Delete everything</b><p>Every entry and photo on this device.</p></div><button class="btn small" data-x="wipe">Delete</button></div>`}</div>`, onClose: () => { if (vault.open && !editing) route(); } });
  sh.el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-seg]'); const x = e.target.closest('[data-x]')?.dataset.x;
    if (b) { const k = b.dataset.seg; const v = b.dataset.value; setPref(k, k === 'lock' ? Number(v) : k === 'south' ? v === 'true' : v); $$(`[data-seg=${k}]`, sh.el).forEach((y) => y.setAttribute('aria-pressed', y === b)); applyTheme(prefs.theme); }
    if (x === 'backup') { await flush(); download(`nightjar-backup-${todayKey()}.json`, JSON.stringify(await vault.backup())); }
    if (x === 'restore') { sh.close(); restore(); }
    if (x === 'zip') exportZip();
    if (x === 'pass') { sh.close(); changePass(); }
    if (x === 'wipe') { sh.close(); wipe(); }
  });
}
async function wipe() { if (await confirmSheet({ title: 'Delete the whole journal?', text: 'Every entry and photo on this device goes, and it can’t be undone. Backups you’ve saved elsewhere aren’t touched.', action: 'Delete everything', danger: true })) { editing = null; await real.destroy(); lockScreen(); toast('Journal deleted'); } }
async function exportZip() {
  const files = []; const used = {};
  for (const e of newest(all()).reverse()) { const n = used[e.day] = (used[e.day] || 0) + 1; const name = `${e.day}${n > 1 ? `-${n}` : ''}`; const pics = []; for (const [i, id] of e.photos.entries()) { const bytes = await vault.photo(id); if (bytes) { pics.push(`photos/${name}-${i + 1}.jpg`); files.push({ name: pics.at(-1), bytes, date: e.at }); } } files.push({ name: `${name}.md`, text: toMarkdown(e, pics), date: e.at }); }
  download(`nightjar-${todayKey()}.zip`, makeZip(files), 'application/zip');
}
function passForm({ title, fields, action, run }) {
  const sh = sheet({ title, body: h`<form id="xf">${fields.map(([n, l, a]) => h`<label class="field"><span>${l}</span><input type="password" name="${n}" autocomplete="${a}" required ${n === 'n1' ? raw('minlength="8"') : ''}></label>`)}<p id="xe" role="alert" style="color:var(--danger);min-height:1.4em"></p></form>`, foot: h`<button class="btn primary" form="xf">${action}</button>` });
  const f = $('#xf', sh.el); $('input', f).focus();
  f.addEventListener('submit', async (e) => { e.preventDefault(); const b = $('.sheet-foot .btn', sh.el); b.disabled = true; try { await run(f); sh.close(); } catch (err) { $('#xe', f).textContent = { 'wrong-passphrase': 'That isn’t the passphrase.', mismatch: 'The new ones don’t match.', 'not-a-backup': 'That isn’t a Nightjar backup.' }[err.message] || 'Something in that file couldn’t be read.'; } b.disabled = false; });
}
const changePass = () => passForm({ title: 'Change passphrase', action: 'Change', fields: [['old', 'Passphrase now', 'current-password'], ['n1', 'New passphrase', 'new-password'], ['n2', 'New one again', 'new-password']], run: async (f) => { if (f.n1.value !== f.n2.value) throw new Error('mismatch'); await vault.changePass(f.old.value, f.n1.value); toast('Passphrase changed. Older backups still open with the old one.', { timeout: 7000 }); } });
async function restore() {
  const [file] = await pickFiles('.json,application/json'); if (!file) return;
  let data; try { data = JSON.parse(await file.text()); if (data.app !== 'nightjar') throw new Error(); } catch { toast('That isn’t a Nightjar backup'); return; }
  if (await real.exists() && !await confirmSheet({ title: 'Replace this journal?', text: 'The backup takes the place of everything here. Back this one up first if you want to keep it.', action: 'Replace', danger: true })) return;
  passForm({ title: 'Open the backup', action: 'Restore', fields: [['p', 'Passphrase for this backup', 'current-password']], run: async (f) => { await flush(); await real.restore(data, f.p.value); vault = real; demo = false; editing = null; freeUrls(); touched = Date.now(); go(''); toast(`${real.entries.size} ${real.entries.size === 1 ? "entry" : "entries"} restored`); } });
}

/* ---------- Events ---------- */
const act = {
  new: () => start(), answer: () => start(promptFor(todayKey(), skip)), skip: () => { skip += 1; $('.sky .q').textContent = promptFor(todayKey(), skip); }, more: () => { shown += 60; drawList(); }, settings, lock, restore,
  back: () => (history.length > 1 && cameFrom ? history.back() : go('')),
  photo: async () => addPhotos(await pickFiles('image/*', { multiple: true })),
  noprompt: () => { editing.prompt = null; $('.write .q').remove(); change(); },
  forgot: async () => { if (await confirmSheet({ title: 'There’s no way back in', text: 'The passphrase is the only key, and Nightjar never stores it. If you have a backup with a passphrase you remember, start again and restore it. Starting again deletes the locked journal on this device.', action: 'Delete and start again', danger: true })) { await real.destroy(); lockScreen(); } },
  demo: async () => { vault = createVault(memoryDb(), 1000); demo = true; await vault.create('example'); for (const e of example(todayKey())) await vault.save(e); go(''); },
  entrymenu: (t) => menu(t, [{ label: 'Change the date', icon: 'calendar', run: () => { const e = editing; const sh = sheet({ title: 'Change the date', body: h`<form id="df"><input type="date" name="d" required value="${e.day}" max="${todayKey()}" aria-label="Date"></form>`, foot: h`<button class="btn primary" form="df">Save</button>` }); $('#df', sh.el).addEventListener('submit', (x) => { x.preventDefault(); e.day = x.target.d.value; sh.close(); write(e); change(); }); } }, { label: 'Delete entry', icon: 'trash', danger: true, run: async () => { const { dirty, ...e } = editing; editing = null; clearTimeout(timer); await saving; await vault.remove(e.id); await go('entries'); if (!blank(e)) toast('Entry deleted', { action: 'Undo', onAction: async () => { if (!vault.open) return; await vault.save(e); route(); } }); } }]),
};
let cameFrom = false;
app.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#/"]');
  if (link) cameFrom = true;
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.do) { if (['new', 'answer'].includes(d.do)) cameFrom = true; act[d.do](t); }
  if (d.tag) { tag = tag === d.tag ? null : d.tag; shown = 60; drawList(); $(`[data-tag="${CSS.escape(d.tag)}"]`)?.focus(); }
  if (d.untag) { editing.tags = tagsOf(editing).filter((x) => x !== d.untag); change(); drawTags(true); }
  if (d.cal) { const [y, m] = calMonth.split('-').map(Number); const k = new Date(y, m - 1 + Number(d.cal), 1); calMonth = `${k.getFullYear()}-${pad(k.getMonth() + 1)}`; calendar(); $(`[data-cal="${d.cal}"]`)?.focus(); }
  if (d.day) { cameFrom = true; start(null, d.day); }
  if (d.year) { year += Number(d.year); yearPage(); $(`[data-year="${d.year}"]`)?.focus(); }
  if (d.mood) { const n = Number(d.mood); if (editing) { editing.mood = editing.mood === n ? null : n; change(); } else { mood = mood === n ? null : n; shown = 60; drawList(); } const now = editing ? editing.mood : mood; $$('[data-mood]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.mood) === now)); }
  if (d.pic) { const id = d.pic; const sh = sheet({ title: 'Photo', className: 'wide big', body: h`<img src="${urls.get(id)}" alt="">`, foot: h`<button class="btn quiet push" data-rm>Remove</button><button class="btn" data-close>Close</button>` }); $('[data-rm]', sh.el).addEventListener('click', () => { const at = editing.photos.indexOf(id); editing.photos.splice(at, 1); sh.close(); change(); drawPics(); const en = editing; toast('Photo removed', { action: 'Undo', onAction: () => { if (editing !== en) return; en.photos.splice(at, 0, id); change(); drawPics(); } }); }); }
});
app.addEventListener('input', (e) => { if (e.target.id === 'q') { q = e.target.value; shown = 60; drawList(); } });
app.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith('image/')); if (editing && f.length) { e.preventDefault(); addPhotos(f); } });
document.addEventListener('keydown', (e) => {
  if (!vault.open || $('dialog[open]')) return;
  if (e.key === 'Escape' && editing) { act.back(); return; }
  if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'n') { e.preventDefault(); cameFrom = true; start(); }
  if (e.key === 'l') lock();
  if (e.key === '/') { e.preventDefault(); go('entries'); $('#q').focus(); }
});
async function route() {
  applyTheme(prefs.theme);
  if (!vault.open) { await lockScreen(); return; }
  await flush();
  const [, view, id] = location.hash.split('/');
  if (view !== 'e') { editing = null; freeUrls(); }
  if (view === 'new') { history.replaceState(null, '', '#/'); start(); return; }
  if (view === 'e') { const e = vault.entries.get(id); if (e) { if (editing?.id !== id) freeUrls(); write(structuredClone(e)); return; } if (fresh?.id === id) { write(fresh); return; } editing = null; history.replaceState(null, '', '#/'); }
  ({ entries, calendar, year: yearPage }[view] || home)();
}
addEventListener('popstate', () => { $$('dialog[open]').forEach((d) => d.close()); scrollTo(0, 0); route(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else checkIdle(); });
addEventListener('pagehide', flush);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(prefs.theme));
route();
setupTour(TOUR);
registerServiceWorker();
