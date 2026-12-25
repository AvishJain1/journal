import test from 'node:test';
import assert from 'node:assert/strict';
import { createVault, memoryDb, strength, toB64, fromB64 } from '../js/vault.js';
import { moon, moonName, moonPath } from '../js/moon.js';
import { wordCount, titleOf, bodyOf, search, snippet, lookBack, stats, constellation, toMarkdown, promptFor, example, PROMPTS, readTags, allTags, monthGrid, moodTrends } from '../js/journal.js';
import { makeZip } from '../js/zip.js';

const E = (id, day, text, x = {}) => ({ id, day, at: 0, text, mood: null, prompt: null, photos: [], ...x });
const dump = async (db) => { let s = ''; for (const k of await db.keys()) { const r = await db.get('v', k); s += k + JSON.stringify(Object.keys(r)) + Buffer.from(r.ct).toString('latin1'); } return s; };

test('what is stored cannot be read, and only the passphrase opens it', async () => {
  const db = memoryDb(); const v = createVault(db, 1000);
  await v.create('correct horse'); await v.save(E('1', '2026-01-01', 'SECRET swan')); await v.addPhoto('p', new Uint8Array([1, 2, 3]));
  assert.ok(!(await dump(db)).includes('SECRET')); assert.ok(!(await dump(db)).includes('2026-01-01'));
  v.lock(); assert.equal(v.entries.size, 0); assert.equal(v.open, false);
  await assert.rejects(v.save(E('2', '2026-01-01', 'x')), /locked/); await assert.rejects(v.photo('p'), /locked/);
  await assert.rejects(v.unlock('Correct horse'), /wrong-passphrase/); assert.equal(v.open, false);
  await v.unlock('correct horse'); assert.equal(v.entries.get('1').text, 'SECRET swan');
  await assert.rejects(v.create('other'), /exists/);
});
test('the same text never looks the same twice', async () => {
  const db = memoryDb(); const v = createVault(db, 1000); await v.create('passphrase');
  const e = E('1', '2026-01-01', 'hi'); await v.save(e); const a = toB64((await db.get('v', 'entry:1')).ct); await v.save(e); assert.notEqual(a, toB64((await db.get('v', 'entry:1')).ct));
});
test('tampered or swapped records are caught, and the rest still open', async () => {
  const db = memoryDb(); const v = createVault(db, 1000); await v.create('passphrase');
  for (const n of ['1', '2', '3']) await v.save(E(n, '2026-01-01', `entry ${n}`, { photos: ['ph'] })); await v.addPhoto('ph', new Uint8Array(9)); await v.addPhoto('stray', new Uint8Array(9));
  const one = await db.get('v', 'entry:1'); await db.put('v', 'entry:2', one); const three = await db.get('v', 'entry:3'); three.ct[4] ^= 1;
  v.lock(); await v.unlock('passphrase'); assert.deepEqual([[...v.entries.keys()], v.damaged], [['1'], 2]);
  assert.ok((await db.keys()).includes('photo:stray'), 'nothing is tidied away while entries are damaged');
});
test('photos nobody uses are tidied away at unlock', async () => {
  const db = memoryDb(); const v = createVault(db, 1000); await v.create('passphrase'); await v.addPhoto('a', new Uint8Array([7])); await v.addPhoto('b', new Uint8Array([8])); await v.save(E('1', '2026-01-01', 'x', { photos: ['a'] }));
  v.lock(); await v.unlock('passphrase'); assert.deepEqual([...(await v.photo('a'))], [7]); assert.equal(await v.photo('b'), null);
});
test('changing the passphrase', async () => {
  const v = createVault(memoryDb(), 1000); await v.create('old one!'); await v.save(E('1', '2026-01-01', 'kept'));
  await assert.rejects(v.changePass('nope', 'new one!'), /wrong/); await v.changePass('old one!', 'new one!'); v.lock();
  await assert.rejects(v.unlock('old one!'), /wrong/); await v.unlock('new one!'); assert.equal(v.entries.get('1').text, 'kept');
});
test('backups stay encrypted, and a wrong passphrase leaves the journal alone', async () => {
  const a = createVault(memoryDb(), 1000); await a.create('first pass'); await a.save(E('1', '2026-01-01', 'from a')); const file = JSON.parse(JSON.stringify(await a.backup())); assert.ok(!JSON.stringify(file).includes('from a'));
  const b = createVault(memoryDb(), 1000); await b.create('second pass'); await b.save(E('9', '2026-01-01', 'from b'));
  await assert.rejects(b.restore(file, 'second pass'), /wrong/); assert.equal(b.entries.get('9').text, 'from b');
  await assert.rejects(b.restore({ hi: 1 }, 'x'), /not-a-backup/);
  await b.restore(file, 'first pass'); assert.deepEqual([...b.entries.values()].map((e) => e.text), ['from a']);
});
test('base64 survives large data; strength rises with length', () => {
  const big = Uint8Array.from({ length: 100000 }, (_, i) => i % 256); assert.deepEqual(fromB64(toB64(big)), big);
  assert.ok(strength('aaaaaaaaaaaaaaaa') < 0.2 && strength('password') < strength('four wet swans at noon') && strength('four wet swans at noon') > 0.8);
});
test('the moon matches almanac dates', () => {
  // Dates in UTC. The 12 August 2026 new moon is a total solar eclipse.
  for (const d of ['2026-08-12T17:37Z', '2024-04-08T18:21Z', '2000-01-06T18:14Z']) { const m = moon(new Date(d)); assert.ok(m.lit < 0.003, `${d} ${m.lit}`); assert.equal(moonName(m), 'New moon'); }
  for (const d of ['2025-03-14T06:55Z', '2026-03-03T11:38Z']) { const m = moon(new Date(d)); assert.ok(m.lit > 0.997, `${d} ${m.lit}`); assert.equal(moonName(m), 'Full moon'); }
  assert.equal(moon(new Date('2026-08-16T12:00Z')).waxing, true); assert.equal(moon(new Date('2026-08-08T12:00Z')).waxing, false);
  assert.match(moonPath({ lit: 0.25, waxing: true }), /0 0 1 50 95A22\.50 45 0 0 0/); assert.notEqual(moonPath({ lit: 0.25, waxing: true }), moonPath({ lit: 0.25, waxing: true }, true));
});
test('titles, words, search and snippets', () => {
  const e = E('1', '2026-01-01', '\nThe café\nIt’s well-worn, 2 cups.\n'); assert.equal(titleOf(e), 'The café'); assert.equal(bodyOf(e), 'It’s well-worn, 2 cups.'); assert.equal(wordCount(e.text), 6); assert.equal(titleOf(E('', '', '', { photos: ['a'] })), 'Photos');
  const l = [e, E('2', '2026-02-01', 'Cups again', { mood: 5 })]; assert.deepEqual(search(l, 'cups').map((x) => x.id), ['2', '1']); assert.deepEqual(search(l, 'cafe CUPS').map((x) => x.id), ['1']); assert.deepEqual(search(l, '', 5).map((x) => x.id), ['2']);
  assert.deepEqual(snippet('a (b) c', '(b)'), [{ t: 'a ', hit: false }, { t: '(b)', hit: true }, { t: ' c', hit: false }]);
});
test('looking back prefers years, then months', () => {
  const l = [E('y2', '2024-05-10', ''), E('y1', '2025-05-10', ''), E('m', '2026-04-10', '')];
  assert.deepEqual(lookBack(l, '2026-05-10').map((x) => [x.e.id, x.ago]), [['y1', 'A year ago today'], ['y2', '2 years ago today']]); assert.deepEqual(lookBack(l, '2026-07-10').map((x) => x.ago), ['Three months ago']); assert.deepEqual(lookBack(l, '2026-07-31'), []);
});
test('constellations hold every day, in frame, always in the same place', () => {
  for (let m = 1; m <= 12; m++) { const c = constellation(2024, m); assert.equal(c.length, new Date(2024, m, 0).getDate()); assert.ok(c.every((p) => p.x > 5 && p.x < 295 && p.y > 4 && p.y < 176)); assert.deepEqual(c, constellation(2024, m)); }
});
test('export, prompts, example and stats', () => {
  assert.equal(toMarkdown(E('1', '2026-01-01', 'Hi', { mood: 5, prompt: 'A "b"?' }), ['photos/a.jpg']), '---\ndate: 2026-01-01\nmood: bright\nprompt: "A \\"b\\"?"\n---\n\nHi\n\n![](photos/a.jpg)\n');
  assert.ok(PROMPTS.includes(promptFor('2026-01-01'))); assert.notEqual(promptFor('2026-01-01'), promptFor('2026-01-01', 1)); assert.notEqual(promptFor('2026-01-01'), promptFor('2026-01-02'));
  const x = example('2026-06-20'); assert.equal(new Set(x.map((e) => e.id)).size, x.length); assert.ok(x.every((e) => e.day < '2026-06-20')); assert.ok(lookBack(x, '2026-06-20').length); assert.ok(stats(x, '2026-06-20').words > 1000);
  assert.deepEqual([...makeZip([{ name: 'a', bytes: new Uint8Array([9]) }]).slice(0, 2)], [80, 75]);
});

test('tags are tidied, counted, searched and exported', () => {
  assert.deepEqual(readTags(' #Home, home ,Long  Walks;; #'), ['home', 'long walks']); const l = [E('1', '2026-01-01', 'a', { tags: ['home', 'sea'] }), E('2', '2026-01-02', 'b', { tags: ['sea'] }), E('3', '2026-01-03', 'sea')]; assert.deepEqual(allTags(l), [{ tag: 'sea', n: 2 }, { tag: 'home', n: 1 }]);
  assert.deepEqual(search(l, '', null, 'sea').map((e) => e.id), ['2', '1']); assert.deepEqual(search(l, 'sea').map((e) => e.id), ['3', '2', '1']); assert.match(toMarkdown(l[0]), /tags: \["home", "sea"\]/); assert.ok(!toMarkdown(l[2]).includes('tags'));
});
test('the calendar starts on Monday and holds every day once', () => { const g = monthGrid(2026, 3); assert.equal(g[0].indexOf('2026-03-01'), 6); assert.equal(g.flat().filter(Boolean).length, 31); assert.ok(g.every((w) => w.length === 7)); assert.equal(monthGrid(2027, 2).length, 4); assert.equal(monthGrid(2028, 2).flat().filter(Boolean).length, 29); });
test('mood trends average by month, weekday and tag', () => {
  const l = [E('1', '2026-01-05', 'a', { mood: 5, tags: ['sea'] }), E('2', '2026-01-12', 'a', { mood: 4, tags: ['sea'] }), E('3', '2026-02-02', 'a', { mood: 3, tags: ['sea'] }), E('4', '2026-02-03', 'a', { mood: 1 }), E('5', '2026-02-04', 'a'), E('6', '2025-02-04', 'a', { mood: 1 })]; const t = moodTrends(l, 2026);
  assert.equal(t.count, 4); assert.equal(t.avg, 3.25); assert.deepEqual(t.months, [{ key: 1, n: 2, avg: 4.5 }, { key: 2, n: 2, avg: 2 }]); assert.deepEqual(t.days, [{ key: 1, n: 3, avg: 4 }]); assert.deepEqual(t.tags, [{ key: 'sea', n: 3, avg: 4 }]);
});
