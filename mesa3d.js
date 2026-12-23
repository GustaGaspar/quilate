// Mesa 3D do Quilate (three.js): mostra o estado do jogo como peças físicas e anima o que muda
const Mesa = (() => {
  const T = THREE, ORD = ['w', 'u', 'g', 'r', 'k', 'o'], CORES5 = ['w', 'u', 'g', 'r', 'k'];
  // cartas do meio maiores (1.2); nas áreas dos jogadores a escala ZS compensa
  const CW = 1.2, CH = 1.68, CT = .02, PW = 1.06, PT = .05, FR = .34, FH = .078, ZS = .98 / 1.2, ZF = .86, ZP = .68;
  // lugares em volta da mesa: S = quem olha (você); a = giro da área do jogador
  // o meio da mesa: deitado (fichas à esquerda, patronos à direita) ou em pé (patronos em cima, fichas embaixo)
  const MEIO = { deitado: [-4.5, 4.85, -3.0, 3.0], empe: [-3.45, 3.55, -4.3, 4.3] };
  const meio = () => MEIO[retrato ? 'empe' : 'deitado'];
  // todos veem a mesa do mesmo jeito (cartas de pé para quem olha): você embaixo,
  // adversários em tamanho menor nas laterais (deitado) ou numa fileira em cima (em pé)
  const E_LADO = .48;
  function montarLugares(n) {
    const m = meio(), cx = (ZONA[0] + ZONA[1]) / 2, cz = (ZONA[2] + ZONA[3]) / 2;
    const L = [{ x: 0, z: m[3] + .05 - ZONA[2], a: 0, e: 1 }];
    const dir = e => ({ x: m[1] + .45 - ZONA[0] * e, z: -cz * e, a: 0, e });
    const esq = e => ({ x: m[0] - .45 - ZONA[1] * e, z: -cz * e, a: 0, e });
    const cima = (e, x = 0) => ({ x: x - cx * e, z: m[2] - .35 - ZONA[3] * e, a: 0, e });
    if (retrato) {
      const k = n - 1, e = Math.min(.6, (m[1] - m[0] + 1.6) / (k * (ZONA[1] - ZONA[0] + .3))), w = (ZONA[1] - ZONA[0] + .3) * e;
      for (let j = 0; j < k; j++) L.push(cima(e, (j - (k - 1) / 2) * w));
    } else if (n === 2) L.push(dir(.54));
    else if (n === 3) L.push(esq(.5), dir(.5));
    else L.push(esq(E_LADO), cima(E_LADO), dir(E_LADO));
    return L;
  }
  const esc = i => lugares[i] ? lugares[i].e : 1;
  let R3, cena, cam, dom, G = {}, mats = {}, W = 1, H = 1, retrato = false, tapete, filete, marcador, luzMarc, zonaVis, fogo, poeira, feltro = 'roxo';
  const faiscas = [], qual = { pr: 1, ult: 0, soma: 0, n: 0, quadro: 0 }, posPlaca = {};
  const raio = new T.Raycaster(), rato = new T.Vector2(-9, -9);
  let jogoId = null, nPat = 0, tweens = [], ativo = false, descartar = false, sobre = null, sel = [], pode = new Set(), estado = null, ant = null;
  let lugares = [], eu = 0, mao = -1, caixaMesa = [-3.2, 3.2, -4, 4];
  const st = { slots: [], montes: [], pilhas: {}, pats: new Map(), numF: {}, numM: [], zonas: [] };
  const ao = { carta() { }, monte() { }, ficha() { }, comprar() { return ''; }, reservar() { }, reservarMonte() { }, devolver() { }, aviso() { }, olhar() { } };
  const texs = new Map(), foils = [];
  // câmera: o enquadramento base vem do ajuste; giro, inclinação, zoom e deslocamento são do jogador
  const vista = { yaw: 0, pitch: 1.08, zoom: 1, pan: new T.Vector3(), alvo: { yaw: 0, pitch: 1.08, zoom: 1, pan: new T.Vector3() }, d0: 20, dx: 0, dy: 0, centro: new T.Vector3() };

  // ---------- utilidades ----------
  function semente(s) { let a = 9; for (const ch of String(s)) a = (Math.imul(a, 31) + ch.charCodeAt(0)) | 0; return () => { a = Math.imul(a ^ a >>> 15, 2246822507) + 1 | 0; return ((a >>> 0) % 10000) / 10000; }; }
  const tremor = (id, k) => { const r = semente(id + k); return [(r() - .5) * .05, (r() - .5) * .03, (r() - .5) * .03]; };
  function tex(cv) { const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = R3.capabilities.getMaxAnisotropy(); return t; }
  function texDe(ch, fn) { if (!texs.has(ch)) texs.set(ch, tex(fn())); return texs.get(ch); }
  // papel, madeira e feltro foscos: sem reflexo e mais leves de desenhar
  const mat = o => { const { roughness, metalness, ...r } = o; return new T.MeshLambertMaterial(r); };
  const metal = o => new T.MeshStandardMaterial(o);
  const V = (x, y, z) => new T.Vector3(x, y, z);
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
  function geos(w, h, r, t) {
    const f = face(w, h, r);
    return {
      frente: f.clone().rotateX(-Math.PI / 2).translate(0, t / 2 + .0008, 0),
      foil: f.clone().rotateX(-Math.PI / 2).translate(0, t / 2 + .0016, 0),
      verso: f.clone().rotateZ(Math.PI).rotateX(Math.PI / 2).translate(0, -t / 2 - .0008, 0),
      corpo: new T.ExtrudeGeometry(forma(w, h, r), { depth: t, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2).translate(0, -t / 2, 0)
    };
  }

  // ---------- posições ----------
  const pCarta = (nv, j) => retrato ? V(-1.4 + j * 1.42, CT / 2, (1 - nv) * 1.95) : V(-1.35 + j * 1.42, CT / 2, (1 - nv) * 1.95);
  const pMonte = nv => retrato ? V(-2.75, 0, (1 - nv) * 1.95) : V(-2.85, 0, (1 - nv) * 1.95);
  const pBanco = ci => retrato ? V(-2.5 + ci, 0, 3.55) : V(-4.05, 0, -2.5 + ci);
  const pNumBanco = ci => retrato ? pBanco(ci).add(V(0, .004, .58)) : pBanco(ci).add(V(-.58, .004, 0));
  const pPat = i => retrato ? V((i - (nPat - 1) / 2) * 1.2, PT / 2, -3.6) : V(4.25, PT / 2, (i - (nPat - 1) / 2) * 1.2);
  const alturaMonte = n => n * .011 + .004;
  const topoMonte = nv => pMonte(nv).add(V(0, alturaMonte(st.montes[nv] ? st.montes[nv].userData.n : 0) + CT / 2, 0));
  function casaBanco(c, i, f) { return pBanco(ORD.indexOf(c)).add(V(f.userData.jx, FH / 2 + i * FH * 1.03, f.userData.jz)); }
  // área do jogador: coordenadas locais (x para a direita dele, z na direção dele) viram coordenadas da mesa
  function mundo(i, lx, lz, y = 0) { const L = lugares[i], c = Math.cos(L.a), s = Math.sin(L.a); lx *= L.e; lz *= L.e; return V(L.x + lx * c + lz * s, y * L.e, L.z - lx * s + lz * c); }
  function local(i, p) { const L = lugares[i], c = Math.cos(L.a), s = Math.sin(L.a), dx = (p.x - L.x) / L.e, dz = (p.z - L.z) / L.e; return [dx * c - dz * s, dx * s + dz * c]; }
  // área do jogador: uma coluna de cartas por cor e, embaixo de cada coluna, as fichas da mesma cor (ouro por último)
  const ZONA = [-4.5, 4.65, -1.95, 1.05];
  const colX = ci => -2.8 + ci * 1.13;
  const zCol = (i, ci, k) => mundo(i, colX(ci), -1.25 + k * .26, CT * ZS / 2 + k * .004);
  const zFicha = (i, ci, k) => mundo(i, colX(ci), .62, FH * ZF / 2 + k * FH * ZF * 1.03);
  const zNum = (i, ci) => mundo(i, colX(ci) + .42, .97, .004);
  const zRes = (i, k) => mundo(i, -4.05 + k * .2, -.95 + k * .12, CT * ZS / 2 + k * .006);
  const zPat = (i, k) => mundo(i, 4.15, -1.3 + k * .5, PT * ZP / 2 + k * .01);
  const zMarc = i => mundo(i, -4.05, .55, 0);
  const zPlaca = i => i === eu ? mundo(i, 0, 1.2, 0) : mundo(i, (ZONA[0] + ZONA[1]) / 2, ZONA[2] - 1.1, 0);
  // fichas escolhidas (antes de confirmar) flutuam em cima do lugar delas na sua área
  const zEscolha = (i, c, n) => mundo(i, colX(ORD.indexOf(c)), .62, .8 + n * .14);

  // ---------- animações ----------
  function tween(dur, atraso, passo, fim) { const t = { t0: performance.now() + atraso, dur, passo, fim, morto: false }; tweens.push(t); return t; }
  function cancelar(g) { if (g.userData.tw) { g.userData.tw.morto = true; g.userData.tw = null; } }
  function opac(g, a) {
    g.traverse(m => { if (!m.isMesh || m.userData.fixo) return; m.material.transparent = a < 1 || !!m.userData.aditivo; m.material.opacity = a * (m.userData.op || 1); if (m.userData.sombra) m.castShadow = a > .6; });
  }
  const suave = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  function mover(g, dest, o = {}) {
    cancelar(g);
    const d = dest.clone(); let p0, rz0, ry0, s0, ini = false;
    g.userData.tw = tween(o.dur || 520, o.atraso || 0, k => {
      if (!ini) { ini = true; p0 = g.position.clone(); rz0 = g.rotation.z; ry0 = g.rotation.y; s0 = g.scale.x; if (o.inicio) o.inicio(); }
      const e = suave(k);
      g.position.lerpVectors(p0, d, e); g.position.y += Math.sin(Math.PI * e) * (o.arco || 0);
      if (o.rotZ != null) g.rotation.z = rz0 + (o.rotZ - rz0) * e;
      if (o.rotY != null) g.rotation.y = ry0 + (o.rotY - ry0) * e + (o.giro || 0) * Math.sin(Math.PI * e);
      if (o.escala != null) g.scale.setScalar(s0 + (o.escala - s0) * e);
      if (o.some) opac(g, 1 - e * e); else if (o.surge) opac(g, Math.min(1, k * 3));
    }, () => { g.userData.tw = null; if (o.quica) assentar(g); if (o.fim) o.fim(); });
  }
  // peça que cai assenta com um quiquezinho
  function assentar(g) {
    const y0 = g.position.y;
    g.userData.tw = tween(220, 0, k => { g.position.y = y0 + Math.abs(Math.sin(k * Math.PI * 2)) * .04 * (1 - k); }, () => { g.userData.tw = null; g.position.y = y0; });
  }
  function descartar_(g) {
    cena.remove(g);
    const i = foils.indexOf(g); if (i >= 0) foils.splice(i, 1);
    g.traverse(m => { if (!m.isMesh || m.userData.comum) return; if (m.userData.tex) m.userData.tex.dispose(); m.material.dispose(); });
  }
  function sumir(g, ficha) {
    cancelar(g);
    const s0 = g.scale.x;
    g.userData.tw = tween(300, 0, k => { if (ficha) g.scale.setScalar(Math.max(.01, s0 * (1 - k))); else opac(g, 1 - k); }, () => descartar_(g));
  }
  // faíscas curtas quando uma carta ou patrono chega (some com fade)
  function brilhar(p, cor = 0xffd770, n = 22) {
    if (!R3) return;
    const pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos.set([p.x, p.y + .1, p.z], i * 3); const a = Math.random() * Math.PI * 2, r = .6 + Math.random() * 1.2; vel.push([Math.cos(a) * r, 1.2 + Math.random() * 1.6, Math.sin(a) * r]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    const pt = new T.Points(g, new T.PointsMaterial({ color: cor, size: .09, transparent: true, opacity: .9, depthWrite: false }));
    cena.add(pt);
    tween(750, 0, k => { const d = .016; for (let i = 0; i < n; i++) { const v = vel[i]; v[1] -= 4 * d; pos[i * 3] += v[0] * d; pos[i * 3 + 1] = Math.max(.02, pos[i * 3 + 1] + v[1] * d); pos[i * 3 + 2] += v[2] * d; } g.attributes.position.needsUpdate = true; pt.material.opacity = .9 * (1 - k); }, () => { cena.remove(pt); g.dispose(); pt.material.dispose(); });
  }
  // ponto na mesa embaixo do centro da tela de baixo (onde fica a mão)
  function pontoMao(y = 1.4) {
    raio.setFromCamera(new T.Vector2(0, -((H - 70) / H) * 2 + 1), cam);
    const o = raio.ray.origin, d = raio.ray.direction; if (d.y > -.02) return V(0, y, 8);
    return o.clone().addScaledVector(d, (y - o.y) / d.y);
  }

  // ---------- peças ----------
  function novaCarta(c, soVerso, peq) {
    const g = new T.Group(), m = new T.Group(); g.add(m);
    const corpo = new T.Mesh(G.carta.corpo, mat({ color: 0xefe7d6, roughness: .85 })); corpo.castShadow = true; corpo.userData.sombra = true;
    const verso = new T.Mesh(G.carta.verso, mat({ map: texDe('v' + (c.nivel - 1), () => Arte.verso(c.nivel - 1)), roughness: .6 }));
    m.add(corpo, verso);
    g.userData = { tipo: 'carta', id: c.id, m, lev: 0, nivel: c.nivel };
    if (!soVerso) {
      const t = tex(peq ? Arte.cartaPeq(c) : Arte.carta(c)), f = new T.Mesh(G.carta.frente, mat({ map: t, roughness: .5 }));
      f.userData.tex = t; f.receiveShadow = true; m.add(f); g.userData.frente = f; g.userData.peq = !!peq; g.userData.c = c;
      // nível III: brilho metalizado que passa pela carta
      if (c.nivel === 3) {
        const fo = new T.Mesh(G.carta.foil, new T.MeshBasicMaterial({ map: G.foil[(c.id.charCodeAt(c.id.length - 1) || 0) % 3], transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .16 }));
        fo.userData.aditivo = true; fo.userData.op = .16; fo.userData.comum = false; m.add(fo); foils.push(g);
        f.material.metalness = .25; f.material.roughness = .35;
      }
    }
    m.children.forEach(x => x.userData.raiz = g);
    cena.add(g); return g;
  }
  function cartaPequena(g) {
    const u = g.userData; if (!u.frente || u.peq) return;
    const t = tex(Arte.cartaPeq(u.c)); u.frente.userData.tex.dispose(); u.frente.material.map = t; u.frente.userData.tex = t; u.frente.material.needsUpdate = true; u.peq = true;
  }
  function novoPatrono(n) {
    const g = new T.Group(), t = tex(Arte.patrono(n));
    const corpo = new T.Mesh(G.pat.corpo, mat({ color: 0x2a1d10, roughness: .6, metalness: .3 })); corpo.castShadow = true; corpo.userData.sombra = true;
    const f = new T.Mesh(G.pat.frente, mat({ map: t, roughness: .42 })); f.userData.tex = t;
    g.add(corpo, f); g.userData = { tipo: 'patrono', ch: Arte.chavePatrono(n) };
    cena.add(g); return g;
  }
  function novoMonte(nv) {
    const g = new T.Group();
    const corpo = new T.Mesh(G.monte, mat({ color: 0xe2d8c4, roughness: .9 })); corpo.castShadow = true; corpo.userData.sombra = true;
    const topo = new T.Mesh(G.carta.frente, mat({ map: texDe('v' + nv, () => Arte.verso(nv)), roughness: .6 }));
    g.add(corpo, topo); corpo.userData.raiz = topo.userData.raiz = g;
    g.userData = { tipo: 'monte', nv, n: 0, corpo, topo };
    g.position.copy(pMonte(nv)); g.rotation.y = (nv - 1) * .02; cena.add(g); return g;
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
    const f = new T.Mesh(G.ficha, mats[c]); f.castShadow = true; f.userData = { tipo: 'ficha', cor: c, comum: true, jx: (Math.random() - .5) * .05, jz: (Math.random() - .5) * .05, lev: 0 };
    f.userData.raiz = f; f.rotation.y = Math.random() * Math.PI * 2;
    cena.add(f); return f;
  }
  function plano(w, h, t, extra) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new T.MeshBasicMaterial(Object.assign({ map: t, transparent: true, depthWrite: false }, extra)));
    m.userData.fixo = true; cena.add(m); return m;
  }
  function numero(m, n) { if (m.userData.n === n) return; m.userData.n = n; m.material.map = texDe('n' + n, () => Arte.numero(n)); m.material.needsUpdate = true; }

  // ---------- áreas dos jogadores ----------
  function novaZona(i) {
    const z = { cols: { w: [], u: [], g: [], r: [], k: [] }, fichas: {}, nums: {}, res: [], pats: [] };
    ORD.forEach((c, ci) => { z.fichas[c] = []; const n = plano(.22, .22, null); n.position.copy(zNum(i, ci)); n.material.opacity = 0; n.userData.op = 0; numero(n, 0); n.scale.setScalar(esc(i)); z.nums[c] = n; });
    return z;
  }
  function limparZonas() {
    st.zonas.forEach(z => {
      if (!z) return;
      CORES5.forEach(c => z.cols[c].forEach(g => sumir(g)));
      ORD.forEach(c => { z.fichas[c].forEach(f => sumir(f, true)); const n = z.nums[c]; cena.remove(n); n.material.dispose(); n.geometry.dispose(); });
      z.res.forEach(r => sumir(r.g)); z.pats.forEach(g => sumir(g));
    });
    st.zonas = [];
  }
  function poseCol(i, c, k, g) { const t = tremor(g.userData.id, 'c'); return { p: zCol(i, CORES5.indexOf(c), k).add(V(t[1], 0, t[2] * .5)), ry: lugares[i].a + t[0] }; }
  function poseRes(i, k, id) { const t = tremor(id, 'r'); return { p: zRes(i, k), ry: lugares[i].a + .12 * (k - 1) + t[0] }; }
  function poseFichaZ(i, c, k) { return zFicha(i, ORD.indexOf(c), k); }
  // quem já está a caminho do seu lugar não é interrompido
  function arrumarZona(i, anim) {
    const z = st.zonas[i]; if (!z) return;
    if (anim) {
      z.res.forEach((r, k) => { if (r.g.userData.tw) return; const ps = poseRes(i, k, r.id); mover(r.g, ps.p, { rotY: ps.ry, escala: ZS * esc(i), dur: 400 }); });
      return;
    }
    CORES5.forEach(c => z.cols[c].forEach((g, k) => { const ps = poseCol(i, c, k, g); if (anim) mover(g, ps.p, { rotY: ps.ry, escala: ZS * esc(i), dur: 400 }); else { g.position.copy(ps.p); g.rotation.y = ps.ry; g.scale.setScalar(ZS * esc(i)); } }));
    z.res.forEach((r, k) => { const ps = poseRes(i, k, r.id); if (anim) mover(r.g, ps.p, { rotY: ps.ry, escala: ZS * esc(i), dur: 400 }); else { r.g.position.copy(ps.p); r.g.rotation.y = ps.ry; r.g.scale.setScalar(ZS * esc(i)); } });
    z.pats.forEach((g, k) => { const p = zPat(i, k); if (anim) mover(g, p, { rotY: lugares[i].a, escala: ZP * esc(i), dur: 400 }); else { g.position.copy(p); g.rotation.y = lugares[i].a; g.scale.setScalar(ZP * esc(i)); } });
  }

  // ---------- montagem ----------
  function limparTudo() {
    st.slots.forEach(l => l.forEach(s => { if (s.carta) sumir(s.carta); s.carta = null; }));
    for (const c of ORD) { (st.pilhas[c] || []).forEach(f => sumir(f, true)); st.pilhas[c] = []; }
    st.pats.forEach(p => sumir(p.g)); st.pats.clear();
    st.montes.forEach((g, nv) => defineMonte(nv, 0, true));
    limparZonas();
  }
  function fotografar(E) {
    return {
      merc: E.mercado.map(l => l.map(c => c ? c.id : null)), decks: E.decks.map(d => d.length), banco: { ...E.banco },
      jog: E.jog.map(p => ({ cols: (p.compradas || []).map(c => c.id), fichas: { ...p.fichas }, res: p.reservas.map(c => c.id), pats: p.patronos.map(Arte.chavePatrono) })),
      pats: E.patronos.map(Arte.chavePatrono), vez: E.vez, mao
    };
  }
  function entraCarta(nv, j, c, atraso) {
    const g = novaCarta(c); g.userData.nv = nv; g.userData.j = j;
    const t = tremor(c.id, 'm');
    g.position.copy(topoMonte(nv)); g.rotation.z = Math.PI; opac(g, 0);
    mover(g, pCarta(nv, j).add(V(t[1], 0, t[2])), { atraso, rotZ: 0, rotY: t[0], arco: .75, dur: 560, surge: true, quica: true, inicio: () => Som.carta() });
    st.slots[nv][j].carta = g;
  }
  function pilhaBanco(c, n, de, atraso) {
    const p = st.pilhas[c];
    while (p.length < n) {
      const f = novaFicha(c), i = p.length; p.push(f);
      f.position.copy(de || casaBanco(c, i, f).add(V(0, 2 + i * .12, 0))); f.scale.setScalar(de ? 1 : .01);
      mover(f, casaBanco(c, i, f), { atraso: atraso + i * 50, escala: 1, arco: de ? .7 : 0, dur: 460, quica: true, fim: () => Som.ficha(c) });
    }
  }
  // embaralha os montes (as metades se separam e se juntam)
  function embaralhar(nv, atraso) {
    const g = st.montes[nv], metades = [];
    for (const s of [-1, 1]) {
      const m = new T.Mesh(G.monte, mat({ color: 0xe2d8c4, roughness: .9 })); m.castShadow = true;
      const t = new T.Mesh(G.carta.frente, mat({ map: texDe('v' + nv, () => Arte.verso(nv)), roughness: .6 }));
      const h = new T.Group(); h.add(m, t); m.scale.y = alturaMonte(20); t.position.y = alturaMonte(20) - CT / 2; h.position.copy(g.position); cena.add(h); opac(h, 0); metades.push([h, s]);
    }
    opac(g, 0);
    tween(1100, atraso, k => {
      const f = Math.sin(k * Math.PI * 2) * Math.sin(k * Math.PI);
      metades.forEach(([h, s], q) => { h.position.x = g.position.x + s * Math.abs(f) * .62; h.position.y = (k * 4 % 1 < .5) === (q === 0) ? .02 : 0; h.rotation.y = s * f * .15; opac(h, Math.min(1, k * 6)); });
      if (k > .1 && Math.floor(k * 10) !== Math.floor((k - .016) * 10)) Som.embaralhar();
    }, () => { metades.forEach(([h]) => descartar_(h)); opac(g, 1); defineMonte(nv, g.userData.alvoN, false); });
  }
  function montar(E) {
    limparTudo();
    nPat = E.patronos.length;
    const n = E.jog.length, novo = E.jog.every(p => !p.cartas && !p.reservas.length && !Object.values(p.fichas).some(Boolean));
    const ls = n >= 2 ? montarLugares(n) : []; lugares = n >= 2 ? E.jog.map((_, i) => ls[(i - eu + n) % n]) : [];
    calcularCaixa(); reposicionar(); posicoesFixas(); ajustar();
    let d = 300;
    E.decks.forEach((dk, nv) => { st.montes[nv].userData.alvoN = dk.length; defineMonte(nv, dk.length + (novo ? 0 : 0), !novo); if (novo && n) embaralhar(nv, 200 + nv * 120); });
    if (novo && n) d = 1500;
    for (let nv = 0; nv < 3; nv++) for (let j = 0; j < 4; j++) { const c = E.mercado[nv][j]; if (c) entraCarta(nv, j, c, d += 85); }
    E.patronos.forEach((p, i) => {
      const g = novoPatrono(p), q = pPat(i); g.position.copy(q).add(V(0, 1.6, 0)); opac(g, 0); g.rotation.y = tremor(g.userData.ch, 'p')[0];
      mover(g, q, { atraso: 500 + i * 110, dur: 480, surge: true, quica: true });
      st.pats.set(g.userData.ch, { g, i });
    });
    ORD.forEach((c, ci) => { pilhaBanco(c, E.banco[c], null, 450 + ci * 70); numero(st.numF[c], E.banco[c]); });
    // o que cada jogador já tem (partida retomada)
    E.jog.forEach((p, i) => {
      const z = st.zonas[i] = novaZona(i);
      (p.compradas || []).forEach(c => { const g = novaCarta(c, false, true); z.cols[c.cor].push(g); opac(g, 0); tween(400, 300, k => opac(g, k)); });
      if (i !== mao) p.reservas.forEach(c => { const g = novaCarta(c, !!c.oculta, true); if (c.oculta) g.rotation.z = Math.PI; z.res.push({ g, id: c.id }); opac(g, 0); tween(400, 300, k => opac(g, k)); });
      p.patronos.forEach(pt => { const g = novoPatrono(pt); z.pats.push(g); opac(g, 0); tween(400, 300, k => opac(g, k)); });
      ORD.forEach(c => { for (let k = 0; k < p.fichas[c]; k++) { const f = novaFicha(c); f.scale.setScalar(ZF * esc(i)); f.position.copy(poseFichaZ(i, c, k)); z.fichas[c].push(f); } });
      arrumarZona(i, false);
    });
    if (marcador) { marcador.visible = n >= 2; if (n >= 2) { marcador.position.copy(zMarc(E.vez)); } }
  }
  // move um objeto que já existe de um lugar para outro da mesa
  function levarCartaZona(g, i, c, atraso) {
    const z = st.zonas[i]; z.cols[c.cor].push(g); const k = z.cols[c.cor].length - 1, ps = poseCol(i, c.cor, k, g);
    g.userData.nv = null; g.rotation.x = 0; g.userData.m.position.y = 0; g.userData.m.rotation.x = 0;
    mover(g, ps.p, { atraso, rotY: ps.ry, rotZ: 0, escala: ZS * esc(i), arco: 1, dur: 680, quica: true, inicio: () => { opac(g, 1); Som.carta(); }, fim: () => { cartaPequena(g); brilhar(g.position); Som.compra(c.pt); } });
  }
  function difere(E) {
    const A = ant, n = E.jog.length, achados = new Set();
    // patronos: sobem no meio da mesa, giram e vão para quem recebeu
    st.pats.forEach((p, ch) => {
      if (E.patronos.some(x => Arte.chavePatrono(x) === ch)) return;
      st.pats.delete(ch);
      const i = E.jog.findIndex(q => q.patronos.some(x => Arte.chavePatrono(x) === ch)); if (i < 0) { sumir(p.g); return; }
      const z = st.zonas[i]; z.pats.push(p.g); const k = z.pats.length - 1;
      Som.patrono();
      mover(p.g, V(0, 2.6, .5), { dur: 750, escala: 2.2, rotY: p.g.rotation.y + Math.PI * 2, arco: .4, fim: () => tween(700, 0, () => { }, () => mover(p.g, zPat(i, k), { dur: 750, escala: ZP * esc(i), rotY: lugares[i].a, arco: .6, quica: true, fim: () => brilhar(p.g.position, 0xfff0b0, 34) })) });
    });
    // mercado: carta que saiu foi comprada ou reservada por alguém
    for (let nv = 0; nv < 3; nv++) {
      let novas = 0;
      for (let j = 0; j < 4; j++) {
        const c = E.mercado[nv][j], s = st.slots[nv][j];
        if ((s.carta ? s.carta.userData.id : null) === (c ? c.id : null)) continue;
        if (s.carta) {
          const g = s.carta, id = g.userData.id; s.carta = null; achados.add(id);
          const i = E.jog.findIndex(q => (q.compradas || []).some(x => x.id === id)), r = E.jog.findIndex(q => q.reservas.some(x => x.id === id));
          if (i >= 0) levarCartaZona(g, i, (E.jog[i].compradas || []).find(x => x.id === id), 0);
          else if (r >= 0 && r !== mao) { const z = st.zonas[r]; z.res.push({ g, id }); const ps = poseRes(r, z.res.length - 1, id); g.userData.nv = null; opac(g, 1); g.userData.m.position.y = 0; g.userData.m.rotation.x = 0; mover(g, ps.p, { rotY: ps.ry, escala: ZS * esc(r), arco: 1, dur: 650, quica: true, inicio: () => Som.carta(), fim: () => cartaPequena(g) }); }
          else if (r >= 0) mover(g, pontoMao(), { escala: .9, arco: .3, dur: 550, some: true, inicio: () => Som.carta(), fim: () => descartar_(g) });
          else sumir(g);
        }
        if (c) entraCarta(nv, j, c, 300 + novas++ * 140);
      }
      // reserva às cegas do monte
      const nn = E.decks[nv].length, extra = A.decks[nv] - nn - novas;
      for (let k = 0; k < extra; k++) {
        const r = E.jog.findIndex((q, qi) => q.reservas.some(x => x.oculta && x.nivel === nv + 1 && !A.jog[qi].res.includes(x.id)));
        const id = r >= 0 ? E.jog[r].reservas.find(x => x.oculta && x.nivel === nv + 1 && !A.jog[r].res.includes(x.id)).id : '?';
        const g = novaCarta({ id, nivel: nv + 1 }, true); g.position.copy(topoMonte(nv)); g.rotation.z = Math.PI; achados.add(id);
        if (r >= 0 && r !== mao) { const z = st.zonas[r]; z.res.push({ g, id }); const ps = poseRes(r, z.res.length - 1, id); mover(g, ps.p, { atraso: k * 120, rotY: ps.ry, escala: ZS * esc(r), arco: 1, dur: 650, quica: true, inicio: () => Som.carta() }); }
        else mover(g, pontoMao(), { atraso: k * 120, escala: .9, arco: .3, dur: 550, some: true, inicio: () => Som.carta(), fim: () => descartar_(g) });
      }
      if (nn !== st.montes[nv].userData.n) defineMonte(nv, nn, true);
    }
    // cartas compradas das reservas
    E.jog.forEach((p, i) => {
      const z = st.zonas[i];
      (p.compradas || []).forEach(c => {
        if (achados.has(c.id) || z.cols[c.cor].some(g => g.userData.id === c.id)) return;
        const ri = z.res.findIndex(r => r.id === c.id);
        let g;
        if (ri >= 0) { g = z.res.splice(ri, 1)[0].g; if (!g.userData.frente) { const ng = novaCarta(c, false, true); ng.position.copy(g.position); ng.rotation.copy(g.rotation); ng.scale.copy(g.scale); descartar_(g); g = ng; } }
        else { g = novaCarta(c); g.position.copy(pontoMao()); g.scale.setScalar(.8); }
        levarCartaZona(g, i, c, 0);
      });
      arrumarZona(i, true);
    });
    sincronizarReservas(E);
    // fichas: cada uma sai de onde diminuiu e vai para onde aumentou
    ORD.forEach(c => {
      const fontes = [], destinos = [];
      const db = E.banco[c] - A.banco[c]; if (db < 0) fontes.push(['b', -db]); else if (db > 0) destinos.push(['b', db]);
      E.jog.forEach((p, i) => { const d = p.fichas[c] - A.jog[i].fichas[c]; if (d < 0) fontes.push([i, -d]); else if (d > 0) destinos.push([i, d]); });
      let k = 0;
      while (fontes.length && destinos.length) {
        const [fo] = fontes[0], [de] = destinos[0];
        const pf = fo === 'b' ? st.pilhas[c] : st.zonas[fo].fichas[c], pd = de === 'b' ? st.pilhas[c] : st.zonas[de].fichas[c];
        const f = pf.pop() || novaFicha(c); pd.push(f); const pos = pd.length - 1;
        const alvo = de === 'b' ? casaBanco(c, pos, f) : poseFichaZ(de, c, pos);
        f.userData.lev = 0;
        mover(f, alvo, { atraso: k++ * 90, escala: de === 'b' ? 1 : ZF * esc(de), arco: 1.1, dur: 620, quica: true, fim: () => Som.ficha(c) });
        if (--fontes[0][1] === 0) fontes.shift(); if (--destinos[0][1] === 0) destinos.shift();
      }
      numero(st.numF[c], E.banco[c]);
    });
    if (marcador && E.vez !== A.vez) mover(marcador, zMarc(E.vez), { dur: 900, arco: 1.4 });
  }
  // quem segura a mão (você) não mostra as reservas na mesa; os outros mostram
  function sincronizarReservas(E) {
    E.jog.forEach((p, i) => {
      const z = st.zonas[i], quer = i === mao ? [] : p.reservas;
      z.res = z.res.filter(r => { if (quer.some(c => c.id === r.id)) return true; sumir(r.g); return false; });
      quer.forEach(c => { if (z.res.some(r => r.id === c.id)) return; const g = novaCarta(c, !!c.oculta, true); if (c.oculta) g.rotation.z = Math.PI; opac(g, 0); tween(350, 0, k => opac(g, k)); z.res.push({ g, id: c.id }); });
      arrumarZona(i, true);
    });
  }
  function atualizar(E, op = {}) {
    if (!R3) return;
    estado = E; sel = op.sel || []; ativo = !!op.ativo; descartar = !!op.descartar; pode = op.pode || new Set();
    const novoEu = op.eu || 0, novaMao = op.mao != null ? op.mao : -1;
    if (!E) { limparTudo(); jogoId = null; lugares = []; if (marcador) marcador.visible = false; }
    else if (E.id !== jogoId || novoEu !== eu || (lugares.length !== E.jog.length && E.jog.length >= 2)) { jogoId = E.id; eu = novoEu; mao = novaMao; montar(E); }
    else { const trocou = novaMao !== mao; mao = novaMao; difere(E); if (trocou) sincronizarReservas(E); }
    ant = E ? fotografar(E) : null;
    if (E) E.jog.forEach((p, i) => ORD.forEach(c => { const z = st.zonas[i]; if (!z) return; numero(z.nums[c], p.fichas[c]); z.nums[c].userData.alvo = p.fichas[c] ? 1 : 0; }));
    apontar();
  }

  // ---------- câmera ----------
  function calcularCaixa() {
    let b = meio().slice();
    lugares.forEach((L, i) => {
      for (const lx of [ZONA[0], ZONA[1]]) for (const lz of [ZONA[2], ZONA[3] + .1]) { const p = mundo(i, lx, lz); b = [Math.min(b[0], p.x), Math.max(b[1], p.x), Math.min(b[2], p.z), Math.max(b[3], p.z)]; }
    });
    caixaMesa = b;
  }
  function areaLivre() {
    const tp = document.getElementById('topo'), topo = tp ? tp.getBoundingClientRect() : { bottom: 0 }, baixo = retrato ? 158 : 40;
    const y = topo.bottom + (retrato ? 100 : 0);
    return { x: 0, y, w: W, h: H - baixo - y };
  }
  function ajustar() {
    if (!R3) return;
    W = innerWidth; H = innerHeight; R3.setSize(W, H); cam.aspect = W / H;
    const novo = matchMedia('(max-width:760px),(max-aspect-ratio:1/1)').matches;
    if (novo !== retrato || !tapete) {
      const mudou = novo !== retrato; retrato = novo;
      // virou a tela no meio da partida: remonta a mesa no outro arranjo
      if (mudou && estado) { const E = estado; jogoId = null; atualizar(E, { sel, ativo, descartar, pode, eu, mao }); return; }
      calcularCaixa(); reposicionar(); posicoesFixas();
    }
    const [x0, x1, z0, z1] = caixaMesa.map((v, i) => v + (i % 2 ? .15 : -.15)), centro = V((x0 + x1) / 2, 0, (z0 + z1) / 2), p = V();
    const pitch = retrato ? 1.15 : 1.12, dir = V(0, Math.sin(pitch), Math.cos(pitch)), L = areaLivre();
    const cx = L.x + L.w / 2, cy = L.y + L.h / 2; let dx = W / 2 - cx, dy = H / 2 - cy;
    const testa = d => {
      cam.position.copy(centro).addScaledVector(dir, d); cam.lookAt(centro); cam.setViewOffset(W, H, dx, dy, W, H); cam.updateMatrixWorld();
      let a = 1e9, b = -1e9, c = 1e9, e = -1e9;
      for (const x of [x0, x1]) for (const z of [z0, z1]) for (const y of [0, .6]) { p.set(x, y, z).project(cam); const sx = (p.x + 1) / 2 * W, sy = (1 - p.y) / 2 * H; c = Math.min(c, sy); e = Math.max(e, sy); if (!retrato) { a = Math.min(a, sx); b = Math.max(b, sx); } }
      // em pé: a largura cabe o centro da mesa; as áreas dos lados podem passar da borda
      if (retrato) { const m = meio(); for (const x of [m[0] - .5, m[1] + .5]) for (const z of [m[2], m[3]]) { p.set(x, 0, z).project(cam); const sx = (p.x + 1) / 2 * W; a = Math.min(a, sx); b = Math.max(b, sx); } }
      return [a, b, c, e];
    };
    // procura a distância em que a mesa cabe na área livre e recentra
    let lo = 3, hi = 120, r;
    for (let i = 0; i < 20; i++) { const d = (lo + hi) / 2; r = testa(d); if (r[1] - r[0] <= L.w - 12 && r[3] - r[2] <= L.h - 8) hi = d; else lo = d; }
    r = testa(hi); dx += (r[0] + r[1]) / 2 - cx; dy += (r[2] + r[3]) / 2 - cy;
    Object.assign(vista, { d0: hi, dx, dy, base: pitch }); vista.centro.copy(centro);
    if (!vista.mexeu) { vista.alvo.pitch = vista.pitch = pitch; }
    porCamera();
  }
  function porCamera() {
    const p = vista.pitch, y = vista.yaw, d = vista.d0 * vista.zoom;
    const alvo = vista.centro.clone().add(vista.pan);
    cam.position.set(alvo.x + Math.sin(y) * Math.cos(p) * d, Math.sin(p) * d, alvo.z + Math.cos(y) * Math.cos(p) * d);
    cam.lookAt(alvo); cam.setViewOffset(W, H, vista.dx, vista.dy, W, H); cam.updateMatrixWorld();
    // neblina acompanha a distância da câmera (senão a mesa some no escuro de longe)
    cena.fog.near = d + 12; cena.fog.far = d + 55;
  }
  function centrar() { vista.mexeu = false; Object.assign(vista.alvo, { yaw: 0, pitch: vista.base || 1.12, zoom: 1 }); vista.alvo.pan.set(0, 0, 0); }
  // marcas das cartas, números do banco e montes seguem o arranjo atual
  function posicoesFixas() {
    st.slots.forEach((l, nv) => l.forEach((s, j) => s.marca.position.copy(pCarta(nv, j)).setY(.003)));
    ORD.forEach((c, ci) => st.numF[c].position.copy(pNumBanco(ci)));
    st.montes.forEach((g, nv) => { g.position.copy(pMonte(nv)); st.numM[nv].position.copy(pMonte(nv).add(V(.3, (g.userData.alt || 0) + .004, .5))); });
  }
  function reposicionar() {
    const [x0, x1, z0, z1] = caixaMesa, m = .35, w = x1 - x0 + m * 2, h = z1 - z0 + m * 2;
    if (tapete) { cena.remove(tapete, filete); tapete.geometry.dispose(); filete.geometry.dispose(); }
    const tv = texDe('veludo' + feltro, () => Arte.veludo(feltro)); tv.wrapS = tv.wrapT = T.RepeatWrapping; tv.repeat.set(w / 9, h / 9);
    tapete = new T.Mesh(face(w, h, .6).rotateX(-Math.PI / 2), mat({ map: tv, roughness: .95 }));
    filete = new T.Mesh(face(w + .18, h + .18, .68).rotateX(-Math.PI / 2), metal({ color: 0xc89b3c, roughness: .55, metalness: .6 }));
    tapete.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); filete.position.set((x0 + x1) / 2, -.004, (z0 + z1) / 2); tapete.receiveShadow = true;
    cena.add(tapete, filete);
  }

  // ---------- mouse / toque ----------
  const pont = new Map();
  let pega = null, giro = null;
  function noPlano(cx, cy, y) {
    raio.setFromCamera(new T.Vector2(cx / W * 2 - 1, -(cy / H) * 2 + 1), cam);
    const o = raio.ray.origin, d = raio.ray.direction; if (Math.abs(d.y) < 1e-4) return null;
    return o.clone().addScaledVector(d, (y - o.y) / d.y);
  }
  function clicaveis() {
    const l = [];
    if (ativo) {
      st.slots.forEach(x => x.forEach(s => s.carta && !s.carta.userData.tw && l.push(...s.carta.userData.m.children)));
      st.montes.forEach(g => g.userData.n > 0 && l.push(g.userData.corpo, g.userData.topo));
      for (const c of CORES5) l.push(...st.pilhas[c]);
    }
    if (descartar && estado && st.zonas[estado.vez]) ORD.forEach(c => st.zonas[estado.vez].fichas[c].forEach(f => l.push(f)));
    return l;
  }
  function acerto(cx, cy) {
    raio.setFromCamera(new T.Vector2(cx / W * 2 - 1, -(cy / H) * 2 + 1), cam);
    const h = raio.intersectObjects(clicaveis(), false)[0];
    if (!h) return null;
    const g = h.object.userData.raiz || h.object;
    if (g.userData.tipo === 'ficha' && st.zonas[estado.vez] && st.zonas[estado.vez].fichas[g.userData.cor].includes(g)) return { g, tipo: 'zficha', cor: g.userData.cor };
    return { g, tipo: g.userData.tipo, cor: g.userData.cor, nv: g.userData.nv, j: g.userData.j };
  }
  // mouse parado sobre uma carta ou patrono (de qualquer lugar da mesa): mostra a prévia grande
  let olhando = null;
  function olhar() {
    let v = null;
    if (rato.x > -2 && !pega && !giro && estado) {
      const l = [];
      st.slots.forEach(x => x.forEach(s => s.carta && l.push(...s.carta.userData.m.children)));
      st.zonas.forEach(z => z && Object.values(z.cols).forEach(col => col.forEach(g => l.push(...g.userData.m.children))));
      st.pats.forEach(p => l.push(...p.g.children));
      st.zonas.forEach(z => z && z.pats.forEach(g => g && l.push(...g.children)));
      raio.setFromCamera(new T.Vector2(rato.x, rato.y), cam);
      const h = raio.intersectObjects(l, false)[0];
      if (h) { const g = h.object.userData.raiz || h.object.parent; if (g && g.userData.tipo === 'carta') v = { tipo: 'carta', id: g.userData.id }; else if (g && g.userData.tipo === 'patrono') v = { tipo: 'patrono', ch: g.userData.ch }; }
    }
    const k = v ? v.tipo + (v.id || v.ch) : null;
    if (k !== olhando) { olhando = k; ao.olhar(v); }
  }
  function apontar() {
    olhar();
    if (!cam || pega) return;
    const a = rato.x > -2 ? acerto((rato.x + 1) / 2 * W, (1 - rato.y) / 2 * H) : null;
    sobre = a ? a.g : null;
    dom.style.cursor = giro ? 'grabbing' : a ? (a.tipo === 'zficha' ? 'pointer' : 'grab') : 'default';
  }
  function naMao(cx, cy) { const m = document.getElementById('mao'); if (cy > H - (retrato ? 150 : 120)) return true; if (!m) return false; const r = m.getBoundingClientRect(); return r.width > 0 && cx >= r.left - 20 && cx <= r.right + 20 && cy >= r.top - 30; }
  function naMinhaZona(cx, cy) {
    if (!estado || !lugares[estado.vez]) return false;
    const p = noPlano(cx, cy, 0); if (!p) return false;
    const [lx, lz] = local(estado.vez, p);
    return lx > ZONA[0] - .3 && lx < ZONA[1] + .3 && lz > ZONA[2] - .3 && lz < ZONA[3] + 1;
  }
  function dicaArrasto(liga, tipo) {
    document.body.classList.toggle('arrastando', liga); document.body.classList.toggle('arrastaCarta', liga && tipo === 'carta');
    if (zonaVis) zonaVis.userData.alvo = liga && tipo === 'carta' ? 1 : 0;
  }
  function baixar(e) {
    dom.setPointerCapture(e.pointerId);
    pont.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pont.size === 2) { if (pega) cancelarPega(); giro = { modo: 'pinça', ...medidaPinca() }; return; }
    const a = e.button === 0 ? acerto(e.clientX, e.clientY) : null;
    if (a) { pega = { ...a, x0: e.clientX, y0: e.clientY, arrastando: false }; return; }
    giro = { modo: e.button === 2 ? 'pan' : 'gira', x: e.clientX, y: e.clientY };
  }
  function medidaPinca() { const [a, b] = [...pont.values()]; return { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, zoom0: vista.alvo.zoom }; }
  function moverPan(dx, dy) {
    const f = vista.d0 * vista.zoom * .0016, y = vista.yaw;
    vista.alvo.pan.x -= (dx * Math.cos(y) + dy * Math.sin(y) * 1.4) * f;
    vista.alvo.pan.z -= (-dx * Math.sin(y) + dy * Math.cos(y) * 1.4) * f;
    vista.alvo.pan.clampLength(0, 9);
  }
  function mexer(e) {
    rato.set(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1);
    const p = pont.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; }
    if (giro && giro.modo === 'pinça' && pont.size === 2) {
      const m = medidaPinca(); vista.alvo.zoom = Math.min(1.25, Math.max(.35, giro.zoom0 * giro.dist / m.dist));
      moverPan(m.mx - giro.mx, m.my - giro.my); giro.mx = m.mx; giro.my = m.my; vista.mexeu = true; return;
    }
    if (pega) {
      if (!pega.arrastando && Math.hypot(e.clientX - pega.x0, e.clientY - pega.y0) > 8 && pega.tipo !== 'zficha') {
        pega.arrastando = true; sobre = null;
        if (pega.tipo === 'monte') { const g = novaCarta({ id: '?', nivel: pega.g.userData.nv + 1 }, true); g.position.copy(topoMonte(pega.g.userData.nv)); g.rotation.z = Math.PI; pega.temp = g; }
        else if (pega.tipo === 'ficha') { const pl = st.pilhas[pega.cor]; const f = novaFicha(pega.cor); f.position.copy(pl.length ? pl[pl.length - 1].position : pBanco(ORD.indexOf(pega.cor))); pega.temp = f; }
        const obj = pega.temp || pega.g; cancelar(obj); pega.obj = obj;
        dicaArrasto(true, pega.tipo === 'ficha' ? 'ficha' : 'carta');
      }
      if (pega.arrastando) { const q = noPlano(e.clientX, e.clientY, .9); if (q) { pega.obj.position.lerp(q, .6); pega.obj.rotation.x = -.15; } }
      return;
    }
    if (giro) {
      const dx = e.clientX - giro.x, dy = e.clientY - giro.y; giro.x = e.clientX; giro.y = e.clientY;
      if (giro.modo === 'pan') moverPan(dx, dy);
      else { vista.alvo.yaw = Math.max(-1.1, Math.min(1.1, vista.alvo.yaw - dx * .005)); vista.alvo.pitch = Math.max(.6, Math.min(1.45, vista.alvo.pitch + dy * .004)); }
      vista.mexeu = true; return;
    }
    apontar();
  }
  function cancelarPega() {
    if (!pega) return;
    const pg = pega; pega = null; dicaArrasto(false);
    if (!pg.arrastando) return;
    pg.obj.rotation.x = 0;
    if (pg.temp) mover(pg.temp, pg.tipo === 'monte' ? topoMonte(pg.g.userData.nv) : casaBanco(pg.cor, st.pilhas[pg.cor].length, pg.temp), { dur: 350, some: true, fim: () => descartar_(pg.temp) });
    else { const s = st.slots[pg.nv] && st.slots[pg.nv][pg.j]; const t = tremor(pg.g.userData.id, 'm'); if (s && s.carta === pg.g) mover(pg.g, pCarta(pg.nv, pg.j).add(V(t[1], 0, t[2])), { dur: 380, rotY: t[0], quica: true }); }
  }
  function soltar(e) {
    pont.delete(e.pointerId);
    if (giro) { if (pont.size === 0) giro = null; return; }
    const pg = pega; if (!pg) return;
    if (!pg.arrastando) {
      pega = null;
      if (pg.tipo === 'carta') ao.carta(pg.nv, pg.j); else if (pg.tipo === 'monte') ao.monte(pg.g.userData.nv); else if (pg.tipo === 'ficha') ao.ficha(pg.cor); else if (pg.tipo === 'zficha') ao.devolver(pg.cor);
      if (e.pointerType === 'touch') { rato.set(-9, -9); sobre = null; }
      return;
    }
    const cx = e.clientX, cy = e.clientY, mao_ = naMao(cx, cy), zona = naMinhaZona(cx, cy);
    if (pg.tipo === 'ficha') {
      // ficha solta fora da pilha do banco = escolhida
      const perto = noPlano(cx, cy, 0), longe = !perto || perto.distanceTo(pBanco(ORD.indexOf(pg.cor))) > .55;
      const c = pg.cor, n0 = sel.filter(x => x === c).length;
      // arrastar só escolhe (não desfaz uma escolha como o clique)
      const dupla = sel.length === 1 && sel[0] === c && estado && estado.banco[c] >= 4;
      if (longe && (!sel.includes(c) || dupla)) ao.ficha(c);
      const n1 = sel.filter(x => x === c).length, pl = st.pilhas[c];
      if (n1 > n0 && pl.length >= n1) {
        // a ficha da pilha que vira a escolhida nasce onde você soltou e desliza para a sua área
        const f = pl[pl.length - n1]; cancelar(f); f.position.copy(pg.temp.position);
        pega = null; dicaArrasto(false); descartar_(pg.temp); return;
      }
      cancelarPega(); return;
    }
    if (pg.tipo === 'monte') { if (mao_ || zona) { const t = pg.temp; pega = null; dicaArrasto(false); descartar_(t); ao.reservarMonte(pg.g.userData.nv); } else cancelarPega(); return; }
    if (zona) { const err = ao.comprar(pg.nv, pg.j); if (err) { cancelarPega(); ao.aviso(err); } else { pega = null; dicaArrasto(false); pg.g.rotation.x = 0; } return; }
    if (mao_) { pega = null; dicaArrasto(false); pg.g.rotation.x = 0; ao.reservar(pg.nv, pg.j); return; }
    cancelarPega();
  }

  // ---------- laço ----------
  function quadro(agora) {
    requestAnimationFrame(quadro);
    // se estiver travando, baixa a resolução aos poucos e, por último, desliga as sombras
    if (qual.ult) { qual.soma += Math.min(100, agora - qual.ult); qual.n++; }
    qual.ult = agora;
    if (qual.n >= 120) {
      const media = qual.soma / qual.n; qual.soma = qual.n = 0;
      if (media > 24) {
        if (qual.pr > 1) { qual.pr = Math.max(1, qual.pr - .25); R3.setPixelRatio(qual.pr); ajustar(); }
        else if (R3.shadowMap.enabled) { R3.shadowMap.enabled = false; cena.traverse(m => { if (m.material) m.material.needsUpdate = true; }); }
      }
    }
    const mexendo = tweens.length > 0 || ativo || !!pega || descartar;
    for (let i = tweens.length - 1; i >= 0; i--) {
      const t = tweens[i]; if (t.morto) { tweens.splice(i, 1); continue; }
      const k = (agora - t.t0) / t.dur; if (k < 0) continue;
      t.passo(Math.min(1, k)); if (k >= 1) { tweens.splice(i, 1); if (t.fim) t.fim(); }
    }
    const s = agora / 1000;
    if (fogo) fogo.intensity = 60 + Math.sin(s * 7.3) * 6 + Math.sin(s * 13.1) * 4 + Math.sin(s * 2.1) * 5;
    if (poeira) { poeira.rotation.y = s * .012; poeira.position.y = Math.sin(s * .25) * .3; }
    // câmera desliza até o que o jogador pediu
    const a = vista.alvo; vista.yaw += (a.yaw - vista.yaw) * .15; vista.pitch += (a.pitch - vista.pitch) * .15; vista.zoom += (a.zoom - vista.zoom) * .15; vista.pan.lerp(a.pan, .15);
    porCamera();
    // cartas que dá para comprar: sobem, balançam e ganham brilho e contorno dourados
    st.slots.forEach(l => l.forEach(sl => {
      const g = sl.carta, pd = g && ativo && pode.has(g.userData.id) && !g.userData.tw && (!pega || pega.g !== g);
      if (g && (!pega || pega.g !== g)) { const u = g.userData; u.lev += ((sobre === g ? .16 : pd ? .07 + Math.sin(s * 2.4 + g.position.x) * .02 : 0) - u.lev) * .18; u.m.position.y = u.lev; u.m.rotation.x = -u.lev * .45; }
      sl.op += ((pd ? 1 : 0) - sl.op) * .12;
      if (g) { sl.brilho.position.set(g.position.x, .005, g.position.z); sl.aro.position.set(g.position.x, .01 + (g.userData.lev || 0), g.position.z); sl.aro.rotation.y = sl.brilho.rotation.y = g.rotation.y; }
      sl.brilho.visible = false;
      sl.aro.material.opacity = sl.op * (.3 + .12 * Math.sin(s * 3.2 + 1)); sl.aro.visible = sl.op > .01;
    }));
    // fichas escolhidas flutuam acima da pilha; no descarte, as suas fichas pulam para chamar o clique
    // fichas escolhidas (ainda não confirmadas) vão para um cantinho da sua área, flutuando
    const bandeja = estado && lugares[estado.vez] ? sel.map((c, k) => [c, zEscolha(estado.vez, c, sel.slice(0, k).filter(x => x === c).length)]) : [];
    for (const c of ORD) {
      const p = st.pilhas[c], meus = bandeja.filter(b => b[0] === c);
      p.forEach((f, i) => {
        const u = f.userData; if (u.tw) return;
        const q = i >= p.length - meus.length ? meus[p.length - 1 - i] : null;
        const casa = q ? q[1].clone().setY(q[1].y + Math.sin(s * 3 + i) * .03) : casaBanco(c, i, f).setY(FH / 2 + i * FH * 1.03 + (sobre && sobre.userData && sobre.userData.cor === c && i === p.length - 1 ? .07 : 0));
        f.position.lerp(casa, .2);
      });
    }
    if (descartar && estado && st.zonas[estado.vez]) ORD.forEach(c => { const p = st.zonas[estado.vez].fichas[c], f = p[p.length - 1]; if (f && !f.userData.tw) f.position.y = esc(estado.vez) * (FH * ZF / 2 + (p.length - 1) * FH * ZF * 1.03) + (sobre === f ? .1 : .05 + Math.sin(s * 4) * .03); });
    st.zonas.forEach(z => z && ORD.forEach(c => { const n = z.nums[c]; n.userData.op += ((n.userData.alvo || 0) - n.userData.op) * .12; n.material.opacity = n.userData.op; }));
    // metalizado do nível III
    G.foil.forEach((t, i) => { const f = ((s / 7 + i * .33) % 1); t.offset.set(-1.4 + f * 4, -1.4 + f * 4); });
    if (marcador && !marcador.userData.tw) { marcador.children[2].rotation.y = s * 1.2; marcador.children[2].position.y = .42 + Math.sin(s * 2) * .04; }
    if (zonaVis && estado && lugares[estado.vez]) { zonaVis.material.opacity += ((zonaVis.userData.alvo || 0) * (.7 + .3 * Math.sin(s * 5)) - zonaVis.material.opacity) * .2; const c = mundo(estado.vez, (ZONA[0] + ZONA[1]) / 2, (ZONA[2] + ZONA[3]) / 2, .006); zonaVis.position.copy(c); zonaVis.rotation.y = lugares[estado.vez].a; zonaVis.scale.setScalar(esc(estado.vez)); }
    // plaquinhas com o nome dos adversários acompanham a área de cada um
    lugares.forEach((L, i) => {
      const el = document.getElementById('placa' + i); if (!el || i === eu) return;
      // o tamanho da plaquinha é lido uma vez só (ler a cada quadro trava a página)
      if (!el._w) { el._w = el.offsetWidth || 150; el._h = el.offsetHeight || 40; }
      const p = zPlaca(i).project(cam), w2 = el._w / 2, h2 = el._h / 2;
      // presa às bordas da tela, sem cobrir o topo nem a sua placa
      let x = Math.min(W - w2 - 6, Math.max(w2 + 6, (p.x + 1) / 2 * W)), y = Math.min(H - h2 - 60, Math.max(52 + h2, (1 - p.y) / 2 * H));
      // em pé: plaquinhas numa fileira no alto, cada uma em cima da área do seu dono
      if (retrato) y = 112;
      const tr = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
      if (el._tr !== tr) { el._tr = tr; el.style.transform = tr; }
    });
    if (R3.shadowMap.enabled && (mexendo || ++qual.quadro % 20 === 0)) R3.shadowMap.needsUpdate = true;
    R3.render(cena, cam);
  }

  function iniciar() {
    dom = document.getElementById('gl');
    try { R3 = new T.WebGLRenderer({ canvas: dom, antialias: true }); } catch (e) { R3 = null; return false; }
    qual.pr = Math.min(Math.max(devicePixelRatio || 1, 1.25), 1.5); R3.setPixelRatio(qual.pr);
    // sombras só são redesenhadas quando algo se mexe
    R3.shadowMap.enabled = true; R3.shadowMap.type = T.PCFShadowMap; R3.shadowMap.autoUpdate = false;
    R3.toneMapping = T.ACESFilmicToneMapping; R3.toneMappingExposure = .95;
    cena = new T.Scene(); cena.background = new T.Color(0x0b0810); cena.fog = new T.Fog(0x120a0c, 30, 70);
    cam = new T.PerspectiveCamera(30, 1, .5, 200);
    // luz de luminária sobre a mesa (poça de luz quente) + ambiente fraco
    cena.add(new T.HemisphereLight(0xffe7c8, 0x1a1020, .9));
    const lamp = new T.SpotLight(0xffe2b8, 760, 60, .78, .55, 1.6); lamp.position.set(0, 20, 3); lamp.target.position.set(0, 0, 0);
    lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0006; lamp.shadow.camera.near = 8; lamp.shadow.camera.far = 40;
    cena.add(lamp, lamp.target);
    fogo = new T.PointLight(0xff8a3a, 60, 45); fogo.position.set(16, 4, -10); cena.add(fogo);
    // chão de madeira e o cômodo desfocado em volta
    const tm = texDe('madeira', Arte.madeira); tm.wrapS = tm.wrapT = T.RepeatWrapping; tm.repeat.set(8, 8);
    const chao = new T.Mesh(new T.PlaneGeometry(140, 140).rotateX(-Math.PI / 2), mat({ map: tm, roughness: .7 })); chao.position.y = -.012; chao.receiveShadow = true; cena.add(chao);
    const sala = new T.Mesh(new T.CylinderGeometry(58, 58, 44, 48, 1, true), new T.MeshBasicMaterial({ map: texDe('sala', Arte.sala), side: T.BackSide, fog: false, color: 0x9a8a80 }));
    sala.position.y = 16; cena.add(sala);
    G.carta = geos(CW, CH, .075, CT); G.pat = geos(PW, PW, .09, PT);
    G.monte = new T.ExtrudeGeometry(forma(CW, CH, .075), { depth: 1, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2);
    G.ficha = new T.CylinderGeometry(FR, FR, FH, 40);
    G.foil = [0, 1, 2].map(() => { const t = tex(Arte.foil()); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t; });
    for (const c of ORD) {
      const lado = texDe('l' + c, () => Arte.fichaLado(c));
      // fichas não dependem da luz: a cor é a do desenho em qualquer lugar da mesa (embaixo da luminária ela estourava para o branco)
      const fixa = o => new T.MeshBasicMaterial(Object.assign({ toneMapped: false }, o));
      mats[c] = [fixa({ map: lado, color: 0xb8b8b8 }), fixa({ map: texDe('f' + c, () => Arte.fichaTopo(c)) }), fixa({ color: Arte.PAL[c].escuro })];
      st.pilhas[c] = []; st.numF[c] = plano(.3, .3, null); numero(st.numF[c], 0);
    }
    const tb = texDe('brilho', Arte.brilhoCarta), ta = texDe('aro', Arte.aroCarta), tmc = texDe('marca', () => Arte.marca(200, 280));
    for (let nv = 0; nv < 3; nv++) {
      st.slots.push([0, 1, 2, 3].map(j => {
        const m = plano(CW, CH, tmc, { opacity: .45 });
        return { carta: null, op: 0, marca: m, brilho: plano(CW * 256 / 168 * 1.08, CH * 323 / 235 * 1.06, tb, { blending: T.AdditiveBlending, opacity: 0 }), aro: plano(CW * 256 / 220 * 1.02, CH * 340 / 304 * 1.02, ta, { opacity: 0 }) };
      }));
      st.numM.push(plano(.27, .27, null)); st.montes.push(novoMonte(nv)); defineMonte(nv, 0, false);
    }
    retrato = matchMedia('(max-width:760px),(max-aspect-ratio:1/1)').matches; posicoesFixas();
    // marcador de vez: base dourada com uma gema acesa
    marcador = new T.Group();
    const ouro = metal({ color: 0xd9a52a, metalness: .7, roughness: .5 });
    const base = new T.Mesh(new T.CylinderGeometry(.26, .3, .1, 32), ouro); base.position.y = .05; base.castShadow = true;
    const haste = new T.Mesh(new T.CylinderGeometry(.06, .1, .3, 16), ouro); haste.position.y = .22;
    const gema = new T.Mesh(new T.OctahedronGeometry(.17), new T.MeshStandardMaterial({ color: 0xffd770, emissive: 0xffb030, emissiveIntensity: .5, metalness: .2, roughness: .2 })); gema.position.y = .42;
    marcador.add(base, haste, gema); marcador.visible = false; cena.add(marcador);
    zonaVis = new T.Mesh(new T.PlaneGeometry(ZONA[1] - ZONA[0] + .4, ZONA[3] - ZONA[2] + .4).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: texDe('zona', () => Arte.zonaBrilho(720, 380)), transparent: true, depthWrite: false, opacity: 0 }));
    cena.add(zonaVis);
    // poeirinha flutuando na luz da luminária
    const np = 140, pp = new Float32Array(np * 3); for (let i = 0; i < np; i++) { pp[i * 3] = (Math.random() - .5) * 16; pp[i * 3 + 1] = .5 + Math.random() * 7; pp[i * 3 + 2] = (Math.random() - .5) * 12; }
    const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(pp, 3));
    poeira = new T.Points(gp, new T.PointsMaterial({ color: 0xffe2b0, size: .045, transparent: true, opacity: .22, depthWrite: false })); cena.add(poeira);
    dom.addEventListener('pointerdown', baixar);
    dom.addEventListener('pointermove', mexer);
    dom.addEventListener('pointerup', soltar);
    dom.addEventListener('pointercancel', e => { pont.delete(e.pointerId); cancelarPega(); giro = null; });
    dom.addEventListener('pointerleave', () => { if (!pega && !giro) { rato.set(-9, -9); sobre = null; olhar(); } });
    dom.addEventListener('contextmenu', e => e.preventDefault());
    dom.addEventListener('dblclick', e => { if (!acerto(e.clientX, e.clientY)) centrar(); });
    dom.addEventListener('wheel', e => { e.preventDefault(); vista.alvo.zoom = Math.min(1.25, Math.max(.35, vista.alvo.zoom * Math.exp(e.deltaY * .0012))); vista.mexeu = true; }, { passive: false });
    addEventListener('resize', ajustar);
    ajustar(); requestAnimationFrame(quadro);
    return true;
  }

  function trocarFeltro(k) { feltro = k; if (R3 && tapete) reposicionar(); }
  return { iniciar, atualizar, ajustar, centrar, ao, trocarFeltro };
})();
