// Reading and arranging entries. Pure functions, no DOM.
import { fromKey, addDays, streak, pad } from './dates.js';

export const MOODS = ['Stormy', 'Grey', 'Mixed', 'Fair', 'Bright'];
export const wordCount = (t) => (t.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) || []).length;
export const titleOf = (e) => e.text.trim().split('\n')[0].trim() || (e.photos.length ? 'Photos' : 'Nothing written');
export const bodyOf = (e) => e.text.trim().split('\n').slice(1).join(' ').replace(/\s+/g, ' ').trim();
export const newest = (list) => [...list].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at));
const fold = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export const tagsOf = (e) => e.tags || [];
/** "Swimming, #home  home" -> ['swimming', 'home'] */
export const readTags = (text) => [...new Set(text.split(/[,;\n]+/).map((t) => t.replace(/^[\s#]+/, '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 12);
/** Every tag in use, most used first. */
export function allTags(list) { const m = new Map(); for (const e of list) for (const t of tagsOf(e)) m.set(t, (m.get(t) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([tag, n]) => ({ tag, n })); }

/** The weeks of a month, Monday first, with nulls outside it. */
export function monthGrid(year, month) {
  const first = (new Date(year, month - 1, 1).getDay() + 6) % 7; const len = new Date(year, month, 0).getDate(); const cells = [...Array(first).fill(null), ...Array.from({ length: len }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null); return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
const mean = (l) => (l.length ? l.reduce((n, e) => n + e.mood, 0) / l.length : null);
/** Average mood by month, weekday and tag. Averages of fewer than `least` entries say too little, so they're left out of the last two. */
export function moodTrends(list, year, least = 3) {
  const mine = list.filter((e) => e.mood && e.day.startsWith(`${year}-`)); const group = (keys, of) => keys.map((key) => { const l = mine.filter((e) => of(e, key)); return { key, n: l.length, avg: mean(l) }; });
  return { count: mine.length, avg: mean(mine), months: group([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], (e, k) => Number(e.day.slice(5, 7)) === k).filter((x) => x.n), days: group([1, 2, 3, 4, 5, 6, 0], (e, k) => fromKey(e.day).getDay() === k).filter((x) => x.n >= least), tags: group(allTags(mine).map((t) => t.tag), (e, k) => tagsOf(e).includes(k)).filter((x) => x.n >= least).sort((a, b) => b.avg - a.avg) };
}

/** Every word must appear, in the text or the tags. Mood is 1 to 5, or null for any. */
export function search(list, q, mood = null, tag = null) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return newest(list).filter((e) => (!mood || e.mood === mood) && (!tag || tagsOf(e).includes(tag)) && words.every((w) => fold(`${e.text} ${tagsOf(e).join(' ')}`).includes(w)));
}
/** The part of an entry around the first match, cut into plain and matching pieces. */
export function snippet(text, q, size = 150) {
  const flat = text.replace(/\s+/g, ' ').trim();
  const words = q.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) return [{ t: flat.slice(0, size) }];
  const re = new RegExp(`(${words.join('|')})`, 'gi');
  const from = Math.max(0, flat.search(re) - 40);
  const at = from ? flat.indexOf(' ', from) + 1 : 0;
  const cut = (at ? '…' : '') + flat.slice(at, at + size);
  return cut.split(re).filter(Boolean).map((t) => ({ t, hit: words.some((w) => new RegExp(`^${w}$`, 'i').test(t)) }));
}
/** What you wrote on this date in other years or, failing that, one, three or six months ago. */
export function lookBack(list, today) {
  const years = newest(list).filter((e) => e.day.slice(5) === today.slice(5) && e.day < today);
  if (years.length) return years.map((e) => { const n = Number(today.slice(0, 4)) - Number(e.day.slice(0, 4)); return { e, ago: n === 1 ? 'A year ago today' : `${n} years ago today` }; });
  const [y, m, d] = today.split('-').map(Number);
  for (const [n, ago] of [[6, 'Six months ago'], [3, 'Three months ago'], [1, 'A month ago']]) {
    const t = new Date(y, m - 1 - n, 1);
    const e = newest(list).find((x) => x.day === `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(d)}`);
    if (e) return [{ e, ago }];
  }
  return [];
}
export function stats(list, today) {
  return { count: list.length, days: new Set(list.map((e) => e.day)).size, words: list.reduce((n, e) => n + wordCount(e.text), 0), run: streak([...new Set(list.map((e) => e.day))], today) };
}
/** A month as a constellation: every day has a fixed place in the sky, reading left to right. */
export function constellation(year, month) {
  const len = new Date(year, month, 0).getDate();
  const rnd = (n) => { const x = Math.sin((year % 97) * 12.9898 + month * 78.233 + n * 37.719) * 43758.5453; return x - Math.floor(x); };
  const waves = 0.7 + rnd(1) * 0.9; const phase = rnd(2) * 6.28; const tall = 34 + rnd(3) * 26;
  return Array.from({ length: len }, (_, i) => ({ day: `${year}-${pad(month)}-${pad(i + 1)}`, x: 18 + (264 * i) / (len - 1) + (rnd(i + 10) - 0.5) * 7, y: 90 + tall * Math.sin((i / len) * Math.PI * 2 * waves + phase) + (rnd(i + 60) - 0.5) * 38 }));
}
export function toMarkdown(e, photoNames = []) {
  const head = ['---', `date: ${e.day}`, ...(e.mood ? [`mood: ${MOODS[e.mood - 1].toLowerCase()}`] : []), ...(tagsOf(e).length ? [`tags: [${tagsOf(e).map((t) => JSON.stringify(t)).join(', ')}]`] : []), ...(e.prompt ? [`prompt: ${JSON.stringify(e.prompt)}`] : []), '---', ''];
  return `${head.join('\n')}\n${e.text.trim()}\n${photoNames.map((n) => `\n![](${n})\n`).join('')}`;
}

export const PROMPTS = ['What are you glad you did today?', 'What did you notice that nobody else did?', 'Who made today better?', 'What would you like to remember about this week?', 'What’s been taking up space in your head?', 'What did you eat that was worth writing down?', 'Describe the light today.', 'What did you put off, and why?', 'What made you laugh?', 'What would you tell yourself this morning?', 'What are you waiting for?', 'What did you learn that you didn’t expect to?', 'What felt easy today that used to be hard?', 'Where were you when you felt most like yourself?', 'What’s a small thing you could fix tomorrow?', 'What did you overhear?', 'Who have you been meaning to call?', 'What are you reading, watching or listening to?', 'What does home sound like right now?', 'What did you spend your best hour on?', 'What would make tomorrow a good day?', 'What did you change your mind about?', 'What’s worrying you, in one sentence?', 'What have you got enough of?', 'What did your body tell you today?', 'What was the weather like, inside and out?', 'What did you say no to?', 'Which conversation is still going in your head?', 'What’s something ordinary you’d miss?', 'What are you looking forward to?', 'What went better than you feared?'];
export const promptFor = (today, skip = 0) => PROMPTS[(Math.floor(fromKey(today).getTime() / 86400000 + 0.5) + skip * 7) % PROMPTS.length];

/* ---------- An example journal ---------- */
const LONG = [
  ['The river was out\nWalked the long way home because the path by the mill was under water. Two swans were swimming where the benches should be, looking pleased about it.\n\nI’ve been rushing everywhere lately. The flood made me stop for ten minutes and it was the best ten minutes of the day.', 4, 'What was the weather like, inside and out?'],
  ['Mum’s soup, nearly\nTried to make it from memory. She never measures anything, so neither did I. Too much pepper, not enough patience. Rang her while it simmered and she laughed for a full minute.', 5, 'What did you eat that was worth writing down?'],
  ['Couldn’t sleep\nThe presentation is on Thursday and I keep rehearsing the first line. It’s only twelve people. I know all of them. Writing it down makes it look smaller, which is the point.', 2, 'What’s worrying you, in one sentence?'],
  ['It went fine\nNobody noticed I skipped a slide. Priya asked a good question and I had a good answer. Bought myself a pastry the size of my head.', 5, 'What went better than you feared?'],
  ['First frost\nThe whole allotment had gone silver by seven. Pulled the last of the beetroot with numb hands. Someone had left a flask of tea on the shed step with a note that said help yourself.', 4, null],
  ['A slow sort of sad\nNothing happened, exactly. The house was too quiet and the rain didn’t stop. I tidied one drawer and called that enough.', 2, null],
  ['Learning to float\nThird swimming lesson. The trick is to stop trying, which is the hardest instruction anyone has ever given me. Managed eight seconds.', 4, 'What felt easy today that used to be hard?'],
  ['The argument\nI was right about the facts and wrong about everything else. Said sorry before dinner. He said it first, really, by making the tea.', 1, 'Which conversation is still going in your head?'],
  ['Platform six\nA man was teaching his daughter to whistle while we waited. By the time the train came she could do it, and so could I.', 5, 'What did you overhear?'],
  ['Halfway through the book\nI’ve started reading slower so it lasts. There’s a chapter that is just a woman describing a kitchen and I’ve read it three times.', 4, 'What are you reading, watching or listening to?'],
];
const BRIEF = [['Long day, short walk, early night.', 3], ['Rain on the skylight all evening. Didn’t mind.', 3], ['Sam came over. We talked until the candles went out.', 5], ['Headache. Cancelled everything and nobody died.', 2], ['Finally planted the garlic.', 4], ['Ran for the bus and caught it.', 4], ['Too many meetings. Not one of them needed me.', 2], ['Found the photo of the old flat. We were so young and so cold.', 3], ['Pancakes for dinner. No regrets.', 5], ['Saw a fox on the wall, and it saw me.', 5], ['Fixed the tap. It took four hours and one video.', 4], ['Missed Dad today, out of nowhere, in the cereal aisle.', 1], ['Quiet. Good quiet.', 4], ['Work ran late and I let it.', 2]];
const ABOUT = [[/swim|swan|river/i, 'water'], [/mum|dad|said sorry/i, 'family'], [/work|meeting|presentation|slide/i, 'work'], [/soup|pancake|pastry|dinner/i, 'food'], [/sam |priya|daughter/i, 'people'], [/frost|garlic|beetroot|fox|rain/i, 'outdoors'], [/flat|tap|drawer|house/i, 'home'], [/book|chapter/i, 'reading']];
export function example(today) {
  let k = 11; const rnd = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  const out = []; let l = 0; let b = 0;
  for (let n = 392; n >= 1; n -= 1 + Math.floor(rnd() * 4)) {
    const day = addDays(today, -n);
    const [text, mood, prompt = null] = rnd() < 0.3 ? LONG[l++ % LONG.length] : BRIEF[b++ % BRIEF.length];
    out.push({ id: `x${n}`, day, at: fromKey(day).getTime() + 79200000, text, mood, prompt, photos: [] });
  }
  const year = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
  if (today.slice(5) !== '02-29') { const day = year; const [text, mood, prompt] = LONG[4]; const i = out.findIndex((e) => e.day === day); const e = { id: 'xy', day, at: fromKey(day).getTime() + 79200000, text, mood, prompt, photos: [] }; if (i >= 0) out[i] = e; else out.push(e); }
  out.forEach((e) => { e.tags = ABOUT.filter(([re]) => re.test(e.text)).map(([, t]) => t).slice(0, 2); });
  return out;
}
