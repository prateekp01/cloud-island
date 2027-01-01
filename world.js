/* The 3D island: scenery, characters, sky names, fireworks. app.js drives it through window.World. */
window.World = (() => {
  const T = THREE;
  if (T.ColorManagement) T.ColorManagement.legacyMode = false;
  const TAU = Math.PI * 2,
    V = (x, y, z) => new T.Vector3(x, y, z);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rr = (a, b) => a + rnd() * (b - a);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.getElementById('scene');
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.fog = new T.Fog(0xd88fb4, 60, 260);
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 600);

  /* ---------- helpers ---------- */
  const std = (color, o = {}) =>
    new T.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...o });
  const glow = (color, k = 1) => {
    const m = new T.MeshBasicMaterial({ color });
    m.color.multiplyScalar(k);
    return m;
  };
  function mesh(geo, mat, parent, x = 0, y = 0, z = 0, shadow = true) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    parent.add(m);
    return m;
  }
  function tex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function instanced(geo, mat, items, parent = scene, shadow = true) {
    const im = new T.InstancedMesh(geo, mat, items.length),
      o = new T.Object3D(),
      c = new T.Color();
    items.forEach((it, i) => {
      o.position.set(...it.p);
      o.rotation.set(...(it.r || [0, 0, 0]));
      Array.isArray(it.s) ? o.scale.set(...it.s) : o.scale.setScalar(it.s ?? 1);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      if (it.c != null) im.setColorAt(i, c.set(it.c));
    });
    im.castShadow = im.receiveShadow = shadow;
    im.frustumCulled = false;
    parent.add(im);
    return im;
  }
  const softDot = tex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.25, 'rgba(255,255,255,.55)');
    r.addColorStop(0.6, 'rgba(255,255,255,.12)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  function halo(color, size, x, y, z, op = 0.5, parent = scene) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: softDot,
        color,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: op,
        fog: false,
      }),
    );
    s.scale.setScalar(size);
    s.position.set(x, y, z);
    parent.add(s);
    return s;
  }
  const edge = (a) => 30 + 1.4 * Math.sin(3 * a + 0.6) + 0.9 * Math.sin(5 * a + 1);
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const onPier = (x, z) => Math.abs(x) < 1.5 && z > 25 && z < 40.4;
  const hAt = (x, z) =>
    Math.hypot(x - 18, z) < 3.8
      ? Math.hypot(x - 17.7, Math.abs(z) - 1.3) < 0.85
        ? 0.38
        : 0.22
      : onPier(x, z)
        ? 0.13
        : 0.04;
  const ticks = []; // functions run every frame (t, dt)
  const solids = []; // circles nobody can walk through

  /* ---------- light ---------- */
  scene.add(new T.HemisphereLight(0xc9b8ff, 0xd98fae, 0.62));
  const key = new T.DirectionalLight(0xffe3d0, 0.78);
  key.position.set(12, 24, 16);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.04;
  Object.assign(key.shadow.camera, {
    left: -26,
    right: 26,
    top: 26,
    bottom: -26,
    near: 1,
    far: 70,
  });
  scene.add(key);
  const rim = new T.DirectionalLight(0xffb3d9, 0.5);
  rim.position.set(-16, 20, -40);
  scene.add(rim);
  const moonLight = new T.PointLight(0xffe0a0, 0.8, 20, 1.6);
  moonLight.position.set(6, 4, -10);
  scene.add(moonLight);
  const coupleLight = new T.PointLight(0xffd0e0, 0.22, 9, 1.6);
  scene.add(coupleLight);
  const starGeo = (r, d = 0.16) => {
    const s = new T.Shape();
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * TAU + Math.PI / 2,
        k = i % 2 ? r * 0.52 : r;
      i ? s.lineTo(Math.cos(a) * k, Math.sin(a) * k) : s.moveTo(Math.cos(a) * k, Math.sin(a) * k);
    }
    const g = new T.ExtrudeGeometry(s, {
      depth: d * r,
      bevelEnabled: true,
      bevelThickness: r * 0.16,
      bevelSize: r * 0.14,
      bevelSegments: 4,
    });
    g.center();
    return g;
  };
  const heartShape = (r) => {
    const s = new T.Shape();
    for (let i = 0; i <= 50; i++) {
      const t = (i / 50) * TAU,
        x = (16 * Math.sin(t) ** 3 * r) / 16,
        y =
          ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * r) /
          16;
      i ? s.lineTo(x, y) : s.moveTo(x, y);
    }
    return s;
  };

  /* ---------- sky ---------- */
  const sky = new T.Mesh(
    new T.SphereGeometry(400, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { t: { value: 0 } },
      vertexShader:
        'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform float t;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
        vec3 c=mix(vec3(.78,.34,.36),vec3(.42,.16,.40),smoothstep(0.,.17,y));
        c=mix(c,vec3(.115,.075,.33),smoothstep(.12,.38,y));c=mix(c,vec3(.035,.03,.17),smoothstep(.35,.85,y));
        vec2 q=v.xz/(y+.25);float w=n(q*1.2+vec2(t*.012,0.))*.6+n(q*2.9-vec2(t*.018,0.))*.4;
        vec3 au=mix(vec3(.10,.30,.32),vec3(.34,.12,.30),n(q*.7));c+=au*smoothstep(.48,.85,w)*smoothstep(.12,.32,y)*(1.-smoothstep(.45,.9,y))*.5;
        gl_FragColor=vec4(c,1.);}`,
    }),
  );
  scene.add(sky);
  ticks.push((t) => (sky.material.uniforms.t.value = t));
  const pointMat = (extra = {}) =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { t: { value: 0 }, px: { value: 1 }, k: { value: 1 }, ...extra },
      vertexShader: `attribute float sz;attribute vec3 col;attribute float ph;uniform float t,px;varying vec3 c;varying float a;
      void main(){c=col;a=.55+.45*sin(t*1.7+ph);vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=sz*px/-m.z;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 c;varying float a;uniform float k;void main(){float r=length(gl_PointCoord-.5)*2.;float f=pow(max(0.,1.-r),2.2);gl_FragColor=vec4(c*k*(f*2.6),f*a);}`,
    });
  const pointMats = [];
  function points(list, parent = scene) {
    const g = new T.BufferGeometry(),
      c = new T.Color();
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        list.flatMap((p) => p.p),
        3,
      ),
    );
    g.setAttribute(
      'sz',
      new T.Float32BufferAttribute(
        list.map((p) => p.s),
        1,
      ),
    );
    g.setAttribute(
      'ph',
      new T.Float32BufferAttribute(
        list.map(() => Math.random() * TAU),
        1,
      ),
    );
    g.setAttribute(
      'col',
      new T.Float32BufferAttribute(
        list.flatMap((p) => {
          c.set(p.c);
          return [c.r, c.g, c.b];
        }),
        3,
      ),
    );
    const m = pointMat();
    pointMats.push(m);
    const o = new T.Points(g, m);
    o.frustumCulled = false;
    parent.add(o);
    return o;
  }
  points(
    Array.from({ length: 1000 }, () => {
      const a = rnd() * TAU,
        y = rr(0.14, 1),
        r = Math.sqrt(1 - y * y);
      return {
        p: [Math.cos(a) * r * 340, y * 340, Math.sin(a) * r * 340],
        s: rr(600, 2100),
        c: ['#fff3c9', '#ffd3e6', '#d5e6ff'][Math.floor(rnd() * 3)],
      };
    }),
  );
  // ringed planet
  const planet = new T.Group();
  planet.position.set(78, 74, -190);
  planet.rotation.set(0.35, 0, -0.35);
  scene.add(planet);
  mesh(
    new T.SphereGeometry(9, 40, 28),
    new T.MeshBasicMaterial({
      fog: false,
      map: tex(16, 256, (g, w, h) => {
        const c = g.createLinearGradient(0, 0, 0, h);
        ['#ffd9e6', '#ffb9cf', '#ffe3c4', '#f7a6c8', '#cfa8f0', '#a98fe6'].forEach((x, i) =>
          c.addColorStop(i / 5, x),
        );
        g.fillStyle = c;
        g.fillRect(0, 0, w, h);
      }),
    }),
    planet,
    0,
    0,
    0,
    false,
  );
  {
    const r = mesh(
      new T.RingGeometry(11.5, 17, 80),
      new T.MeshBasicMaterial({
        color: 0xffe2b8,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.55,
        fog: false,
      }),
      planet,
      0,
      0,
      0,
      false,
    );
    r.rotation.x = Math.PI / 2 - 0.25;
  }
  halo(0xffb0d0, 60, 78, 74, -196, 0.2);
  // shooting stars
  const shoot = halo(0xffffff, 1, 0, -99, 0, 0);
  let shootT = 3,
    shootV = V(0, 0, 0);
  const trail = Array.from({ length: 9 }, (_, i) =>
    halo(0xffe6f2, 3.4 - i * 0.33, 0, -99, 0, 0.8 - i * 0.085),
  );
  ticks.push((t, dt) => {
    shootT -= dt;
    if (shootT < 0) {
      shootT = 5 + Math.random() * 6;
      shoot.position.set((Math.random() - 0.3) * 130, 62 + Math.random() * 30, -120);
      shootV.set(-46, -19, 0);
      trail.forEach((s) => s.position.copy(shoot.position));
    }
    shoot.position.addScaledVector(shootV, dt);
    for (let i = trail.length - 1; i > 0; i--) trail[i].position.lerp(trail[i - 1].position, 0.42);
    trail[0].position.copy(shoot.position);
  });

  /* ---------- sea of clouds ---------- */
  const puffG = new T.SphereGeometry(1, 24, 18);
  {
    const L = [],
      cols = ['#ffe6ee', '#f6d3e8', '#e6d0f7', '#fff3ea', '#ffd9d9'];
    for (let i = 0; i < 520; i++) {
      const a = rnd() * TAU,
        r = 33 + Math.pow(rnd(), 1.6) * 130,
        s = rr(3, 7) * (1 + r / 120);
      L.push({
        p: [Math.cos(a) * r, -5.2 - rr(0, 2) - r * 0.012, Math.sin(a) * r],
        s: [s * rr(1, 1.7), s * rr(0.5, 0.8), s * rr(1, 1.7)],
        c: cols[i % 5],
      });
    }
    const far = instanced(
      puffG,
      std(0xffffff, { roughness: 1, emissive: 0x7a3a66, emissiveIntensity: 0.3 }),
      L,
      scene,
      false,
    );
    ticks.push((t) => {
      far.position.y = Math.sin(t * 0.3) * 0.25;
      far.rotation.y = t * 0.0025;
    });
    const E = [];
    for (let i = 0; i < 150; i++) {
      const a = (i / 150) * TAU,
        r = edge(a) + rr(-0.9, 1.6),
        s = rr(1.1, 2.1);
      if (Math.abs(Math.cos(a) * r) < 3.2 && Math.sin(a) > 0) continue;
      E.push({
        p: [Math.cos(a) * r, -0.75 + rr(-0.25, 0.2), Math.sin(a) * r],
        s: [s * 1.25, s * 0.8, s * 1.25],
        c: cols[i % 5],
      });
    }
    instanced(
      puffG,
      std(0xffffff, { roughness: 1, emissive: 0x6a4070, emissiveIntensity: 0.3 }),
      E,
    );
  }
  mesh(
    new T.CircleGeometry(390, 48).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xe9a7c4 }),
    scene,
    0,
    -7.4,
    0,
    false,
  );
  // little floating islands
  [
    [-46, 5, -44, 3.4],
    [48, 9, -58, 4],
    [-62, 13, -10, 3],
    [60, 4, 2, 3.4],
    [-22, 15, -78, 3.6],
  ].forEach(([x, y, z, k], n) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(k);
    scene.add(g);
    mesh(new T.ConeGeometry(1, 1.7, 9), std(0xb79ad6), g, 0, -0.85, 0, false).rotation.x = Math.PI;
    mesh(new T.CylinderGeometry(1.05, 1, 0.25, 24), std(0xa8dcc0), g, 0, 0.05, 0, false);
    mesh(new T.CylinderGeometry(0.06, 0.09, 0.6, 8), std(0x9a7090), g, 0.2, 0.45, 0, false);
    [
      [0.2, 0.95, 0, 0.42],
      [0.48, 0.8, 0.1, 0.27],
      [-0.08, 0.82, 0.05, 0.28],
    ].forEach(([a, b, c, r]) =>
      mesh(puffG, std([0xffb7d0, 0xc9b2f5, 0xffd9b8][n % 3]), g, a, b, c, false).scale.setScalar(r),
    );
    ticks.push((t) => {
      g.position.y = y + Math.sin(t * 0.5 + n) * 0.6;
    });
  });

  /* ---------- ground ---------- */
  const GW = 84;
  const groundTex = tex(2048, 2048, (g, S) => {
    const k = S / GW,
      X = (v) => S / 2 + v * k;
    g.fillStyle = '#9fe0b0';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = [
        'rgba(200,240,210,.3)',
        'rgba(130,198,178,.3)',
        'rgba(214,232,196,.28)',
        'rgba(190,214,240,.16)',
      ][i % 4];
      g.beginPath();
      g.ellipse(rnd() * S, rnd() * S, rr(20, 120), rr(20, 80), rnd() * 3, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = [
        'rgba(255,255,255,.5)',
        'rgba(255,190,212,.6)',
        'rgba(255,240,180,.55)',
        'rgba(120,190,165,.5)',
      ][i % 4];
      g.beginPath();
      g.arc(rnd() * S, rnd() * S, rr(1, 2.4), 0, TAU);
      g.fill();
    }
    const path = (pts) => {
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1],
          [bx, bz] = pts[i],
          L = Math.hypot(bx - ax, bz - az);
        for (let s = 0; s < L; s += 1.05) {
          const n = Math.round(s / 1.05),
            o = n % 2 ? 0.34 : -0.34,
            x = ax + ((bx - ax) * s) / L - ((bz - az) / L) * o,
            z = az + ((bz - az) * s) / L + ((bx - ax) / L) * o;
          g.fillStyle = 'rgba(96,150,140,.4)';
          g.beginPath();
          g.ellipse(X(x), X(z) + 3, 0.56 * k, 0.5 * k, 0, 0, TAU);
          g.fill();
          g.fillStyle = ['#fff4e6', '#ffe1ea', '#eee2ff'][n % 3];
          g.beginPath();
          g.ellipse(X(x), X(z), 0.55 * k, 0.48 * k, rnd(), 0, TAU);
          g.fill();
        }
      }
    };
    path([
      [0, 7],
      [0, 26],
    ]);
    path([
      [-7, 0],
      [-26, 0],
    ]);
    path([
      [7, 0],
      [15, 0],
    ]);
    path([
      [-5, 5],
      [-8.4, 10],
    ]);
    path([
      [3.6, -6],
      [6, -10.5],
    ]);
    path([
      [-3, -6.5],
      [-6.3, -13],
    ]);
    path([
      [5, 5],
      [8, 8],
    ]);
  });
  {
    const R = 60,
      S = 128,
      pos = [],
      uv = [],
      idx = [];
    for (let i = 0; i <= R; i++)
      for (let j = 0; j <= S; j++) {
        const a = (j / S) * TAU,
          e = edge(a),
          r = (i / R) * (e + 5),
          x = Math.cos(a) * r,
          z = Math.sin(a) * r;
        pos.push(x, -smooth(e - 1.6, e + 4.6, r) * 6.5, z);
        uv.push(0.5 + x / GW, 0.5 - z / GW);
      }
    for (let i = 0; i < R; i++)
      for (let j = 0; j < S; j++) {
        const a = i * (S + 1) + j,
          b = a + S + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    mesh(
      g,
      std(0xffffff, {
        map: groundTex,
        roughness: 0.95,
        emissive: 0x1d5a3c,
        emissiveIntensity: 0.32,
      }),
      scene,
    ).castShadow = false;
  }
  // heart plaza
  {
    const g = new T.ShapeGeometry(heartShape(7.6), 40);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) / 17, 0.5 - p.getZ(i) / 17);
    mesh(
      g,
      std(0xe2d6e2, {
        roughness: 0.9,
        map: tex(2048, 2048, (c, S) => {
          const k = S / 17;
          c.fillStyle = '#ffd3e0';
          c.fillRect(0, 0, S, S);
          for (let y = 0; y < 17; y++)
            for (let x = 0; x < 17; x++) {
              c.fillStyle =
                (x + y) % 2
                  ? '#fff6ee'
                  : ['#ffcfde', '#e6d5ff', '#ffe3c9', '#d3ecff'][(x * 3 + y * 5) % 4];
              c.beginPath();
              c.roundRect(x * k + 4, y * k + 4, k - 8, k - 8, 22);
              c.fill();
              if (!((x + y) % 2)) {
                c.save();
                c.translate(x * k + k / 2, y * k + k / 2 - 2);
                c.fillStyle = 'rgba(255,255,255,.75)';
                c.beginPath();
                for (let i = 0; i < 30; i++) {
                  const t = (i / 30) * TAU;
                  c.lineTo(
                    16 * Math.sin(t) ** 3 * 1.3,
                    -(
                      13 * Math.cos(t) -
                      5 * Math.cos(2 * t) -
                      2 * Math.cos(3 * t) -
                      Math.cos(4 * t)
                    ) * 1.3,
                  );
                }
                c.fill();
                c.restore();
              }
            }
        }),
      }),
      scene,
      0,
      0.05,
      0,
    ).castShadow = false;
    const c = new T.CatmullRomCurve3(
      heartShape(7.75)
        .getPoints(60)
        .map((q) => V(q.x, 0, -q.y)),
      true,
    );
    mesh(new T.TubeGeometry(c, 160, 0.13, 8, true), std(0xffb3cc), scene, 0, 0.06, 0);
  }

  /* ---------- lamps and fairy lights ---------- */
  const glowMat = new T.MeshBasicMaterial({
    map: softDot,
    color: 0xffb98a,
    blending: T.AdditiveBlending,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const pools = [],
    lamps = [
      [3.4, 15.5],
      [-3.4, 15.5],
      [2.6, 22],
      [-2.6, 22],
      [-15, 5.4],
      [-21, -5.8],
      [-21, 6],
      [13.5, -7.6],
      [13.5, 7.4],
      [22, -5.6],
      [22, 6],
      [12, 12],
      [-13, 14],
      [2.4, -18],
    ];
  const cream = std(0xfff1e4),
    lilac = std(0xc9b2f0),
    pinkM = std(0xffb3cc),
    wood = std(0xc79a94);
  lamps.forEach(([x, z]) => {
    solids.push([x, z, 0.28]);
    pools.push({ p: [x, 0.08, z], s: 6 });
  });
  instanced(
    new T.CylinderGeometry(0.055, 0.075, 2.2, 10),
    cream,
    lamps.map(([x, z]) => ({ p: [x, 1.1, z] })),
  );
  const lampStars = lamps.map(([x, z], i) => {
    const m = mesh(
      starGeo(0.34),
      glow([0xffd98a, 0xffb3cc, 0xcdbcff][i % 3], 1.35),
      scene,
      x,
      2.55,
      z,
      false,
    );
    halo([0xffc56b, 0xff9dbd, 0xb39dff][i % 3], 2.4, x, 2.55, z, 0.32);
    return m;
  });
  ticks.push((t) =>
    lampStars.forEach((m, i) => {
      m.rotation.y = t * 0.6 + i;
    }),
  );
  const posts = Array.from({ length: 7 }, (_, i) => {
      const a = Math.PI * (1.08 + (i * 0.84) / 6);
      return V(Math.cos(a) * 11.4, 4.6, Math.sin(a) * 11.4 + 1.5);
    }),
    bulbs = [],
    wire = [];
  instanced(
    new T.CylinderGeometry(0.06, 0.09, 4.7, 10),
    cream,
    posts.map((p) => ({ p: [p.x, 2.35, p.z] })),
  );
  posts.forEach((p) => solids.push([p.x, p.z, 0.28]));
  for (let i = 0; i < 6; i++) {
    let prev = null;
    for (let j = 0; j <= 12; j++) {
      const f = j / 12,
        p = posts[i].clone().lerp(posts[i + 1], f);
      p.y -= 3.4 * f * (1 - f);
      if (prev) wire.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
      prev = p;
      if (j % 12)
        bulbs.push({
          p: [p.x, p.y - 0.14, p.z],
          r: [0, j, 0],
          c: ['#ffd98a', '#ffa9c6', '#c4b0ff', '#a8e6e0'][j % 4],
        });
    }
  }
  const bulbMat = glow(0xffffff, 1.4);
  instanced(starGeo(0.13), bulbMat, bulbs, scene, false);
  ticks.push((t) => bulbMat.color.setScalar(1.3 + 0.2 * Math.sin(t * 1.3)));
  {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(wire, 3));
    scene.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xb48fc0 })));
  }

  /* ---------- mushroom houses ---------- */
  let hourHand, minHand, secHand;
  const arch = (w, h) => {
    const s = new T.Shape();
    s.moveTo(-w, 0);
    s.lineTo(-w, h);
    s.absarc(0, h, w, Math.PI, 0, true);
    s.lineTo(w, 0);
    return new T.ShapeGeometry(s, 18);
  };
  function mushroom(x, z, k, cap, face, home) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(k);
    g.rotation.y = face;
    scene.add(g);
    solids.push([x, z, 1.75 * k]);
    mesh(
      new T.LatheGeometry(
        new T.SplineCurve(
          [
            [1.5, 0],
            [1.62, 0.5],
            [1.35, 1.6],
            [1.12, 2.7],
            [1.2, 3.3],
          ].map((p) => new T.Vector2(...p)),
        ).getPoints(24),
        36,
      ),
      cream,
      g,
    );
    const prof = [
      [1.0, 3.05],
      [2.3, 2.75],
      [2.95, 2.9],
      [3.0, 3.3],
      [2.55, 4.2],
      [1.6, 4.95],
      [0.6, 5.3],
      [0, 5.34],
    ].map((p) => new T.Vector2(...p));
    mesh(
      new T.LatheGeometry(new T.SplineCurve(prof).getPoints(40), 44),
      std(cap, { roughness: 0.55 }),
      g,
    );
    [
      [0, 0.25, 0.5],
      [0.75, 0.62, 0.42],
      [1.6, 0.55, 0.5],
      [2.45, 0.7, 0.36],
      [3.3, 0.6, 0.46],
      [4.1, 0.72, 0.4],
      [4.9, 0.55, 0.5],
      [5.6, 0.75, 0.34],
      [0.4, 0.95, 0.3],
      [2, 0.98, 0.3],
      [3.7, 0.95, 0.3],
      [5.2, 0.98, 0.3],
    ].forEach(([a, f, r]) => {
      const R = 3.0 * Math.sin((f * Math.PI) / 2 + 0.02),
        y = 3.25 + 2.06 * Math.cos((f * Math.PI) / 2);
      const d = mesh(puffG, std(0xfffaf2), g, Math.sin(a) * R * 0.97, y, Math.cos(a) * R * 0.97);
      const n = V((Math.sin(a) * R) / 9, (y - 3.2) / 4.2, (Math.cos(a) * R) / 9).normalize();
      d.quaternion.setFromUnitVectors(V(0, 0, 1), n);
      d.scale.set(r, r, 0.17);
    });
    if (!home) return g;
    mesh(arch(0.5, 0.75), std(0xb98ad0), g, 0, 0.02, 1.63, false).rotation.x = -0.05;
    mesh(arch(0.4, 0.7), std(0xff9dbd), g, 0, 0.03, 1.67, false).rotation.x = -0.05;
    mesh(new T.SphereGeometry(0.05, 10, 8), std(0xffd98a), g, 0.24, 0.65, 1.7, false);
    [-1, 1].forEach((s) => {
      const w = new T.Group();
      w.position.set(s * 0.92, 1.75, 0.98);
      w.rotation.y = s * 0.75;
      g.add(w);
      mesh(new T.CircleGeometry(0.3, 24), std(0xb98ad0), w, 0, 0, 0.0, false);
      mesh(new T.CircleGeometry(0.23, 24), glow(0xffcf80, 1.15), w, 0, 0, 0.02, false);
      mesh(new T.BoxGeometry(0.46, 0.035, 0.02), cream, w, 0, 0, 0.03, false);
      mesh(new T.BoxGeometry(0.035, 0.46, 0.02), cream, w, 0, 0, 0.03, false);
      halo(0xffb060, 1.5, 0, 0, 0.25, 0.3, w);
    });
    return g;
  }
  {
    const g = mushroom(-6.6, -17.4, 1.75, 0xff8fae, 0.32, true),
      f = new T.Group();
    f.position.set(0, 2.32, 1.42);
    f.rotation.x = -0.08;
    g.add(f); // cat clock
    mesh(new T.CylinderGeometry(0.62, 0.62, 0.14, 40).rotateX(Math.PI / 2), lilac, f, 0, 0, 0);
    [-1, 1].forEach((s) => {
      const e = mesh(new T.ConeGeometry(0.22, 0.36, 4), lilac, f, s * 0.4, 0.6, 0);
      e.rotation.z = -s * 0.42;
    });
    mesh(
      new T.CircleGeometry(0.52, 40),
      new T.MeshBasicMaterial({
        map: tex(256, 256, (c) => {
          c.fillStyle = '#fff6e6';
          c.fillRect(0, 0, 256, 256);
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU;
            c.fillStyle = i % 3 ? '#c9b2f0' : '#ff8fae';
            c.beginPath();
            c.arc(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104, i % 3 ? 6 : 11, 0, TAU);
            c.fill();
          }
        }),
      }),
      f,
      0,
      0,
      0.08,
      false,
    );
    const hand = (w, l, c, z) => {
      const o = new T.Group();
      o.position.z = z;
      f.add(o);
      mesh(new T.CapsuleGeometry(w, l, 4, 8), std(c), o, 0, l / 2, 0, false);
      return o;
    };
    hourHand = hand(0.028, 0.22, 0x6a4c93, 0.1);
    minHand = hand(0.02, 0.34, 0x6a4c93, 0.115);
    secHand = hand(0.01, 0.38, 0xff6f9a, 0.13);
  }
  mushroom(-14.5, -11, 1.05, 0xc4a8f5, 0.7, true);
  mushroom(15.5, -13, 1.15, 0xffc48f, -0.7, true);
  [
    [-11.2, -13.6, 0.3, 0xffb3cc],
    [-10.2, -15, 0.2, 0xffd9a8],
    [11.6, -15.5, 0.32, 0xc4a8f5],
    [-15, 12, 0.34, 0xff9dbd],
    [-16.2, 13, 0.22, 0xa8dcd8],
    [16.8, 11, 0.36, 0xff9dbd],
    [18, 12.2, 0.22, 0xffd9a8],
    [8, 18, 0.28, 0xc4a8f5],
    [-6, 19.5, 0.3, 0xffc48f],
  ].forEach(([x, z, k, c], i) => mushroom(x, z, k, c, i, false));

  /* ---------- moon cradle ---------- */
  const cradle = new T.Group();
  cradle.position.set(6, 0.3, -13);
  scene.add(cradle);
  solids.push([6, -13, 1.5]);
  let rideT = null,
    ridden = 0;
  {
    const s = new T.Shape();
    s.absarc(0, 2.6, 2.6, 0.533, Math.PI - 0.533, true);
    s.absarc(0, 3.7, 2.25, Math.PI - 0.0987, TAU + 0.0987, false);
    const g = new T.ExtrudeGeometry(s, {
      depth: 0.75,
      bevelEnabled: true,
      bevelThickness: 0.2,
      bevelSize: 0.16,
      bevelSegments: 6,
      curveSegments: 48,
    });
    g.translate(0, 0, -0.375);
    const m = std(0xffe9b0, { roughness: 0.6, emissive: 0xffc860, emissiveIntensity: 0.42 });
    mesh(g, m, cradle);
    const cu = mesh(new T.SphereGeometry(1, 24, 16), std(0xff9dbd), cradle, 0, 1.42, 0);
    cu.scale.set(1.05, 0.2, 0.5);
    halo(0xffd080, 9, 0, 2.2, -0.8, 0.26, cradle);
    [
      [-2.2, 3.9],
      [2.2, 3.9],
    ].forEach(([x, y], i) => {
      for (let j = 1; j < 4; j++) {
        const st = mesh(
          starGeo(0.11 + j * 0.02),
          glow([0xffd98a, 0xffa9c6, 0xc4b0ff][j - 1], 1.4),
          cradle,
          x,
          y - j * 0.42,
          0,
          false,
        );
        st.rotation.y = i + j;
      }
    });
  }
  ticks.push((t, dt) => {
    const up = rideT === null ? 0 : smooth(0, 6, rideT) * 6.2 * (1 - smooth(20, 25.5, rideT));
    ridden += (up - ridden) * Math.min(1, dt * 5);
    cradle.position.y = 0.3 + ridden + Math.sin(t * 1.1) * 0.07;
    cradle.rotation.z = Math.sin(t * 0.85) * (0.035 + ridden * 0.011);
  });
  const ride = (v) => {
      rideT = v;
    },
    seat = (side) => {
      const a = cradle.rotation.z,
        lx = side * 0.4,
        ly = 1.98;
      return {
        x: cradle.position.x + lx * Math.cos(a) - ly * Math.sin(a),
        y: cradle.position.y + ly * Math.cos(a) + lx * Math.sin(a) - 0.42,
        z: cradle.position.z + 0.16,
      };
    };

  /* ---------- trees and flowers ---------- */
  const trunks = [],
    puffs = [],
    tufts = [],
    blooms = [];
  const free = (x, z, m = 0) =>
    Math.hypot(x, z) > 9 + m &&
    !(Math.abs(x) < 3.4 + m && z > 0) &&
    !(x < -7 && x > -27 && Math.abs(z) < 4.6 + m) &&
    !(x > 7 && x < 24 && Math.abs(z) < 5.4 + m) &&
    !(Math.abs(x) < 9 + m && z < -6 && z > -22) &&
    Math.hypot(x + 9, z - 11) > 2.4 + m &&
    Math.hypot(x - 9.5, z - 9.5) > 3 + m;
  for (let i = 0, k = 0; i < 24 && k < 900; k++) {
    const a = rnd() * TAU,
      r = rr(14, 26.5),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (!free(x, z, 0.9) || solids.some((s) => Math.hypot(s[0] - x, s[1] - z) < s[2] + 2.3))
      continue;
    const s = rr(0.8, 1.3),
      h = 1.9 * s,
      pal = [
        ['#ffb7d0', '#ffc9dc', '#ffa3c4'],
        ['#cdb8f8', '#dccbff', '#b9a0f0'],
        ['#ffd9b8', '#ffe6cc', '#ffcba0'],
        ['#a9e3d6', '#c4f0e2', '#90d6c8'],
      ][i % 4];
    trunks.push({ p: [x, h / 2, z], s: [s, h, s] });
    solids.push([x, z, 0.45]);
    i++;
    [
      [0, 0.9, 0, 1.1],
      [0.7, 0.45, 0.25, 0.72],
      [-0.68, 0.5, 0.2, 0.75],
      [0.05, 0.45, -0.65, 0.78],
      [0.05, 1.65, 0, 0.62],
    ].forEach(([p, q, w, u], j) =>
      puffs.push({ p: [x + p * s, h + q * s, z + w * s], s: u * s, c: pal[j % 3] }),
    );
  }
  instanced(new T.CylinderGeometry(0.1, 0.19, 1, 9), std(0xa77f98), trunks);
  instanced(
    puffG,
    std(0xffffff, { roughness: 1, emissive: 0x503060, emissiveIntensity: 0.3 }),
    puffs,
  );
  for (let i = 0; i < 1300; i++) {
    const a = rnd() * TAU,
      r = rr(8.6, 28),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (!free(x, z, -0.9)) continue;
    if (i < 430)
      blooms.push({
        p: [x, 0.2, z],
        s: rr(0.7, 1.3),
        c: ['#ff9dbd', '#fff6ea', '#ffe08f', '#c4a8f5'][i % 4],
      });
    else
      tufts.push({
        p: [x, 0.12, z],
        s: [1, rr(0.7, 1.5), 1],
        r: [rr(-0.3, 0.3), rnd() * 3, rr(-0.3, 0.3)],
        c: ['#8fd0b0', '#bfe8c8', '#7cc4b0'][i % 3],
      });
  }
  instanced(
    puffG,
    std(0xffffff, { emissive: 0x442233 }),
    blooms.map((b) => ({ ...b, s: [b.s * 0.1, b.s * 0.075, b.s * 0.1] })),
    scene,
    false,
  );
  instanced(new T.ConeGeometry(0.045, 0.3, 4), std(0xffffff), tufts, scene, false);
  const petalN = 110,
    petal = instanced(
      new T.ShapeGeometry(heartShape(0.075), 6),
      new T.MeshBasicMaterial({ color: 0xffc2d8, side: T.DoubleSide }),
      Array.from({ length: petalN }, () => ({ p: [0, 0, 0] })),
      scene,
      false,
    ),
    pd = Array.from({ length: petalN }, () => [rr(-24, 24), rr(0, 8), rr(-24, 24), rnd() * 9]),
    po = new T.Object3D();
  ticks.push((t) => {
    if (calm && t > 1) return;
    pd.forEach(([x, y, z, s], i) => {
      po.position.set(
        x + Math.sin(t * 0.5 + s) * 1.6,
        8 - ((y + t * 0.38) % 8),
        z + Math.cos(t * 0.4 + s) * 1.4,
      );
      po.rotation.set(Math.sin(t + s), t * 0.8 + s, s);
      po.updateMatrix();
      petal.setMatrixAt(i, po.matrix);
    });
    petal.instanceMatrix.needsUpdate = true;
  });
  const flies = points(
    Array.from({ length: 110 }, () => {
      const a = rnd() * TAU,
        r = rr(4, 27);
      return {
        p: [Math.cos(a) * r, rr(0.4, 4), Math.sin(a) * r],
        s: 110,
        c: ['#ffe9a8', '#ffc4dc', '#d9ccff'][Math.floor(rnd() * 3)],
      };
    }),
  );
  ticks.push((t) =>
    flies.position.set(Math.sin(t * 0.3) * 0.5, Math.sin(t * 0.6) * 0.2, Math.cos(t * 0.25) * 0.5),
  );

  /* ---------- the garden the two of them plant ---------- */
  const GN = 120,
    gHide = { p: [0, -50, 0] },
    gStem = instanced(
      new T.CylinderGeometry(0.018, 0.025, 1, 6),
      std(0x6fbf9a),
      Array(GN).fill(gHide),
    ),
    gPet = instanced(
      puffG,
      std(0xffffff, { emissive: 0x552a3c }),
      Array(GN * 5).fill({ ...gHide, c: '#fff' }),
    ),
    gMid = instanced(puffG, glow(0xffd98a, 1.1), Array(GN).fill(gHide), scene, false),
    garden = [],
    go = new T.Object3D(),
    gc = new T.Color();
  function plant(x, z, c) {
    if (garden.some((g) => Math.abs(g.x - x) < 0.02 && Math.abs(g.z - z) < 0.02)) return;
    const g = { x, z, c, t: 0, i: garden.length % GN };
    if (garden.length >= GN) return;
    garden.push(g);
    for (let j = 0; j < 5; j++)
      gPet.setColorAt(
        g.i * 5 + j,
        gc.set(['#ff8fb4', '#ffffff', '#c4a4ff', '#ffc07a', '#8fd8f0', '#ffe27a'][c % 6]),
      );
    gPet.instanceColor.needsUpdate = true;
  }
  ticks.push((t, dt) => {
    let ch = false;
    garden.forEach((g) => {
      if (g.t > 2) return;
      ch = true;
      g.t += dt;
      const k = Math.min(1, g.t / 1.1),
        e = 1 + 1.9 * (k - 1) ** 3 + 0.9 * (k - 1) ** 2,
        h = 0.5 * e;
      go.rotation.set(0, 0, 0);
      go.position.set(g.x, h / 2, g.z);
      go.scale.set(1, Math.max(0.01, h), 1);
      go.updateMatrix();
      gStem.setMatrixAt(g.i, go.matrix);
      for (let j = 0; j < 5; j++) {
        const a = (j / 5) * TAU + g.i;
        go.position.set(g.x + Math.cos(a) * 0.11 * e, h + 0.02, g.z + Math.sin(a) * 0.11 * e);
        go.scale.set(0.085 * e, 0.04 * e, 0.085 * e);
        go.updateMatrix();
        gPet.setMatrixAt(g.i * 5 + j, go.matrix);
      }
      go.position.set(g.x, h + 0.045, g.z);
      go.scale.setScalar(Math.max(0.001, 0.055 * e));
      go.updateMatrix();
      gMid.setMatrixAt(g.i, go.matrix);
    });
    if (ch) [gStem, gPet, gMid].forEach((m) => (m.instanceMatrix.needsUpdate = true));
  });

  /* ---------- cake picnic ---------- */
  const flames = [],
    CAKE = [9.5, 9.5];
  {
    const g = new T.Group();
    g.position.set(CAKE[0], 0, CAKE[1]);
    g.rotation.y = -0.75;
    scene.add(g);
    solids.push([...CAKE, 0.75]);
    pools.push({ p: [CAKE[0], 0.1, CAKE[1]], s: 6 });
    mesh(
      new T.BoxGeometry(4.2, 0.05, 3.4),
      std(0xffffff, {
        map: tex(256, 256, (c) => {
          c.fillStyle = '#fff6ee';
          c.fillRect(0, 0, 256, 256);
          c.fillStyle = 'rgba(255,143,174,.5)';
          for (let i = 0; i < 4; i++) {
            c.fillRect(i * 64, 0, 32, 256);
            c.fillRect(0, i * 64, 256, 32);
          }
        }),
      }),
      g,
      0,
      0.05,
    ).castShadow = false;
    mesh(new T.CylinderGeometry(0.75, 0.82, 0.3, 32), cream, g, 0, 0.22);
    [
      [0.62, 0.42, 0xffc4d8, 0.58],
      [0.44, 0.36, 0xfff3e4, 0.97],
      [0.27, 0.3, 0xd9c6ff, 1.3],
    ].forEach(([r, h, c, y]) => {
      mesh(new T.CylinderGeometry(r, r, h, 36), std(c), g, 0, y);
      for (let i = 0; i < Math.round(r * 26); i++) {
        const a = (i / Math.round(r * 26)) * TAU;
        mesh(puffG, std(0xffffff), g, Math.cos(a) * r, y + h / 2, Math.sin(a) * r).scale.setScalar(
          0.065,
        );
      }
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      mesh(
        puffG,
        std(0xff5f88, { roughness: 0.4 }),
        g,
        Math.cos(a) * 0.53,
        1.0 - 0.13,
        Math.sin(a) * 0.53,
      ).scale.setScalar(0.075);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU,
        x = Math.cos(a) * 0.16,
        z = Math.sin(a) * 0.16;
      mesh(
        new T.CylinderGeometry(0.02, 0.02, 0.24, 8),
        std([0xff9dbd, 0xa8dcd8, 0xffd98a, 0xc4a8f5, 0xff9dbd][i]),
        g,
        x,
        1.56,
        z,
      );
      const f = new T.Group();
      f.position.set(x, 1.74, z);
      g.add(f);
      mesh(puffG, glow(0xffb84d, 2), f, 0, 0, 0, false).scale.set(0.032, 0.065, 0.032);
      halo(0xffa040, 0.7, 0, 0, 0, 0.5, f);
      flames.push(f);
    }
    [
      [-1.5, 0.5, 0xffb3cc],
      [1.5, 0.4, 0xc4a8f5],
    ].forEach(([x, z, c]) => {
      mesh(new T.CylinderGeometry(0.14, 0.1, 0.18, 16), std(c), g, x, 0.17, z);
      mesh(new T.CylinderGeometry(0.24, 0.2, 0.04, 20), cream, g, x, 0.08, z);
    });
  }
  const candles = (on) => flames.forEach((f) => (f.visible = on));
  ticks.push((t) =>
    flames.forEach((f, i) => f.scale.set(1, 1 + Math.sin(t * 13 + i * 2) * 0.14, 1)),
  );

  /* ---------- star basket and falling stars ---------- */
  {
    const g = new T.Group();
    g.position.set(10.5, 0, -5.4);
    g.rotation.y = -0.9;
    scene.add(g);
    solids.push([10.5, -5.4, 0.7]);
    mesh(new T.CylinderGeometry(0.58, 0.42, 0.62, 20), std(0xe2b08a), g, 0, 0.32);
    mesh(new T.TorusGeometry(0.58, 0.06, 8, 28).rotateX(Math.PI / 2), wood, g, 0, 0.63);
    mesh(new T.TorusGeometry(0.52, 0.04, 8, 28, Math.PI), wood, g, 0, 0.63);
    for (let i = 0; i < 7; i++) {
      const s = mesh(
        starGeo(0.19),
        glow([0xffd98a, 0xffb3cc, 0xcdbcff][i % 3], 1.25),
        g,
        Math.sin(i * 2.4) * 0.3,
        0.72 + (i % 2) * 0.1,
        Math.cos(i * 2.4) * 0.3,
        false,
      );
      s.rotation.set(i, i * 2, i);
    }
    halo(0xffd080, 2.6, 0, 0.9, 0, 0.35, g);
  }
  const falling = Array.from({ length: 14 }, (_, i) => {
    const m = mesh(
        starGeo(0.32),
        glow([0xffd98a, 0xffb3cc, 0xcdbcff, 0xa8e6e0][i % 4], 1.5),
        scene,
        0,
        -99,
        0,
        false,
      ),
      h = halo(0xffd080, 2.4, 0, 0, 0, 0.45, m);
    m.visible = false;
    const ringM = mesh(
      new T.RingGeometry(0.42, 0.52, 28).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }),
      scene,
      0,
      0.1,
      0,
      false,
    );
    ringM.visible = false;
    return { m, ringM };
  });
  const star = (i, on, x, y, z) => {
    const f = falling[i % 14];
    f.m.visible = f.ringM.visible = on;
    if (on) {
      f.m.position.set(x, y, z);
      f.m.rotation.y += 0.05;
      f.ringM.position.set(x, 0.12, z);
    }
  };

  /* ---------- kitten and bunny ---------- */
  function pet(kind, col, belly) {
    const r = new T.Group(),
      b = new T.Group();
    r.add(b);
    scene.add(r);
    const m = std(col, { emissive: col, emissiveIntensity: 0.12 }),
      w = std(belly),
      k = std(0x3a2840, { roughness: 0.3 }),
      pk = std(0xff9dbd);
    mesh(puffG, m, b, 0, 0.24, -0.06).scale.set(0.2, 0.2, 0.26);
    mesh(puffG, w, b, 0, 0.2, 0.05).scale.set(0.14, 0.15, 0.16);
    const h = new T.Group();
    h.position.set(0, 0.47, 0.13);
    b.add(h);
    mesh(puffG, m, h).scale.set(0.235, 0.205, 0.21);
    [-1, 1].forEach((s) => {
      const e = mesh(puffG, k, h, s * 0.09, 0.015, 0.185, false);
      e.scale.set(0.026, 0.036, 0.016);
      mesh(puffG, pk, h, s * 0.14, -0.05, 0.155, false).scale.set(0.035, 0.02, 0.015);
      mesh(
        puffG,
        new T.MeshBasicMaterial({ color: 0xffffff }),
        h,
        s * 0.09 + 0.008,
        0.03,
        0.2,
        false,
      ).scale.setScalar(0.009);
      mesh(puffG, m, b, s * 0.1, 0.05, 0.1).scale.set(0.06, 0.05, 0.09);
      mesh(puffG, m, b, s * 0.13, 0.05, -0.16).scale.set(0.07, 0.05, 0.1);
      if (kind === 'cat') {
        const c = mesh(new T.ConeGeometry(0.085, 0.16, 4), m, h, s * 0.14, 0.2, 0);
        c.rotation.z = -s * 0.25;
        const c2 = mesh(new T.ConeGeometry(0.05, 0.1, 4), pk, h, s * 0.14, 0.19, 0.03, false);
        c2.rotation.z = -s * 0.25;
      } else {
        const c = mesh(new T.CapsuleGeometry(0.05, 0.24, 6, 12), m, h, s * 0.09, 0.32, -0.02);
        c.rotation.z = -s * 0.16;
        mesh(
          new T.CapsuleGeometry(0.026, 0.18, 4, 8),
          pk,
          h,
          s * 0.092,
          0.32,
          0.025,
          false,
        ).rotation.z = -s * 0.16;
      }
    });
    mesh(puffG, pk, h, 0, -0.025, 0.21, false).scale.set(0.02, 0.014, 0.012);
    let tail;
    if (kind === 'cat') {
      tail = new T.Group();
      tail.position.set(0, 0.28, -0.28);
      b.add(tail);
      mesh(new T.CapsuleGeometry(0.032, 0.26, 6, 10), m, tail, 0, 0.15, 0);
    } else mesh(puffG, w, b, 0, 0.24, -0.32).scale.setScalar(0.085);
    return {
      r,
      b,
      h,
      tail,
      x: kind === 'cat' ? -2 : 2,
      z: 6,
      tx: 0,
      tz: 5,
      wait: 0,
      joy: 0,
      ph: 0,
    };
  }
  const pets = [pet('cat', 0xffd2a8, 0xfff6ea), pet('bunny', 0xfff3f6, 0xffffff)];
  function petStep(dt, t, m, o) {
    pets.forEach((p, i) => {
      const c = i ? o : m,
        far = Math.hypot(c.x - p.x, c.z - p.z);
      p.wait -= dt;
      if (far > 4 || p.wait < 0) {
        const a = Math.random() * TAU;
        p.tx = c.x + Math.cos(a) * 1.7;
        p.tz = c.z + Math.sin(a) * 1.7;
        p.wait = far > 4 ? 0.8 : 2.5 + Math.random() * 4;
      }
      const dx = p.tx - p.x,
        dz = p.tz - p.z,
        d = Math.hypot(dx, dz),
        go = d > 0.15 && p.joy <= 0;
      if (go) {
        const s = Math.min(far > 5 ? 5 : 2.4, d * 3);
        [p.x, p.z] = walk(p.x + (dx / d) * s * dt, p.z + (dz / d) * s * dt);
        p.ry = Math.atan2(dx, dz);
      } else p.ry = Math.atan2(c.x - p.x, c.z - p.z);
      p.joy = Math.max(0, p.joy - dt);
      p.ph += dt * (p.joy > 0 ? 12 : go ? 11 : 0);
      p.r.position.set(p.x, hAt(p.x, p.z), p.z);
      let q = ((((p.ry - p.r.rotation.y) % TAU) + TAU * 1.5) % TAU) - Math.PI;
      p.r.rotation.y += q * Math.min(1, dt * 8);
      p.b.position.y =
        go || p.joy > 0 ? Math.abs(Math.sin(p.ph)) * (p.joy > 0 ? 0.28 : i ? 0.2 : 0.07) : 0;
      p.h.rotation.z = Math.sin(t * 1.3 + i * 2) * 0.12;
      if (p.tail) p.tail.rotation.z = Math.sin(t * 3) * 0.5;
    });
  }

  /* ---------- rainbow bridge ---------- */
  {
    const pl = [],
      c = ['#ffb3cc', '#ffd0b0', '#fff0b8', '#c0ecd0', '#b8dcf8', '#d4c0fa'];
    for (let z = 24.6, i = 0; z < 41; z += 0.5, i++) pl.push({ p: [0, 0.06, z], c: c[i % 6] });
    instanced(new T.BoxGeometry(3.4, 0.12, 0.44), std(0xffffff), pl);
  }
  [27, 30.4, 33.8, 37.2, 40.6].forEach((z, i) =>
    [-1.7, 1.7].forEach((x) => {
      mesh(new T.CylinderGeometry(0.06, 0.07, 0.95, 9), cream, scene, x, 0.5, z);
      mesh(
        starGeo(0.17),
        glow([0xffd98a, 0xffb3cc, 0xcdbcff][i % 3], 1.4),
        scene,
        x,
        1.15,
        z,
        false,
      );
      halo(0xffc080, 1.4, x, 1.15, z, 0.3);
    }),
  );
  {
    const L = [];
    for (let i = 0; i < 26; i++) {
      const z = 27 + i * 0.56,
        s = rr(0.8, 1.5);
      L.push({
        p: [(i % 2 ? 1 : -1) * rr(0.6, 1.9), -1.1 - rr(0, 0.4), z],
        s: [s * 1.2, s * 0.7, s],
        c: i % 3 ? '#ffe9f1' : '#ead9fa',
      });
    }
    instanced(
      puffG,
      std(0xffffff, { roughness: 1, emissive: 0x6a4070, emissiveIntensity: 0.3 }),
      L,
    );
  }
  // sky whale
  const whale = new T.Group();
  scene.add(whale);
  {
    const m = std(0x9db4f5, { emissive: 0x5a4aa8, emissiveIntensity: 0.35 }),
      w = std(0xffeef4, { emissive: 0x8a5a80, emissiveIntensity: 0.25 });
    mesh(
      new T.SphereGeometry(1, 48, 32),
      std(0xffffff, {
        emissive: 0x5a4aa8,
        emissiveIntensity: 0.3,
        map: tex(16, 512, (c, W0, H0) => {
          const q = c.createLinearGradient(0, 0, 0, H0);
          q.addColorStop(0, '#8fa8f5');
          q.addColorStop(0.6, '#a9bcfa');
          q.addColorStop(0.635, '#ffe9f2');
          q.addColorStop(1, '#fff6f8');
          c.fillStyle = q;
          c.fillRect(0, 0, W0, H0);
        }),
      }),
      whale,
      0,
      0,
      0,
      false,
    ).scale.set(2.5, 2, 3.9);
    const tl = new T.Group();
    tl.position.set(0, 0.4, -3.4);
    whale.add(tl);
    mesh(puffG, m, tl, 0, 0.1, -0.6, false).scale.set(0.75, 0.6, 1.5);
    [-1, 1].forEach((s) => {
      const f = mesh(puffG, m, tl, s * 0.95, 0.45, -1.9, false);
      f.scale.set(1.15, 0.2, 0.6);
      f.rotation.y = s * 0.5;
      const p = mesh(puffG, m, whale, s * 2.5, -0.7, 0.9, false);
      p.scale.set(1.2, 0.2, 0.65);
      p.rotation.set(0, s * 0.5, -s * 0.5);
      mesh(puffG, std(0x2e2450, { roughness: 0.2 }), whale, s * 1.98, 0.25, 2.2, false).scale.set(
        0.12,
        0.2,
        0.18,
      );
      mesh(puffG, std(0xff9dbd), whale, s * 1.88, -0.2, 2.5, false).scale.set(0.1, 0.14, 0.24);
    });
    for (let i = 0; i < 16; i++) {
      const a = rr(-1, 1),
        b = rr(-0.75, 0.75);
      mesh(
        puffG,
        glow(0xfff0c0, 1.3),
        whale,
        Math.sin(a) * 2.48 * Math.cos(b),
        Math.cos(a) * 1.99 * Math.cos(b),
        Math.sin(b) * 3.88,
        false,
      ).scale.setScalar(0.07);
    }
    ticks.push((t) => {
      const a = t * 0.035 - 2.2;
      whale.position.set(Math.cos(a) * 40, 17 + Math.sin(t * 0.4) * 1.3, -30 + Math.sin(a) * 16);
      whale.rotation.set(Math.sin(t * 0.4 + 1) * 0.08, -a, 0);
      tl.rotation.x = Math.sin(t * 1.1) * 0.25;
    });
  }

  function sign(text, bg, fg, w = 512, h = 128) {
    return tex(w, h, (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = fg;
      g.lineWidth = 5;
      g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      let s = h * 0.56;
      do {
        g.font = `700 ${s}px "Baloo 2",sans-serif`;
        s -= 2;
      } while (g.measureText(text).width > w - 60);
      g.fillText(text, w / 2, h / 2 + 4);
    });
  }

  /* ---------- wish balloons ---------- */
  const lanG = new T.ExtrudeGeometry(heartShape(0.62), {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.17,
    bevelSize: 0.15,
    bevelSegments: 6,
  });
  lanG.center();
  const wishes = [];
  function wish(text, x, z) {
    const g = new T.Group();
    g.position.set(x, 1.7, z);
    scene.add(g);
    mesh(
      lanG,
      std(0xff86ac, { emissive: 0xff5f90, emissiveIntensity: 0.45, roughness: 0.35 }),
      g,
      0,
      0,
      0,
      false,
    );
    halo(0xff8fb4, 4, 0, 0, 0, 0.4, g);
    const tx = tex(1024, 200, (c) => {
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.shadowColor = '#5a2f7c';
      c.shadowBlur = 14;
      c.fillStyle = '#fff2d8';
      let s = 84;
      do {
        c.font = `${s}px Mali,cursive`;
        s -= 3;
      } while (s > 22 && c.measureText(text).width > 970);
      c.fillText(text, 512, 100);
    });
    const sp = new T.Sprite(
      new T.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false }),
    );
    sp.scale.set(5.2, 1.02, 1);
    sp.position.y = -1;
    g.add(sp);
    wishes.push({ g, t: 0, sp });
  }
  ticks.push((t, dt) => {
    for (let i = wishes.length; i--; ) {
      const w = wishes[i];
      w.t += dt;
      w.g.position.y += dt * Math.min(1.1, 0.25 + w.t * 0.12);
      w.g.position.z += dt * -0.35;
      w.g.position.x += Math.sin(w.t * 0.8) * dt * 0.3;
      w.sp.material.opacity = Math.max(0, 1 - w.t / 26);
      if (w.t > 60) {
        scene.remove(w.g);
        w.sp.material.map.dispose();
        wishes.splice(i, 1);
      }
    }
  });

  /* ---------- photos: stands and heart ---------- */
  const photoG = new T.PlaneGeometry(1, 1.2),
    bulbG = new T.SphereGeometry(0.05, 8, 6),
    stands = [],
    heart = [];
  const standAt = Array.from({ length: 8 }, (_, i) => {
    const s = i % 2 ? 1 : -1;
    return { x: -12.6 - Math.floor(i / 2) * 3.5, z: s * 2.85, ry: Math.atan2(0.72, -s * 0.7) };
  });
  standAt.forEach((s) => {
    const g = new T.Group();
    g.position.set(s.x, 0, s.z);
    g.rotation.y = s.ry;
    scene.add(g);
    solids.push([s.x, s.z, 0.75]);
    const w = std(0xf6dff0);
    [-0.95, 0.95].forEach((x) => mesh(new T.CylinderGeometry(0.06, 0.07, 2.75, 8), w, g, x, 1.37));
    mesh(new T.BoxGeometry(2.2, 0.09, 0.09), w, g, 0, 2.72);
    const c = mesh(new T.BoxGeometry(1.72, 2.06, 0.05), std(0xfff6ea), g, 0, 1.52, 0),
      p = mesh(photoG, new T.MeshBasicMaterial({ color: 0xd8d0d0 }), g, 0, 1.52, 0.032, false);
    p.scale.set(1.7, 1.7, 1);
    for (let i = -4; i <= 4; i++)
      mesh(
        bulbG,
        glow([0xffd38f, 0xff9db4][(i + 4) % 2], 1.8),
        g,
        i * 0.24,
        2.62 - 0.05 * Math.cos(i * 0.35),
        0.08,
        false,
      );
    pools.push({ p: [s.x + 0.8, 0.08, s.z * 0.78], s: 5 });
    stands.push({ g, p });
  });
  const heartGroup = new T.Group();
  heartGroup.position.set(0, 9.6, -21);
  heartGroup.scale.setScalar(1.12);
  scene.add(heartGroup);
  {
    const f = (a) => {
      const s = Math.sin(a);
      return V(
        16 * s * s * s,
        13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a),
        0,
      ).multiplyScalar(0.31);
    };
    const c = new T.CatmullRomCurve3(
        Array.from({ length: 120 }, (_, i) => f((i / 120) * TAU)),
        true,
      ),
      hb = [],
      n = 24;
    for (let i = 0; i < n; i++) {
      const p = c.getPointAt((i + 0.5) / n),
        m = new T.Mesh(photoG, new T.MeshBasicMaterial({ color: 0xffffff }));
      m.scale.set(1.12, 1.12, 1);
      m.position.set(p.x, p.y, (i % 2) * 0.07);
      m.rotation.z = Math.sin(i * 2.3) * 0.16;
      heartGroup.add(m);
      heart.push(m);
    }
    for (let i = 0; i < 90; i++) {
      const p = c.getPointAt(i / 90),
        k = 1.13;
      hb.push({ p: [p.x * k, p.y * k - 0.1, 0.1], c: i % 2 ? '#ff9dc0' : '#ffe0a0' });
    }
    instanced(new T.SphereGeometry(0.07, 8, 6), glow(0xffffff, 1.9), hb, heartGroup, false);
  }
  ticks.push((t) => {
    heartGroup.position.y = 9.6 + Math.sin(t * 0.8) * 0.08;
  });
  function setPhotos(textures) {
    // CanvasTextures already framed as polaroids
    const put = (m, t) => {
      m.material.map = t;
      m.material.color.setScalar(0.92);
      m.material.needsUpdate = true;
    };
    stands.forEach((s, i) => put(s.p, textures[i % textures.length]));
    heart.forEach((m, i) => put(m, textures[i % textures.length]));
  }

  /* ---------- You or me stage ---------- */
  const stage = new T.Group();
  stage.position.set(18, 0, 0);
  stage.rotation.y = -Math.PI / 2;
  scene.add(stage);
  mesh(new T.CylinderGeometry(3.7, 3.9, 0.22, 48), std(0xfff1f4), stage, 0, 0.11);
  mesh(
    new T.TorusGeometry(3.72, 0.07, 8, 80).rotateX(Math.PI / 2),
    glow(0xff9db4, 1.3),
    stage,
    0,
    0.2,
    0,
    false,
  );
  const padMat = [std(0xa8dcf0, { emissive: 0x2a5a78 }), std(0xffb3cc, { emissive: 0x7a3050 })];
  [-1.3, 1.3].forEach((x, i) =>
    mesh(new T.CylinderGeometry(0.8, 0.85, 0.16, 32), padMat[i], stage, x, 0.3, 0.3),
  );
  [-2.7, 2.7].forEach((x) => {
    mesh(new T.CylinderGeometry(0.09, 0.11, 4.6, 10), std(0xf4dccb), stage, x, 2.3, -2);
    solids.push([20, x, 0.3]);
  });
  mesh(new T.BoxGeometry(5.6, 1.35, 0.1), std(0xc4a8f5), stage, 0, 3.9, -2);
  const banner = mesh(
    new T.PlaneGeometry(5.4, 1.25),
    new T.MeshBasicMaterial(),
    stage,
    0,
    3.9,
    -1.93,
    false,
  );
  for (let i = 0; i <= 18; i++)
    [3.18, 4.62].forEach((y) =>
      mesh(
        new T.SphereGeometry(0.06, 8, 6),
        glow(0xffd38f, 1.9),
        stage,
        -2.7 + i * 0.3,
        y,
        -1.9,
        false,
      ),
    );
  halo(0xff9db4, 9, 0, 3.6, -2.4, 0.2, stage);
  pools.push({ p: [17, 0.27, 0], s: 9 });

  /* ---------- letter box ---------- */
  const mail = new T.Group();
  mail.position.set(-9, 0, 11.4);
  mail.rotation.y = 2.4;
  scene.add(mail);
  solids.push([-9, 11.4, 0.55]);
  mesh(new T.CylinderGeometry(0.07, 0.09, 1.1, 10), std(0xf4dccb), mail, 0, 0.55);
  mesh(
    new T.CylinderGeometry(0.3, 0.3, 0.85, 24, 1, false, 0, Math.PI)
      .rotateZ(Math.PI / 2)
      .rotateY(Math.PI / 2),
    std(0xff8fb4),
    mail,
    0,
    1.2,
  );
  mesh(new T.BoxGeometry(0.6, 0.32, 0.85), std(0xff8fb4), mail, 0, 1.08);
  const env = new T.Group();
  env.position.set(0, 1.95, 0);
  mail.add(env);
  mesh(
    new T.PlaneGeometry(0.75, 0.5),
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      map: tex(300, 200, (g) => {
        g.fillStyle = '#fff1dc';
        g.fillRect(0, 0, 300, 200);
        g.strokeStyle = '#c79a86';
        g.lineWidth = 5;
        g.strokeRect(3, 3, 294, 194);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(150, 115);
        g.lineTo(300, 0);
        g.stroke();
        g.fillStyle = '#d9405f';
        g.beginPath();
        g.arc(150, 112, 25, 0, TAU);
        g.fill();
      }),
    }),
    env,
    0,
    0,
    0,
    false,
  );
  halo(0xffb0a0, 1.8, 0, 0, 0, 0.4, env);
  ticks.push((t) => {
    env.position.y = 1.95 + Math.sin(t * 2) * 0.07;
    env.rotation.y = Math.sin(t * 0.9) * 0.5;
  });
  pools.push({ p: [-9, 0.08, 11.4], s: 4.5 });
  instanced(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    glowMat,
    [...pools, { p: [0, 0.09, 0], s: 9 }],
    scene,
    false,
  );

  /* ---------- names in the sky ---------- */
  let skyNames = null;
  const skyG = new T.Group();
  skyG.position.set(0, 32, -52);
  scene.add(skyG);
  function setSky(a, b, line2, big) {
    if (skyNames) {
      skyG.remove(skyNames);
      skyNames.geometry.dispose();
      pointMats.splice(pointMats.indexOf(skyNames.material), 1);
      skyNames.material.dispose();
    }
    const W = 1100,
      H = 300,
      c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.textBaseline = 'middle';
    let s = 150;
    const f = (n) => `700 ${n}px "Baloo 2",sans-serif`;
    do {
      g.font = f(s);
      s -= 4;
    } while (s > 30 && g.measureText(a).width + g.measureText(b).width + s * 1.5 > W - 40);
    const hw = s * 1.35,
      wa = g.measureText(a).width,
      wb = g.measureText(b).width,
      x0 = (W - wa - wb - hw) / 2;
    g.fillStyle = '#ffe3b0';
    g.fillText(a, x0, 95);
    g.fillText(b, x0 + wa + hw, 95);
    g.save();
    g.translate(x0 + wa + hw / 2, 88);
    g.scale(s / 44, s / 44);
    g.fillStyle = '#ff5f88';
    g.beginPath();
    for (let i = 0; i < 60; i++) {
      const t = (i / 60) * TAU;
      g.lineTo(
        16 * Math.sin(t) ** 3 * 0.82,
        -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.82,
      );
    }
    g.fill();
    g.restore();
    if (line2) {
      let z = big ? 104 : 72;
      do {
        g.font = f(z);
        z -= 3;
      } while (z > 20 && g.measureText(line2).width > W - 60);
      g.textAlign = 'center';
      g.fillStyle = big ? '#ffc4d2' : '#d9c8ff';
      g.fillText(line2, W / 2, 235);
    }
    const d = g.getImageData(0, 0, W, H).data,
      L = [],
      st = 4;
    for (let y = 0; y < H; y += st)
      for (let x = 0; x < W; x += st) {
        const i = (y * W + x) * 4;
        if (d[i + 3] > 130)
          L.push({
            p: [
              (x - W / 2) * 0.042 + (Math.random() - 0.5) * 0.05,
              (H / 2 - y) * 0.042 + (Math.random() - 0.5) * 0.05,
              (Math.random() - 0.5) * 0.4,
            ],
            s: 620,
            c: `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`,
          });
      }
    if (L.length) {
      skyNames = points(L, skyG);
      resize();
    }
  }

  /* ---------- fireworks ---------- */
  const FN = 9000,
    fa = {
      o: new Float32Array(FN * 3),
      v: new Float32Array(FN * 3),
      c: new Float32Array(FN * 3),
      b: new Float32Array(FN).fill(-99),
      l: new Float32Array(FN).fill(1),
    };
  let fi = 0,
    now = 0;
  const fg = new T.BufferGeometry();
  fg.setAttribute('position', new T.BufferAttribute(fa.o, 3));
  fg.setAttribute('v', new T.BufferAttribute(fa.v, 3));
  fg.setAttribute('col', new T.BufferAttribute(fa.c, 3));
  fg.setAttribute('b', new T.BufferAttribute(fa.b, 1));
  fg.setAttribute('l', new T.BufferAttribute(fa.l, 1));
  const fm = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { t: { value: 0 }, px: { value: 1 } },
    vertexShader: `attribute vec3 v,col;attribute float b,l;uniform float t,px;varying vec3 c;varying float a;void main(){float s=t-b,f=s/l;vec3 p=position+v*(1.-exp(-2.*s))*.5;p.y-=.55*s*s;a=(f<0.||f>1.)?0.:pow(1.-f,1.3)*(.7+.3*sin(s*26.+position.x+v.x*9.));c=mix(vec3(1.4),col*1.7,smoothstep(0.,.16,f));vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=a>0.?480.*px/-m.z:0.;gl_Position=projectionMatrix*m;}`,
    fragmentShader:
      'varying vec3 c;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;float f=pow(max(0.,1.-r),2.);gl_FragColor=vec4(c*f*2.,f*a);}',
  });
  const fp = new T.Points(fg, fm);
  fp.frustumCulled = false;
  scene.add(fp);
  const spark = (o, v, c, l) => {
    const i = fi++ % FN;
    fa.o.set([o.x, o.y, o.z], i * 3);
    fa.v.set(v, i * 3);
    fa.c.set([c.r, c.g, c.b], i * 3);
    fa.b[i] = now;
    fa.l[i] = l;
  };
  const FC = ['#ff9dc4', '#ffe39a', '#9ff0e4', '#cdb0ff', '#ffc09a', '#ffffff'].map(
    (c) => new T.Color(c),
  );
  function burst(x, y, z, kind) {
    const o = V(x, y, z),
      c = FC[Math.floor(Math.random() * FC.length)],
      c2 = FC[Math.floor(Math.random() * FC.length)],
      n = 230,
      s = 11 + Math.random() * 7;
    for (let i = 0; i < n; i++) {
      if (kind === 'heart') {
        const t = (i / n) * TAU,
          k = s * 0.085 * (0.93 + Math.random() * 0.12);
        spark(
          o,
          [
            16 * Math.sin(t) ** 3 * k,
            (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * k,
            (Math.random() - 0.5) * 1.2,
          ],
          FC[0],
          2.7,
        );
      } else if (kind === 'ring') {
        const t = (i / n) * TAU;
        spark(
          o,
          [Math.cos(t) * s, Math.sin(t) * s * 0.4, Math.sin(t) * s * 0.9],
          i % 2 ? c : c2,
          2.4,
        );
      } else {
        const u = Math.random() * 2 - 1,
          t = Math.random() * TAU,
          r = Math.sqrt(1 - u * u),
          k = s * (i % 4 ? 1 : 0.55);
        spark(
          o,
          [r * Math.cos(t) * k, u * k, r * Math.sin(t) * k],
          i % 4 ? c : c2,
          2 + Math.random(),
        );
      }
    }
    ['position', 'v', 'col', 'b', 'l'].forEach((k) => (fg.attributes[k].needsUpdate = true));
    flash.color.copy(c);
    flash.intensity = 1.1;
  }
  const flash = new T.PointLight(0xffffff, 0, 120, 1);
  flash.position.set(0, 26, -20);
  scene.add(flash);
  ticks.push((t, dt) => {
    flash.intensity *= Math.exp(-dt * 3);
    fm.uniforms.t.value = t;
  });
  const firework = () => {
    const a = Math.random();
    burst(
      (Math.random() - 0.5) * 60,
      19 + Math.random() * 17,
      -34 - Math.random() * 26,
      a < 0.3 ? 'heart' : a < 0.5 ? 'ring' : 'ball',
    );
  };

  function pop(x, y, z, n = 40, s = 3) {
    const o = V(x, y, z);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        k = s * (0.4 + Math.random() * 0.6);
      spark(
        o,
        [Math.cos(a) * k, (Math.random() + 0.3) * s * 0.8, Math.sin(a) * k],
        FC[i % 6],
        1.1 + Math.random() * 0.6,
      );
    }
    ['position', 'v', 'col', 'b', 'l'].forEach((k) => (fg.attributes[k].needsUpdate = true));
  }

  /* ---------- hearts and light ring for hugs ---------- */
  const heartTex = tex(128, 128, (g) => {
    g.translate(64, 58);
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 60; i++) {
      const t = (i / 60) * TAU;
      g.lineTo(
        16 * Math.sin(t) ** 3 * 3.3,
        -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 3.3,
      );
    }
    g.fill();
  });
  const hearts = Array.from({ length: 36 }, (_, i) => {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: heartTex,
        color: [0xff6f91, 0xffa3b8, 0xffd38f][i % 3],
        transparent: true,
        depthWrite: false,
      }),
    );
    s.visible = false;
    s.userData.l = 0;
    scene.add(s);
    return s;
  });
  let hi = 0;
  function love(x, z, y = 1.2) {
    const s = hearts[hi++ % 36];
    s.visible = true;
    s.userData = { l: 1, x: (Math.random() - 0.5) * 0.8, z: (Math.random() - 0.5) * 0.8 };
    s.position.set(x + s.userData.x * 0.6, y, z + s.userData.z * 0.6);
    s.userData.k = 0.16 + Math.random() * 0.2;
  }
  ticks.push((t, dt) =>
    hearts.forEach((s) => {
      const u = s.userData;
      if (u.l <= 0) return;
      u.l -= dt * 0.42;
      s.position.y += dt * 0.95;
      s.position.x += u.x * dt * 0.6;
      s.position.z += u.z * dt * 0.6;
      s.scale.setScalar(u.k * Math.min(1, (1 - u.l) * 7));
      s.material.opacity = Math.min(1, u.l * 2);
      if (u.l <= 0) s.visible = false;
    }),
  );
  const ring = new T.Group();
  scene.add(ring);
  ring.visible = false;
  const rMat = glow(0xff8fb4, 1.5);
  rMat.transparent = true;
  mesh(new T.TorusGeometry(1.75, 0.045, 8, 80).rotateX(Math.PI / 2), rMat, ring, 0, 0.12, 0, false);
  const colMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { a: { value: 0 } },
    vertexShader:
      'varying vec2 u;varying float f;void main(){u=uv;vec4 m=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'varying vec2 u;varying float f;uniform float a;void main(){gl_FragColor=vec4(vec3(1.,.3,.5)*pow(1.-u.y,2.4)*.13*a*smoothstep(0.,.55,f),1.);}',
  });
  mesh(new T.CylinderGeometry(1.75, 1.75, 3.2, 64, 1, true), colMat, ring, 0, 1.65, 0, false);
  const swirl = points(
    Array.from({ length: 130 }, () => {
      const a = Math.random() * TAU,
        r = 1.2 + Math.random() * 1.1;
      return {
        p: [Math.cos(a) * r, Math.random() * 4, Math.sin(a) * r],
        s: 70,
        c: ['#fff0dd', '#ffb3c8', '#ffd98a'][Math.floor(Math.random() * 3)],
      };
    }),
    ring,
  );
  let ringA = 0,
    ringOn = false;
  ticks.push((t, dt) => {
    ringA += ((ringOn ? 1 : 0) - ringA) * Math.min(1, dt * 3);
    ring.visible = ringA > 0.02;
    colMat.uniforms.a.value = ringA;
    rMat.opacity = ringA;
    swirl.rotation.y = t * 0.5;
    swirl.material.uniforms.k.value = ringA;
  });
  function aura(on, x, z) {
    ringOn = on;
    if (on) ring.position.set(x, 0, z);
  }

  /* ---------- characters ---------- */
  function person(look) {
    const root = new T.Group(),
      body = new T.Group();
    root.add(body);
    const lit = (c, k, o) => {
      const m = std(c, o);
      m.emissive = m.color.clone().multiplyScalar(k);
      return m;
    };
    const skin = lit(look.skin, 0.42, { roughness: 0.7 }),
      hair = std(look.hairColor, { roughness: 0.6 }),
      cloth = lit(look.color, 0.22, { roughness: 0.9 }),
      acc = lit(look.accent, 0.2, { roughness: 0.9 }),
      pant = std(0x2f2440),
      boot = std(0x5a3038),
      dark = std(0x24141f, { roughness: 0.25 }),
      white = new T.MeshBasicMaterial({ color: 0xffffff }),
      gold = std(0xffcf70, { metalness: 0.5, roughness: 0.35 });
    const limb = (x, y, r, l, mat, end, er) => {
      const g = new T.Group();
      g.position.set(x, y, 0);
      body.add(g);
      mesh(new T.CapsuleGeometry(r, l, 6, 12), mat, g, 0, -l / 2 - r * 0.3, 0);
      const e = mesh(new T.SphereGeometry(er, 14, 10), end, g, 0, -l - r * 1.1, 0);
      return [g, e];
    };
    const hood = ['bunny', 'bear', 'cat', 'frog'].includes(look.outfit),
      longOutfit = look.outfit === 'dress' || look.outfit === 'lehenga';
    const [legL, fL] = limb(
        -0.115,
        0.46,
        0.085,
        0.26,
        hood ? cloth : look.outfit === 'kurta' ? std(0xf6e8d6) : longOutfit ? skin : pant,
        hood ? cloth : boot,
        0.1,
      ),
      [legR, fR] = limb(
        0.115,
        0.46,
        0.085,
        0.26,
        hood ? cloth : look.outfit === 'kurta' ? std(0xf6e8d6) : longOutfit ? skin : pant,
        hood ? cloth : boot,
        0.1,
      );
    [fL, fR].forEach((f) => {
      f.scale.set(1, 0.8, 1.45);
      f.position.z = 0.035;
      f.position.y = -0.38;
    });
    const prof = {
      coat: [
        [0.0, 0.36],
        [0.245, 0.36],
        [0.255, 0.5],
        [0.225, 0.72],
        [0.17, 0.9],
        [0.0, 0.93],
      ],
      dress: [
        [0, 0.26],
        [0.38, 0.24],
        [0.3, 0.45],
        [0.2, 0.66],
        [0.19, 0.8],
        [0.14, 0.92],
        [0, 0.94],
      ],
      lehenga: [
        [0, 0.08],
        [0.46, 0.07],
        [0.38, 0.3],
        [0.24, 0.58],
        [0.19, 0.68],
        [0.18, 0.82],
        [0.14, 0.92],
        [0, 0.94],
      ],
      kurta: [
        [0, 0.24],
        [0.27, 0.24],
        [0.25, 0.45],
        [0.22, 0.7],
        [0.17, 0.9],
        [0, 0.93],
      ],
    }[look.outfit] || [
      [0, 0.2],
      [0.24, 0.2],
      [0.31, 0.36],
      [0.28, 0.62],
      [0.19, 0.88],
      [0, 0.93],
    ];
    if (hood) {
      const p = mesh(new T.SphereGeometry(1, 24, 16), acc, body, 0, 0.52, 0.12);
      p.scale.set(0.2, 0.24, 0.165);
      if (look.outfit !== 'frog')
        mesh(
          new T.SphereGeometry(look.outfit === 'cat' ? 0.06 : 0.09, 14, 10),
          look.outfit === 'cat' ? cloth : acc,
          body,
          0,
          0.42,
          -0.3,
        );
    }
    const torso = mesh(
      new T.LatheGeometry(
        prof.map((p) => new T.Vector2(...p)),
        28,
      ),
      cloth,
      body,
    );
    torso.scale.z = 0.86;
    const trim = (r, y, w = 0.022, m = acc) => {
      const o = mesh(new T.TorusGeometry(r, w, 8, 36).rotateX(Math.PI / 2), m, body, 0, y, 0);
      o.scale.z = 0.86;
    };
    if (look.outfit === 'coat') {
      [0.52, 0.64, 0.76].forEach((y) =>
        mesh(new T.SphereGeometry(0.02, 8, 6), gold, body, 0, y, 0.218 - (y - 0.52) * 0.13),
      );
      trim(0.245, 0.375, 0.025, cloth);
    }
    if (look.outfit === 'kurta') {
      trim(0.268, 0.255, 0.02, gold);
      mesh(new T.BoxGeometry(0.05, 0.3, 0.02), gold, body, 0, 0.74, 0.175).rotation.x = -0.16;
    }
    if (look.outfit === 'dress') {
      trim(0.372, 0.255, 0.022);
      trim(0.2, 0.67, 0.022);
    }
    if (look.outfit === 'lehenga') {
      trim(0.452, 0.09, 0.03, gold);
      trim(0.4, 0.25, 0.014, gold);
      trim(0.215, 0.64, 0.02, gold);
    }
    // scarf / dupatta
    if (look.scarf) {
      const s = mesh(
        new T.TorusGeometry(0.155, 0.062, 12, 28).rotateX(Math.PI / 2),
        acc,
        body,
        0,
        0.93,
        0.01,
      );
      s.scale.set(1, 0.9, 0.95);
      const e = mesh(new T.CapsuleGeometry(0.05, 0.24, 6, 10), acc, body, 0.09, 0.76, 0.19);
      e.rotation.set(-0.12, 0, 0.12);
      e.scale.z = 0.5;
    }
    const [armL, hL] = limb(-0.235, 0.84, 0.062, 0.24, cloth, skin, 0.064),
      [armR, hR] = limb(0.235, 0.84, 0.062, 0.24, cloth, skin, 0.064);
    // head
    const head = new T.Group();
    head.position.set(0, 1.2, 0);
    body.add(head);
    const skull = mesh(new T.SphereGeometry(0.335, 36, 28), skin, head);
    skull.scale.set(1, 0.95, 0.95);
    [-1, 1].forEach((s) => {
      mesh(new T.SphereGeometry(0.06, 12, 10), skin, head, s * 0.325, -0.03, 0).scale.set(
        0.6,
        1,
        0.8,
      );
      const ey = mesh(
        new T.SphereGeometry(0.05, 16, 12),
        dark,
        head,
        s * 0.118,
        -0.02,
        0.296,
        false,
      );
      ey.scale.set(0.8, 1.2, 0.45);
      ey.name = 'eye';
      mesh(new T.SphereGeometry(0.016, 8, 6), white, head, s * 0.118 + 0.014, 0.005, 0.32, false);
      const bl = mesh(
        new T.SphereGeometry(0.05, 12, 8),
        std(0xff8a8f, { transparent: true, opacity: 0.5 }),
        head,
        s * 0.2,
        -0.115,
        0.252,
        false,
      );
      bl.scale.set(1.1, 0.65, 0.3);
      bl.rotation.y = s * 0.65;
      const br = mesh(
        new T.CapsuleGeometry(0.011, 0.06, 4, 6),
        hair,
        head,
        s * 0.12,
        0.085,
        0.3,
        false,
      );
      br.rotation.z = Math.PI / 2 - s * 0.14;
    });
    mesh(new T.SphereGeometry(0.022, 10, 8), skin, head, 0, -0.075, 0.322, false);
    const sm = mesh(
      new T.TorusGeometry(0.05, 0.01, 6, 16, Math.PI * 0.8),
      std(0xa83f4f),
      head,
      0,
      -0.118,
      0.305,
      false,
    );
    sm.rotation.set(-0.25, 0, Math.PI + Math.PI * 0.1);
    if (look.beard) {
      const b = mesh(
        new T.SphereGeometry(0.338, 30, 14, 0, TAU, 2.06, 1.1),
        hair,
        head,
        0,
        0.005,
        0.004,
      );
      b.scale.set(1.01, 1, 0.985);
      const mo = mesh(
        new T.CapsuleGeometry(0.014, 0.085, 4, 8),
        hair,
        head,
        0,
        -0.107,
        0.32,
        false,
      );
      mo.rotation.z = Math.PI / 2;
    }
    if (look.glasses) {
      [-1, 1].forEach((s) =>
        mesh(new T.TorusGeometry(0.085, 0.01, 8, 24), dark, head, s * 0.118, -0.015, 0.325, false),
      );
      mesh(new T.BoxGeometry(0.07, 0.012, 0.012), dark, head, 0, 0, 0.335, false);
    }
    // hair
    if (hood) {
      const hm = lit(look.color, 0.22, { side: T.DoubleSide, roughness: 0.9 }),
        h = mesh(new T.SphereGeometry(0.4, 34, 22, 0, TAU, 0, 1.74), hm, head, 0, 0.015, -0.02);
      h.rotation.x = -0.66;
      mesh(new T.SphereGeometry(0.385, 30, 18, 0, TAU, 0, 2.3), cloth, head, 0, 0, -0.08);
      [-1, 1].forEach((s) => {
        if (look.outfit === 'bunny') {
          const e = mesh(
            new T.CapsuleGeometry(0.075, 0.34, 8, 14),
            cloth,
            head,
            s * 0.16,
            0.6,
            -0.05,
          );
          e.rotation.z = -s * 0.17;
          mesh(
            new T.CapsuleGeometry(0.042, 0.27, 6, 10),
            acc,
            head,
            s * 0.162,
            0.6,
            0.018,
            false,
          ).rotation.z = -s * 0.17;
        }
        if (look.outfit === 'bear') {
          mesh(new T.SphereGeometry(0.12, 18, 14), cloth, head, s * 0.27, 0.33, -0.02);
          mesh(new T.SphereGeometry(0.075, 14, 10), acc, head, s * 0.275, 0.335, 0.065, false);
        }
        if (look.outfit === 'cat') {
          const e = mesh(new T.ConeGeometry(0.13, 0.24, 4), cloth, head, s * 0.23, 0.4, -0.02);
          e.rotation.z = -s * 0.3;
          const q = mesh(
            new T.ConeGeometry(0.075, 0.15, 4),
            acc,
            head,
            s * 0.228,
            0.385,
            0.045,
            false,
          );
          q.rotation.z = -s * 0.3;
        }
        if (look.outfit === 'frog') {
          mesh(new T.SphereGeometry(0.115, 18, 14), cloth, head, s * 0.2, 0.38, 0.06);
          mesh(new T.SphereGeometry(0.075, 14, 10), white, head, s * 0.2, 0.4, 0.125, false);
          mesh(new T.SphereGeometry(0.042, 12, 9), dark, head, s * 0.2, 0.405, 0.175, false);
        }
      });
      for (let i = 0; i < 5; i++) {
        const m = mesh(
          new T.SphereGeometry(0.088, 14, 10),
          hair,
          head,
          -0.17 + i * 0.085,
          0.185 - Math.abs(i - 2) * 0.014,
          0.235 - Math.abs(i - 2) * 0.022,
        );
        m.scale.set(0.95, 0.95, 0.55);
        m.rotation.z = 0.4 - i * 0.2;
      }
      if (!['short', 'curly'].includes(look.hair))
        [-1, 1].forEach((s) => {
          const k = mesh(
            new T.CapsuleGeometry(0.05, look.hair === 'bob' ? 0.1 : 0.2, 6, 10),
            hair,
            head,
            s * 0.285,
            look.hair === 'bob' ? -0.13 : -0.18,
            0.165,
          );
          k.rotation.z = s * 0.05;
        });
    }
    const cap = mesh(
      new T.SphereGeometry(0.362, 32, 20, 0, TAU, 0, 1.72),
      std(look.hairColor, { side: T.DoubleSide, roughness: 0.6 }),
      head,
      0,
      0.012,
      -0.012,
    );
    cap.rotation.x = -0.6;
    mesh(new T.SphereGeometry(0.347, 30, 18, 0, TAU, 0, 2.15), hair, head, 0, 0.005, -0.062);
    if (hood) {
      cap.visible = false;
      head.children[head.children.length - 1].visible = false;
    }
    const lock = (x, y, z, r, sx = 1, sy = 1, sz = 1) => {
      const m = mesh(new T.SphereGeometry(r, 14, 10), hair, head, x, y, z);
      m.scale.set(sx, sy, sz);
      return m;
    };
    const hs = hood ? 'hood' : look.hair,
      back = new T.Group();
    head.add(back);
    if (hs === 'short') {
      for (let i = 0; i < 6; i++) {
        const m = lock(
          -0.2 + i * 0.08,
          0.235 - Math.abs(i - 2.5) * 0.014,
          0.215,
          0.085,
          0.8,
          1,
          0.75,
        );
        m.rotation.z = 0.5;
      }
      for (let i = 0; i < 7; i++) {
        const m = lock(
          Math.sin(i * 2.4) * 0.14,
          0.318,
          Math.cos(i * 2.4) * 0.14 - 0.03,
          0.11,
          1,
          0.55,
          1.25,
        );
        m.rotation.set(-0.2, i * 2.4, 0.25);
      }
    } else if (hs === 'curly') {
      for (let i = 0; i < 30; i++) {
        const a = i * 2.4,
          y = 0.1 + (i % 6) * 0.055,
          r = Math.sqrt(Math.max(0.01, 0.13 - y * y * 0.75));
        if (Math.cos(a) * r > 0.1 && y < 0.2) continue;
        lock(Math.sin(a) * r, y, Math.cos(a) * r - 0.02, 0.1);
      }
    } else if (!hood) {
      for (let i = 0; i < 5; i++) {
        const m = lock(
          -0.19 + i * 0.06,
          0.2 - Math.abs(i - 1) * 0.012 - i * 0.003,
          0.235 - Math.abs(i - 1.5) * 0.014,
          0.08,
          0.9,
          1.1,
          0.55,
        );
        m.rotation.z = -0.5 + i * 0.1;
      }
      [0.13, 0.2].forEach((x, i) => {
        const m = lock(x, 0.19 - i * 0.035, 0.23 - i * 0.04, 0.08, 0.9, 1.1, 0.55);
        m.rotation.z = 0.6;
      });
      const L = { long: 0.5, bob: 0.16, braid: 0.1, bun: 0.08 }[hs] ?? 0.4;
      if (hs !== 'bun') {
        const m = mesh(new T.CapsuleGeometry(0.25, L, 8, 20), hair, back, 0, -0.1 - L / 2, -0.14);
        m.scale.set(1.18, 1, 0.62);
        [-1, 1].forEach((s) => {
          const k = mesh(
            new T.CapsuleGeometry(0.065, L * 0.75 + 0.12, 6, 10),
            hair,
            back,
            s * 0.3,
            -0.1 - L * 0.32,
            0.03,
          );
          k.rotation.z = s * 0.06;
        });
      }
      if (hs === 'bun') lock(0, 0.32, -0.2, 0.16);
      if (hs === 'braid')
        for (let i = 0; i < 6; i++)
          mesh(
            new T.SphereGeometry(0.09 - i * 0.007, 12, 9),
            i === 5 ? acc : hair,
            back,
            0.06,
            -0.3 - i * 0.12,
            -0.3 + i * 0.008,
          );
    }
    if (look.hat === 'bow') {
      [-1, 1].forEach((s) => {
        const b = mesh(new T.SphereGeometry(0.09, 14, 10), acc, head, 0.24 + s * 0.085, 0.3, 0.16);
        b.scale.set(1, 0.75, 0.45);
        b.rotation.z = s * 0.35 - 0.3;
      });
      mesh(new T.SphereGeometry(0.045, 12, 9), acc, head, 0.24, 0.3, 0.19);
    }
    if (look.hat === 'beanie' && !hood) {
      const b = mesh(
        new T.SphereGeometry(0.392, 28, 16, 0, TAU, 0, 1.32),
        acc,
        head,
        0,
        0.055,
        -0.02,
      );
      b.rotation.x = -0.22;
      const r = mesh(
        new T.TorusGeometry(0.373, 0.045, 10, 36).rotateX(Math.PI / 2),
        acc,
        head,
        0,
        0.145,
        -0.045,
      );
      r.rotation.x = -0.22;
      mesh(new T.IcosahedronGeometry(0.1, 2), std(0xfff1e2), head, 0, 0.5, -0.1);
    }
    if (look.hat === 'flower')
      for (let i = 0; i < 6; i++)
        mesh(
          new T.SphereGeometry(0.05, 10, 8),
          std(i ? 0xfff1df : 0xffc868, { emissive: 0x442222 }),
          head,
          0.27 + (i ? Math.cos(i * 1.257) * 0.05 : 0.025),
          0.2 + (i ? Math.sin(i * 1.257) * 0.055 : 0),
          0.17,
        );
    if (look.hat === 'party') {
      mesh(new T.ConeGeometry(0.17, 0.38, 20), acc, head, 0, 0.53, -0.03);
      mesh(new T.IcosahedronGeometry(0.06, 1), std(0xffd36e), head, 0, 0.73, -0.03);
    }
    const eyes = head.children.filter((o) => o.name === 'eye');
    scene.add(root);
    const st = {
      root,
      body,
      head,
      armL,
      armR,
      legL,
      legR,
      back,
      x: 0,
      z: 0,
      ry: 0,
      spd: 0,
      pose: '',
      lift: null,
      side: 1,
      ph: Math.random() * 9,
      blink: 2,
      emoteT: 0,
    };
    st.tick = (t, dt) => {
      const soft = Math.min(1, dt * (st.soft ? 5.5 : 14));
      root.position.x += (st.x - root.position.x) * soft;
      root.position.z += (st.z - root.position.z) * soft;
      const stageY = hAt(st.x, st.z);
      if (st.lift !== null) {
        root.position.set(st.x, st.lift, st.z);
      } else root.position.y += (stageY - root.position.y) * Math.min(1, dt * 12);
      let d = (st.ry - root.rotation.y) % TAU;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      root.rotation.y += d * Math.min(1, dt * 11);
      const w = Math.min(1, st.spd / 3.4);
      st.ph += dt * (5 + st.spd * 2.1) * (w > 0.05 ? 1 : 0);
      const s = Math.sin(st.ph) * w,
        k = Math.min(1, dt * 12);
      let aL = [-s * 0.85, 0, -0.13],
        aR = [s * 0.85, 0, 0.13],
        lL = s * 0.85,
        lR = -s * 0.85,
        by = Math.abs(Math.cos(st.ph)) * 0.055 * w + Math.sin(t * 2 + st.ph) * 0.006,
        hz = 0,
        hx = 0,
        bz = 0,
        bx = w * 0.07;
      const u = t * 2.3;
      if (st.pose === 'dance') {
        aL = [-1.35 + Math.sin(u) * 0.12, 0, 0.12];
        aR = [-1.35 - Math.sin(u) * 0.12, 0, -0.12];
        lL = Math.sin(u) * 0.32;
        lR = -Math.sin(u) * 0.32;
        by = Math.abs(Math.sin(u)) * 0.05;
        bz = Math.sin(u) * 0.09;
        hz = Math.sin(u) * 0.1;
      }
      if (st.pose === 'twirl') {
        aL = [0, 0, -2.6];
        aR = [-0.4, 0, 0.5];
        by = 0.05;
      }
      if (st.pose === 'hug') {
        aL = [-1.4, 0, 0.62];
        aR = [-1.4, 0, -0.62];
        bx = 0.12;
        hz = 0.26;
        hx = 0.12;
        bz = Math.sin(t * 1.5) * 0.035;
      }
      if (st.pose === 'wave') {
        aR = [0, 0, 2.55 + Math.sin(t * 11) * 0.3];
        hz = -0.1;
      }
      if (st.pose === 'cheer') {
        aL = [0, 0, -2.6 - Math.sin(t * 12) * 0.2];
        aR = [0, 0, 2.6 + Math.sin(t * 12) * 0.2];
        by = Math.abs(Math.sin(t * 7)) * 0.22;
        hx = -0.15;
      }
      if (st.pose === 'sit') {
        lL = lR = -1.45 + Math.sin(t * 2) * 0.1;
        aL = st.side > 0 ? [-0.3, 0, -0.75] : [-0.6, 0, -0.1];
        aR = st.side > 0 ? [-0.6, 0, 0.1] : [-0.3, 0, 0.75];
        hz = st.side * 0.24;
        bz = st.side * 0.07;
        hx = -0.1;
      }
      if (st.pose === 'plant') {
        bx = 0.75;
        aL = [-1.2, 0, 0.1];
        aR = [-1.2, 0, -0.1];
        by = -0.06;
      }
      if (st.pose === 'blow') {
        bx = 0.3;
        hx = 0.12;
        aL = [-0.5, 0, 0.1];
        aR = [-0.5, 0, -0.1];
      }
      if (st.pose === 'look') {
        hx = -0.32;
        aL = [0, 0, -0.13];
        aR = [0, 0, 0.13];
      }
      const go = (o, a) => {
        o.rotation.x += (a[0] - o.rotation.x) * k;
        o.rotation.y += (a[1] - o.rotation.y) * k;
        o.rotation.z += (a[2] - o.rotation.z) * k;
      };
      go(armL, aL);
      go(armR, aR);
      legL.rotation.x += (lL - legL.rotation.x) * k;
      legR.rotation.x += (lR - legR.rotation.x) * k;
      body.position.y += (by - body.position.y) * k;
      body.rotation.z += (bz - body.rotation.z) * k;
      body.rotation.x += (bx - body.rotation.x) * k;
      head.rotation.z += (hz - head.rotation.z) * k;
      head.rotation.x += (hx - head.rotation.x) * k;
      back.rotation.x = -0.05 - w * 0.3 + Math.sin(t * 2.2 + st.ph) * 0.025;
      st.blink -= dt;
      if (st.blink < 0) st.blink = 2 + Math.random() * 4;
      const closed = st.pose === 'hug' || st.blink < 0.12;
      eyes.forEach((e) => (e.scale.y = closed ? 0.14 : 1.2));
    };
    st.remove = () => {
      scene.remove(root);
      root.traverse((o) => {
        o.geometry && o.geometry.dispose();
      });
    };
    return st;
  }

  /* ---------- picture ---------- */
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }),
    composer = new T.EffectComposer(renderer, rt);
  composer.addPass(new T.RenderPass(scene, camera));
  const bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), 0.4, 0.5, 0.9);
  composer.addPass(bloom);
  const grade = new T.ShaderPass({
    uniforms: { tDiffuse: { value: null }, e: { value: 0.8 } },
    vertexShader:
      'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float e;void main(){vec3 c=texture2D(tDiffuse,u).rgb*e;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));float v=length((u-.5)*vec2(.95,.8));c*=1.-smoothstep(.38,.85,v)*.42;gl_FragColor=vec4(c,1.);}`,
  });
  composer.addPass(grade);
  let ratio = Math.min(devicePixelRatio || 1, 1.75);
  function resize() {
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    camera.aspect = w / h;
    const tall = camera.aspect < 0.8;
    camera.fov = tall ? 70 : 55;
    skyG.scale.setScalar(tall ? 0.74 : 1);
    camera.updateProjectionMatrix();
    const px = (h * ratio) / 900;
    [...pointMats, fm].forEach((m) => (m.uniforms.px.value = px));
    if (skyNames) skyNames.material.uniforms.px.value = px * (tall ? 0.5 : 1);
  }
  addEventListener('resize', resize);
  resize();
  let slow = 0,
    level = 0;
  function render(dt) {
    now += dt;
    ticks.forEach((f) => f(now, dt));
    pointMats.forEach((m) => (m.uniforms.t.value = now));
    composer.render();
    // step the quality down on machines that cannot keep up
    slow = dt > 0.036 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 70 && level < 3) {
      slow = 0;
      level++;
      if (level === 1) {
        ratio = Math.min(ratio, 1.1);
        resize();
      }
      if (level === 2) {
        key.castShadow = false;
      }
      if (level === 3) {
        bloom.enabled = false;
        ratio = 0.85;
        resize();
      }
    }
  }
  function setClock(d) {
    const s = d.getSeconds() + d.getMilliseconds() / 1000,
      m = d.getMinutes() + s / 60,
      h = (d.getHours() % 12) + m / 60;
    secHand.rotation.z = (-Math.floor(s) / 60) * TAU;
    minHand.rotation.z = (-m / 60) * TAU;
    hourHand.rotation.z = (-h / 12) * TAU;
  }
  function setBanner(t) {
    banner.material.map = sign(t, '#c4a8f5', '#ffffff', 1024, 236);
    banner.material.needsUpdate = true;
  }
  function walk(x, z) {
    // keep feet on the island, outside solid things
    if (!onPier(x, z)) {
      const a = Math.atan2(z, x),
        m = edge(a) - 2.2,
        r = Math.hypot(x, z);
      if (r > m) {
        if (Math.abs(x) < 1.9 && z > 24) {
          x = Math.max(-1.4, Math.min(1.4, x));
          z = Math.min(40.2, z);
        } else {
          x *= m / r;
          z *= m / r;
        }
      }
    }
    for (const [sx, sz, sr] of solids) {
      const dx = x - sx,
        dz = z - sz,
        d = Math.hypot(dx, dz),
        m = sr + 0.28;
      if (d < m && d > 0.001) {
        x = sx + (dx / d) * m;
        z = sz + (dz / d) * m;
      }
    }
    return [x, z];
  }
  return {
    T,
    scene,
    camera,
    canvas,
    renderer,
    calm,
    tex,
    person,
    render,
    setPhotos,
    setSky,
    setBanner,
    setClock,
    firework,
    burst,
    wish,
    love,
    aura,
    pop,
    ride,
    seat,
    plant,
    candles,
    star,
    petStep,
    pets,
    CAKE,
    walk,
    coupleLight,
    standAt,
    solids,
    get level() {
      return level;
    },
  };
})();
