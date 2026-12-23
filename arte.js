// Artes do Quilate: tudo desenhado por código em canvas (nada baixado, nada copiado)
const Arte = (() => {
  const CORES = ['w', 'u', 'g', 'r', 'k'];
  const PAL = {
    w: { claro: '#ffffff', base: '#dfe7f1', escuro: '#8798b0', fundo: '#3b475c', txt: '#1f2a38' },
    u: { claro: '#9cc8ff', base: '#2f6fd6', escuro: '#12336f', fundo: '#0d2247', txt: '#ffffff' },
    g: { claro: '#8be8b0', base: '#1f9e5a', escuro: '#0c4a2a', fundo: '#08301c', txt: '#ffffff' },
    r: { claro: '#ffa397', base: '#d23a3a', escuro: '#6a1220', fundo: '#3d0b14', txt: '#ffffff' },
    k: { claro: '#b3a3cf', base: '#4a4058', escuro: '#1c1626', fundo: '#120e19', txt: '#ffffff' },
    o: { claro: '#fff2b0', base: '#e8b93a', escuro: '#8a6410', fundo: '#4a3508', txt: '#2a1d00' }
  };
  const FONTE = 'Georgia, "Times New Roman", serif';

  // ---------- utilidades ----------
  function rng(s) {
    let a = 7; for (const ch of String(s)) a = (Math.imul(a, 31) + ch.charCodeAt(0)) | 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join(''); };
  const al = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
  function tela(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function poli(x, p) { x.beginPath(); p.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); }
  function grad(x, x0, y0, x1, y1, ...cs) { const g = x.createLinearGradient(x0, y0, x1, y1); cs.forEach((c, i) => g.addColorStop(i / (cs.length - 1), c)); return g; }
  function halo(x, cx, cy, r, cor, a = 1) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, al(cor, a)); g.addColorStop(.4, al(cor, a * .35)); g.addColorStop(1, al(cor, 0)); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
  function estrelas(x, W, H, R, n) { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(255,255,255,${.3 + R() * .6})`; const s = 1 + R() * 2.2; x.fillRect(R() * W, R() * H, s, s); } }
  function faisca(x, cx, cy, r, a = 1) {
    halo(x, cx, cy, r * 1.4, '#ffffff', .5 * a);
    x.fillStyle = `rgba(255,255,255,${a})`; x.beginPath();
    for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, d = i % 2 ? r * .16 : r; x.lineTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d); }
    x.fill();
  }
  function serra(x, W, H, y, amp, R, cor) {
    x.beginPath(); x.moveTo(0, H); x.lineTo(0, y + (R() - .5) * amp);
    const n = 8 + (R() * 5 | 0); for (let i = 1; i <= n; i++) x.lineTo(W * i / n, y + (R() - .5) * 2 * amp);
    x.lineTo(W, H); x.fillStyle = cor; x.fill();
  }
  function texto(x, t, cx, cy, tam, cor, borda) {
    x.font = `bold ${tam}px ${FONTE}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (borda) { x.lineJoin = 'round'; x.lineWidth = tam * .16; x.strokeStyle = borda; x.strokeText(t, cx, cy + tam * .04); }
    x.fillStyle = cor; x.fillText(t, cx, cy + tam * .04);
  }

  // ---------- gemas (cada cor tem seu próprio corte) ----------
  const FORMA = {
    w: [[-.52, -.78], [.52, -.78], [1, -.28], [0, 1], [-1, -.28]],
    u: Array.from({ length: 10 }, (_, i) => [Math.sin(i * Math.PI / 5 + .31) * .96, -Math.cos(i * Math.PI / 5 + .31) * .96]),
    g: [[-.42, -1], [.42, -1], [.78, -.64], [.78, .64], [.42, 1], [-.42, 1], [-.78, .64], [-.78, -.64]],
    r: [[0, -1], [.48, -.42], [.8, .18], [.62, .74], [0, 1], [-.62, .74], [-.8, .18], [-.48, -.42]],
    k: [[-.5, -.9], [.5, -.9], [1, 0], [.5, .9], [-.5, .9], [-1, 0]]
  };
  function gema(x, cor, cx, cy, r) {
    if (cor === 'o') return moeda(x, cx, cy, r);
    const P = PAL[cor], f = FORMA[cor], n = f.length, k = .52, oy = cor === 'w' ? -.2 : cor === 'r' ? .1 : 0;
    const O = f.map(([a, b]) => [cx + a * r, cy + b * r]), I = f.map(([a, b]) => [cx + a * r * k, cy + (b * k + oy) * r]);
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = r * .22; x.shadowOffsetY = r * .08;
    poli(x, O); x.fillStyle = P.base; x.fill(); x.restore();
    // facetas: mais claras do lado da luz (cima-esquerda)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, mx = (O[i][0] + O[j][0]) / 2 - cx, my = (O[i][1] + O[j][1]) / 2 - cy, l = Math.hypot(mx, my) || 1;
      const luz = (-mx * .55 - my * .83) / l;
      poli(x, [O[i], O[j], I[j], I[i]]);
      x.fillStyle = luz > 0 ? mix(P.base, P.claro, luz * .95) : mix(P.base, P.escuro, -luz * .9); x.fill();
      x.strokeStyle = al(P.claro, .3); x.lineWidth = Math.max(1, r * .02); x.stroke();
    }
    poli(x, I); x.fillStyle = grad(x, cx - r * k, cy - r * k, cx + r * k, cy + r * k, P.claro, mix(P.base, P.claro, .3), P.base); x.fill();
    const c0 = [cx, cy + oy * r], m = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    poli(x, [I[0], m(I[0], I[1], .6), m(c0, I[0], .25), m(I[0], I[n - 1], .6)]); x.fillStyle = 'rgba(255,255,255,.55)'; x.fill();
    poli(x, O); x.strokeStyle = al(mix(P.escuro, '#000000', .25), .95); x.lineWidth = Math.max(1.5, r * .055); x.lineJoin = 'round'; x.stroke();
  }
  function moeda(x, cx, cy, r) {
    const P = PAL.o;
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = r * .22; x.shadowOffsetY = r * .08;
    x.beginPath(); x.arc(cx, cy, r * .95, 0, 7); x.fillStyle = P.escuro; x.fill(); x.restore();
    const g = x.createRadialGradient(cx - r * .3, cy - r * .35, r * .1, cx, cy, r); g.addColorStop(0, P.claro); g.addColorStop(.6, P.base); g.addColorStop(1, mix(P.base, P.escuro, .6));
    x.beginPath(); x.arc(cx, cy, r * .88, 0, 7); x.fillStyle = g; x.fill();
    x.beginPath(); x.arc(cx, cy, r * .66, 0, 7); x.strokeStyle = al(P.escuro, .7); x.lineWidth = r * .05; x.stroke();
    x.beginPath(); for (let i = 0; i < 16; i++) { const an = i * Math.PI / 8 - Math.PI / 2, d = i % 2 ? r * .24 : r * .56; x.lineTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d); }
    x.closePath(); x.fillStyle = grad(x, cx - r * .5, cy - r * .5, cx + r * .5, cy + r * .5, '#fffbe0', P.base); x.fill(); x.strokeStyle = al(P.escuro, .8); x.lineWidth = r * .03; x.stroke();
  }
  // selo de custo: disco na cor da gema com o número
  function selo(x, cor, n, cx, cy, r) {
    const P = PAL[cor];
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = r * .3; x.shadowOffsetY = r * .1;
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = P.escuro; x.fill(); x.restore();
    const g = x.createRadialGradient(cx - r * .35, cy - r * .4, r * .05, cx, cy, r); g.addColorStop(0, P.claro); g.addColorStop(.55, P.base); g.addColorStop(1, mix(P.base, P.escuro, .75));
    x.beginPath(); x.arc(cx, cy, r * .92, 0, 7); x.fillStyle = g; x.fill();
    x.beginPath(); x.arc(cx, cy, r * .78, 0, 7); x.strokeStyle = al(P.claro, .45); x.lineWidth = r * .05; x.stroke();
    texto(x, n, cx, cy, r * 1.25, P.txt, cor === 'w' ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.55)');
  }
  function medalha(x, cx, cy, r, n) {
    const P = PAL.o;
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = r * .3; x.shadowOffsetY = r * .1;
    x.beginPath(); for (let i = 0; i < 32; i++) { const an = i * Math.PI / 16, d = i % 2 ? r * .9 : r; x.lineTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d); }
    x.closePath(); x.fillStyle = P.escuro; x.fill(); x.restore();
    const g = x.createRadialGradient(cx - r * .3, cy - r * .35, r * .05, cx, cy, r); g.addColorStop(0, '#fff8cf'); g.addColorStop(.6, P.base); g.addColorStop(1, '#a87a16');
    x.beginPath(); x.arc(cx, cy, r * .84, 0, 7); x.fillStyle = g; x.fill();
    x.beginPath(); x.arc(cx, cy, r * .68, 0, 7); x.strokeStyle = 'rgba(120,80,10,.6)'; x.lineWidth = r * .045; x.stroke();
    texto(x, n, cx, cy, r * 1.15, '#3a2600', 'rgba(255,246,200,.7)');
  }

  // ---------- cenas das cartas ----------
  function cristal(x, bx, by, w, h, ang, P) {
    x.save(); x.translate(bx, by); x.rotate(ang);
    poli(x, [[-w / 2, 0], [0, 0], [0, -h], [-w / 2, -h * .8]]); x.fillStyle = mix(P.base, P.escuro, .4); x.fill();
    poli(x, [[0, 0], [w / 2, 0], [w / 2, -h * .8], [0, -h]]); x.fillStyle = mix(P.base, P.claro, .5); x.fill();
    poli(x, [[w * .14, -h * .08], [w * .3, -h * .08], [w * .3, -h * .7], [w * .14, -h * .78]]); x.fillStyle = 'rgba(255,255,255,.3)'; x.fill();
    x.restore();
  }
  // Nível I — mina na serra
  function cenaMina(x, W, H, P, R, cor) {
    const noite = R() < .5;
    x.fillStyle = grad(x, 0, 0, 0, H * .72, noite ? mix(P.fundo, '#05060f', .55) : mix(P.base, '#1b2a4a', .55), noite ? mix(P.base, '#2a2140', .55) : mix(P.claro, '#ffd9a0', .5)); x.fillRect(0, 0, W, H);
    const ax = W * (.25 + R() * .5), ay = H * (.27 + R() * .06);
    halo(x, ax, ay, W * .34, noite ? '#dfe8ff' : '#fff3c4', .8);
    x.fillStyle = noite ? '#f3f6ff' : '#fff6d8'; x.beginPath(); x.arc(ax, ay, W * .065, 0, 7); x.fill();
    if (noite) estrelas(x, W, H * .45, R, 45);
    for (let i = 0; i < 3; i++) serra(x, W, H, H * (.4 + i * .09), H * (.13 - i * .03), R, mix(mix(P.escuro, P.base, .55 - i * .2), noite ? '#141024' : '#a9b9cf', .45 - i * .17));
    serra(x, W, H, H * .66, H * .035, R, mix(P.fundo, '#0b0a12', .5));
    const ex = W * (.3 + R() * .4), ey = H * .62, ew = W * .26, eh = H * .13;
    halo(x, ex, ey + eh * .5, ew * 1.3, P.claro, .45);
    x.fillStyle = '#07060b'; x.beginPath(); x.moveTo(ex - ew / 2, ey + eh); x.lineTo(ex - ew / 2, ey + eh * .3); x.quadraticCurveTo(ex, ey - eh * .35, ex + ew / 2, ey + eh * .3); x.lineTo(ex + ew / 2, ey + eh); x.fill();
    halo(x, ex, ey + eh * .75, ew * .55, P.claro, .7);
    x.strokeStyle = '#7a5532'; x.lineWidth = W * .026; x.lineCap = 'round';
    x.beginPath(); x.moveTo(ex - ew * .56, ey + eh); x.lineTo(ex - ew * .5, ey + eh * .12); x.moveTo(ex + ew * .56, ey + eh); x.lineTo(ex + ew * .5, ey + eh * .12); x.moveTo(ex - ew * .62, ey + eh * .1); x.lineTo(ex + ew * .62, ey + eh * .1); x.stroke();
    // trilhos e vagão carregado
    x.strokeStyle = '#3b3340'; x.lineWidth = W * .012;
    x.beginPath(); x.moveTo(ex - ew * .2, ey + eh); x.lineTo(ex - ew * .9, H); x.moveTo(ex + ew * .2, ey + eh); x.lineTo(ex + ew * .5, H); x.stroke();
    const vx = ex - ew * .12, vy = ey + eh * 1.22, vw = W * .17;
    for (let i = 0; i < 5; i++) cristal(x, vx + (i - 2) * vw * .17, vy - vw * .05, vw * .2, vw * (.3 + R() * .22), (i - 2) * .22, P);
    halo(x, vx, vy - vw * .25, vw * .9, P.claro, .5);
    poli(x, [[vx - vw / 2, vy - vw * .08], [vx + vw / 2, vy - vw * .08], [vx + vw * .38, vy + vw * .3], [vx - vw * .38, vy + vw * .3]]); x.fillStyle = '#4d3a2a'; x.fill();
    x.strokeStyle = '#8a6a48'; x.lineWidth = W * .008; x.stroke();
    x.fillStyle = '#1c1820'; for (const s of [-1, 1]) { x.beginPath(); x.arc(vx + s * vw * .24, vy + vw * .34, vw * .09, 0, 7); x.fill(); }
  }
  // Nível I — gruta de cristais
  function cenaGruta(x, W, H, P, R) {
    const g = x.createRadialGradient(W * .5, H * .5, 0, W * .5, H * .5, H * .62); g.addColorStop(0, mix(P.base, '#000000', .3)); g.addColorStop(.6, mix(P.fundo, '#000000', .45)); g.addColorStop(1, '#050409');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    halo(x, W * .5, H * .56, W * .6, P.claro, .5);
    x.fillStyle = mix(P.fundo, '#000000', .6);
    for (let i = 0; i < 9; i++) { const sx = W * (i / 8) + (R() - .5) * 40, l = 30 + R() * 46, h = H * (.1 + R() * .2); poli(x, [[sx - l, 0], [sx + l, 0], [sx + (R() - .5) * 14, h]]); x.fill(); }
    x.fillStyle = mix(P.fundo, '#000000', .7); x.beginPath(); x.moveTo(0, H); x.lineTo(0, H * .7); x.quadraticCurveTo(W * .25, H * .62, W * .5, H * .7); x.quadraticCurveTo(W * .78, H * .64, W, H * .72); x.lineTo(W, H); x.fill();
    const n = 6 + (R() * 3 | 0), cx = W * (.42 + R() * .16);
    for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) / n; cristal(x, cx + t * W * .62, H * (.72 + Math.abs(t) * .05), W * (.085 + R() * .06), H * (.15 + R() * .2) * (1 - Math.abs(t) * .5), t * 1.1 + (R() - .5) * .2, P); }
    cristal(x, cx, H * .73, W * .15, H * .34, (R() - .5) * .12, P);
    for (let i = 0; i < 5; i++) faisca(x, W * (.2 + R() * .6), H * (.4 + R() * .3), 9 + R() * 12, .9);
    halo(x, W * .12, H * .66, W * .2, '#ffc46b', .55); x.fillStyle = '#ffdf9a'; x.fillRect(W * .105, H * .64, W * .03, H * .035);
  }
  // Nível II — ateliê do lapidador
  function cenaAtelie(x, W, H, P, R, cor) {
    x.fillStyle = grad(x, 0, 0, 0, H, mix('#4a3426', P.fundo, .3), mix('#1d1410', P.fundo, .35)); x.fillRect(0, 0, W, H);
    const dir = R() < .5 ? 1 : -1, jx = W * (.5 + dir * .21), jy = H * .2, jw = W * .3, jh = H * .3;
    x.save(); x.beginPath(); x.moveTo(jx - jw / 2, jy + jh); x.lineTo(jx - jw / 2, jy + jw / 2); x.arc(jx, jy + jw / 2, jw / 2, Math.PI, 0); x.lineTo(jx + jw / 2, jy + jh); x.closePath(); x.clip();
    x.fillStyle = grad(x, 0, jy, 0, jy + jh, mix(P.claro, '#ffffff', .3), P.base, mix(P.base, '#ffd9a0', .4)); x.fillRect(jx - jw, jy - 10, jw * 2, jh + 20);
    x.restore();
    x.strokeStyle = '#2a1c14'; x.lineWidth = W * .02; x.beginPath(); x.moveTo(jx, jy); x.lineTo(jx, jy + jh); x.moveTo(jx - jw / 2, jy + jh * .55); x.lineTo(jx + jw / 2, jy + jh * .55); x.stroke();
    x.beginPath(); x.moveTo(jx - jw / 2, jy + jh); x.lineTo(jx - jw / 2, jy + jw / 2); x.arc(jx, jy + jw / 2, jw / 2, Math.PI, 0); x.lineTo(jx + jw / 2, jy + jh); x.closePath(); x.lineWidth = W * .03; x.stroke();
    // facho de luz
    poli(x, [[jx - jw / 2, jy + jh * .2], [jx + jw / 2, jy + jh * .2], [jx - dir * W * .2 + jw * .7, H * .82], [jx - dir * W * .2 - jw * .9, H * .82]]); x.fillStyle = al(P.claro, .13); x.fill();
    // prateleira com frascos
    const px = W * (.5 - dir * .22), py = H * .37; x.fillStyle = '#2a1c14'; x.fillRect(px - W * .19, py, W * .38, H * .016);
    for (let i = 0; i < 4; i++) { const fx = px - W * .15 + i * W * .1, fh = H * (.05 + R() * .04), c = PAL[CORES[(R() * 5) | 0]]; rr(x, fx - W * .03, py - fh, W * .06, fh, 6); x.fillStyle = al(c.base, .75); x.fill(); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(fx - W * .02, py - fh + 4, W * .012, fh - 10); x.fillStyle = '#5a4030'; x.fillRect(fx - W * .02, py - fh - 6, W * .04, 8); }
    // bancada
    const by = H * .66; x.fillStyle = grad(x, 0, by, 0, H, '#8a5f3a', '#3a2516'); x.fillRect(0, by, W, H - by); x.fillStyle = 'rgba(255,230,180,.28)'; x.fillRect(0, by, W, 5);
    x.strokeStyle = 'rgba(30,15,5,.25)'; x.lineWidth = 2; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(0, by + 14 + i * 22 + R() * 8); x.lineTo(W, by + 14 + i * 22 + R() * 8); x.stroke(); }
    // gema no suporte
    const gx = W * .5, gy = H * .52, gr = W * .17; halo(x, gx, gy, gr * 2.3, P.claro, .6);
    poli(x, [[gx - gr * .5, by + 4], [gx + gr * .5, by + 4], [gx + gr * .22, by - gr * .5], [gx - gr * .22, by - gr * .5]]); x.fillStyle = '#2c2029'; x.fill(); x.fillStyle = PAL.o.base; x.fillRect(gx - gr * .3, by - gr * .56, gr * .6, gr * .09);
    gema(x, cor, gx, gy, gr); faisca(x, gx - gr * .55, gy - gr * .7, gr * .38);
    // lupa e pedrinhas
    const lx = W * (.5 - dir * .28), ly = by + H * .035; x.strokeStyle = '#c9a24a'; x.lineWidth = W * .014; x.beginPath(); x.arc(lx, ly, W * .05, 0, 7); x.stroke(); x.fillStyle = 'rgba(200,230,255,.2)'; x.fill();
    x.lineWidth = W * .02; x.strokeStyle = '#3a2516'; x.beginPath(); x.moveTo(lx + W * .04, ly + W * .04); x.lineTo(lx + W * .1, ly + W * .1); x.stroke();
    for (let i = 0; i < 3; i++) gema(x, cor, W * (.5 + dir * (.2 + i * .09)), by + H * (.03 + R() * .03), W * .028);
  }
  // Nível II — navio mercante
  function cenaNavio(x, W, H, P, R, cor) {
    const hz = H * .58;
    x.fillStyle = grad(x, 0, 0, 0, hz, mix(P.escuro, '#101a3a', .5), mix(P.base, '#7a8ec2', .45), mix(P.claro, '#ffd2a0', .6)); x.fillRect(0, 0, W, hz);
    const sx = W * (.2 + R() * .6); halo(x, sx, hz - 8, W * .5, '#fff0c0', .75); x.fillStyle = '#fff6d8'; x.beginPath(); x.arc(sx, hz, W * .075, Math.PI, 0); x.fill();
    for (let i = 0; i < 4; i++) { const cx = R() * W, cy = H * (.2 + R() * .22), cw = 60 + R() * 80; x.fillStyle = 'rgba(255,255,255,.16)'; for (let j = 0; j < 4; j++) { x.beginPath(); x.ellipse(cx + (j - 1.5) * cw * .3, cy + (j % 2) * 6, cw * .3, 13 + R() * 7, 0, 0, 7); x.fill(); } }
    serra(x, W, hz + 2, hz - H * .03, H * .018, R, mix(P.escuro, '#56608a', .5));
    x.fillStyle = grad(x, 0, hz, 0, H, mix(P.base, '#1c4468', .6), mix(P.fundo, '#04121f', .6)); x.fillRect(0, hz, W, H - hz);
    x.fillStyle = 'rgba(255,240,200,.22)'; for (let i = 0; i < 16; i++) { const wy = hz + 6 + i * 6 + R() * 4, ww = 10 + i * 3; x.fillRect(sx - ww / 2 + (R() - .5) * 26, wy, ww, 2.5); }
    x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 2.5; for (let i = 0; i < 26; i++) { const wx = R() * W, wy = hz + 14 + R() * (H - hz); x.beginPath(); x.moveTo(wx, wy); x.quadraticCurveTo(wx + 12, wy - 5, wx + 26, wy); x.stroke(); }
    // navio
    const cx = W * .5, cy = H * .67, w = W * .56, d = R() < .5 ? 1 : -1;
    x.save(); x.translate(cx, cy); x.scale(d, 1);
    x.fillStyle = al(P.base, .22); x.fillRect(-w * .36, 18, w * .7, H * .09);
    x.strokeStyle = '#2a1a12'; x.lineWidth = W * .014; for (const mx of [-w * .16, w * .14]) { x.beginPath(); x.moveTo(mx, 0); x.lineTo(mx, -H * .34); x.stroke(); }
    const vela = (mx, y0, lw, lh) => { x.beginPath(); x.moveTo(mx - lw / 2, y0); x.quadraticCurveTo(mx + lw * .2, y0 - lh / 2, mx - lw / 2, y0 - lh); x.lineTo(mx + lw / 2, y0 - lh); x.quadraticCurveTo(mx + lw * .78, y0 - lh / 2, mx + lw / 2, y0); x.closePath(); x.fillStyle = grad(x, mx - lw / 2, 0, mx + lw / 2, 0, mix(P.base, P.escuro, .25), P.claro); x.fill(); x.strokeStyle = al(P.escuro, .6); x.lineWidth = 3; x.stroke(); };
    vela(-w * .16, -H * .05, w * .3, H * .12); vela(-w * .16, -H * .185, w * .25, H * .1); vela(w * .14, -H * .05, w * .34, H * .14); vela(w * .14, -H * .205, w * .27, H * .11);
    x.fillStyle = PAL.o.base; poli(x, [[w * .14, -H * .34], [w * .14 - w * .1, -H * .325], [w * .14, -H * .31]]); x.fill();
    x.beginPath(); x.moveTo(-w * .46, -H * .02); x.quadraticCurveTo(-w * .4, H * .05, -w * .28, H * .055); x.lineTo(w * .3, H * .055); x.quadraticCurveTo(w * .46, H * .03, w * .56, -H * .045); x.lineTo(w * .36, -H * .02); x.closePath();
    x.fillStyle = grad(x, 0, -H * .04, 0, H * .06, '#6b4428', '#2a1810'); x.fill();
    x.strokeStyle = P.base; x.lineWidth = W * .012; x.beginPath(); x.moveTo(-w * .42, 0); x.lineTo(w * .4, -H * .008); x.stroke();
    x.restore(); gema(x, cor, cx + d * w * .14, cy - H * .12, W * .045);
  }
  // Nível III — palácio
  function cenaPalacio(x, W, H, P, R, cor) {
    x.fillStyle = grad(x, 0, 0, 0, H * .72, '#0b0a1e', mix(P.base, '#3a1f4a', .55), mix(P.claro, '#ffb37a', .55)); x.fillRect(0, 0, W, H);
    estrelas(x, W, H * .36, R, 50); const lx = W * (.16 + R() * .68); halo(x, lx, H * .25, W * .22, '#e8eeff', .7); x.fillStyle = '#f4f6ff'; x.beginPath(); x.arc(lx, H * .25, W * .045, 0, 7); x.fill();
    serra(x, W, H, H * .6, H * .03, R, mix(P.escuro, '#231a35', .6));
    const pedra = mix('#d9cdb8', P.claro, .25), sombra = mix(pedra, '#3a3050', .5), cx = W * .5, chao = H * .73;
    const janela = (jx, jy, jw, jh) => { x.fillStyle = '#ffd97a'; x.beginPath(); x.moveTo(jx - jw / 2, jy + jh); x.lineTo(jx - jw / 2, jy + jw / 2); x.arc(jx, jy + jw / 2, jw / 2, Math.PI, 0); x.lineTo(jx + jw / 2, jy + jh); x.fill(); };
    const torre = (tx, tw, th, tipo) => {
      x.fillStyle = grad(x, tx - tw / 2, 0, tx + tw / 2, 0, pedra, sombra); x.fillRect(tx - tw / 2, chao - th, tw, th);
      x.fillStyle = grad(x, tx - tw / 2, 0, tx + tw / 2, 0, P.claro, P.base, P.escuro);
      if (tipo) { x.beginPath(); x.ellipse(tx, chao - th, tw * .62, tw * .62, 0, Math.PI, 0); x.fill(); x.fillRect(tx - tw * .05, chao - th - tw * .95, tw * .1, tw * .4); faisca(x, tx, chao - th - tw * 1.0, tw * .26); }
      else { poli(x, [[tx - tw * .62, chao - th], [tx + tw * .62, chao - th], [tx, chao - th - tw * 1.5]]); x.fill(); }
      for (let y = chao - th + tw * .3; y < chao - tw * .55; y += tw * .72) janela(tx, y, tw * .26, tw * .4);
    };
    torre(cx - W * .3, W * .1, H * .25, 0); torre(cx + W * .3, W * .1, H * .25, 0); torre(cx - W * .17, W * .12, H * .2, 0); torre(cx + W * .17, W * .12, H * .2, 0);
    x.fillStyle = grad(x, 0, chao - H * .15, 0, chao, pedra, sombra); x.fillRect(cx - W * .36, chao - H * .15, W * .72, H * .15);
    for (let i = 0; i < 7; i++) janela(cx - W * .3 + i * W * .1, chao - H * .12, W * .035, H * .05);
    torre(cx, W * .2, H * .3, 1);
    x.fillStyle = '#1a1220'; x.beginPath(); x.moveTo(cx - W * .05, chao); x.lineTo(cx - W * .05, chao - H * .06); x.arc(cx, chao - H * .06, W * .05, Math.PI, 0); x.lineTo(cx + W * .05, chao); x.fill();
    for (const s of [-1, 1]) { x.fillStyle = P.base; poli(x, [[cx + s * W * .085, chao - H * .13], [cx + s * W * .125, chao - H * .13], [cx + s * W * .125, chao - H * .04], [cx + s * W * .105, chao - H * .055], [cx + s * W * .085, chao - H * .04]]); x.fill(); }
    x.fillStyle = mix(P.fundo, '#0a0812', .5); x.fillRect(0, chao, W, H - chao);
    poli(x, [[cx - W * .06, chao], [cx + W * .06, chao], [cx + W * .26, H], [cx - W * .26, H]]); x.fillStyle = mix(pedra, '#2a2238', .6); x.fill();
    x.fillStyle = '#0b0a12'; for (let i = 0; i < 6; i++) { const ax = W * (i < 3 ? .06 + i * .1 : .74 + (i - 3) * .1), ah = H * (.12 + R() * .07); x.beginPath(); x.ellipse(ax, chao + H * .03 - ah / 2, W * .028, ah / 2, 0, 0, 7); x.fill(); }
  }
  // Nível III — cidade das torres
  function cenaCidade(x, W, H, P, R) {
    x.fillStyle = grad(x, 0, 0, 0, H * .7, '#060714', mix(P.fundo, '#141230', .5), mix(P.base, '#2a2350', .4)); x.fillRect(0, 0, W, H);
    halo(x, W * (.3 + R() * .4), H * .5, W * .8, P.base, .55); estrelas(x, W, H * .42, R, 60);
    const rio = H * .7;
    const fila = (yb, hmin, hmax, cor, luz, n) => {
      let px = -20;
      while (px < W + 20) {
        const bw = W * (.07 + R() * .08), bh = H * (hmin + R() * (hmax - hmin)), t = R();
        x.fillStyle = cor; x.fillRect(px, yb - bh, bw, bh);
        if (t < .3) { x.beginPath(); x.ellipse(px + bw / 2, yb - bh, bw * .5, bw * .45, 0, Math.PI, 0); x.fillStyle = luz ? mix(P.base, P.escuro, .3) : cor; x.fill(); x.fillStyle = cor; x.fillRect(px + bw / 2 - 2, yb - bh - bw * .75, 4, bw * .35); }
        else if (t < .6) { poli(x, [[px, yb - bh], [px + bw, yb - bh], [px + bw / 2, yb - bh - bw * 1.1]]); x.fillStyle = luz ? mix(P.base, P.escuro, .45) : cor; x.fill(); }
        if (luz) for (let wy = yb - bh + 12; wy < yb - 10; wy += 20) for (let wx = px + 7; wx < px + bw - 8; wx += 13) if (R() < .55) { x.fillStyle = R() < .8 ? 'rgba(255,214,120,.9)' : al(P.claro, .9); x.fillRect(wx, wy, 6, 10); }
        px += bw + R() * 5;
      }
    };
    fila(rio, .16, .34, mix(P.escuro, '#2a2748', .6), false); fila(rio, .1, .26, mix(P.fundo, '#07060d', .55), true);
    x.fillStyle = grad(x, 0, rio, 0, H, mix(P.escuro, '#0a1024', .6), '#04050c'); x.fillRect(0, rio, W, H - rio);
    for (let i = 0; i < 46; i++) { const wx = R() * W, wl = 16 + R() * 60; x.fillStyle = R() < .7 ? 'rgba(255,214,120,.2)' : al(P.claro, .25); x.fillRect(wx, rio + R() * 28, 3.5, wl); }
    // ponte em arcos
    const py = H * .78; x.fillStyle = '#0a0911'; x.fillRect(0, py - H * .03, W, H * .03);
    for (let i = 0; i < 4; i++) { const ax = W * (i + .5) / 4; x.fillRect(ax - W * .125 - 9, py, 18, H * .12); x.beginPath(); x.moveTo(ax - W * .125, py - 2); x.lineTo(ax + W * .125, py - 2); x.lineTo(ax + W * .125, py + H * .05); x.quadraticCurveTo(ax, py - H * .012, ax - W * .125, py + H * .05); x.fill(); halo(x, ax - W * .125, py - H * .045, 26, '#ffd97a', .8); }
  }
  // Nível I — garimpo no rio
  function cenaRio(x, W, H, P, R, cor) {
    x.fillStyle = grad(x, 0, 0, 0, H * .5, mix(P.base, '#24406a', .55), mix(P.claro, '#ffe2b0', .6)); x.fillRect(0, 0, W, H);
    const sx = W * (.2 + R() * .6); halo(x, sx, H * .2, W * .35, '#fff3c4', .7);
    for (let i = 0; i < 2; i++) serra(x, W, H, H * (.36 + i * .07), H * .05, R, mix(mix(P.escuro, '#47613a', .5), '#a9b9cf', .35 - i * .2));
    // margens com mata
    x.fillStyle = mix('#1f3a22', P.fundo, .3);
    for (let i = 0; i < 14; i++) { const tx = R() * W, ty = H * (.46 + R() * .05), tr = 18 + R() * 30; x.beginPath(); x.arc(tx, ty, tr, 0, 7); x.fill(); }
    x.fillRect(0, H * .5, W, H * .05);
    // rio fazendo curva
    x.beginPath(); x.moveTo(W * .42, H * .52); x.bezierCurveTo(W * .7, H * .62, W * .05, H * .74, W * .2, H); x.lineTo(W * .95, H); x.bezierCurveTo(W * .6, H * .8, W * 1.05, H * .6, W * .58, H * .52); x.closePath();
    x.fillStyle = grad(x, 0, H * .52, 0, H, mix(P.claro, '#9fd8ff', .5), mix(P.base, '#1b4a70', .5)); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; for (let i = 0; i < 18; i++) { const wy = H * (.56 + R() * .4), wx = W * (.25 + R() * .55); x.beginPath(); x.moveTo(wx, wy); x.quadraticCurveTo(wx + 14, wy - 4, wx + 30, wy); x.stroke(); }
    x.fillStyle = grad(x, 0, H * .6, 0, H, '#5a4632', '#2a1e14'); x.beginPath(); x.moveTo(0, H * .62); x.quadraticCurveTo(W * .18, H * .66, W * .12, H); x.lineTo(0, H); x.fill();
    x.beginPath(); x.moveTo(W, H * .64); x.quadraticCurveTo(W * .82, H * .7, W * .9, H); x.lineTo(W, H); x.fill();
    // bateia com pedras brilhando
    const bx = W * .52, by = H * .79, br = W * .17;
    x.fillStyle = '#3d2a1a'; x.beginPath(); x.ellipse(bx, by, br, br * .38, 0, 0, 7); x.fill();
    x.fillStyle = grad(x, bx - br, by, bx + br, by, '#8a6a48', '#5a3e26'); x.beginPath(); x.ellipse(bx, by - 4, br * .9, br * .3, 0, 0, 7); x.fill();
    halo(x, bx, by - 6, br * 1.2, P.claro, .55);
    for (let i = 0; i < 6; i++) gema(x, cor, bx + (R() - .5) * br * 1.1, by - 6 + (R() - .5) * br * .25, W * (.022 + R() * .016));
    faisca(x, bx + br * .3, by - br * .3, 18);
  }
  // Nível II — caravana no deserto
  function cenaCaravana(x, W, H, P, R, cor) {
    x.fillStyle = grad(x, 0, 0, 0, H * .62, mix(P.escuro, '#2a1640', .5), mix(P.base, '#c0603a', .55), '#ffcf8a'); x.fillRect(0, 0, W, H);
    estrelas(x, W, H * .3, R, 30);
    const sx = W * (.25 + R() * .5); halo(x, sx, H * .56, W * .45, '#ffd28a', .8); x.fillStyle = '#ffe9b8'; x.beginPath(); x.arc(sx, H * .56, W * .09, Math.PI, 0); x.fill();
    const duna = (y, c, a) => { x.beginPath(); x.moveTo(0, H); x.lineTo(0, y); for (let i = 0; i <= 6; i++) x.quadraticCurveTo(W * (i + .5) / 6, y - a * (R() + .3), W * (i + 1) / 6, y + (R() - .5) * a); x.lineTo(W, H); x.fillStyle = c; x.fill(); };
    duna(H * .58, '#b8744a', 26); duna(H * .66, '#8f5534', 34); duna(H * .78, '#5e3420', 30);
    // camelos em silhueta
    const camelo = (cx, cy, s) => {
      x.fillStyle = '#1e120c'; x.beginPath(); x.ellipse(cx, cy, 36 * s, 16 * s, 0, 0, 7); x.fill();
      x.beginPath(); x.ellipse(cx - 6 * s, cy - 14 * s, 14 * s, 12 * s, 0, 0, 7); x.fill();
      x.lineWidth = 7 * s; x.strokeStyle = '#1e120c'; x.lineCap = 'round';
      x.beginPath(); x.moveTo(cx + 30 * s, cy - 4 * s); x.quadraticCurveTo(cx + 50 * s, cy - 10 * s, cx + 48 * s, cy - 34 * s); x.stroke();
      x.beginPath(); x.ellipse(cx + 54 * s, cy - 36 * s, 10 * s, 6 * s, 0, 0, 7); x.fill();
      for (const lx of [-24, -12, 14, 26]) { x.beginPath(); x.moveTo(cx + lx * s, cy + 10 * s); x.lineTo(cx + lx * s + 2, cy + 46 * s); x.stroke(); }
      // fardo com gemas
      x.fillStyle = P.base; x.fillRect(cx - 20 * s, cy - 30 * s, 24 * s, 14 * s);
    };
    const n = 3 + (R() * 2 | 0); for (let i = 0; i < n; i++) camelo(W * (.15 + i * .22), H * (.69 + (i % 2) * .02), .9 - i * .08);
    halo(x, W * .5, H * .88, W * .3, P.claro, .5);
    poli(x, [[W * .36, H * .9], [W * .64, H * .9], [W * .6, H * .82], [W * .4, H * .82]]); x.fillStyle = '#4d2f1c'; x.fill(); x.strokeStyle = PAL.o.base; x.lineWidth = 4; x.stroke();
    for (let i = 0; i < 4; i++) gema(x, cor, W * (.42 + i * .053), H * .815 - (i % 2) * 6, W * .03);
  }
  // Nível III — sala do tesouro
  function cenaTesouro(x, W, H, P, R, cor) {
    x.fillStyle = grad(x, 0, 0, 0, H, '#1a1020', mix(P.fundo, '#2a1a2a', .5), '#0a0710'); x.fillRect(0, 0, W, H);
    // colunas e arco
    for (const s of [-1, 1]) { x.fillStyle = grad(x, W / 2 + s * W * .42 - 30, 0, W / 2 + s * W * .42 + 30, 0, '#5a4a60', '#2a2030'); x.fillRect(W / 2 + s * W * .42 - 34, H * .1, 68, H * .7); }
    x.strokeStyle = '#4a3a50'; x.lineWidth = 40; x.beginPath(); x.arc(W / 2, H * .3, W * .42, Math.PI, 0); x.stroke();
    halo(x, W / 2, H * .55, W * .7, P.base, .55); halo(x, W / 2, H * .6, W * .35, '#ffd770', .5);
    // montes de moedas
    for (let i = 0; i < 70; i++) { const a = R() * Math.PI, d = R(); const mx = W / 2 + Math.cos(a) * W * .45 * d, my = H * .82 - Math.sin(a) * H * .14 * (1 - d * .6); x.fillStyle = R() < .5 ? '#e8b93a' : '#c9952a'; x.beginPath(); x.ellipse(mx, my, 15, 7, 0, 0, 7); x.fill(); x.strokeStyle = '#8a6410'; x.lineWidth = 1.5; x.stroke(); }
    // baú aberto
    const bx = W / 2, by = H * .66, bw = W * .34, bh = H * .1;
    x.fillStyle = grad(x, 0, by - bh * 1.6, 0, by, '#6a3e22', '#3a2010'); x.beginPath(); x.moveTo(bx - bw / 2, by - bh); x.lineTo(bx - bw / 2 + 10, by - bh * 2.1); x.lineTo(bx + bw / 2 - 10, by - bh * 2.1); x.lineTo(bx + bw / 2, by - bh); x.fill();
    halo(x, bx, by - bh, bw * .9, P.claro, .9);
    for (let i = 0; i < 6; i++) gema(x, cor, bx + (i - 2.5) * bw * .15, by - bh * (1.05 + (i % 2) * .25), W * .035);
    x.fillStyle = grad(x, 0, by - bh, 0, by + bh, '#7a4a28', '#3a2010'); x.fillRect(bx - bw / 2, by - bh, bw, bh * 2);
    x.fillStyle = PAL.o.base; x.fillRect(bx - bw / 2, by - bh, bw, 8); x.fillRect(bx - bw / 2, by + bh - 8, bw, 8); x.fillRect(bx - 12, by - bh, 24, bh * 2);
    for (let i = 0; i < 5; i++) faisca(x, W * (.2 + R() * .6), H * (.35 + R() * .3), 10 + R() * 12, .9);
  }
  const CENAS = [[cenaMina, cenaGruta, cenaRio], [cenaAtelie, cenaNavio, cenaCaravana], [cenaPalacio, cenaCidade, cenaTesouro]];
  function acabamento(x, W, H, R) {
    const g = x.createRadialGradient(W / 2, H * .48, H * .28, W / 2, H * .5, H * .78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 1300; i++) { x.fillStyle = R() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; x.fillRect(R() * W, R() * H, 2, 2); }
    papel(x, W, H, R, .07);
  }
  // fibras de papel por cima da arte
  function papel(x, W, H, R, a) {
    x.save(); x.lineWidth = 1;
    for (let i = 0; i < 900; i++) {
      const px = R() * W, py = R() * H, l = 3 + R() * 9, an = R() * Math.PI;
      x.strokeStyle = R() < .55 ? `rgba(255,248,230,${a * (.4 + R())})` : `rgba(40,25,10,${a * (.4 + R())})`;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); x.stroke();
    }
    x.restore();
  }

  // ---------- carta ----------
  const cache = {}, cartas = new Map();
  function carta(c) {
    if (cartas.has(c.id)) return cartas.get(c.id);
    const W = 512, H = 716, [cv, x] = tela(W, H), P = PAL[c.cor], R = rng('quilate' + c.id);
    x.save(); rr(x, 0, 0, W, H, 40); x.clip();
    CENAS[c.nivel - 1][(R() * 3) | 0](x, W, H, P, R, c.cor); acabamento(x, W, H, R);
    const gt = x.createLinearGradient(0, 0, 0, 190); gt.addColorStop(0, 'rgba(10,8,16,.8)'); gt.addColorStop(1, 'rgba(10,8,16,0)'); x.fillStyle = gt; x.fillRect(0, 0, W, 190);
    const gb = x.createLinearGradient(0, H - 200, 0, H); gb.addColorStop(0, 'rgba(10,8,16,0)'); gb.addColorStop(.38, 'rgba(10,8,16,.8)'); gb.addColorStop(1, 'rgba(10,8,16,.94)'); x.fillStyle = gb; x.fillRect(0, H - 200, W, 200);
    CORES.filter(k => c.custo[k]).forEach((k, i) => selo(x, k, c.custo[k], 74 + i * 121, H - 86, 60));
    gema(x, c.cor, W - 100, 104, 74);
    if (c.pt) medalha(x, 100, 104, 82, c.pt);
    x.restore();
    rr(x, 8, 8, W - 16, H - 16, 33); x.lineWidth = 16; x.strokeStyle = grad(x, 0, 0, W, H, P.claro, P.base, P.escuro, P.base); x.stroke();
    rr(x, 18, 18, W - 36, H - 36, 25); x.lineWidth = 2.5; x.strokeStyle = 'rgba(255,226,150,.85)'; x.stroke();
    cartas.set(c.id, cv); if (cartas.size > 26) cartas.delete(cartas.keys().next().value); // guarda só as mais recentes
    return cv;
  }
  const VERSO = [['#b97042', '#4f2510', '#f4c69a'], ['#8496b0', '#27303f', '#e6eef9'], ['#7d4cc6', '#27124a', '#f0d27a']];
  function verso(nv) {
    const ch = 'v' + nv; if (cache[ch]) return cache[ch];
    const W = 512, H = 716, [cv, x] = tela(W, H), [a, b, c] = VERSO[nv];
    x.save(); rr(x, 0, 0, W, H, 40); x.clip();
    x.fillStyle = grad(x, 0, 0, W, H, a, b); x.fillRect(0, 0, W, H);
    x.strokeStyle = al(c, .13); x.lineWidth = 3; for (let i = -H; i < W + H; i += 46) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + H * .62, H); x.moveTo(i, 0); x.lineTo(i - H * .62, H); x.stroke(); }
    halo(x, W / 2, H * .44, W * .6, c, .3);
    const f = FORMA.w, cx = W / 2, cy = H * .43, r = 122, k = .52;
    const O = f.map(([p, q]) => [cx + p * r, cy + q * r]), I = f.map(([p, q]) => [cx + p * r * k, cy + (q * k - .2) * r]);
    poli(x, O); x.fillStyle = al(b, .55); x.fill();
    x.strokeStyle = c; x.lineWidth = 5; x.lineJoin = 'round'; poli(x, O); x.stroke(); poli(x, I); x.stroke();
    for (let i = 0; i < f.length; i++) { x.beginPath(); x.moveTo(O[i][0], O[i][1]); x.lineTo(I[i][0], I[i][1]); x.stroke(); }
    texto(x, 'I'.repeat(nv + 1), W / 2, H * .72, 96, c, al(b, .9));
    papel(x, W, H, rng('verso' + nv), .09);
    x.font = `bold 30px ${FONTE}`; x.fillStyle = al(c, .75); x.fillText('Q U I L A T E', W / 2, H * .86);
    x.restore();
    rr(x, 8, 8, W - 16, H - 16, 33); x.lineWidth = 16; x.strokeStyle = grad(x, 0, 0, W, H, c, a, b); x.stroke();
    rr(x, 30, 30, W - 60, H - 60, 18); x.lineWidth = 3; x.strokeStyle = al(c, .7); x.stroke();
    return cache[ch] = cv;
  }

  // ---------- patrono (brasão) ----------
  const chavePatrono = n => CORES.map(c => n.req[c] || 0).join('');
  const FUNDOS = [['#3b1d5e', '#160a2a'], ['#5e1d2e', '#22090f'], ['#1d3a5e', '#0a1626'], ['#1f4a3a', '#0a1c16'], ['#4a3a1d', '#1c1408']];
  function patrono(n) {
    const ch = 'p' + chavePatrono(n); if (cache[ch]) return cache[ch];
    const W = 420, [cv, x] = tela(W, W), R = rng(ch), [a, b] = FUNDOS[(R() * 5) | 0], ouro = PAL.o, cs = CORES.filter(c => n.req[c]);
    x.save(); rr(x, 0, 0, W, W, 34); x.clip();
    const g = x.createRadialGradient(W / 2, W * .42, 20, W / 2, W / 2, W * .75); g.addColorStop(0, mix(a, '#ffffff', .12)); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W, W);
    x.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const px = i * 52 + (j % 2) * 26, py = j * 52; poli(x, [[px, py - 13], [px + 9, py], [px, py + 13], [px - 9, py]]); x.fill(); }
    // louros
    const cx = W * .5, cy = W * .4;
    x.fillStyle = al(ouro.base, .9);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const an = Math.PI / 2 + s * (.35 + i * .25), lx = cx + Math.cos(an) * W * .33, ly = cy + W * .04 + Math.sin(an) * W * .33; x.save(); x.translate(lx, ly); x.rotate(an + s * 2.1); x.beginPath(); x.ellipse(0, 0, 21, 8, 0, 0, 7); x.fill(); x.restore(); }
    // escudo dividido nas cores pedidas
    const esc = () => { x.beginPath(); x.moveTo(cx - W * .2, cy - W * .2); x.lineTo(cx + W * .2, cy - W * .2); x.lineTo(cx + W * .2, cy + W * .03); x.quadraticCurveTo(cx + W * .19, cy + W * .2, cx, cy + W * .28); x.quadraticCurveTo(cx - W * .19, cy + W * .2, cx - W * .2, cy + W * .03); x.closePath(); };
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 22; x.shadowOffsetY = 8; esc(); x.fillStyle = '#000'; x.fill(); x.restore();
    x.save(); esc(); x.clip();
    const tipo = (R() * 3) | 0;
    cs.forEach((c, i) => {
      const P = PAL[c]; x.fillStyle = grad(x, cx - W * .2, cy - W * .2, cx + W * .2, cy + W * .28, P.claro, P.base, P.escuro);
      if (tipo === 0) x.fillRect(cx - W * .2 + i * W * .4 / cs.length, cy - W * .25, W * .4 / cs.length + 1, W * .6);
      else if (tipo === 1) x.fillRect(cx - W * .25, cy - W * .2 + i * W * .48 / cs.length, W * .5, W * .48 / cs.length + 1);
      else { x.save(); x.translate(cx, cy + W * .04); x.rotate(-.6); x.fillRect(-W * .4, -W * .36 + i * W * .72 / cs.length, W * .8, W * .72 / cs.length + 1); x.restore(); }
    });
    x.fillStyle = grad(x, cx - W * .2, 0, cx + W * .2, 0, 'rgba(255,255,255,.25)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.3)'); x.fillRect(cx - W * .25, cy - W * .25, W * .5, W * .6);
    x.restore();
    esc(); x.lineWidth = 9; x.strokeStyle = grad(x, cx - W * .2, cy - W * .2, cx + W * .2, cy + W * .28, ouro.claro, ouro.base, ouro.escuro); x.lineJoin = 'round'; x.stroke();
    faisca(x, cx, cy + W * .02, 30, .95);
    // coroa
    const ky = cy - W * .235; x.fillStyle = grad(x, 0, ky - 46, 0, ky, ouro.claro, ouro.base, '#a87a16');
    poli(x, [[cx - 62, ky], [cx - 70, ky - 44], [cx - 36, ky - 20], [cx, ky - 56], [cx + 36, ky - 20], [cx + 70, ky - 44], [cx + 62, ky]]); x.fill(); x.strokeStyle = ouro.escuro; x.lineWidth = 3; x.stroke();
    cs.concat(cs).slice(0, 3).forEach((c, i) => { x.beginPath(); x.arc(cx + (i - 1) * 36, ky - 10, 7, 0, 7); x.fillStyle = PAL[c].base; x.fill(); x.strokeStyle = ouro.escuro; x.lineWidth = 2; x.stroke(); });
    // rodapé: bônus pedidos (gema + número); pontos na medalha do canto
    const gb = x.createLinearGradient(0, W - 130, 0, W); gb.addColorStop(0, 'rgba(8,6,14,0)'); gb.addColorStop(.4, 'rgba(8,6,14,.85)'); gb.addColorStop(1, 'rgba(8,6,14,.95)'); x.fillStyle = gb; x.fillRect(0, W - 130, W, 130);
    medalha(x, 66, 66, 46, n.pt);
    cs.forEach((c, i) => { const px = W / 2 + (i - (cs.length - 1) / 2) * 122; gema(x, c, px - 26, W - 52, 27); texto(x, n.req[c], px + 28, W - 52, 50, '#fff6dc', 'rgba(0,0,0,.7)'); });
    x.restore();
    rr(x, 6, 6, W - 12, W - 12, 29); x.lineWidth = 12; x.strokeStyle = grad(x, 0, 0, W, W, ouro.claro, ouro.base, ouro.escuro, ouro.base); x.stroke();
    return cache[ch] = cv;
  }

  // ---------- fichas ----------
  function fichaTopo(c) {
    const ch = 'f' + c; if (cache[ch]) return cache[ch];
    const S = 256, [cv, x] = tela(S, S), P = PAL[c], m = S / 2;
    x.beginPath(); x.arc(m, m, m, 0, 7); x.fillStyle = grad(x, 0, 0, S, S, mix(P.base, P.claro, .35), P.base, mix(P.base, P.escuro, .5)); x.fill();
    x.fillStyle = c === 'w' ? '#5d6c84' : '#f4ecd8'; for (let i = 0; i < 8; i++) { x.save(); x.translate(m, m); x.rotate(i * Math.PI / 4); x.fillRect(-13, -m, 26, 30); x.restore(); }
    x.beginPath(); x.arc(m, m, m * .76, 0, 7); x.fillStyle = c === 'w' ? grad(x, 0, 0, S, S, '#6a7b95', '#3e4b61') : grad(x, 0, 0, S, S, mix(P.escuro, P.base, .35), mix(P.fundo, '#000000', .25)); x.fill();
    x.lineWidth = 4; x.strokeStyle = al(PAL.o.base, .85); x.stroke();
    gema(x, c, m, m, m * .5);
    return cache[ch] = cv;
  }
  function fichaLado(c) {
    const ch = 'l' + c; if (cache[ch]) return cache[ch];
    const [cv, x] = tela(256, 16), P = PAL[c];
    x.fillStyle = P.base; x.fillRect(0, 0, 256, 16);
    x.fillStyle = c === 'w' ? '#5d6c84' : '#f4ecd8'; for (let i = 0; i < 8; i++) x.fillRect(i * 32 + 10, 0, 12, 16);
    x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, 256, 2); x.fillRect(0, 14, 256, 2);
    return cache[ch] = cv;
  }

  // ---------- mesa ----------
  function madeira() {
    const S = 1024, [cv, x] = tela(S, S), R = rng('madeira');
    x.fillStyle = grad(x, 0, 0, S, 0, '#3a2619', '#2c1c12', '#3a2619'); x.fillRect(0, 0, S, S);
    for (let i = 0; i < 520; i++) { const y = R() * S; x.strokeStyle = R() < .5 ? `rgba(0,0,0,${.05 + R() * .12})` : `rgba(190,130,80,${.03 + R() * .07})`; x.lineWidth = 1 + R() * 3; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(S * .3, y + (R() - .5) * 26, S * .7, y + (R() - .5) * 26, S, y); x.stroke(); }
    return cv;
  }
  const FELTROS = { roxo: ['#3a2a52', '#1b1229'], verde: ['#1f4a34', '#0c2218'], azul: ['#22355a', '#0e1830'], vinho: ['#5a2230', '#2a0c14'], noite: ['#26262e', '#0c0c10'] };
  function veludo(k = 'roxo') {
    const S = 1024, [cv, x] = tela(S, S), R = rng('veludo');
    const [c0, c1] = FELTROS[k] || FELTROS.roxo;
    const g = x.createRadialGradient(S / 2, S / 2, 60, S / 2, S / 2, S * .72); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 26000; i++) { x.fillStyle = R() < .5 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.06)'; x.fillRect(R() * S, R() * S, 2, 2); }
    return cv;
  }
  function brilhoCarta() {
    const [cv, x] = tela(256, 323);
    x.shadowColor = '#ffd768'; x.shadowBlur = 40; x.fillStyle = '#ffcf50';
    rr(x, 44, 44, 168, 235, 22); x.fill(); x.fill(); x.fill();
    return cv;
  }
  // contorno dourado fino que corre em volta da carta comprável
  function aroCarta() {
    const [cv, x] = tela(256, 340);
    rr(x, 18, 18, 220, 304, 22); x.lineWidth = 9; x.shadowColor = '#fff0b0'; x.shadowBlur = 0; x.strokeStyle = '#ffe58a'; x.stroke();
    return cv;
  }
  // brilho metalizado das cartas de nível III (faixa diagonal que passa)
  function foil() {
    const [cv, x] = tela(512, 512);
    const g = x.createLinearGradient(0, 0, 512, 512);
    [[0, 'rgba(255,255,255,0)'], [.38, 'rgba(255,255,255,0)'], [.44, 'rgba(140,220,255,.55)'], [.5, 'rgba(255,255,255,.9)'], [.56, 'rgba(255,190,240,.55)'], [.62, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0)']].forEach(([p, c]) => g.addColorStop(p, c));
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    return cv;
  }
  // área de soltar (sua parte da mesa)
  function zonaBrilho(w, h) {
    const [cv, x] = tela(w, h);
    rr(x, 14, 14, w - 28, h - 28, 30); x.fillStyle = 'rgba(255,214,110,.1)'; x.fill();
    x.lineWidth = 6; x.setLineDash([22, 14]); x.strokeStyle = 'rgba(255,220,130,.9)'; x.shadowColor = '#ffd768'; x.shadowBlur = 14; x.stroke();
    return cv;
  }
  // cômodo ao fundo, desfocado (panorama 360°)
  function sala() {
    const W = 2048, H = 640, [cv, x] = tela(W, H), R = rng('sala');
    x.fillStyle = grad(x, 0, 0, 0, H, '#1a1018', '#2a1a14', '#140c0a'); x.fillRect(0, 0, W, H);
    // lambri de madeira
    for (let i = 0; i < 64; i++) { x.fillStyle = i % 2 ? 'rgba(90,55,30,.35)' : 'rgba(60,35,20,.35)'; x.fillRect(i * 32, H * .55, 32, H * .45); }
    x.fillStyle = 'rgba(140,90,50,.45)'; x.fillRect(0, H * .55, W, 6);
    // estantes de livros
    for (const ex of [120, 1180]) {
      x.fillStyle = '#2a170e'; x.fillRect(ex, H * .12, 420, H * .7);
      for (let p = 0; p < 4; p++) {
        const py = H * .16 + p * H * .16;
        let lx = ex + 14;
        while (lx < ex + 400) { const lw = 10 + R() * 18, lh = H * (.09 + R() * .05); x.fillStyle = ['#6a2a2a', '#2a4a6a', '#3a5a2a', '#7a5a2a', '#4a2a5a', '#8a7a5a'][(R() * 6) | 0]; x.fillRect(lx, py + H * .15 - lh, lw, lh); lx += lw + 2; }
        x.fillStyle = '#3a2214'; x.fillRect(ex, py + H * .15, 420, 8);
      }
    }
    // janela com noite
    x.fillStyle = '#0e1a34'; x.fillRect(720, H * .14, 300, H * .38); estrelas(x, W, H * .3, R, 0);
    for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(720 + R() * 300, H * .14 + R() * H * .38, 2, 2); }
    halo(x, 930, H * .22, 70, '#dfe8ff', .7);
    x.strokeStyle = '#3a2214'; x.lineWidth = 14; x.strokeRect(720, H * .14, 300, H * .38); x.beginPath(); x.moveTo(870, H * .14); x.lineTo(870, H * .52); x.moveTo(720, H * .33); x.lineTo(1020, H * .33); x.stroke();
    // lareira com fogo
    x.fillStyle = '#3a2a24'; x.fillRect(1640, H * .3, 300, H * .4); x.fillStyle = '#0c0606'; x.fillRect(1690, H * .42, 200, H * .28);
    halo(x, 1790, H * .62, 160, '#ff8a2a', .9); halo(x, 1790, H * .64, 70, '#ffd27a', .9);
    // abajures e bokeh
    for (const [lx, ly] of [[600, H * .4], [1120, H * .36], [1560, H * .42]]) halo(x, lx, ly, 120, '#ffbf6a', .55);
    for (let i = 0; i < 26; i++) halo(x, R() * W, H * (.1 + R() * .5), 16 + R() * 34, R() < .7 ? '#ffc880' : '#9ab8ff', .25);
    // desfoque: o fundo fica fora de foco
    const [c2, y] = tela(W, H); y.filter = 'blur(7px)'; y.drawImage(cv, 0, 0);
    return c2;
  }
  function marca(w, h) {
    const [cv, x] = tela(w, h); rr(x, 6, 6, w - 12, h - 12, 20); x.lineWidth = 4; x.setLineDash([14, 10]); x.strokeStyle = 'rgba(240,210,150,.5)'; x.stroke(); return cv;
  }
  function numero(n) {
    const ch = 'n' + n; if (cache[ch]) return cache[ch];
    const [cv, x] = tela(128, 128);
    x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fillStyle = 'rgba(14,10,22,.82)'; x.fill(); x.lineWidth = 5; x.strokeStyle = 'rgba(232,185,58,.85)'; x.stroke();
    texto(x, n, 64, 64, String(n).length > 1 ? 58 : 72, '#fff3cf');
    return cache[ch] = cv;
  }

  // ---------- imagens para a interface (HTML) ----------
  const urls = {};
  function url(ch, origem, w, h, tipo) {
    if (urls[ch]) return urls[ch];
    const [cv, x] = tela(w, h); x.drawImage(origem, 0, 0, w, h);
    return urls[ch] = cv.toDataURL(tipo || 'image/png', .88);
  }
  const icone = c => { const ch = 'i' + c; if (urls[ch]) return urls[ch]; const [cv, x] = tela(72, 72); gema(x, c, 36, 36, 30); return urls[ch] = cv.toDataURL(); };
  const iconeFicha = c => url('if' + c, fichaTopo(c), 72, 72);
  const cartaMini = c => url('cm' + c.id, carta(c), 180, 252);
  const cartaGrande = c => url('cg' + c.id, carta(c), 512, 716);
  const versoMini = nv => url('vm' + nv, verso(nv), 180, 252);
  const patronoMini = n => url('pm' + chavePatrono(n), patrono(n), 210, 210);

  // versão menor da carta (cartas compradas, longe da câmera)
  const cartaPeq = c => { const [cv, x] = tela(256, 358); x.drawImage(carta(c), 0, 0, 256, 358); return cv; };
  return { FELTROS, PAL, CORES, carta, cartaPeq, verso, patrono, chavePatrono, fichaTopo, fichaLado, madeira, veludo, brilhoCarta, aroCarta, foil, zonaBrilho, sala, marca, numero, icone, iconeFicha, cartaMini, cartaGrande, versoMini, patronoMini };
})();
