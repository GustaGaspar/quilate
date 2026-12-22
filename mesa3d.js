// Mesa 3D do Quilate (three.js): mostra o estado do jogo e anima as mudanças
const Mesa = (() => {
  const T = THREE, ORD = ['w', 'u', 'g', 'r', 'k', 'o'];
  const CW = 1, CH = 1.4, CT = .02, PW = 1.06, PT = .05, FR = .34, FH = .078;
  let R3, cena, cam, dom, G = {}, mats = {}, W = 1, H = 1, retrato = false, tapete, filete;
  const raio = new T.Raycaster(), rato = new T.Vector2(-9, -9);
  let jogoId = null, nPat = 0, tweens = [], ativo = false, sobre = null, sel = [], pode = new Set(), clicaveis = [], estado = null;
  const st = { slots: [], montes: [], pilhas: {}, pats: new Map(), numF: {}, numM: [] };
  const ao = { carta() { }, monte() { }, ficha() { } };
  const texs = new Map();

  // ---------- texturas e geometrias ----------
  function tex(cv) { const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = R3.capabilities.getMaxAnisotropy(); return t; }
  function texDe(ch, fn) { if (!texs.has(ch)) texs.set(ch, tex(fn())); return texs.get(ch); }
  const mat = o => new T.MeshStandardMaterial(o);
  function forma(w, h, r) {
    const s = new T.Shape(), a = -w / 2, b = -h / 2;
    s.moveTo(a + r, b); s.lineTo(a + w - r, b); s.quadraticCurveTo(a + w, b, a + w, b + r); s.lineTo(a + w, b + h - r); s.quadraticCurveTo(a + w, b + h, a + w - r, b + h);
    s.lineTo(a + r, b + h); s.quadraticCurveTo(a, b + h, a, b + h - r); s.lineTo(a, b + r); s.quadraticCurveTo(a, b, a + r, b);
    return s;
  }
  function face(w, h, r) {
    const g = new T.ShapeGeometry(forma(w, h, r), 5), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
    return g;
  }
  // peça deitada na mesa: frente para cima, verso para baixo, corpo no meio
  function geos(w, h, r, t) {
    const f = face(w, h, r);
    return {
      frente: f.clone().rotateX(-Math.PI / 2).translate(0, t / 2 + .0008, 0),
      verso: f.clone().rotateZ(Math.PI).rotateX(Math.PI / 2).translate(0, -t / 2 - .0008, 0),
      corpo: new T.ExtrudeGeometry(forma(w, h, r), { depth: t, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2).translate(0, -t / 2, 0)
    };
  }

  // ---------- posições (paisagem e retrato) ----------
  const V = (x, y, z) => new T.Vector3(x, y, z);
  function pos(tipo, a, b) {
    if (!retrato) {
      if (tipo === 'carta') return V(-1.45 + b * 1.2, CT / 2, (1 - a) * 1.7);
      if (tipo === 'monte') return V(-2.75, 0, (1 - a) * 1.7);
      if (tipo === 'ficha') return V(-4.0, 0, -2.5 + a);
      return V(3.65, PT / 2, (a - (nPat - 1) / 2) * 1.2);
    }
    if (tipo === 'carta') return V(-1.2 + b * 1.2, CT / 2, (1 - a) * 1.7);
    if (tipo === 'monte') return V(-2.4, 0, (1 - a) * 1.7);
    if (tipo === 'ficha') return V(-2.5 + a, 0, 3.25);
    return V((a - (nPat - 1) / 2) * 1.2, PT / 2, -3.35);
  }
  const caixa = () => retrato ? [-3.15, 3.15, -4.0, 4.05] : [-4.85, 4.35, -3.1, 3.1];
  const posNumF = i => { const p = pos('ficha', i); return retrato ? p.add(V(0, .004, .56)) : p.add(V(-.58, .004, 0)); };
  const posNumM = nv => pos('monte', nv).add(V(.3, (st.montes[nv] ? st.montes[nv].userData.alt || 0 : 0) + .004, .5));
  const alturaMonte = n => n * .011 + .004;
  const topoMonte = nv => pos('monte', nv).add(V(0, alturaMonte(st.montes[nv] ? st.montes[nv].userData.n : 0) + CT / 2, 0));
  function casaFicha(c, i, f) { return pos('ficha', ORD.indexOf(c)).add(V(f.userData.jx, FH / 2 + i * FH * 1.03, f.userData.jz)); }

  // ---------- animações ----------
  function tween(dur, atraso, passo, fim) { const t = { t0: performance.now() + atraso, dur, passo, fim, morto: false }; tweens.push(t); return t; }
  function cancelar(g) { if (g.userData.tw) { g.userData.tw.morto = true; g.userData.tw = null; } }
  function opac(g, a) {
    g.traverse(m => { if (!m.isMesh || m.userData.fixo) return; m.material.transparent = a < 1; m.material.opacity = a * (m.userData.op || 1); if (m.userData.sombra) m.castShadow = a > .6; });
  }
  function mover(g, dest, o = {}) {
    cancelar(g);
    const d = dest.clone(); let p0, r0, s0, ini = false;
    g.userData.tw = tween(o.dur || 520, o.atraso || 0, k => {
      if (!ini) { ini = true; p0 = g.position.clone(); r0 = g.rotation.z; s0 = g.scale.x; if (o.inicio) o.inicio(); }
      const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      g.position.lerpVectors(p0, d, e); g.position.y += Math.sin(Math.PI * e) * (o.arco || 0);
      if (o.rotZ != null) g.rotation.z = r0 + (o.rotZ - r0) * e;
      if (o.escala != null) g.scale.setScalar(s0 + (o.escala - s0) * e);
      if (o.some) opac(g, 1 - e * e); else if (o.surge) opac(g, Math.min(1, k * 3));
    }, () => { g.userData.tw = null; if (o.fim) o.fim(); });
  }
  function descartar(g) {
    cena.remove(g);
    g.traverse(m => { if (!m.isMesh || m.userData.comum) return; if (m.userData.tex) m.userData.tex.dispose(); m.material.dispose(); });
  }
  // sai da mesa voando até o painel do jogador
  function voar(g, dest, atraso = 0, ficha = false) {
    mover(g, dest, { dur: 620, atraso, arco: 1.1, escala: ficha ? .01 : .3, some: !ficha, inicio: () => ficha ? Som.ficha() : Som.carta(), fim: () => descartar(g) });
  }
  function sumir(g, ficha) {
    cancelar(g);
    const s0 = g.scale.x;
    g.userData.tw = tween(300, 0, k => { if (ficha) g.scale.setScalar(Math.max(.01, s0 * (1 - k))); else opac(g, 1 - k); }, () => descartar(g));
  }

  // ---------- peças ----------
  function novaCarta(c, soVerso) {
    const g = new T.Group(), m = new T.Group(); g.add(m);
    const corpo = new T.Mesh(G.carta.corpo, mat({ color: 0xefe7d6, roughness: .85 })); corpo.castShadow = true; corpo.userData.sombra = true;
    const verso = new T.Mesh(G.carta.verso, mat({ map: texDe('v' + (c.nivel - 1), () => Arte.verso(c.nivel - 1)), roughness: .6 }));
    m.add(corpo, verso);
    if (!soVerso) { const t = tex(Arte.carta(c)), f = new T.Mesh(G.carta.frente, mat({ map: t, roughness: .48 })); f.userData.tex = t; f.receiveShadow = true; m.add(f); }
    m.children.forEach(x => x.userData.raiz = g);
    g.userData = { tipo: 'carta', id: c.id, m, lev: 0 };
    cena.add(g); return g;
  }
  function novoPatrono(n) {
    const g = new T.Group(), t = tex(Arte.patrono(n));
    const corpo = new T.Mesh(G.pat.corpo, mat({ color: 0x2a1d10, roughness: .6, metalness: .3 })); corpo.castShadow = true; corpo.userData.sombra = true;
    const f = new T.Mesh(G.pat.frente, mat({ map: t, roughness: .42 })); f.userData.tex = t;
    g.add(corpo, f); g.userData = { tipo: 'patrono' };
    cena.add(g); return g;
  }
  function novoMonte(nv) {
    const g = new T.Group();
    const corpo = new T.Mesh(G.monte, mat({ color: 0xe2d8c4, roughness: .9 })); corpo.castShadow = true; corpo.userData.sombra = true;
    const topo = new T.Mesh(G.carta.frente, mat({ map: texDe('v' + nv, () => Arte.verso(nv)), roughness: .6 }));
    g.add(corpo, topo); corpo.userData.raiz = topo.userData.raiz = g;
    g.userData = { tipo: 'monte', nv, n: 0, corpo, topo };
    g.position.copy(pos('monte', nv)); cena.add(g); return g;
  }
  function defineMonte(nv, n, anim) {
    const g = st.montes[nv], u = g.userData, a0 = u.alt || alturaMonte(0), a1 = alturaMonte(n), o0 = u.op || 0, o1 = n > 0 ? 1 : 0;
    u.n = n; numero(st.numM[nv], n);
    if (u.twM) u.twM.morto = true;
    // a altura acompanha a quantidade; monte vazio some com fade
    const poe = k => { u.alt = a0 + (a1 - a0) * k; u.op = o0 + (o1 - o0) * k; u.corpo.scale.y = u.alt; u.topo.position.y = u.alt - CT / 2; st.numM[nv].position.y = u.alt + .004; opac(g, u.op); };
    if (anim) u.twM = tween(350, 0, poe); else poe(1);
  }
  function novaFicha(c) {
    const f = new T.Mesh(G.ficha, mats[c]); f.castShadow = true; f.userData = { tipo: 'ficha', cor: c, comum: true, jx: (Math.random() - .5) * .03, jz: (Math.random() - .5) * .03, lev: 0 };
    f.userData.raiz = f; f.rotation.y = Math.PI / 2 + (Math.random() - .5) * .5;
    cena.add(f); return f;
  }
  function plano(w, h, t, extra) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new T.MeshBasicMaterial(Object.assign({ map: t, transparent: true, depthWrite: false }, extra)));
    m.userData.fixo = true; cena.add(m); return m;
  }
  function numero(m, n) { if (m.userData.n === n) return; m.userData.n = n; m.material.map = texDe('n' + n, () => Arte.numero(n)); m.material.needsUpdate = true; }

  // ---------- montagem ----------
  function limpar() {
    st.slots.forEach(l => l.forEach(s => { if (s.carta) sumir(s.carta); s.carta = null; }));
    for (const c of ORD) { (st.pilhas[c] || []).forEach(f => sumir(f, true)); st.pilhas[c] = []; }
    st.pats.forEach(p => sumir(p.g)); st.pats.clear();
    st.montes.forEach((g, nv) => defineMonte(nv, 0, true));
  }
  // lugar para onde as peças voam: o painel do jogador na tela
  function alvo(i) {
    const el = document.getElementById('jog' + i), v = V(0, 2.2, 4);
    if (!el) return v;
    const r = el.getBoundingClientRect();
    raio.setFromCamera(new T.Vector2((r.left + r.width / 2) / W * 2 - 1, -((r.top + r.height / 2) / H) * 2 + 1), cam);
    const o = raio.ray.origin, d = raio.ray.direction; if (d.y > -.05) return v;
    return o.clone().addScaledVector(d, (1.3 - o.y) / d.y);
  }
  function entraCarta(nv, j, c, atraso) {
    const g = novaCarta(c); g.userData.nv = nv; g.userData.j = j;
    g.position.copy(topoMonte(nv)); g.rotation.z = Math.PI; opac(g, 0);
    mover(g, pos('carta', nv, j), { atraso, rotZ: 0, arco: .75, dur: 540, surge: true, inicio: () => Som.carta() });
    st.slots[nv][j].carta = g;
  }
  function entraFicha(c, de, atraso) {
    const p = st.pilhas[c], f = novaFicha(c), i = p.length; p.push(f);
    f.position.copy(de); f.scale.setScalar(.01);
    mover(f, casaFicha(c, i, f), { atraso, escala: 1, arco: .7, dur: 500, fim: () => Som.ficha() });
  }
  function montar(E) {
    limpar();
    nPat = E.patronos.length;
    let d = 380;
    E.decks.forEach((dk, nv) => defineMonte(nv, dk.length, true));
    for (let nv = 0; nv < 3; nv++) for (let j = 0; j < 4; j++) { const c = E.mercado[nv][j]; if (c) entraCarta(nv, j, c, d += 80); }
    E.patronos.forEach((n, i) => {
      const g = novoPatrono(n), p = pos('patrono', i); g.position.copy(p).add(V(0, 1.6, 0)); opac(g, 0);
      mover(g, p, { atraso: 500 + i * 110, dur: 480, surge: true });
      st.pats.set(Arte.chavePatrono(n), { g, i });
    });
    ORD.forEach((c, ci) => { for (let i = 0; i < E.banco[c]; i++) entraFicha(c, pos('ficha', ci).add(V(0, 2.2 + i * .12, 0)), 450 + ci * 70 + i * 55); numero(st.numF[c], E.banco[c]); });
  }
  function difere(E) {
    const dest = alvo(E.ult != null ? E.ult : E.vez);
    for (let nv = 0; nv < 3; nv++) {
      let novas = 0;
      for (let j = 0; j < 4; j++) {
        const c = E.mercado[nv][j], s = st.slots[nv][j];
        if ((s.carta ? s.carta.userData.id : null) === (c ? c.id : null)) continue;
        if (s.carta) { voar(s.carta, dest); s.carta = null; }
        if (c) entraCarta(nv, j, c, 260 + novas++ * 130);
      }
      // carta reservada direto do monte: sai virada para baixo
      const n = E.decks[nv].length, ocultas = st.montes[nv].userData.n - n - novas;
      for (let k = 0; k < ocultas; k++) { const g = novaCarta({ id: '?', nivel: nv + 1 }, true); g.position.copy(topoMonte(nv)); g.rotation.z = Math.PI; voar(g, dest, k * 120); }
      if (n !== st.montes[nv].userData.n) defineMonte(nv, n, true);
    }
    ORD.forEach(c => {
      const p = st.pilhas[c], n = E.banco[c]; let k = 0;
      while (p.length > n) voar(p.pop(), dest, k++ * 70, true);
      while (p.length < n) entraFicha(c, dest, 120 + k++ * 80);
      numero(st.numF[c], n);
    });
    st.pats.forEach((p, ch) => {
      if (E.patronos.some(n => Arte.chavePatrono(n) === ch)) return;
      st.pats.delete(ch); Som.patrono(); mover(p.g, dest, { dur: 800, arco: 1.6, escala: .3, some: true, fim: () => descartar(p.g) });
    });
  }
  function atualizar(E, op = {}) {
    if (!R3) return;
    estado = E; sel = op.sel || []; ativo = !!op.ativo; pode = op.pode || new Set();
    if (!E) { limpar(); jogoId = null; }
    else if (E.id !== jogoId) { jogoId = E.id; montar(E); }
    else difere(E);
    clicaveis = [];
    st.slots.forEach(l => l.forEach(s => s.carta && clicaveis.push(...s.carta.userData.m.children)));
    st.montes.forEach(g => g.userData.n > 0 && clicaveis.push(g.userData.corpo, g.userData.topo));
    for (const c of ORD) clicaveis.push(...st.pilhas[c]);
    apontar();
  }

  // ---------- câmera e tela ----------
  function ajustar() {
    if (!R3) return;
    W = innerWidth; H = innerHeight; R3.setSize(W, H); cam.aspect = W / H;
    const novo = matchMedia('(max-width:760px),(max-aspect-ratio:1/1)').matches;
    const topo = document.getElementById('topo').getBoundingClientRect();
    const L = novo ? { x: 0, y: topo.bottom, w: W, h: H - 172 - 56 - topo.bottom } : { x: 0, y: topo.bottom, w: W - 350, h: H - topo.bottom - 62 };
    if (novo !== retrato || !tapete) { retrato = novo; reposicionar(); }
    const [x0, x1, z0, z1] = caixa().map((v, i) => v + (i % 2 ? .42 : -.42)), centro = V((x0 + x1) / 2, 0, (z0 + z1) / 2), dir = V(0, Math.sin(1.08), Math.cos(1.08)), p = V();
    const cx = L.x + L.w / 2, cy = L.y + L.h / 2; let dx = W / 2 - cx, dy = H / 2 - cy;
    const testa = d => {
      cam.position.copy(centro).addScaledVector(dir, d); cam.lookAt(centro); cam.setViewOffset(W, H, dx, dy, W, H); cam.updateMatrixWorld();
      let a = 1e9, b = -1e9, c = 1e9, e = -1e9;
      for (const x of [x0, x1]) for (const z of [z0, z1]) for (const y of [0, .6]) { p.set(x, y, z).project(cam); const sx = (p.x + 1) / 2 * W, sy = (1 - p.y) / 2 * H; a = Math.min(a, sx); b = Math.max(b, sx); c = Math.min(c, sy); e = Math.max(e, sy); }
      return [a, b, c, e];
    };
    // procura a distância em que a mesa cabe na área livre e recentra
    let lo = 3, hi = 90, r;
    for (let i = 0; i < 18; i++) { const d = (lo + hi) / 2; r = testa(d); if (r[1] - r[0] <= L.w - 16 && r[3] - r[2] <= L.h - 12) hi = d; else lo = d; }
    r = testa(hi); dx += (r[0] + r[1]) / 2 - cx; dy += (r[2] + r[3]) / 2 - cy; testa(hi);
  }
  function reposicionar() {
    const [x0, x1, z0, z1] = caixa(), m = .32, w = x1 - x0 + m * 2, h = z1 - z0 + m * 2;
    if (tapete) { cena.remove(tapete, filete); tapete.geometry.dispose(); filete.geometry.dispose(); }
    tapete = new T.Mesh(face(w, h, .45).rotateX(-Math.PI / 2), mat({ map: texDe('veludo', Arte.veludo), roughness: .95 }));
    filete = new T.Mesh(face(w + .16, h + .16, .52).rotateX(-Math.PI / 2), mat({ color: 0xc89b3c, roughness: .35, metalness: .7 }));
    tapete.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); filete.position.set((x0 + x1) / 2, -.004, (z0 + z1) / 2); tapete.receiveShadow = true;
    cena.add(tapete, filete);
    st.slots.forEach((l, nv) => l.forEach((s, j) => { const p = pos('carta', nv, j); s.marca.position.set(p.x, .003, p.z); s.brilho.position.set(p.x, .005, p.z); if (s.carta) { cancelar(s.carta); opac(s.carta, 1); s.carta.rotation.z = 0; s.carta.scale.setScalar(1); s.carta.position.copy(p); } }));
    st.montes.forEach((g, nv) => { g.position.copy(pos('monte', nv)); st.numM[nv].position.copy(posNumM(nv)); });
    ORD.forEach((c, ci) => { st.numF[c].position.copy(posNumF(ci)); (st.pilhas[c] || []).forEach((f, i) => { cancelar(f); f.scale.setScalar(1); f.position.copy(casaFicha(c, i, f)); }); });
    st.pats.forEach(p => { cancelar(p.g); opac(p.g, 1); p.g.scale.setScalar(1); p.g.position.copy(pos('patrono', p.i)); });
  }

  // ---------- mouse / toque ----------
  function apontar() {
    if (!cam) return;
    raio.setFromCamera(rato, cam);
    const h = ativo ? raio.intersectObjects(clicaveis, false)[0] : null;
    sobre = h ? h.object.userData.raiz : null;
    if (sobre && sobre.userData.tipo === 'ficha' && sobre.userData.cor === 'o') sobre = null;
    dom.style.cursor = sobre ? 'pointer' : 'default';
  }
  function clicar(e) {
    rato.set(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1); apontar();
    if (!sobre) return;
    const u = sobre.userData;
    if (u.tipo === 'carta') ao.carta(u.nv, u.j); else if (u.tipo === 'monte') ao.monte(u.nv); else ao.ficha(u.cor);
    if (e.pointerType === 'touch') { rato.set(-9, -9); sobre = null; }
  }

  // ---------- laço ----------
  function quadro(agora) {
    requestAnimationFrame(quadro);
    for (let i = tweens.length - 1; i >= 0; i--) {
      const t = tweens[i]; if (t.morto) { tweens.splice(i, 1); continue; }
      const k = (agora - t.t0) / t.dur; if (k < 0) continue;
      t.passo(Math.min(1, k)); if (k >= 1) { tweens.splice(i, 1); if (t.fim) t.fim(); }
    }
    const s = agora / 1000;
    // carta sob o mouse sobe um pouco; brilho dourado nas que dá para comprar
    st.slots.forEach(l => l.forEach(sl => {
      const g = sl.carta;
      if (g) { const u = g.userData; u.lev += ((sobre === g ? .13 : 0) - u.lev) * .2; u.m.position.y = u.lev; u.m.rotation.x = -u.lev * .5; }
      const al = g && ativo && pode.has(g.userData.id) && !g.userData.tw ? 1 : 0;
      sl.op += (al - sl.op) * .1; sl.brilho.material.opacity = sl.op * (.5 + .22 * Math.sin(s * 3)); sl.brilho.visible = sl.op > .01;
    }));
    // fichas escolhidas flutuam acima da pilha
    for (const c of ORD) {
      const p = st.pilhas[c], n = sel.filter(x => x === c).length;
      p.forEach((f, i) => { const u = f.userData; u.lev += ((i >= p.length - n ? .42 + Math.sin(s * 3 + i) * .03 : sobre && sobre.userData.cor === c && i === p.length - 1 ? .06 : 0) - u.lev) * .18; if (!u.tw) f.position.y = FH / 2 + i * FH * 1.03 + u.lev; });
    }
    R3.render(cena, cam);
  }

  function iniciar() {
    dom = document.getElementById('gl');
    try { R3 = new T.WebGLRenderer({ canvas: dom, antialias: true }); } catch (e) { R3 = null; return false; }
    R3.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R3.shadowMap.enabled = true; R3.shadowMap.type = T.PCFSoftShadowMap;
    R3.toneMapping = T.ACESFilmicToneMapping; R3.toneMappingExposure = 1.15;
    cena = new T.Scene(); cena.background = new T.Color(0x0b0810); cena.fog = new T.Fog(0x0b0810, 16, 42);
    cam = new T.PerspectiveCamera(30, 1, .5, 120);
    cena.add(new T.HemisphereLight(0xfff0dc, 0x241a30, 1.5));
    const sol = new T.DirectionalLight(0xffeccf, 2.6); sol.position.set(-5, 11, 6); sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 }); sol.shadow.bias = -.0006; sol.shadow.radius = 4;
    cena.add(sol);
    const lamp = new T.PointLight(0xffc27a, 40, 22); lamp.position.set(3, 5, -3); cena.add(lamp);
    const tm = texDe('madeira', Arte.madeira); tm.wrapS = tm.wrapT = T.RepeatWrapping; tm.repeat.set(5, 5);
    const chao = new T.Mesh(new T.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), mat({ map: tm, roughness: .7 })); chao.position.y = -.012; chao.receiveShadow = true; cena.add(chao);
    G.carta = geos(CW, CH, .075, CT); G.pat = geos(PW, PW, .09, PT);
    G.monte = new T.ExtrudeGeometry(forma(CW, CH, .075), { depth: 1, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2);
    G.ficha = new T.CylinderGeometry(FR, FR, FH, 40);
    for (const c of ORD) {
      const lado = texDe('l' + c, () => Arte.fichaLado(c));
      mats[c] = [mat({ map: lado, roughness: .5 }), mat({ map: texDe('f' + c, () => Arte.fichaTopo(c)), roughness: .42 }), mat({ color: Arte.PAL[c].escuro, roughness: .6 })];
      st.pilhas[c] = []; st.numF[c] = plano(.3, .3, null); numero(st.numF[c], 0);
    }
    const tb = texDe('brilho', Arte.brilhoCarta), tmc = texDe('marca', () => Arte.marca(200, 280));
    for (let nv = 0; nv < 3; nv++) {
      st.slots.push([0, 1, 2, 3].map(() => ({ carta: null, op: 0, marca: plano(CW, CH, tmc, { opacity: .5 }), brilho: plano(CW * 256 / 168, CH * 323 / 235, tb, { blending: T.AdditiveBlending, opacity: 0 }) })));
      st.numM.push(plano(.27, .27, null)); st.montes.push(novoMonte(nv)); defineMonte(nv, 0, false);
    }
    dom.addEventListener('pointermove', e => { rato.set(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1); apontar(); });
    dom.addEventListener('pointerleave', () => { rato.set(-9, -9); sobre = null; });
    dom.addEventListener('click', clicar);
    addEventListener('resize', ajustar);
    ajustar(); requestAnimationFrame(quadro);
    return true;
  }

  return { iniciar, atualizar, ajustar, ao };
})();
