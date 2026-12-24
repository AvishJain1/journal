// The lock. Everything written goes through here, and nothing leaves this file unencrypted for storage.
//
//   passphrase --PBKDF2-SHA-256, 600,000 rounds--> wrapping key --AES-GCM--> data key --AES-GCM--> each record
//
// The data key is random, so changing the passphrase only re-wraps that one key. Each record gets a fresh
// random IV, and its own name is authenticated with it, so records can't be swapped around unnoticed.
const subtle = globalThis.crypto.subtle;
const random = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const utf8 = new TextEncoder();
const STORE = 'v';
export const ROUNDS = 600000;

const wrappingKey = async (pass, salt, rounds) => subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, await subtle.importKey('raw', utf8.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
async function seal(key, name, bytes) { const iv = random(12); return { iv, ct: new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8.encode(name) }, key, bytes)) }; }
const unseal = async (key, name, box) => new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: box.iv, additionalData: utf8.encode(name) }, key, box.ct));
const dataKey = (raw) => subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

export const toB64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
export const fromB64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

/** The same interface as the IndexedDB wrapper, held in memory. Used for the example journal and tests. */
export function memoryDb() {
  const m = new Map();
  return { get: async (_, k) => m.get(k), keys: async () => [...m.keys()], put: async (_, k, v) => { m.set(k, v); }, del: async (_, k) => { m.delete(k); }, clear: async () => m.clear(), replaceAll: async (_, list) => { m.clear(); list.forEach(([k, v]) => m.set(k, v)); } };
}

export function createVault(db, rounds = ROUNDS) {
  let key = null;
  const entries = new Map();
  const wrap = async (raw, pass) => { const salt = random(16); return { v: 1, salt, rounds, ...(await seal(await wrappingKey(pass, salt, rounds), 'key', raw)) }; };
  /** Throws 'wrong-passphrase' unless the passphrase opens the data key. */
  const rawKey = async (meta, pass) => { try { return await unseal(await wrappingKey(pass, meta.salt, meta.rounds), 'key', meta); } catch { throw new Error('wrong-passphrase'); } };
  const need = () => { if (!key) throw new Error('locked'); return key; };

  const v = {
    entries,
    damaged: 0,
    get open() { return !!key; },
    exists: async () => !!(await db.get(STORE, 'meta')),
    async create(pass) {
      if (await v.exists()) throw new Error('exists');
      const raw = random(32);
      await db.put(STORE, 'meta', await wrap(raw, pass));
      key = await dataKey(raw); raw.fill(0);
    },
    async unlock(pass) {
      const raw = await rawKey(await db.get(STORE, 'meta'), pass);
      const k = await dataKey(raw); raw.fill(0);
      entries.clear(); v.damaged = 0;
      const names = await db.keys(STORE);
      await Promise.all(names.filter((n) => n.startsWith('entry:')).map(async (n) => {
        try { const e = JSON.parse(new TextDecoder().decode(await unseal(k, n, await db.get(STORE, n)))); entries.set(e.id, e); } catch { v.damaged += 1; }
      }));
      key = k;
      // Photos of deleted entries are kept until now so that a delete can be undone.
      if (!v.damaged) { const used = new Set([...entries.values()].flatMap((e) => e.photos).map((id) => `photo:${id}`)); await Promise.all(names.filter((n) => n.startsWith('photo:') && !used.has(n)).map((n) => db.del(STORE, n))); }
    },
    lock() { key = null; entries.clear(); },
    async changePass(old, next) { const raw = await rawKey(await db.get(STORE, 'meta'), old); await db.put(STORE, 'meta', await wrap(raw, next)); raw.fill(0); },
    async save(e) { const name = `entry:${e.id}`; const copy = structuredClone(e); const box = await seal(need(), name, utf8.encode(JSON.stringify(copy))); await db.put(STORE, name, box); if (key) entries.set(e.id, copy); },
    async remove(id) { need(); await db.del(STORE, `entry:${id}`); entries.delete(id); },
    async addPhoto(id, bytes) { await db.put(STORE, `photo:${id}`, await seal(need(), `photo:${id}`, bytes)); },
    async photo(id) { const box = await db.get(STORE, `photo:${id}`); return box ? unseal(need(), `photo:${id}`, box) : null; },
    /** A backup is the stored records as they are, still encrypted. */
    async backup() {
      const records = {};
      for (const n of await db.keys(STORE)) { const r = await db.get(STORE, n); records[n] = { ...r, iv: toB64(r.iv), ct: toB64(r.ct), ...(r.salt ? { salt: toB64(r.salt) } : {}) }; }
      return { app: 'nightjar', v: 1, records };
    },
    /** Checks the passphrase opens the backup before anything here is replaced. */
    async restore(file, pass) {
      if (file?.app !== 'nightjar' || !file.records?.meta) throw new Error('not-a-backup');
      const list = Object.entries(file.records).map(([n, r]) => [n, { ...r, iv: fromB64(r.iv), ct: fromB64(r.ct), ...(r.salt ? { salt: fromB64(r.salt) } : {}) }]);
      await rawKey(list.find(([n]) => n === 'meta')[1], pass);
      v.lock();
      await db.replaceAll(STORE, list);
      await v.unlock(pass);
    },
    async destroy() { v.lock(); await db.clear(STORE); },
  };
  return v;
}

/** A rough guess at how hard a passphrase is to guess, 0 to 1. Length counts for most of it. */
export function strength(p) {
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  const variety = new Set(p).size;
  return Math.min(1, (Math.min(p.length, variety * 1.6) / 20) * (0.8 + kinds * 0.1));
}
