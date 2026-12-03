// Almacenamiento local en el teléfono (IndexedDB, con respaldo en memoria si el navegador no lo permite)
(function () {
  const DBN = 'comisionado-pope005', ST = 'ensayos', KV = 'ajustes';
  let dbp = null, mem = { [ST]: new Map(), [KV]: new Map() }, useMem = false;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res) => {
      try {
        const rq = indexedDB.open(DBN, 1);
        rq.onupgradeneeded = () => {
          const db = rq.result;
          if (!db.objectStoreNames.contains(ST)) db.createObjectStore(ST, { keyPath: 'id' });
          if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
        };
        rq.onsuccess = () => res(rq.result);
        rq.onerror = () => { useMem = true; res(null); };
      } catch (e) { useMem = true; res(null); }
    });
    return dbp;
  }
  async function tx(store, mode, fn) {
    const db = await open();
    if (!db || useMem) return fn(null);
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode), s = t.objectStore(store);
      let out; const r = fn(s);
      if (r && 'onsuccess' in r) r.onsuccess = () => { out = r.result; };
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error);
    });
  }
  window.DB = {
    async all() {
      const db = await open();
      if (!db) return [...mem[ST].values()];
      return tx(ST, 'readonly', (s) => s.getAll());
    },
    async get(id) { const db = await open(); if (!db) return mem[ST].get(id); return tx(ST, 'readonly', (s) => s.get(id)); },
    async put(rec) { const db = await open(); if (!db) { mem[ST].set(rec.id, rec); return; } return tx(ST, 'readwrite', (s) => s.put(rec)); },
    async del(id) { const db = await open(); if (!db) { mem[ST].delete(id); return; } return tx(ST, 'readwrite', (s) => s.delete(id)); },
    async getKV(k) { const db = await open(); if (!db) return mem[KV].get(k); return tx(KV, 'readonly', (s) => s.get(k)); },
    async setKV(k, v) { const db = await open(); if (!db) { mem[KV].set(k, v); return; } return tx(KV, 'readwrite', (s) => s.put(v, k)); },
    get volatile() { return useMem; }
  };
  // Pedir almacenamiento persistente (evita que el navegador borre datos)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
