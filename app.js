/* Walking, dancing, photos, quiz, countdown, live partner and the edit panel. */
(async () => {
  const W = window.World,
    $ = (i) => document.getElementById(i),
    TAU = Math.PI * 2;
  const show = (i, v = true) => {
    $(i).hidden = !v;
  };
  const clip = (s, n) => String(s ?? '').slice(0, n),
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- everything that can be edited ---------- */
  // Counts down to the next New Year. 1 January still belongs to the year that just began.
  const YEAR = new Date(Date.now() - 864e5).getFullYear() + 1;
  const DEFAULTS = {
    title: 'Meet me on our cloud',
    sub: 'Bring your softest onesie. There is a moon to ride and a sky full of stars to catch.',
    date: `${YEAR}-01-01T00:00`,
    until: 'until midnight',
    skyBefore: 'our little world',
    skyAfter: `Happy New Year ${YEAR}`,
    a: {
      name: 'Aarav',
      skin: '#e8b48c',
      hair: 'short',
      hairColor: '#33222a',
      outfit: 'bear',
      color: '#c9936a',
      accent: '#ffe6c9',
      hat: 'none',
      scarf: false,
      glasses: false,
      beard: false,
    },
    b: {
      name: 'Meera',
      skin: '#f0bf9a',
      hair: 'long',
      hairColor: '#40262c',
      outfit: 'bunny',
      color: '#ffb3cc',
      accent: '#fff3f4',
      hat: 'bow',
      scarf: false,
      glasses: false,
      beard: false,
    },
    lines: [
      'You are my favourite person',
      'Come sit on the moon with me',
      'Look, a sky whale!',
      'Five more minutes?',
      'You are so cute in that',
    ],
    quizTitle: 'This or that?',
    quizLead: 'Pick one:',
    quiz: [
      'Chai or Coffee',
      'Mountains or Beach',
      'Window seat or Aisle seat',
      'Early morning or Late night',
      'Momos or Pani puri',
      'Long drive or Movie at home',
      'Kittens or Puppies',
    ],
    letterTo: 'Hey you,',
    letter:
      'If the whole world went quiet tonight, this is where I would want to be.\n\nThank you for the small things: the good morning texts, the last bite you always save, the way you laugh before you finish the joke.\n\nNext year, more of us please.',
    letterFrom: 'Yours',
    photos: [],
  };
  const merge = (c) => {
    c = c && typeof c === 'object' ? c : {};
    const o = { ...DEFAULTS, ...c, a: { ...DEFAULTS.a, ...c.a }, b: { ...DEFAULTS.b, ...c.b } };
    for (const k of ['lines', 'quiz', 'photos']) if (!Array.isArray(o[k])) o[k] = DEFAULTS[k];
    if (!o.quiz.length) o.quiz = DEFAULTS.quiz;
    if (!o.lines.length) o.lines = DEFAULTS.lines;
    return o;
  };
  let cfg = merge(),
    db = null,
    assets = null,
    room = null,
    canEdit = !window.IslandLink,
    ready = !window.IslandLink;
  const KEY = 'cloud-island' + (window.ISLAND_BLOB || '');
  // Editors save for everyone. Anyone else with the link saves on their own phone, with no account.
  const shared = () => !!(db && canEdit);
  let mine = null;
  try {
    mine = JSON.parse(localStorage.getItem(KEY));
    if (mine) cfg = merge(mine);
  } catch {}

  /* ---------- photos ---------- */
  const SAMPLE = [
    ['Add your photos in Edit', '#ffb3cc', '#8f7ad6'],
    ['That first trip', '#ffd9b8', '#7aa8d6'],
    ['Chai in the rain', '#c4f0e2', '#8a7ac8'],
    ['Two of us, one selfie', '#ffc9dc', '#c07ab8'],
    ['The long way home', '#ffe6a8', '#d67a9a'],
    ['Best seat in the house', '#dccbff', '#5f6ac0'],
  ].map(([cap, a, b], i) => ({
    cap,
    src: W.tex(600, 600, (g) => {
      const s = g.createLinearGradient(0, 0, 0, 600);
      s.addColorStop(0, b);
      s.addColorStop(0.72, a);
      g.fillStyle = s;
      g.fillRect(0, 0, 600, 600);
      g.fillStyle = '#fff0cf';
      g.beginPath();
      g.arc(170 + i * 52, 200 + (i % 3) * 50, 52, 0, TAU);
      g.fill();
      g.fillStyle = b;
      g.beginPath();
      g.moveTo(0, 460);
      for (let x = 0; x <= 600; x += 20) g.lineTo(x, 440 + Math.sin(x * 0.012 + i) * 46);
      g.lineTo(600, 600);
      g.lineTo(0, 600);
      g.fill();
      g.fillStyle = '#231030';
      [
        [265, 1],
        [325, 0.92],
      ].forEach(([x, k]) => {
        g.beginPath();
        g.arc(x, 420 - 66 * k, 21 * k, 0, TAU);
        g.fill();
        g.beginPath();
        g.roundRect(x - 23 * k, 420 - 42 * k, 46 * k, 110, 20);
        g.fill();
      });
    }).image.toDataURL('image/jpeg', 0.85),
  }));
  const photos = () => (cfg.photos.length ? cfg.photos : SAMPLE);
  const srcOf = (p) =>
    /^[A-Za-z0-9_-]{8,64}$/.test(p.id || '')
      ? (window.ISLAND_BLOB || '') + p.id
      : /^data:image\//.test(p.src || '')
        ? p.src
        : '';
  const load = (src) =>
    new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = src;
    });
  let photoRun = 0;
  async function dressPhotos() {
    const run = ++photoRun,
      made = await Promise.all(
        photos().map(async (p) => {
          let im = null;
          try {
            im = await load(srcOf(p));
          } catch {
            try {
              await new Promise((r) => setTimeout(r, 900));
              im = await load(srcOf(p));
            } catch {}
          }
          return W.tex(400, 480, (g) => {
            g.fillStyle = '#fffaf2';
            g.fillRect(0, 0, 400, 480);
            g.fillStyle = '#4a3558';
            g.fillRect(20, 20, 360, 360);
            if (im) {
              const k = Math.max(360 / im.width, 360 / im.height),
                w = 360 / k,
                h = 360 / k;
              g.drawImage(im, (im.width - w) / 2, (im.height - h) / 2, w, h, 20, 20, 360, 360);
            }
            g.fillStyle = '#3a1a42';
            g.textAlign = 'center';
            g.font = '30px Mali,cursive';
            g.fillText(clip(p.cap, 60), 200, 436, 356);
          });
        }),
      );
    if (run === photoRun) W.setPhotos(made);
  }

  /* ---------- characters ---------- */
  const P = {},
    spots = { a: [-0.62, 4.6, Math.PI], b: [0.62, 4.6, Math.PI] };
  function dress(k) {
    const old = P[k],
      p = W.person(cfg[k]);
    if (old) {
      Object.assign(p, { x: old.x, z: old.z, ry: old.ry });
      old.remove();
    } else [p.x, p.z, p.ry] = spots[k];
    p.root.position.set(p.x, 0, p.z);
    p.root.rotation.y = p.ry;
    P[k] = p;
  }
  let shown = {},
    before = null;
  async function apply(first) {
    const s = JSON.stringify;
    ['a', 'b'].forEach((k) => {
      if (s(shown[k]) !== s(cfg[k])) dress(k);
      $(k === 'a' ? 'beA' : 'beB').textContent = `I am ${cfg[k].name}`;
      $(k === 'a' ? 'tagA' : 'tagB').querySelector('i').textContent = cfg[k].name;
    });
    $('sTitle').textContent = cfg.title;
    $('sSub').textContent = cfg.sub;
    $('leftOf').textContent = cfg.until;
    $('openEdit1').textContent = cfg.photos.length ? 'Edit' : 'Add our photos';
    if (first || s(shown.photos) !== s(cfg.photos)) dressPhotos();
    before = null;
    W.setBanner(cfg.quizTitle);
    $('lines').replaceChildren(
      ...cfg.lines.map((l) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = l;
        b.onclick = () => speak(l);
        return b;
      }),
    );
    shown = JSON.parse(s(cfg));
  }

  /* ---------- state ---------- */
  let started = false,
    me = 'a',
    yaw = 0,
    pitch = 0.1,
    dist = 6.4,
    act = null,
    live = null,
    liveSeen = {},
    quiz = null,
    pi = 0,
    openP = -1,
    talkedAt = 0;
  const other = () => (me === 'a' ? 'b' : 'a'),
    keys = {},
    stick = { x: 0, y: 0 },
    done = { photos: new Set(), quiz: 0, letter: 0, wish: 0, moon: 0, stars: 0, plant: 0, cake: 0 };
  let myFlowers = [],
    theirFlowers = 0,
    game = null,
    best = 0,
    myBlow = -9e9,
    theirBlow = -9e9,
    cakeOut = 0,
    plantC = Math.floor(Math.random() * 6);
  try {
    const f = JSON.parse(localStorage.getItem(KEY + '-garden'));
    if (Array.isArray(f)) myFlowers = f.slice(0, 40);
  } catch {}
  let toastT;
  const toast = (m) => {
    $('toast').textContent = m;
    show('toast');
    clearTimeout(toastT);
    toastT = setTimeout(() => show('toast', false), 3600);
  };
  function todo() {
    const n = Math.min(photos().length, 8);
    $('todo').replaceChildren(
      ...[
        [`Photos ${Math.min(done.photos.size, n)} of ${n}`, done.photos.size >= n],
        ['Ride the moon', done.moon],
        [done.stars ? `Stars caught: ${best}` : 'Catch falling stars', done.stars],
        [
          `Garden: ${myFlowers.length + theirFlowers} of 20 flowers`,
          myFlowers.length + theirFlowers >= 20,
        ],
        ['Blow out the candles', done.cake],
        [cfg.quizTitle, done.quiz],
        ['Open the letter', done.letter],
        ['Send a wish from the rainbow', done.wish],
      ].map(([t, ok]) => {
        const l = document.createElement('li');
        l.textContent = t;
        l.className = ok ? 'ok' : '';
        return l;
      }),
    );
  }
  const bubbles = { a: 0, b: 0 };
  function bubble(k, text) {
    const q = $(k === 'a' ? 'tagA' : 'tagB').querySelector('q');
    q.textContent = clip(text, 80);
    q.hidden = false;
    bubbles[k] = performance.now() + 5200;
  }

  function speak(t) {
    t = clip(t, 80).trim();
    if (!t) return;
    bubble(me, t);
    send({ say: { s: t, t: Date.now() } });
    show('say', false);
    document.activeElement?.blur();
    if (!live) {
      const o = other(),
        pick = cfg.lines.filter((l) => l !== t);
      setTimeout(() => {
        if (!live) bubble(o, pick[Math.floor(Math.random() * pick.length)] || t);
      }, 1500);
    }
  }
  /* pair moves: both characters are placed around one point */
  const LAST = { dance: 18, hug: 6, moon: 26, wave: 2.6, cheer: 3 };
  function pair(kind, x, z, ry, by) {
    act = { kind, x, z, ry, t: 0, by, yaw };
    if (kind === 'dance') Music.lively(18);
    if (kind === 'moon') done.moon = 1;
    Music.chime();
    todo();
    W.aura(kind !== 'moon', x, z);
  }
  function doAct(kind) {
    const m = P[me],
      o = P[other()];
    if (kind === 'wave' || kind === 'cheer') {
      emote(me, kind);
      send({ act: { k: kind, t: Date.now() } });
      if (!live) setTimeout(() => emote(other(), kind), 500);
      return;
    }
    const d = Math.hypot(m.x - o.x, m.z - o.z);
    if (d > 7 && kind !== 'moon') {
      toast(`${cfg[other()].name} is too far away. Walk closer first.`);
      return;
    }
    if (kind === 'moon') {
      pair('moon', 6, -13, 0, me);
      send({ act: { k: 'moon', x: 6, z: -13, r: 0, t: Date.now() } });
      return;
    }
    let x = (m.x + o.x) / 2,
      z = (m.z + o.z) / 2;
    const ry = Math.atan2(o.x - m.x, o.z - m.z);
    [x, z] = W.walk(x, z);
    for (const [sx, sz, r] of W.solids) {
      const dx = x - sx,
        dz = z - sz,
        q = Math.hypot(dx, dz),
        need = r + 1;
      if (q < need) {
        x = sx + (dx / (q || 1)) * need;
        z = sz + (dz / (q || 1)) * need;
      }
    }
    const base = me === 'a' ? ry : ry + Math.PI;
    pair(kind, x, z, base, me);
    send({ act: { k: kind, x, z, r: base, t: Date.now() } });
  }
  function emote(k, kind) {
    P[k].pose = kind;
    P[k].emoteT = LAST[kind];
  }
  function stopAct(tell) {
    if (!act) return;
    if (act.kind === 'moon') {
      W.ride(null);
      [
        ['a', 5.2],
        ['b', 6.8],
      ].forEach(([k, x]) => {
        P[k].lift = null;
        P[k].x = x;
        P[k].z = -10.4;
        P[k].ry = 0;
      });
    }
    act = null;
    W.aura(false);
    P.a.pose = P.b.pose = '';
    if (tell) send({ act: { k: 'stop', t: Date.now() } });
  }

  /* ---------- places ---------- */
  function nearest() {
    const m = P[me];
    if (act || quiz) return null;
    let best = null,
      bd = 2.9;
    W.standAt.forEach((s, i) => {
      const d = Math.hypot(m.x - s.x - 0.9, m.z - s.z * 0.75);
      if (d < bd) {
        bd = d;
        best = { t: 'Look at this photo', f: () => openPhoto(i % photos().length) };
      }
    });
    if (Math.hypot(m.x - 17, m.z) < 4) best = { t: `Play ${cfg.quizTitle}`, f: startQuiz };
    if (Math.hypot(m.x + 9, m.z - 11.4) < 2.4) best = { t: 'Open the letter', f: openLetter };
    if (Math.hypot(m.x - 6, m.z + 11.6) < 3)
      best = { t: 'Ride the moon together', f: () => doAct('moon') };
    if (Math.hypot(m.x - 10.5, m.z + 5.4) < 2.3 && !game)
      best = {
        t: 'Catch falling stars',
        f: () => {
          const g = { s: Math.floor(Math.random() * 1e9), t: Date.now() };
          startStars(g.s);
          send({ sg: g });
        },
      };
    if (Math.hypot(m.x - W.CAKE[0], m.z - W.CAKE[1]) < 3 && !cakeOut)
      best = { t: 'Blow out the candles', f: blow };
    if (!best)
      W.pets.forEach((p, i) => {
        if (p.joy <= 0 && Math.hypot(m.x - p.x, m.z - p.z) < 1.25)
          best = {
            t: i ? 'Cuddle the bunny' : 'Pet the kitten',
            f: () => {
              p.joy = 2.2;
              for (let j = 0; j < 7; j++) setTimeout(() => W.love(p.x, p.z, 0.7), j * 130);
              Music.chime();
            },
          };
      });
    if (m.z > 34)
      best = {
        t: 'Send up a wish balloon',
        f: () => {
          show('lantern');
          $('wishT').focus();
        },
      };
    return best;
  }
  function openPhoto(i) {
    const L = photos();
    pi = (i + L.length) % L.length;
    const p = L[pi],
      box = document.querySelector('.pol');
    $('pImg').src = srcOf(p);
    $('pImg').alt = p.cap || 'A photo of the two of you';
    $('pCap').textContent = p.cap || '';
    box.classList.remove('dev');
    void box.offsetWidth;
    box.classList.add('dev');
    show('photo');
    done.photos.add(pi);
    todo();
    send({ ph: pi });
  }
  const closePhoto = () => {
    show('photo', false);
    send({ ph: null });
  };
  /* ---------- the little activities ---------- */
  function planted(list) {
    list.forEach((f) => W.plant(f[0], f[1], f[2]));
  }
  function plantOne() {
    if (act || quiz) return;
    if (myFlowers.length >= 40) return toast('Your half of the garden is full. It looks lovely.');
    const m = P[me],
      x = +(m.x + Math.sin(m.ry) * 0.85).toFixed(2),
      z = +(m.z + Math.cos(m.ry) * 0.85).toFixed(2);
    if (Math.hypot(x, z) > 27)
      return toast('A little closer to the middle, so it does not fall off the cloud.');
    const f = [x, z, plantC++ % 6];
    myFlowers.push(f);
    W.plant(...f);
    m.pose = 'plant';
    m.emoteT = 0.9;
    Music.note(myFlowers.length);
    W.pop(x, 0.4, z, 10, 1);
    done.plant = 1;
    todo();
    send({ fl: myFlowers });
    try {
      localStorage.setItem(KEY + '-garden', JSON.stringify(myFlowers));
    } catch {}
    if (myFlowers.length + theirFlowers === 20) {
      toast('Twenty flowers. Your garden is in full bloom!');
      W.pop(0, 1, 0, 160, 7);
    }
  }
  // Both devices build the same star shower from one number, so the stars fall in the same places.
  const mix = (n) => {
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
  const STARS = 44,
    GAP = 0.8;
  function startStars(seed) {
    stopAct(true);
    game = { seed, t: -3, mine: [], theirs: new Set(), got: new Set() };
    send({ sc: null });
    show('score');
    $('score').textContent = 'Stars are about to fall. Run to the circles!';
    Music.lively(42);
  }
  function takeStar(i, x, y, z) {
    game.got.add(i);
    W.pop(x, y, z, 26, 2.6);
    Music.note(game.got.size);
  }
  function runStars(dt) {
    const g = game;
    g.t += dt;
    const m = P[me];
    let left = false;
    for (let s = 0; s < 14; s++) W.star(s, false);
    for (let i = Math.max(0, Math.floor((g.t - 7.4) / GAP)); i < STARS && i * GAP <= g.t; i++) {
      const age = g.t - i * GAP;
      if (age > 7.2) continue;
      left = true;
      if (g.got.has(i)) continue;
      const a = mix(g.seed + i * 2) * TAU,
        r = Math.sqrt(mix(g.seed + i * 2 + 1)) * 8.2,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r + 0.5,
        y = Math.max(0.55, 13 - age * 4.2) + (age > 3 ? Math.sin(g.t * 5) * 0.06 : 0);
      if (g.theirs.has(i)) {
        takeStar(i, x, y, z);
        continue;
      }
      if (y < 1.9 && Math.hypot(m.x - x, m.z - z) < 1.05) {
        g.mine.push(i);
        send({ sc: g.mine });
        takeStar(i, x, y, z);
        continue;
      }
      W.star(i, age < 6.4 || Math.sin(age * 22) > 0, x, y, z);
    }
    if (g.t > 0) {
      const t = `${g.got.size} caught, ${Math.max(0, Math.ceil(STARS * GAP + 7 - g.t))} seconds left`;
      if ($('score').textContent !== t) $('score').textContent = t;
    }
    if (g.t > STARS * GAP && !left) {
      const n = g.got.size;
      best = Math.max(best, n);
      done.stars = 1;
      for (let s = 0; s < 14; s++) W.star(s, false);
      game = null;
      show('score', false);
      toast(
        n > 34
          ? `${n} stars! The sky is almost empty.`
          : n > 18
            ? `${n} stars in your basket. Lovely.`
            : `${n} stars. The rest are for next time.`,
      );
      emote('a', 'cheer');
      emote('b', 'cheer');
      todo();
    }
  }
  function blow() {
    myBlow = performance.now();
    P[me].pose = 'blow';
    P[me].emoteT = 1.6;
    send({ bl: Date.now() });
    if (!live)
      setTimeout(() => {
        theirBlow = performance.now();
        P[other()].pose = 'blow';
        P[other()].emoteT = 1.6;
        candleCheck();
      }, 900);
    else toast(`Now ${cfg[other()].name}, quick, before they light up again!`);
    candleCheck();
  }
  function candleCheck() {
    if (cakeOut || Math.abs(myBlow - theirBlow) > 5000) return;
    cakeOut = 1;
    done.cake = 1;
    W.candles(false);
    W.pop(W.CAKE[0], 1.9, W.CAKE[1], 190, 6);
    Music.chime();
    setTimeout(() => {
      emote('a', 'cheer');
      emote('b', 'cheer');
    }, 700);
    toast('You blew them out together. Make a wish!');
    todo();
    setTimeout(() => {
      cakeOut = 0;
      myBlow = theirBlow = -9e9;
      W.candles(true);
    }, 25000);
  }

  function openLetter() {
    $('lTo').textContent = cfg.letterTo;
    $('lText').textContent = cfg.letter;
    $('lFrom').textContent = cfg.letterFrom;
    show('letter');
    done.letter = 1;
    Music.chime();
    todo();
  }
  const overlay = () => ['photo', 'letter', 'lantern'].some((i) => !$(i).hidden);

  /* ---------- quiz ---------- */
  function startQuiz() {
    quiz = { i: 0, mine: [], theirs: [], same: 0 };
    stopAct(true);
    [P[me].x, P[me].z, P[me].ry] = [17.7, me === 'a' ? -1.3 : 1.3, -Math.PI / 2];
    send({ qz: [] });
    askQuiz();
    show('quiz');
    show('bar', false);
    $('stick').classList.remove('on');
  }
  const pairOf = (i) => {
    const p = String(cfg.quiz[i]).replace(/\?$/, '').split(/ or /i);
    return [p[0].trim(), (p.slice(1).join(' or ') || 'Something else').trim()];
  };
  function askQuiz() {
    const q = quiz;
    $('qN').textContent = `${q.i + 1} of ${cfg.quiz.length}`;
    $('qQ').textContent = `${cfg.quizLead} ${cfg.quiz[q.i]}`;
    const [A, B] = pairOf(q.i);
    $('qQ').textContent = `${cfg.quizLead} ${A} or ${B}?`;
    $('qA').textContent = A;
    $('qB').textContent = B;
    ['qA', 'qB'].forEach((i) => {
      $(i).disabled = false;
      $(i).classList.remove('dim');
      show(i);
    });
    $('qR').textContent = '';
    show('qNext', false);
  }
  function answer(v) {
    const q = quiz;
    if (!q || q.mine[q.i]) return;
    q.mine[q.i] = v;
    $('qA').disabled = $('qB').disabled = true;
    $(v === 'a' ? 'qB' : 'qA').classList.add('dim');
    send({ qz: q.mine });
    if (!live) {
      const i = q.i;
      setTimeout(() => {
        if (quiz === q) {
          q.theirs[i] = Math.random() < 0.72 ? v : v === 'a' ? 'b' : 'a';
          reveal();
        }
      }, 900);
    }
    $('qR').textContent = `Waiting for ${cfg[other()].name}`;
    reveal();
  }
  function reveal() {
    const q = quiz;
    if (!q) return;
    const m = q.mine[q.i],
      t = q.theirs[q.i];
    if (!m || !t || q.shown === q.i) return;
    q.shown = q.i;
    const same = m === t;
    if (same) {
      q.same++;
      Music.chime();
      emote(me, 'cheer');
      emote(other(), 'cheer');
    }
    const nm = pairOf(q.i);
    $('qR').textContent = same
      ? `Same! You both picked ${nm[m === 'a' ? 0 : 1]}.`
      : `${cfg[other()].name} picked ${nm[t === 'a' ? 0 : 1]}. Opposites attract.`;
    $('qNext').textContent = q.i + 1 < cfg.quiz.length ? 'Next' : 'See how you did';
    show('qNext');
  }
  $('qA').onclick = () => answer('a');
  $('qB').onclick = () => answer('b');
  $('qNext').onclick = () => {
    const q = quiz;
    if (q.end) return endQuiz();
    if (++q.i < cfg.quiz.length) {
      askQuiz();
      reveal();
      return;
    }
    q.end = 1;
    done.quiz = 1;
    todo();
    $('qN').textContent = 'All done';
    $('qQ').textContent = `You matched on ${q.same} of ${cfg.quiz.length}`;
    show('qA', false);
    show('qB', false);
    $('qR').textContent =
      q.same > cfg.quiz.length / 2 ? 'Basically the same person.' : 'Different tastes, same cloud.';
    $('qNext').textContent = 'Back to the cloud';
  };
  function endQuiz() {
    quiz = null;
    send({ qz: null });
    show('quiz', false);
    show('bar');
    $('stick').classList.add('on');
    P[me].x = 13;
  }
  $('qX').onclick = endQuiz;

  /* ---------- countdown ---------- */
  let preview = 0,
    lastN = null,
    festive = 0,
    party = 0,
    fwT = 0;
  const target = () => preview || new Date(cfg.date).getTime();
  function skyText(after) {
    const k = after ? 'after' : 'before';
    if (before !== k) {
      before = k;
      W.setSky(cfg.a.name, cfg.b.name, after ? cfg.skyAfter : cfg.skyBefore, after);
    }
  }
  function midnight(real) {
    festive = performance.now() + 60000;
    party = performance.now() + 9000;
    skyText(true);
    show('big', false);
    stopAct();
    emote('a', 'cheer');
    emote('b', 'cheer');
    Music.lively(60);
    if (!real)
      setTimeout(() => {
        preview = 0;
        lastN = null;
        skyText(new Date(cfg.date) <= Date.now());
      }, 26000);
  }
  function clock(dt) {
    const ms = target() - Date.now(),
      n = Math.ceil(ms / 1000),
      up = !isNaN(ms) && ms > 0;
    W.setClock(
      preview ? new Date(new Date().setHours(23, 59, 60 - clamp(n, 0, 60), 0)) : new Date(),
    );
    const d = Math.floor(Math.max(0, n) / 86400),
      p = (v) => String(v).padStart(2, '0'),
      s = Math.max(0, n),
      text = up
        ? (d ? d + 'd ' : '') +
          `${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`
        : cfg.skyAfter;
    if ($('left').textContent !== text) $('left').textContent = text;
    $('leftOf').hidden = !up;
    if (started) {
      if (up && n <= 10 && n !== lastN) {
        const b = $('big');
        b.className = '';
        b.textContent = n;
        show('big');
        Music.tick(n <= 3);
        if (quiz) endQuiz();
        ['photo', 'letter', 'lantern'].forEach((i) => show(i, false));
      }
      if (!up && lastN !== null && lastN > 0) midnight(!preview);
    }
    lastN = isNaN(n) ? null : n;
    if (before === null) skyText(!up);
    if (started && !up && !preview && !festive) festive = performance.now() + 25000;
    if (performance.now() < festive && (fwT -= dt) < 0) {
      fwT = 0.28 + Math.random() * 0.6;
      W.firework();
      Music.boom();
    }
  }
  $('mid').onclick = () => {
    if (preview) return;
    preview = Date.now() + 12000;
    lastN = null;
    skyText(false);
    toast('A rehearsal: the last twelve seconds.');
  };

  /* ---------- partner on another device ---------- */
  let lastSend = 0,
    lastPos = '';
  const send = (o) => {
    if (room && started) room.presence(o).catch(() => {});
  };
  const num = (v, a, b) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : null);
  function peers() {
    if (!room) return;
    const L = room
      .peers()
      .filter(
        (p) =>
          p.kind === 'viewer' && !p.sameTab && (p.presence.ch === 'a' || p.presence.ch === 'b'),
      );
    if (!started) {
      ['a', 'b'].forEach((k) => {
        const here = L.some((p) => p.presence.ch === k);
        $(k === 'a' ? 'beA' : 'beB').textContent = here
          ? `${cfg[k].name} is already here`
          : `I am ${cfg[k].name}`;
      });
      return;
    }
    const p =
      L.filter((p) => p.presence.ch === other()).sort((x, y) => y.updatedAt - x.updatedAt)[0] ||
      null;
    if (p && !live) {
      toast(`${cfg[other()].name} just arrived on the island`);
      liveSeen = {
        say: p.presence.say?.t,
        act: p.presence.act?.t,
        wish: p.presence.wish?.t,
        bl: p.presence.bl,
        sg: Date.now() - p.presence.sg?.t > 30000 ? p.presence.sg?.t : undefined,
      };
      Music.chime();
    }
    if (!p && live) toast(`${cfg[other()].name} left the island`);
    live = p;
    if (!p) return;
    const d = p.presence,
      o = P[other()],
      k = other();
    if (!act && Array.isArray(d.p)) {
      const x = num(d.p[0], -60, 60),
        z = num(d.p[1], -60, 60),
        r = num(d.p[2], -99, 99),
        s = num(d.p[3], 0, 9);
      if (x !== null && z !== null) {
        o.x = x;
        o.z = z;
        o.ry = r ?? 0;
        o.spd = s ?? 0;
      }
    }
    if (d.say?.t && d.say.t !== liveSeen.say) {
      liveSeen.say = d.say.t;
      bubble(k, d.say.s);
    }
    if (d.wish?.t && d.wish.t !== liveSeen.wish) {
      liveSeen.wish = d.wish.t;
      W.wish(clip(d.wish.s, 60), o.x, o.z);
    }
    if (Array.isArray(d.fl)) {
      const L = d.fl
        .slice(0, 40)
        .map((f) =>
          Array.isArray(f) ? [num(f[0], -30, 30), num(f[1], -30, 30), num(f[2], 0, 5)] : [null],
        )
        .filter((f) => f.every((v) => v !== null));
      if (L.length !== theirFlowers) {
        theirFlowers = L.length;
        planted(L);
        todo();
      }
    }
    if (typeof d.bl === 'number' && d.bl !== liveSeen.bl) {
      liveSeen.bl = d.bl;
      theirBlow = performance.now();
      o.pose = 'blow';
      o.emoteT = 1.6;
      candleCheck();
      if (!cakeOut) toast(`${cfg[k].name} is blowing out the candles. Run to the cake!`);
    }
    if (d.sg?.t && d.sg.t !== liveSeen.sg && Number.isInteger(d.sg.s)) {
      liveSeen.sg = d.sg.t;
      if (!quiz && !game) startStars(d.sg.s);
    }
    if (game && Array.isArray(d.sc))
      d.sc.slice(0, 60).forEach((i) => Number.isInteger(i) && game.theirs.add(i));
    if (d.act?.t && d.act.t !== liveSeen.act) {
      liveSeen.act = d.act.t;
      const c = d.act;
      if (c.k === 'dance' || c.k === 'hug' || c.k === 'moon') {
        const x = num(c.x, -40, 40),
          z = num(c.z, -40, 42),
          r = num(c.r, -99, 99);
        if (x !== null && z !== null && !quiz && !overlay()) pair(c.k, x, z, r ?? 0, k);
      } else if (c.k === 'wave' || c.k === 'cheer') emote(k, c.k);
      else if (c.k === 'stop') stopAct();
    }
    const qz = Array.isArray(d.qz) ? d.qz.slice(0, 60) : null;
    if (qz && !liveSeen.qz && !quiz) toast(`${cfg[k].name} is waiting at ${cfg.quizTitle}`);
    liveSeen.qz = !!qz;
    if (quiz && qz) {
      quiz.theirs = qz.map((v) => (v === 'a' || v === 'b' ? v : null));
      reveal();
    }
    if (Number.isInteger(d.ph) && d.ph !== liveSeen.ph)
      toast(`${cfg[k].name} is looking at your photos`);
    liveSeen.ph = d.ph;
  }

  /* ---------- frame ---------- */
  const cam = W.camera,
    look = new W.T.Vector3(0, 6, -8),
    eye = new W.T.Vector3(0, 4.2, 18),
    v = new W.T.Vector3(),
    hot = [0, 0];
  cam.position.copy(eye);
  let heartT = 0,
    gaze = null,
    gazed = false,
    nearNow = null,
    followT = 0;
  function step(dt, t) {
    const m = P[me],
      o = P[other()];
    W.petStep(dt, t, m, o);
    if (game) runStars(dt);
    m.soft = false;
    o.soft = !!live && !act;
    let mx = 0,
      mz = 0;
    if (started && !overlay() && !quiz && $('edit').hidden) {
      mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + stick.x;
      mz = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + stick.y;
    }
    const q = Math.min(1, Math.hypot(mx, mz));
    if (q > 0.1 && act && act.t > 0.6) stopAct(true);
    if (!act) {
      if (q > 0.1) {
        const a = Math.atan2(mx, mz) + yaw,
          sp = 4.3 * q;
        m.spd = sp;
        m.ry = a;
        [m.x, m.z] = W.walk(m.x + Math.sin(a) * sp * dt, m.z + Math.cos(a) * sp * dt);
        if (m.emoteT > 0) m.emoteT = 0;
      } else m.spd = 0;
      if (!live) {
        // the partner keeps you company when nobody else is connected
        if (quiz) {
          o.x = 17.7;
          o.z = other() === 'a' ? -1.3 : 1.3;
          o.ry = -Math.PI / 2;
          o.spd = 0;
        } else {
          const dx = m.x - o.x,
            dz = m.z - o.z,
            d = Math.hypot(dx, dz);
          followT = d > 2.1 ? followT + dt : d < 1.35 ? 0 : followT;
          if (d > 1.4 && followT > 0.25) {
            const sp = Math.min(4.6, (d - 1.2) * 2.6),
              a = Math.atan2(dx, dz);
            o.spd = sp;
            o.ry = a;
            [o.x, o.z] = W.walk(o.x + Math.sin(a) * sp * dt, o.z + Math.cos(a) * sp * dt);
          } else {
            o.spd = 0;
            if (started) o.ry = Math.atan2(dx, dz);
          }
          if (d < 0.62 && d > 0.01) {
            o.x -= (dx / d) * (0.62 - d);
            o.z -= (dz / d) * (0.62 - d);
          }
        }
      }
    } else if (act.kind === 'moon') {
      act.t += dt;
      W.ride(act.t);
      [
        ['a', -1],
        ['b', 1],
      ].forEach(([k, s]) => {
        const p = P[k],
          q = W.seat(s);
        p.x = q.x;
        p.z = q.z;
        p.lift = q.y;
        p.ry = 0;
        p.spd = 0;
        p.side = -s;
        p.pose = 'sit';
      });
      if ((heartT -= dt) < 0) {
        heartT = 0.9;
        W.love(6, -13, P.a.lift + 1.7);
      }
      if (act.t > LAST.moon) stopAct();
    } else {
      act.t += dt;
      const dance = act.kind === 'dance',
        spin = dance ? act.ry + act.t * 0.55 : act.ry + act.t * 0.12,
        g = dance ? 0.37 : 0.2,
        tw = dance && act.t % 8 > 5.6 && act.t % 8 < 7.6;
      [
        ['a', 1],
        ['b', -1],
      ].forEach(([k, s]) => {
        const p = P[k];
        p.x = act.x - Math.sin(spin) * g * s * (tw ? 1.4 : 1);
        p.z = act.z - Math.cos(spin) * g * s * (tw ? 1.4 : 1);
        p.spd = 0;
        p.ry = spin + (s < 0 ? Math.PI : 0);
        p.pose = act.kind;
        if (tw) {
          p.pose = 'twirl';
          if (k === 'b') {
            p.ry = p.root.rotation.y + 0.9;
          }
        }
      });
      if ((heartT -= dt) < 0) {
        heartT = dance ? 0.4 : 0.16;
        W.love(act.x, act.z, 1.5);
      }
      if (act.t > LAST[act.kind]) stopAct();
    }
    if (gaze !== null) {
      [m, o].forEach((p) => {
        if (!act && p.spd < 0.1) {
          p.ry = gaze;
          if (p.emoteT <= 0) p.pose = 'look';
        }
      });
      gazed = true;
    } else if (gazed) {
      gazed = false;
      [m, o].forEach((p) => {
        if (p.pose === 'look') p.pose = '';
      });
    }
    gaze = null;
    ['a', 'b'].forEach((k) => {
      const p = P[k];
      if (p.emoteT > 0) {
        p.emoteT -= dt;
        if (p.emoteT <= 0) p.pose = '';
      }
      p.tick(t, dt);
    });
    if (quiz)
      [m, o].forEach((p) => {
        if (p === m || !live) p.ry = -Math.PI / 2;
      });
    W.coupleLight.position.set((m.x + o.x) / 2, 2.6, (m.z + o.z) / 2 + 1);
    const near = started ? nearest() : null;
    if (near?.t !== nearNow?.t) {
      $('near').textContent = near ? near.t : '';
      if (near) {
        const kb = document.createElement('kbd');
        kb.textContent = 'E';
        $('near').append(kb);
      }
      show('near', !!near);
    }
    nearNow = near;
    // camera
    const T = performance.now(),
      last10 =
        started &&
        (preview || !isNaN(target())) &&
        target() - Date.now() < 10500 &&
        target() > Date.now(),
      tall = cam.aspect < 0.8;
    let k = 6;
    if (!started) {
      const a = W.calm ? 0 : Math.sin(t * 0.11) * 0.13;
      v.set(Math.sin(a) * 13.5, 1.9, 2.5 + Math.cos(a) * 11 + (tall ? 3 : 0));
      hot[0] = 0;
      look.lerp(new W.T.Vector3(0, tall ? 5.4 : 4.4, -4), Math.min(1, dt * 2));
      k = 2;
    } else if (last10 || T < party) {
      const cx = (m.x + o.x) / 2,
        cz = (m.z + o.z) / 2,
        dx = cx,
        dz = cz + 34,
        l = Math.hypot(dx, dz) || 1;
      v.set(cx + (dx / l) * 6.4, 1.5, cz + (dz / l) * 6.4);
      look.lerp(new W.T.Vector3(cx - (dx / l) * 10, 5.2, cz - (dz / l) * 10), Math.min(1, dt * 3));
      gaze = Math.atan2(-dx, -dz);
      k = 3;
      yaw = Math.atan2(dx, dz);
    } else if (quiz) {
      v.set(11.6, 2.7, 0);
      look.lerp(new W.T.Vector3(18, tall ? 0.6 : 1.45, 0), Math.min(1, dt * 4));
      k = 4;
    } else if (act?.kind === 'moon') {
      const y = P.a.lift ?? 1,
        a = W.calm ? 0 : Math.sin(act.t * 0.22) * 0.5,
        r = tall ? 7.4 : 5.6;
      v.set(6 + Math.sin(a) * r, y + 0.1, -13 + Math.cos(a) * r);
      look.lerp(new W.T.Vector3(6, y + 1.15, -13), Math.min(1, dt * 4));
      k = 3;
    } else if (act) {
      const side = act.ry + Math.PI / 2,
        a =
          side +
          Math.round((act.yaw - side) / Math.PI) * Math.PI +
          (yaw - act.yaw) +
          (W.calm ? 0 : act.t * 0.16),
        r = act.kind === 'hug' ? 3.7 : 4.9;
      v.set(act.x + Math.sin(a) * r, 1.45, act.z + Math.cos(a) * r);
      look.lerp(new W.T.Vector3(act.x, 1.45, act.z), Math.min(1, dt * 4));
      k = 3;
    } else {
      const r = dist * Math.cos(pitch) * (tall ? 1.1 : 1);
      v.set(
        m.x + Math.sin(yaw) * r,
        Math.max(0.45, 1.5 + Math.sin(pitch) * dist),
        m.z + Math.cos(yaw) * r,
      );
      const f = 2.4;
      look.lerp(
        new W.T.Vector3(m.x - Math.sin(yaw) * f, 2.95 - pitch * 0.9, m.z - Math.cos(yaw) * f),
        Math.min(1, dt * 9),
      );
      k = 9;
    }
    eye.lerp(v, Math.min(1, dt * k));
    cam.position.copy(eye);
    cam.lookAt(look);
    // name tags
    [
      ['a', 'tagA'],
      ['b', 'tagB'],
    ].forEach(([k, id]) => {
      const el = $(id),
        q = el.querySelector('q');
      if (T > bubbles[k]) q.hidden = true;
      v.copy(P[k].root.position);
      v.y += 1.78 + (cfg[k].hat === 'party' ? 0.25 : 0);
      const far = v.distanceTo(cam.position);
      v.project(cam);
      const vis =
        started && v.z < 1 && far < 26 && !overlay() && !(act && q.hidden) && !(T < party);
      el.hidden = !vis;
      if (vis)
        el.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px,${(-v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-100%)`;
    });
    clock(dt);
    if (room && started && T - lastSend > 80) {
      const s = [m.x, m.z, m.ry, m.spd].map((n) => +n.toFixed(2));
      if (!act && s.join() !== lastPos) {
        lastPos = s.join();
        lastSend = T;
        send({ p: s });
      }
    }
  }

  /* ---------- controls ---------- */
  const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      if (!$('edit').hidden) return closeEdit();
      if (!$('photo').hidden) closePhoto();
      show('letter', false);
      show('lantern', false);
      show('say', false);
      if (quiz) endQuiz();
      return;
    }
    if (typing(e) || e.metaKey || e.ctrlKey) return;
    if (!$('photo').hidden) {
      if (k === 'arrowright') openPhoto(pi + 1);
      if (k === 'arrowleft') openPhoto(pi - 1);
      return;
    }
    keys[k] = 1;
    if (!started || overlay() || quiz || !$('edit').hidden) return;
    if (k === 'e' && nearNow && !e.repeat) {
      e.preventDefault();
      nearNow.f();
      keys.e = 0;
    }
    if (k.startsWith('arrow')) e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = 0;
  });
  addEventListener('blur', () => {
    for (const k in keys) keys[k] = 0;
  });
  let drag = null;
  const cv = W.canvas;
  cv.addEventListener('pointerdown', (e) => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    cv.setPointerCapture(e.pointerId);
    show('say', false);
    document.activeElement?.blur();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    yaw -= (e.clientX - drag.x) * 0.0052;
    pitch = clamp(pitch + (e.clientY - drag.y) * 0.0036, -0.22, 0.95);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  ['pointerup', 'pointercancel'].forEach((n) => cv.addEventListener(n, () => (drag = null)));
  cv.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      dist = clamp(dist + e.deltaY * 0.006, 3.4, 13);
    },
    { passive: false },
  );
  const sk = $('stick'),
    knob = sk.firstElementChild;
  let sid = null;
  const mv = (e) => {
    if (sid !== e.pointerId) return;
    const r = sk.getBoundingClientRect();
    let x = (e.clientX - r.left - 56) / 46,
      y = (e.clientY - r.top - 56) / 46;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    stick.x = x;
    stick.y = y;
    knob.style.transform = `translate(${x * 36}px,${y * 36}px)`;
  };
  sk.addEventListener('pointerdown', (e) => {
    sid = e.pointerId;
    sk.setPointerCapture(sid);
    mv(e);
  });
  sk.addEventListener('pointermove', mv);
  ['pointerup', 'pointercancel'].forEach((n) =>
    sk.addEventListener(n, () => {
      sid = null;
      stick.x = stick.y = 0;
      knob.style.transform = '';
    }),
  );
  $('plant').onclick = (e) => {
    plantOne();
    e.currentTarget.blur();
  };
  ['dance', 'hug', 'wave'].forEach(
    (k) =>
      ($(k).onclick = (e) => {
        show('say', false);
        doAct(k);
        e.currentTarget.blur();
      }),
  );
  $('near').onclick = () => nearNow && nearNow.f();
  $('talk').onclick = () => {
    show('say', $('say').hidden);
    if (!$('say').hidden && !matchMedia('(hover:none)').matches) $('sayT').focus();
  };
  $('sayF').onsubmit = (e) => {
    e.preventDefault();
    speak($('sayT').value);
    $('sayT').value = '';
  };
  $('pPrev').onclick = () => openPhoto(pi - 1);
  $('pNext').onclick = () => openPhoto(pi + 1);
  $('pX').onclick = closePhoto;
  $('photo').onclick = (e) => {
    if (e.target.id === 'photo') closePhoto();
  };
  $('lX').onclick = () => show('letter', false);
  $('wX').onclick = () => show('lantern', false);
  $('wishF').onsubmit = (e) => {
    e.preventDefault();
    const t = $('wishT').value.trim();
    if (!t) return $('wishT').focus();
    show('lantern', false);
    $('wishT').value = '';
    W.wish(t, P[me].x, P[me].z - 0.6);
    send({ wish: { s: t, t: Date.now() } });
    done.wish = 1;
    todo();
    Music.chime();
  };
  const sound = (v) => {
    Music.set(v);
    $('snd').textContent = v ? 'Sound on' : 'Sound off';
  };
  $('snd').onclick = () => sound(!Music.on);
  function begin(k, quietly) {
    me = k;
    started = true;
    yaw = 0;
    lastN = null;
    ['start'].forEach((i) => show(i, false));
    ['top', 'bar', 'todo'].forEach((i) => show(i));
    $('stick').classList.add('on');
    if (!quietly) {
      sound(true);
      toast(
        matchMedia('(hover:none)').matches
          ? 'Move with the circle, drag anywhere else to look around.'
          : 'Walk with W A S D or the arrow keys, drag to look around.',
      );
    }
    todo();
    send({ ch: k, p: [P[k].x, P[k].z, P[k].ry, 0], fl: myFlowers });
    planted(myFlowers);
    peers();
  }
  $('beA').onclick = () => begin('a');
  $('beB').onclick = () => begin('b');

  /* ---------- edit panel ---------- */
  let draft = null,
    tab = 'people',
    saving = false;
  const TABS = {
    people: 'You two',
    moment: 'Date and words',
    photos: 'Photos',
    quiz: 'Quiz',
    letter: 'Letter',
  };
  const el = (t, o = {}, ...c) => {
    const e = Object.assign(document.createElement(t), o);
    e.append(...c);
    return e;
  };
  const field = (id, label, o, k, type = 'text', opts) => {
    const i = opts
      ? el('select', { id }, ...opts.map(([v, n]) => el('option', { value: v, textContent: n })))
      : type === 'area'
        ? el('textarea', { id })
        : el('input', { id, type, maxLength: type === 'text' ? 90 : 524288 });
    if (type === 'check') {
      i.type = 'checkbox';
      i.checked = !!o[k];
      i.onchange = () => {
        o[k] = i.checked;
        dirty();
      };
      return el('label', { className: 'chk' }, i, label);
    }
    i.value = o[k];
    i.oninput = () => {
      o[k] = i.value;
      dirty();
    };
    return el('label', {}, label, i);
  };
  const listField = (id, label, k) => {
    const i = el('textarea', { id, value: draft[k].join('\n') });
    i.style.minHeight = '190px';
    i.oninput = () => {
      draft[k] = i.value
        .split('\n')
        .map((s) => s.trim().slice(0, 120))
        .filter(Boolean)
        .slice(0, 40);
      dirty();
    };
    return el('label', {}, label, i);
  };
  const note = (m) => ($('eMsg').textContent = m),
    dirty = () => note('Changes not saved yet');
  function drawEdit() {
    $('tabs').replaceChildren(
      ...Object.entries(TABS).map(([k, n]) => {
        const b = el('button', {
          id: 'tab-' + k,
          textContent: n,
          onclick: () => {
            tab = k;
            drawEdit();
            $('form').scrollTop = 0;
          },
        });
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', k === tab);
        return b;
      }),
    );
    const f = $('form'),
      g = (...c) => el('div', { className: 'g' }, ...c);
    f.replaceChildren();
    if (tab === 'people')
      ['a', 'b'].forEach((k, i) => {
        const p = draft[k],
          id = (n) => `${k}-${n}`;
        f.append(
          el('h3', { textContent: i ? 'Second person' : 'First person' }),
          field(id('name'), 'Name', p, 'name'),
          g(
            field(id('hair'), 'Hair', p, 'hair', '', [
              ['short', 'Short'],
              ['curly', 'Curly'],
              ['long', 'Long'],
              ['bob', 'Bob'],
              ['braid', 'Braid'],
              ['bun', 'Bun'],
            ]),
            field(id('outfit'), 'Outfit', p, 'outfit', '', [
              ['coat', 'Coat'],
              ['kurta', 'Kurta'],
              ['dress', 'Dress'],
              ['lehenga', 'Lehenga'],
              ['bunny', 'Bunny onesie'],
              ['bear', 'Bear onesie'],
              ['cat', 'Cat onesie'],
              ['frog', 'Frog onesie'],
            ]),
            field(id('hat'), 'On the head', p, 'hat', '', [
              ['none', 'Nothing'],
              ['beanie', 'Beanie'],
              ['flower', 'Flower'],
              ['bow', 'Bow'],
              ['party', 'Party hat'],
            ]),
            field(id('hairc'), 'Hair colour', p, 'hairColor', 'color'),
            field(id('skin'), 'Skin', p, 'skin', 'color'),
            field(id('col'), 'Outfit colour', p, 'color', 'color'),
            field(id('acc'), 'Scarf and trim', p, 'accent', 'color'),
          ),
          field(id('scarf'), 'Scarf', p, 'scarf', 'check'),
          field(id('gl'), 'Glasses', p, 'glasses', 'check'),
          field(id('be'), 'Beard', p, 'beard', 'check'),
        );
      });
    if (tab === 'moment')
      f.append(
        field('m-date', 'Counting down to', draft, 'date', 'datetime-local'),
        field('m-until', 'Words under the timer', draft, 'until'),
        field('m-title', 'Title on the first screen', draft, 'title'),
        field('m-sub', 'Line below the title', draft, 'sub'),
        field('m-before', 'In the sky before the moment', draft, 'skyBefore'),
        field('m-after', 'In the sky after the moment', draft, 'skyAfter'),
        listField('m-lines', 'Quick things to say, one per line', 'lines'),
      );
    if (tab === 'quiz')
      f.append(
        field('q-title', 'Name of the game', draft, 'quizTitle'),
        field('q-lead', 'Words before each choice', draft, 'quizLead'),
        listField('q-list', 'The choices, one pair per line, like: Chai or Coffee', 'quiz'),
      );
    if (tab === 'letter') {
      const l = field('l-text', 'Letter', draft, 'letter', 'area');
      l.lastChild.style.minHeight = '300px';
      f.append(
        field('l-to', 'Greeting', draft, 'letterTo'),
        l,
        field('l-from', 'Signed', draft, 'letterFrom'),
      );
    }
    if (tab === 'photos') {
      const inp = el('input', {
          type: 'file',
          id: 'files',
          accept: 'image/*',
          multiple: true,
          hidden: true,
          onchange: () => {
            addPhotos(inp.files);
          },
        }),
        box = el(
          'div',
          { id: 'drop' },
          el('p', {
            textContent:
              'Drop photos here or choose them. The first eight stand along the path, and all of them make the heart. Up to 24.',
          }),
          el('button', {
            className: 'main',
            textContent: 'Choose photos',
            onclick: () => inp.click(),
          }),
          inp,
        );
      box.ondragover = (e) => e.preventDefault();
      box.ondrop = (e) => {
        e.preventDefault();
        addPhotos(e.dataTransfer.files);
      };
      f.append(box);
      draft.photos.forEach((p, i) => {
        const move = (d) => {
            const L = draft.photos;
            [L[i], L[i + d]] = [L[i + d], L[i]];
            dirty();
            drawEdit();
          },
          c = el('input', {
            id: 'cap-' + i,
            value: p.cap || '',
            maxLength: 60,
            placeholder: 'Caption',
            oninput: () => {
              p.cap = c.value;
              dirty();
            },
          });
        c.setAttribute('aria-label', 'Caption for photo ' + (i + 1));
        f.append(
          el(
            'div',
            { className: 'ph' },
            el('img', { src: srcOf(p), alt: '' }),
            c,
            el(
              'div',
              {},
              el('button', { textContent: 'Up', disabled: !i, onclick: () => move(-1) }),
              el('button', {
                textContent: 'Down',
                disabled: i === draft.photos.length - 1,
                onclick: () => move(1),
              }),
              el('button', {
                textContent: 'Remove',
                onclick: () => {
                  draft.photos.splice(i, 1);
                  dirty();
                  drawEdit();
                },
              }),
            ),
          ),
        );
      });
    }
  }
  async function addPhotos(files) {
    const d = draft,
      list = [...files].slice(0, 24 - d.photos.length);
    let bad = 0,
      n = 0;
    if (!list.length)
      return note(
        d.photos.length >= 24 ? 'That is already 24 photos. Remove one first.' : 'No photos chosen',
      );
    saving = true;
    $('eSave').disabled = true;
    for (const file of list) {
      note(`Adding photo ${++n} of ${list.length}`);
      const u = URL.createObjectURL(file);
      try {
        const im = await load(u),
          up = shared() && assets,
          max = up ? 1500 : 760,
          k = Math.min(1, max / Math.max(im.width, im.height)),
          c = el('canvas', { width: Math.round(im.width * k), height: Math.round(im.height * k) });
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        if (up) {
          const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86)),
            r = await assets.upload(blob, { type: 'image/jpeg' });
          d.photos.push({ id: r.id, cap: '' });
        } else d.photos.push({ src: c.toDataURL('image/jpeg', 0.78), cap: '' });
      } catch {
        bad++;
      }
      URL.revokeObjectURL(u);
    }
    saving = false;
    $('eSave').disabled = !ready;
    if (draft === d) {
      if (tab === 'photos') drawEdit();
      note(
        bad
          ? `${bad} could not be added. Export those as JPEG and try again.`
          : 'Photos added. Press Save to keep them.',
      );
    }
  }
  const saveNote = () =>
    !ready
      ? 'Getting ready, one moment'
      : shared()
        ? 'Everyone with access sees changes after Save'
        : 'Your changes stay on this phone or computer';
  function openEdit() {
    draft = JSON.parse(JSON.stringify(cfg));
    show('edit');
    drawEdit();
    $('eSave').disabled = !ready;
    note(saveNote());
  }
  function closeEdit() {
    show('edit', false);
    draft = null;
  }
  $('openEdit1').onclick = () => {
    tab = cfg.photos.length ? 'people' : 'photos';
    openEdit();
  };
  $('openEdit2').onclick = openEdit;
  $('eX').onclick = closeEdit;
  $('eSave').onclick = async () => {
    if (saving || !draft) return;
    ['a', 'b'].forEach((k) => (draft[k].name = clip(draft[k].name, 24).trim() || DEFAULTS[k].name));
    if (isNaN(new Date(draft.date))) return note('Pick a date and time first');
    const c = merge(JSON.parse(JSON.stringify(draft)));
    saving = true;
    $('eSave').disabled = true;
    note('Saving');
    try {
      if (shared()) await db.doc('island/config').set(c);
      else {
        localStorage.setItem(KEY, JSON.stringify(c));
        mine = c;
      }
      cfg = c;
      lastN = null;
      festive = 0;
      await apply();
      todo();
      note('Saved');
    } catch (e) {
      note(
        e?.name === 'QuotaExceededError'
          ? 'Too many photos for this phone. Remove a few and save again.'
          : 'Could not save. Please try again.',
      );
    }
    saving = false;
    $('eSave').disabled = false;
  };

  /* ---------- go ---------- */
  await Promise.race([
    Promise.all(['700 64px "Baloo 2"', '30px Mali'].map((f) => document.fonts.load(f))).catch(
      () => {},
    ),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  await apply(true);
  show('who');
  let prev = performance.now(),
    T0 = 0;
  const frame = (n) => {
    const dt = Math.min(0.05, (n - prev) / 1000);
    prev = n;
    T0 += dt;
    step(dt, T0);
    W.render(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__island = {
    P,
    plantOne,
    blow,
    startStars,
    get game() {
      return game;
    },
    look: () => look,
    step,
    begin,
    doAct,
    openPhoto,
    startQuiz,
    openEdit,
    get yaw() {
      return yaw;
    },
    set yaw(v) {
      yaw = v;
    },
    go(x, z) {
      P[me].x = x;
      P[me].z = z;
      P[other()].x = x + 1;
      P[other()].z = z;
    },
  };
  // Set by together/link.js when the island is served for two devices.
  const link = window.IslandLink;
  if (link) {
    const status = (m) => {
      $('link').textContent = m;
      show('link', !!m);
    };
    link.use('room').then((r) => {
      room = r;
      if (!r) return undefined;
      r.onPeers(peers, () => {
        room = null;
        live = null;
      });
      if (started) begin(me, true);
    });
    link.use('assets').then((a) => (assets = a));
    const settle = () => {
      if (ready) return;
      ready = true;
      if (!$('edit').hidden) {
        $('eSave').disabled = saving;
        note(saveNote());
      }
    };
    setTimeout(settle, 6000);
    const [store, u] = await Promise.all([link.use('db'), link.use('user')]);
    canEdit = (await u?.canEdit?.()) ?? false;
    db = store;
    if (!db) return settle();
    db.doc('island/config').onSnapshot((s) => {
      if (s.exists && !saving && (canEdit || !mine)) {
        cfg = merge(s.data());
        apply();
        if (started) todo();
      }
      if (!s.metadata?.fromCache) settle();
    }, settle);
  }
})();
