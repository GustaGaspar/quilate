// Regras, interface e online do Quilate
// Cores: w Diamante, u Safira, g Esmeralda, r Rubi, k Ônix, o Ouro (coringa)
const CORES = ['w', 'u', 'g', 'r', 'k'];
const NOME = { w: 'Diamante', u: 'Safira', g: 'Esmeralda', r: 'Rubi', k: 'Ônix', o: 'Ouro' };
const temMesa = typeof Mesa !== 'undefined';
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Baralho próprio do Quilate: cada linha é [pontos, custo], com o custo relativo à cor da carta (0 = a própria cor)
function gerarCartas() {
  const n1 = [[0, { 1: 3 }], [0, { 2: 2, 3: 1 }], [0, { 1: 2, 4: 2 }], [0, { 2: 1, 3: 1, 4: 1 }], [0, { 1: 1, 2: 1, 3: 2 }], [0, { 0: 1, 4: 3 }], [0, { 1: 1, 2: 1, 3: 1, 4: 1 }], [1, { 3: 3, 4: 2 }]];
  const n2 = [[1, { 1: 3, 2: 2, 4: 2 }], [1, { 0: 2, 3: 4 }], [2, { 1: 1, 4: 5 }], [2, { 1: 4, 2: 3 }], [2, { 2: 3, 3: 3, 4: 2 }], [3, { 0: 2, 2: 6 }]];
  const n3 = [[3, { 1: 4, 2: 4, 3: 4 }], [4, { 3: 6, 4: 4 }], [4, { 0: 2, 1: 5, 4: 5 }], [5, { 0: 4, 3: 7 }]];
  const out = [[], [], []];
  [n1, n2, n3].forEach((pad, nv) => CORES.forEach((cor, i) => pad.forEach(([pt, rel]) => {
    const custo = {}; for (const k in rel) custo[CORES[(i + +k) % 5]] = rel[k];
    out[nv].push({ id: `${nv}${cor}${out[nv].length}`, nivel: nv + 1, cor, pt, custo });
  })));
  return out;
}
function gerarPatronos() {
  const p = [];
  for (let i = 0; i < 5; i++) p.push({ pt: 3, req: { [CORES[i]]: 4, [CORES[(i + 1) % 5]]: 4 } });
  for (let i = 0; i < 5; i++) p.push({ pt: 3, req: { [CORES[i]]: 3, [CORES[(i + 2) % 5]]: 3, [CORES[(i + 4) % 5]]: 3 } });
  return p;
}
const embaralhar = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
const novoId = () => Math.random().toString(36).slice(2, 10);

let E = null, sel = [], bloqueio = false, VIT = null;

function novoJogo(config) {
  const n = config.length, qt = { 2: 4, 3: 5, 4: 7 }[n];
  const decks = gerarCartas().map(embaralhar);
  E = {
    id: novoId(), decks, mercado: decks.map(d => d.splice(0, 4)), banco: { w: qt, u: qt, g: qt, r: qt, k: qt, o: 5 },
    patronos: embaralhar(gerarPatronos()).slice(0, n + 1),
    jog: config.map(c => ({ nome: c.nome, bot: c.bot, uid: c.uid || null, fichas: { w: 0, u: 0, g: 0, r: 0, k: 0, o: 0 }, bonus: { w: 0, u: 0, g: 0, r: 0, k: 0 }, cartas: 0, compradas: [], reservas: [], patronos: [], pts: 0 })),
    vez: 0, ult: 0, fase: 'acao', ultimaRodada: false, fim: false
  };
  sel = []; fechar(); desenhar(); proximo();
}
// mesa de enfeite atrás do menu
function vitrine() {
  const decks = gerarCartas().map(embaralhar);
  return { id: 'v' + novoId(), decks, mercado: decks.map(d => d.splice(0, 4)), banco: { w: 7, u: 7, g: 7, r: 7, k: 7, o: 5 }, patronos: embaralhar(gerarPatronos()).slice(0, 5), jog: [], vez: 0 };
}

const J = () => E.jog[E.vez];
const totalFichas = p => Object.values(p.fichas).reduce((a, b) => a + b, 0);
function faltaOuro(p, c) { let f = 0; for (const k of CORES) f += Math.max(0, (c.custo[k] || 0) - p.bonus[k] - p.fichas[k]); return f; }
const podeComprar = (p, c) => faltaOuro(p, c) <= p.fichas.o;

// --- Ações ---
function validarSel(s) {
  if (s.length === 0) return { ok: false };
  const disp = CORES.filter(c => E.banco[c] > 0).length;
  if (s.length === 2 && s[0] === s[1]) return { ok: E.banco[s[0]] >= 4 };
  if (new Set(s).size !== s.length) return { ok: false };
  if (s.length === 3) return { ok: true };
  return { ok: s.length === Math.min(3, disp) }; // menos de 3 só se não houver mais cores
}
function clicarFicha(c) {
  if (!E || bloqueio || E.fim || E.fase !== 'acao' || J().bot || !minhaVez() || c === 'o') return;
  // segundo clique na mesma cor = 2 iguais (se tiver 4+); senão remove
  if (sel.length === 1 && sel[0] === c && E.banco[c] >= 4) sel.push(c);
  else if (sel.includes(c)) sel.splice(sel.indexOf(c), 1);
  else if (sel.length < 3 && !(sel.length === 2 && sel[0] === sel[1]) && E.banco[c] > 0) sel.push(c);
  desenhar();
}
function confirmarFichas() {
  if (!validarSel(sel).ok) return;
  const s = sel; sel = []; pegar(s);
}
function pegar(s) { const p = J(); E.ult = E.vez; s.forEach(c => { E.banco[c]--; p.fichas[c]++; }); anunciar(`${p.nome} pegou ${s.map(c => NOME[c]).join(', ')}.`); aposAcao(); }
function pagar(p, c) {
  for (const k of CORES) {
    let dev = Math.max(0, (c.custo[k] || 0) - p.bonus[k]);
    const usa = Math.min(dev, p.fichas[k]); p.fichas[k] -= usa; E.banco[k] += usa; dev -= usa;
    p.fichas.o -= dev; E.banco.o += dev;
  }
  p.bonus[c.cor]++; p.pts += c.pt; p.cartas++;
  (p.compradas = p.compradas || []).push({ id: c.id, nivel: c.nivel, cor: c.cor, pt: c.pt, custo: c.custo });
}
function comprar(origem, i, j) {
  const p = J(); let c; E.ult = E.vez;
  if (origem === 'm') { c = E.mercado[i][j]; if (!c || !podeComprar(p, c)) return; E.mercado[i][j] = E.decks[i].shift() || null; }
  else { c = p.reservas[i]; if (!c || !podeComprar(p, c)) return; p.reservas.splice(i, 1); }
  pagar(p, c); anunciar(`${p.nome} comprou uma carta de ${NOME[c.cor]}${c.pt ? ` (+${c.pt})` : ''}.`); fechar(); aposAcao();
}
function reservar(nv, j) { // j=-1: topo do monte
  const p = J(); if (p.reservas.length >= 3) return;
  let c; E.ult = E.vez;
  if (j < 0) { c = E.decks[nv].shift(); if (!c) return; c = { ...c, oculta: true }; }
  else { c = E.mercado[nv][j]; if (!c) return; E.mercado[nv][j] = E.decks[nv].shift() || null; }
  p.reservas.push(c);
  if (E.banco.o > 0) { E.banco.o--; p.fichas.o++; }
  anunciar(`${p.nome} reservou uma carta${j < 0 ? ' do monte' : ''}.`); fechar(); aposAcao();
}
function temAcao(p) {
  if (CORES.some(c => E.banco[c] > 0)) return true;
  if (p.reservas.length < 3 && (E.mercado.some(l => l.some(Boolean)) || E.decks.some(d => d.length))) return true;
  return E.mercado.flat().filter(Boolean).concat(p.reservas).some(c => podeComprar(p, c));
}
function passar() { anunciar(`${J().nome} passou a vez.`); aposAcao(); }

function aposAcao() {
  const p = J();
  if (totalFichas(p) > 10) { E.fase = 'descartar'; if (p.bot) { botDescartar(); return; } desenhar(); return; }
  verPatronos();
}
function devolver(c) {
  const p = J(); if (E.fase !== 'descartar' || !minhaVez() || p.fichas[c] < 1) return;
  E.ult = E.vez; p.fichas[c]--; E.banco[c]++;
  if (totalFichas(p) <= 10) verPatronos(); else desenhar();
}
function verPatronos() {
  const p = J();
  const ok = E.patronos.map((n, i) => i).filter(i => CORES.every(c => p.bonus[c] >= (E.patronos[i].req[c] || 0)));
  if (ok.length === 0) return fimTurno();
  if (ok.length === 1 || p.bot) return receberPatrono(ok[0]);
  E.fase = 'patrono'; desenhar();
  abrir(`<h3>Escolha um patrono para visitar você</h3><div class="op">${ok.map(i => `<img class="imgPat clic" src="${Arte.patronoMini(E.patronos[i])}" onclick="receberPatrono(${i})">`).join('')}</div>`);
}
function receberPatrono(i) {
  const p = J(), n = E.patronos.splice(i, 1)[0]; E.ult = E.vez; p.patronos.push(n); p.pts += n.pt;
  anunciar(`Um patrono visitou ${p.nome} (+${n.pt}).`); fechar(); fimTurno();
}
function fimTurno() {
  E.fase = 'acao';
  if (J().pts >= 15) E.ultimaRodada = true;
  if (E.ultimaRodada && E.vez === E.jog.length - 1) return terminar();
  E.vez = (E.vez + 1) % E.jog.length; desenhar(); proximo();
}
function terminar() { E.fim = true; desenhar(); mostrarFim(); }
// fim: os pontos de cada um são contados um a um, e só depois aparece quem venceu
function mostrarFim() {
  fimMostrado = true;
  const ord = [...E.jog].sort((a, b) => b.pts - a.pts || a.cartas - b.cartas);
  const v = ord.filter(p => p.pts === ord[0].pts && p.cartas === ord[0].cartas);
  abrir(`<h2 id="fimTit">Contando os pontos…</h2>
  ${ord.map((p, i) => `<div class="placar" id="fl${i}"><span>${i + 1}º ${esc(p.nome)}</span><b id="fp${i}">0</b><small>${p.cartas} ${p.cartas === 1 ? 'carta' : 'cartas'} · ${p.patronos.length} patrono${p.patronos.length === 1 ? '' : 's'}</small></div>`).join('')}
  <div class="op revela" id="fimOp"><button class="pri" onclick="ON?sairOnline():telaInicio()">${ON ? 'Sair da sala' : 'Jogar de novo'}</button><button onclick="fechar()">Ver mesa</button></div>`);
  let t = 300;
  ord.forEach((p, i) => {
    const passo = Math.max(45, Math.min(110, 1400 / Math.max(1, p.pts)));
    for (let n = 1; n <= p.pts; n++) setTimeout(() => { const el = $('fp' + i); if (el) { el.textContent = n; Som.tique(n); } }, t += passo);
    t += 250;
  });
  setTimeout(() => {
    const tit = $('fimTit'); if (!tit) return;
    tit.textContent = v.length > 1 ? 'Empate entre ' + v.map(p => p.nome).join(' e ') : v[0].nome + ' venceu!';
    v.forEach(w => { const el = $('fl' + ord.indexOf(w)); if (el) el.classList.add('venceu'); });
    $('fimOp').classList.add('on'); Som.vitoria();
  }, t + 200);
}
function proximo() {
  if (E.fim) return;
  const p = J();
  if (p.bot) { bloqueio = true; setTimeout(() => { bloqueio = false; if (E && !E.fim && J() === p) jogadaBot(); }, 1300); return; }
  anunciar(`Vez de ${p.nome}.` + (temAcao(p) ? '' : ' Sem jogadas possíveis.'), true);
}

// --- Bot simples: compra o que der mais valor, senão junta fichas para a carta mais próxima ---
function valorCarta(p, c) {
  let v = c.pt * 3 + 1;
  for (const n of E.patronos) if ((n.req[c.cor] || 0) > p.bonus[c.cor]) v += 1;
  return v;
}
function jogadaBot() {
  const p = J();
  const vis = []; E.mercado.forEach((l, i) => l.forEach((c, j) => c && vis.push({ c, o: 'm', i, j })));
  const res = p.reservas.map((c, i) => ({ c, o: 'r', i }));
  const comp = [...vis, ...res].filter(x => podeComprar(p, x.c)).sort((a, b) => valorCarta(p, b.c) - valorCarta(p, a.c));
  if (comp.length && (valorCarta(p, comp[0].c) > 1 || totalFichas(p) >= 8)) { const x = comp[0]; return comprar(x.o, x.i, x.j); }
  // alvo: carta com melhor valor/falta
  const alvo = [...vis, ...res].map(x => { let f = 0; for (const k of CORES) f += Math.max(0, (x.c.custo[k] || 0) - p.bonus[k] - p.fichas[k]); return { ...x, f, s: valorCarta(p, x.c) / (f + 1) }; }).sort((a, b) => b.s - a.s)[0];
  const precisa = alvo ? CORES.filter(k => (alvo.c.custo[k] || 0) - p.bonus[k] - p.fichas[k] > 0 && E.banco[k] > 0) : [];
  if (totalFichas(p) <= 8 || precisa.length) {
    const dupla = precisa.find(k => E.banco[k] >= 4 && (alvo.c.custo[k] - p.bonus[k] - p.fichas[k]) >= 2);
    if (dupla && precisa.length < 3) return pegar([dupla, dupla]);
    const disp = embaralhar(CORES.filter(k => E.banco[k] > 0 && !precisa.includes(k)));
    const s = [...precisa, ...disp].slice(0, 3);
    if (s.length && validarSel(s).ok) return pegar(s);
  }
  if (comp.length) { const x = comp[0]; return comprar(x.o, x.i, x.j); }
  if (alvo && alvo.o === 'm' && p.reservas.length < 3) return reservar(alvo.i, alvo.j);
  const s = CORES.filter(k => E.banco[k] > 0).slice(0, 3);
  if (s.length && validarSel(s).ok) return pegar(s);
  passar();
}
function botDescartar() {
  const p = J(); E.ult = E.vez;
  while (totalFichas(p) > 10) { const c = CORES.filter(k => p.fichas[k] > 0).sort((a, b) => p.fichas[b] - p.fichas[a])[0]; p.fichas[c]--; E.banco[c]++; }
  verPatronos();
}

// --- Interface ---
// quem vê as cartas reservadas viradas para baixo: só o dono
function vejo(q, qi) {
  if (ON) return q.uid === eu.uid;
  return !q.bot && (E.jog.filter(x => !x.bot).length === 1 || qi === E.vez);
}
// quem está olhando a mesa (fica embaixo, perto da câmera) e de quem é a mão de reservas mostrada
let maoLocal = 0, cer = null;
function quemOlha() {
  if (ON) return Math.max(0, E.jog.findIndex(p => p.uid === eu.uid));
  const h = E.jog.findIndex(p => !p.bot); return h < 0 ? 0 : h;
}
function donoMao() {
  if (ON) return quemOlha();
  if (!J().bot) maoLocal = E.vez;
  if (E.jog[maoLocal] && E.jog[maoLocal].bot) maoLocal = quemOlha();
  return maoLocal;
}
const CORES_AV = ['#e8b93a', '#5aa0ff', '#3fcf86', '#ff6b6b'];
function htmlPlaca(q, qi, olha) {
  const vez = qi === E.vez && !E.fim;
  return `<div class="placa ${qi === olha ? 'minha' : ''} ${vez ? 'vez' : ''}" id="placa${qi}">
    <span class="av" style="background:${CORES_AV[qi % 4]}">${esc((q.nome || '?').trim().charAt(0).toUpperCase())}</span>
    <span class="nm"><b>${esc(q.nome)}${q.bot ? ' <small>bot</small>' : ''}</b><small>${q.cartas} ${q.cartas === 1 ? 'carta' : 'cartas'} · ${totalFichas(q)}/10 fichas${q.patronos.length ? ' · ' + q.patronos.length + ' patrono' + (q.patronos.length > 1 ? 's' : '') : ''}</small></span>
    <span class="pts">${q.pts}</span></div>`;
}
// mão de reservas em leque, embaixo da tela
function htmlMao(q, qi, ativa) {
  const ver = vejo(q, qi), n = q.reservas.length;
  return q.reservas.map((c, i) => {
    const img = c.oculta && !ver ? Arte.versoMini(c.nivel - 1) : Arte.cartaMini(c), pd = ativa && podeComprar(q, c);
    const ang = (i - (n - 1) / 2) * 9, y = Math.abs(i - (n - 1) / 2) * 8;
    return `<img class="cm ${ativa ? 'clic' : ''} ${pd ? 'pode' : ''}" data-i="${i}" src="${img}" style="--r:${ang}deg;--y:${y}px" draggable="false" title="${pd ? 'Dá para comprar: arraste para a mesa ou clique' : 'Carta reservada'}">`;
  }).join('');
}
function desenhar() {
  if (!E || !E.jog.length) { $('placas').innerHTML = ''; $('acoes').innerHTML = ''; $('mao').innerHTML = ''; if (temMesa) Mesa.atualizar(E); return; }
  const p = J(), meu = !p.bot && minhaVez() && !E.fim, humano = meu && E.fase === 'acao' && !bloqueio;
  const olha = quemOlha(), dono = donoMao();
  $('placas').innerHTML = E.jog.map((q, qi) => htmlPlaca(q, qi, olha)).join('');
  $('mao').innerHTML = htmlMao(E.jog[dono], dono, humano && dono === E.vez);
  let a = '';
  if (humano) {
    const v = validarSel(sel);
    a = sel.length ? `<span class="dica">${sel.map(c => `<img src="${Arte.iconeFicha(c)}">`).join('')}</span><button class="pri" ${v.ok ? '' : 'disabled'} onclick="confirmarFichas()">Pegar fichas</button><button onclick="sel=[];desenhar()">Devolver</button>`
      : temAcao(p) ? `<span class="dica">${E.jog.filter(x => !x.bot).length > 1 && !ON ? '<b>' + esc(p.nome) + '</b>: ' : 'Sua vez: '}pegue fichas ou arraste uma carta para a sua área (comprar) ou para a mão (reservar).</span>` : `<span class="dica">Sem jogadas possíveis.</span><button class="pri" onclick="passar()">Passar</button>`;
  } else if (meu && E.fase === 'descartar') a = `<span class="dica aviso">Você tem ${totalFichas(p)} fichas. Devolva ${totalFichas(p) - 10}: clique nas suas fichas que estão pulando na mesa.</span>`;
  else if (!E.fim) a = `<span class="dica">Vez de <b>${esc(p.nome)}</b>…</span>`;
  $('acoes').innerHTML = a;
  cerimonias();
  if (temMesa) Mesa.atualizar(E, { sel, ativo: humano, descartar: meu && E.fase === 'descartar', eu: olha, mao: dono, pode: new Set(humano ? E.mercado.flat().filter(c => c && podeComprar(p, c)).map(c => c.id) : []) });
  enviar();
}
// momentos com cerimônia: última rodada e visita de patrono (vale também para o que chega do online)
function cerimonias() {
  const agora = { id: E.id, ult: E.ultimaRodada, pats: E.jog.map(p => p.patronos.length) };
  if (cer && cer.id === E.id) {
    E.jog.forEach((p, i) => { if (agora.pats[i] > (cer.pats[i] || 0)) setTimeout(() => faixa(`Um patrono visitou ${p.nome}`, '+3 pontos'), 700); });
    if (agora.ult && !cer.ult) setTimeout(() => { faixa('Última rodada!', 'Alguém chegou a 15 pontos. Todos jogam até o fim desta volta.'); Som.ultima(); }, 400);
  }
  cer = agora;
}
let filaFaixa = Promise.resolve();
function faixa(titulo, sub) {
  filaFaixa = filaFaixa.then(() => new Promise(ok => {
    const f = $('faixa'); f.innerHTML = `<b>${esc(titulo)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`;
    f.classList.add('on'); setTimeout(() => { f.classList.remove('on'); setTimeout(ok, 450); }, 2300);
  }));
}
let avisoRel = 0;
function avisar(t) { const a = $('aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(avisoRel); avisoRel = setTimeout(() => a.classList.remove('on'), 2600); }
function textoFaltas(p, c) {
  const f = CORES.map(k => [k, Math.max(0, (c.custo[k] || 0) - p.bonus[k] - p.fichas[k])]).filter(x => x[1]);
  let ouro = p.fichas.o;
  const resto = f.map(([k, n]) => { const u = Math.min(ouro, n); ouro -= u; return [k, n - u]; }).filter(x => x[1]);
  return resto.length ? 'Ainda faltam ' + resto.map(([k, n]) => `${n} ${NOME[k]}`).join(', ') + '.' : '';
}
// arrastar da mão de reservas para a mesa = comprar
function ligarMao() {
  let pg = null;
  $('mao').addEventListener('pointerdown', e => {
    const img = e.target.closest('.cm.clic'); if (!img) return;
    pg = { img, i: +img.dataset.i, x: e.clientX, y: e.clientY, mov: false }; img.setPointerCapture(e.pointerId);
  });
  $('mao').addEventListener('pointermove', e => {
    if (!pg) return;
    const dx = e.clientX - pg.x, dy = e.clientY - pg.y;
    if (!pg.mov && Math.hypot(dx, dy) > 8) { pg.mov = true; pg.img.classList.add('voando'); }
    if (pg.mov) pg.img.style.translate = `${dx}px ${dy}px`;
  });
  const fim = e => {
    if (!pg) return; const g = pg; pg = null;
    g.img.classList.remove('voando'); g.img.style.translate = '';
    if (!g.mov) return menuReserva(g.i);
    if (e.clientY < innerHeight - 190) { const p = J(), c = p.reservas[g.i]; if (c && !podeComprar(p, c)) avisar(textoFaltas(p, c)); else comprar('r', g.i); }
  };
  $('mao').addEventListener('pointerup', fim); $('mao').addEventListener('pointercancel', fim);
}
// reações rápidas (aparecem em cima da plaquinha de quem mandou)
const REACOES = ['👍', '👏', '😮', '😅', '🔥', '🤝'];
let ultimaReacao = 0;
function reagir(e) {
  if (!E || !E.jog.length || Date.now() - ultimaReacao < 1200) return; ultimaReacao = Date.now();
  if (ON) ON.ref.child('rx').set({ u: eu.uid, e, t: firebase.database.ServerValue.TIMESTAMP }).catch(() => { });
  else mostrarReacao(quemOlha(), e);
}
function mostrarReacao(i, e) {
  const pl = $('placa' + i); if (!pl || !REACOES.includes(e)) return;
  const r = pl.getBoundingClientRect(), b = document.createElement('div');
  b.className = 'bolha'; b.textContent = e; b.style.left = (r.left + r.width / 2) + 'px'; b.style.top = r.top + 'px';
  document.body.appendChild(b); Som.reacao(); setTimeout(() => b.remove(), 2200);
}
function faltas(p, c) {
  const f = CORES.map(k => [k, Math.max(0, (c.custo[k] || 0) - p.bonus[k] - p.fichas[k])]).filter(x => x[1]);
  let ouro = p.fichas.o; // o Ouro cobre o que faltar
  const resto = f.map(([k, n]) => { const u = Math.min(ouro, n); ouro -= u; return [k, n - u]; }).filter(x => x[1]);
  return resto.length ? `<p class="falta">Faltam: ${resto.map(([k, n]) => `${n} <img src="${Arte.icone(k)}">`).join(' ')}</p>` : '';
}
function menuCarta(i, j) {
  const p = J(), c = E.mercado[i][j]; if (!c) return;
  abrir(`<img class="imgCarta" src="${Arte.cartaGrande(c)}">${faltas(p, c)}<div class="op">
  <button class="pri" ${podeComprar(p, c) ? '' : 'disabled'} onclick="comprar('m',${i},${j})">Comprar</button>
  <button ${p.reservas.length < 3 ? '' : 'disabled'} onclick="reservar(${i},${j})">Reservar${E.banco.o ? ' (+1 Ouro)' : ''}</button>
  <button onclick="fechar()">Cancelar</button></div>`);
}
function menuMonte(i) {
  const p = J(); if (!E.decks[i].length) return;
  abrir(`<img class="imgCarta" src="${Arte.versoMini(i)}"><p>Reservar a carta do topo do monte ${'I'.repeat(i + 1)} sem ver?</p><div class="op">
  <button class="pri" ${p.reservas.length < 3 ? '' : 'disabled'} onclick="reservar(${i},-1)">Reservar${E.banco.o ? ' (+1 Ouro)' : ''}</button><button onclick="fechar()">Cancelar</button></div>`);
}
function menuReserva(i) {
  const p = J(), c = p.reservas[i]; if (!c) return;
  abrir(`<img class="imgCarta" src="${Arte.cartaGrande(c)}">${faltas(p, c)}<div class="op">
  <button class="pri" ${podeComprar(p, c) ? '' : 'disabled'} onclick="comprar('r',${i})">Comprar</button><button onclick="fechar()">Cancelar</button></div>`);
}
function abrir(h) { $('caixa').innerHTML = h; $('fundo').classList.add('on'); }
function fechar() { $('fundo').classList.remove('on'); }
function anunciar(t, soMsg) { $('msg').textContent = t; if (!soMsg) desenhar(); }
function alternarSom() { $('bSom').textContent = Som.alternar() ? 'Som: não' : 'Som: sim'; }

function telaInicio() {
  E = null; sel = []; cer = null; desenhar(); $('msg').textContent = '';
  if (temMesa) Mesa.atualizar(VIT = VIT || vitrine());
  abrir(`<h2 class="logo">QUILATE</h2><p class="sub">Junte gemas, compre minas, ateliês e palácios e atraia patronos. Quem chegar a 15 pontos encerra a rodada.</p>
  ${[0, 1, 2, 3].map(i => `<label>Jogador ${i + 1}: <input id="n${i}" value="${['Você', 'Ana', 'Leo', 'Rui'][i]}" size="10" maxlength="14">
  <select id="t${i}">${i > 1 ? '<option value="x">—</option>' : ''}<option value="h" ${i === 0 ? 'selected' : ''}>Pessoa</option><option value="b" ${i === 1 ? 'selected' : ''}>Bot</option></select></label>`).join('')}
  <div class="op"><button class="pri" onclick="iniciar()">Começar</button><button onclick="telaOnline()">Online</button><button onclick="mostrarRegras(true)">Regras</button></div>`);
}
function iniciar() {
  const cfg = [0, 1, 2, 3].map(i => ({ nome: $('n' + i).value.trim() || 'J' + (i + 1), t: $('t' + i).value })).filter(c => c.t !== 'x').map(c => ({ nome: c.nome, bot: c.t === 'b' }));
  if (cfg.length < 2) return;
  VIT = null; novoJogo(cfg);
}
function mostrarRegras(voltar) {
  abrir(`<h3>Regras</h3><div id="regras">
  <p>Na sua vez, faça <b>uma</b> ação:</p>
  <ul><li><b>Pegar 3 gemas</b> de cores diferentes (clique em 3 pilhas de fichas e em "Pegar fichas").</li>
  <li><b>Pegar 2 gemas iguais</b> (clique duas vezes na mesma pilha) — só se houver 4 ou mais dela na mesa.</li>
  <li><b>Reservar</b> uma carta da mesa ou do topo de um monte e ganhar 1 Ouro (coringa), se houver. Máximo de 3 reservas.</li>
  <li><b>Comprar</b> uma carta da mesa ou das suas reservas, pagando o custo. Cada carta comprada vale um bônus permanente da sua cor, que desconta 1 gema dessa cor nas próximas compras. Ouro paga qualquer cor.</li></ul>
  <p>Limite de 10 fichas: se passar, devolva o excesso.</p>
  <p><b>Patronos</b> visitam no fim do turno quem tiver os bônus pedidos (3 pontos; um por turno).</p>
  <p>Quando alguém chega a <b>15 pontos</b>, a rodada termina para todos jogarem o mesmo número de vezes. Vence quem tiver mais pontos; no empate, quem comprou menos cartas.</p>
  <p>Fichas: 4 de cada cor com 2 jogadores, 5 com 3, 7 com 4; sempre 5 de Ouro. Patronos na mesa = jogadores + 1.</p></div>
  <div class="op"><button onclick="${voltar || !E ? 'telaInicio()' : 'fechar()'}">Voltar</button></div>`);
}

// ===== Online (Firebase do projeto hexastra, caminho quilate/CODIGO) =====
const BANCO = 'https://hexastra-9b819-default-rtdb.firebaseio.com';
let ON = null, db = null, eu = null, ultimoTxt = '', recebendo = false, fimMostrado = false;
const carregar = s => new Promise((ok, er) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = er; document.head.appendChild(e); });
async function conectar() {
  if (db) return;
  const b = 'https://www.gstatic.com/firebasejs/10.12.2/';
  await carregar(b + 'firebase-app-compat.js'); await carregar(b + 'firebase-database-compat.js'); await carregar(b + 'firebase-auth-compat.js');
  firebase.initializeApp({ apiKey: 'AIzaSyAGnGDWjsBAe4B2L8UyX42WECaWkbm1NxE', authDomain: 'hexastra-9b819.firebaseapp.com', projectId: 'hexastra-9b819', databaseURL: BANCO });
  db = firebase.database();
  eu = await new Promise(ok => { const d = firebase.auth().onAuthStateChanged(u => { d(); ok(u); }); });
  if (!eu) { await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()); eu = firebase.auth().currentUser; }
}
function telaOnline() {
  abrir(`<h3>Jogar online</h3><p class="sub">Entre com sua conta Google.</p>
  <label>Seu nome: <input id="oNome" value="${esc(localStorage.getItem('quilate.nome') || '')}" maxlength="14" size="12"></label>
  <div class="op"><button class="pri" onclick="criarSala()">Criar sala</button></div>
  <label>Código: <input id="oCod" size="6" maxlength="5" style="text-transform:uppercase"></label>
  <div class="op"><button onclick="entrarSala(document.getElementById('oCod').value)">Entrar</button><button onclick="telaInicio()">Voltar</button></div><p id="oErro" class="erro"></p>`);
}
const erroOn = e => { const p = $('oErro'), t = 'Erro: ' + (e.message || e); if (p) p.textContent = t; else abrir(`<p>${esc(t)}</p><div class="op"><button onclick="telaInicio()">Voltar</button></div>`); };
function meuNome() { const n = (($('oNome') && $('oNome').value) || localStorage.getItem('quilate.nome') || eu.displayName || 'Jogador').trim().slice(0, 14) || 'Jogador'; localStorage.setItem('quilate.nome', n); return n; }
async function criarSala() {
  try {
    await conectar(); const nome = meuNome();
    const cod = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join('');
    await db.ref('quilate/' + cod).set({ host: eu.uid, bots: 0, t: firebase.database.ServerValue.TIMESTAMP, lugares: { [eu.uid]: { nome, t: Date.now() } } });
    abrirSala(cod);
  } catch (e) { erroOn(e); }
}
async function entrarSala(cod) {
  try {
    cod = (cod || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!cod) return;
    await conectar(); const nome = meuNome();
    const s = (await db.ref('quilate/' + cod).get()).val();
    if (!s) throw new Error('sala não existe');
    const jaNoJogo = s.estado && JSON.parse(s.estado).jog.some(p => p.uid === eu.uid);
    if (s.estado && !jaNoJogo) throw new Error('a partida já começou');
    if (!jaNoJogo) {
      const n = Object.keys(s.lugares || {}).length;
      if (!(s.lugares && s.lugares[eu.uid]) && n + (s.bots || 0) >= 4) throw new Error('sala cheia');
      await db.ref(`quilate/${cod}/lugares/${eu.uid}`).set({ nome, t: Date.now() });
    }
    abrirSala(cod);
  } catch (e) { erroOn(e); }
}
function abrirSala(cod) {
  ON = { cod, ref: db.ref('quilate/' + cod), host: false }; fimMostrado = false; VIT = null;
  localStorage.setItem('quilate.sala', cod); history.replaceState(null, '', '?sala=' + cod);
  ON.ref.on('value', sn => {
    const s = sn.val(); if (!s || !ON) return;
    ON.host = s.host === eu.uid; ON.sala = s;
    if (!s.estado) return desenharSala();
    if (s.rx && s.rx.t !== ON.rx && E) { ON.rx = s.rx.t; const i = E.jog.findIndex(p => p.uid === s.rx.u); if (i >= 0 && Date.now() - s.rx.t < 8000) mostrarReacao(i, s.rx.e); }
    if (s.estado === ultimoTxt) return;
    ultimoTxt = s.estado; recebendo = true; E = JSON.parse(s.estado); sel = [];
    if ($('lobby')) fechar();
    desenhar(); recebendo = false;
    if (E.fim) { if (!fimMostrado) mostrarFim(); return; }
    const p = J();
    if (p.bot ? ON.host : p.uid === eu.uid) proximo(); else anunciar(`Vez de ${p.nome}.`, true);
  });
}
function desenharSala() {
  const s = ON.sala, lug = Object.entries(s.lugares || {}).sort((a, b) => a[1].t - b[1].t), bots = s.bots || 0;
  const link = location.origin + location.pathname + '?sala=' + ON.cod;
  abrir(`<div id="lobby"><h3>Sala ${ON.cod}</h3><p class="sub">Mande o código ou o link:<br><input value="${link}" size="34" onclick="this.select()" readonly></p>
  ${lug.map(([u, l]) => `<div class="placar"><span>${esc(l.nome)}</span><small>${u === s.host ? 'anfitrião' : ''}</small></div>`).join('')}${'<div class="placar"><span>Bot</span></div>'.repeat(bots)}
  ${ON.host ? `<div class="op"><button ${lug.length + bots >= 4 ? 'disabled' : ''} onclick="ON.ref.child('bots').set(${bots + 1})">+ Bot</button><button ${bots ? '' : 'disabled'} onclick="ON.ref.child('bots').set(${bots - 1})">− Bot</button>
  <button class="pri" ${lug.length + bots >= 2 ? '' : 'disabled'} onclick="iniciarOnline()">Iniciar</button></div>` : '<p>Esperando o anfitrião iniciar…</p>'}
  <div class="op"><button onclick="sairOnline()">Sair</button></div></div>`);
}
function iniciarOnline() {
  const s = ON.sala, lug = Object.entries(s.lugares || {}).sort((a, b) => a[1].t - b[1].t);
  const cfg = lug.map(([u, l]) => ({ nome: l.nome, bot: false, uid: u })).concat(Array.from({ length: s.bots || 0 }, (_, i) => ({ nome: 'Bot ' + (i + 1), bot: true })));
  novoJogo(cfg);
}
function sairOnline() {
  if (ON) { ON.ref.off(); if (!E || E.fim || !(ON.sala && ON.sala.estado)) ON.ref.child('lugares/' + eu.uid).remove().catch(() => { }); }
  ON = null; ultimoTxt = ''; localStorage.removeItem('quilate.sala'); history.replaceState(null, '', location.pathname); telaInicio();
}
// envia o estado sempre que ele mudar aqui (só quem tem a vez, ou o anfitrião pelos bots, consegue mudar)
function enviar() {
  if (!ON || recebendo || !E) return;
  const t = JSON.stringify(E); if (t === ultimoTxt) return;
  ultimoTxt = t; ON.ref.child('estado').set(t).catch(e => anunciar('Falha ao enviar: ' + e.message, true));
}
function minhaVez() { return !ON || J().uid === eu.uid; }

// ----- começo -----
if (temMesa) {
  if (Mesa.iniciar()) {
    Object.assign(Mesa.ao, {
      carta: menuCarta, monte: menuMonte, ficha: clicarFicha, devolver, aviso: avisar, olhar: mostrarZoom,
      comprar(nv, j) { const p = J(), c = E.mercado[nv][j]; if (!c) return 'Essa carta já saiu.'; if (!podeComprar(p, c)) return textoFaltas(p, c); comprar('m', nv, j); return ''; },
      reservar(nv, j) { if (J().reservas.length >= 3) return avisar('Você já tem 3 cartas reservadas.'); reservar(nv, j); },
      reservarMonte(nv) { if (J().reservas.length >= 3) return avisar('Você já tem 3 cartas reservadas.'); reservar(nv, -1); }
    });
  } else $('msg').textContent = 'Seu navegador não abriu o modo 3D.';
}
ligarMao();
// prévia grande da carta sob o mouse (só com mouse; no toque o clique já abre a carta)
let ratoXY = [0, 0], zoomRel = 0;
addEventListener('pointermove', e => { ratoXY = [e.clientX, e.clientY]; posZoom(); });
function posZoom() {
  const z = $('zoom'), w = z.offsetWidth || 230, h = z.offsetHeight || 320, [x, y] = ratoXY;
  const lx = x > innerWidth / 2 ? x - w - 28 : x + 28, ly = Math.min(innerHeight - h - 10, Math.max(56, y - h / 2));
  z.style.transform = `translate(${Math.round(lx)}px,${Math.round(ly)}px)`;
}
function acharCarta(id) {
  for (const l of E.mercado) for (const c of l) if (c && c.id === id) return c;
  for (const p of E.jog) for (const c of (p.compradas || [])) if (c.id === id) return c;
  return null;
}
function mostrarZoom(v) {
  const z = $('zoom'); clearTimeout(zoomRel);
  if (!v || !E || !matchMedia('(hover:hover)').matches) { z.classList.remove('on'); return; }
  let src = null;
  if (v.tipo === 'carta') { const c = acharCarta(v.id); if (c) src = Arte.cartaGrande(c); }
  else { const n = E.patronos.concat(...E.jog.map(p => p.patronos)).find(n => Arte.chavePatrono(n) === v.ch); if (n) src = Arte.patronoMini(n); }
  if (!src) { z.classList.remove('on'); return; }
  // pequena espera para não piscar ao passar o mouse por cima
  zoomRel = setTimeout(() => { z.querySelector('img').src = src; z.classList.toggle('pat', v.tipo === 'patrono'); posZoom(); z.classList.add('on'); }, 160);
}
$('reacoes').innerHTML = REACOES.map(e => `<button onclick="reagir('${e}')">${e}</button>`).join('');
if (typeof Som !== 'undefined' && $('bSom')) $('bSom').textContent = Som.mudo ? 'Som: não' : 'Som: sim';
const p0 = new URLSearchParams(location.search).get('sala') || localStorage.getItem('quilate.sala');
if (p0 && /^[A-Z0-9]{1,8}$/.test(p0)) { telaInicio(); abrir(`<h3>Voltar para a sala ${p0}?</h3><div class="op"><button class="pri" onclick="entrarSala('${p0}')">Entrar</button><button onclick="sairOnline()">Não</button></div><p id="oErro" class="erro"></p>`); }
else telaInicio();
