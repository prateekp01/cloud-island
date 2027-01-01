/* Used only when the island is served by server.py: gives both phones the same photos, words and live movement. */
(() => {
  const base = location.pathname.replace(/[^/]*$/, '') + 'api/',
    id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
  window.ISLAND_BLOB = base + 'photo/';
  // A request that stalls is dropped and tried again, so a weak connection only causes a short pause.
  const call = async (p, opt, wait, tries) => {
    for (let i = 1; ; i++) {
      const c = new AbortController(),
        t = setTimeout(() => c.abort(), wait);
      try {
        const r = await fetch(base + p, { ...opt, cache: 'no-store', signal: c.signal });
        if (!r.ok) throw Error('HTTP ' + r.status);
        return await r.json();
      } catch (e) {
        if (i >= tries) throw e;
        await new Promise((r) => setTimeout(r, 250 * i));
      } finally {
        clearTimeout(t);
      }
    }
  };
  const post = (p, body, type = 'application/json', wait = 5000, tries = 5) =>
    call(p, { method: 'POST', body, headers: { 'Content-Type': type } }, wait, tries);
  let mine = {},
    list = [],
    v = -1;
  const heard = [],
    docs = [],
    seen = {};
  const readDoc = async () => {
    const r = await call('config', {}, 4000, 6);
    v = r.v;
    docs.forEach((f) => f({ exists: !!r.cfg, data: () => r.cfg, metadata: { fromCache: false } }));
  };
  const me = () => ({
    peer: id,
    kind: 'viewer',
    isMe: true,
    sameTab: true,
    presence: mine,
    updatedAt: Date.now(),
  });
  async function loop() {
    let wait = 110;
    try {
      const r = await post('sync', JSON.stringify({ id, p: mine }), undefined, 2500, 1);
      list = r.peers.map((p) => {
        const k = JSON.stringify(p.p);
        if (seen[p.id]?.k !== k) seen[p.id] = { k, t: Date.now() };
        return {
          peer: p.id,
          kind: 'viewer',
          isMe: false,
          sameTab: false,
          presence: p.p,
          updatedAt: seen[p.id].t,
        };
      });
      heard.forEach((f) => {
        try {
          f({ peers: room.peers() });
        } catch (e) {
          console.error(e);
        }
      });
      if (r.v !== v && docs.length) await readDoc();
    } catch {
      wait = 150;
    }
    setTimeout(loop, wait);
  }
  const room = {
    presence: async (p) => {
      mine = { ...mine, ...p };
    },
    peers: () => [me(), ...list],
    onPeers: (f) => {
      heard.push(f);
      return () => {};
    },
  };
  const has = {
    room,
    user: { canEdit: async () => true },
    assets: { upload: (b) => post('photo', b, 'image/jpeg', 40000, 3) },
    db: {
      doc: () => ({
        set: async (c) => {
          v = (await post('config', JSON.stringify(c))).v;
        },
        onSnapshot: (f, bad) => {
          docs.push(f);
          readDoc().catch(bad);
        },
      }),
    },
  };
  window.IslandLink = { use: async (n) => has[n] || null };
  loop();
})();
