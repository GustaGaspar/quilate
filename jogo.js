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

let E = null, sel = [], bloqueio = false, VIT = null, silencio = false;

function novoJogo(config, op) { E = criarEstado(config, op); sel = []; ptsV = null; fechar(); desenhar(); proximo(); }
// sorteio com semente (desafio diário: todo mundo recebe a mesma mesa no mesmo dia)
function sorteioFixo(semente, fn) {
  const mr = Math.random; let a = semente | 0;
  Math.random = () => { a = Math.imul(a ^ a >>> 15, 2246822507) + 0x6D2B79F5 | 0; return ((a >>> 0) % 1e9) / 1e9; };
  try { return fn(); } finally { Math.random = mr; }
}
function criarEstado(config, op = {}) {
  if (op.semente != null) { const sm = op.semente; delete op.semente; return sorteioFixo(sm, () => criarEstado(config, op)); }
  const n = config.length, qt = { 2: 4, 3: 5, 4: 7 }[n];
  const decks = gerarCartas().map(embaralhar);
  return {
    meta: op.meta || 15, modo: op.modo || null, rodada: 1, log: [],
    id: novoId(), n: 0, decks, mercado: decks.map(d => d.splice(0, 4)), banco: { w: qt, u: qt, g: qt, r: qt, k: qt, o: 5 },
    patronos: embaralhar(gerarPatronos()).slice(0, n + 1),
    jog: config.map(c => ({ nome: c.nome, bot: c.bot, niv: c.niv || null, uid: c.uid || null, fichas: { w: 0, u: 0, g: 0, r: 0, k: 0, o: 0 }, bonus: { w: 0, u: 0, g: 0, r: 0, k: 0 }, cartas: 0, compradas: [], reservas: [], patronos: [], pts: 0 })),
    vez: 0, ult: 0, fase: 'acao', ultimaRodada: false, fim: false
  };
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
  if (ON && ON.esperando) return;
  // segundo clique na mesma cor = 2 iguais (se tiver 4+); senão remove
  if (sel.length === 1 && sel[0] === c && E.banco[c] >= 4) sel.push(c);
  else if (sel.includes(c)) sel.splice(sel.indexOf(c), 1);
  else if (sel.length < 3 && !(sel.length === 2 && sel[0] === sel[1]) && E.banco[c] > 0) sel.push(c);
  desenhar();
}
function confirmarFichas() {
  if (!validarSel(sel).ok) return;
  const s = sel; sel = []; acao('p' + s.join(''));
}
// --- Jogadas como texto curto: offline aplica na hora; online vai para o banco e todos aplicam na mesma ordem ---
// p+cores pegar | cm+nível+coluna comprar da mesa | cr+i comprar reserva | r+nível+(coluna ou d=monte) reservar
// d+cor devolver | n+i patrono escolhido | x passar  (online também: s desistir, t tempo esgotado)
function acao(a) {
  if (ON && ON.jogo) return mandarAcao(a);
  aplicar(a);
}
function aplicar(a) {
  if (!E || E.fim || typeof a !== 'string') return;
  const k = a[0];
  if (k === 'p') pegar(a.slice(1).split(''));
  else if (a.startsWith('cm')) comprar('m', +a[2], +a[3]);
  else if (a.startsWith('cr')) comprar('r', +a[2]);
  else if (k === 'r') reservar(+a[1], a[2] === 'd' ? -1 : +a[2]);
  else if (k === 'd') devolver(a[1]);
  else if (k === 'n') escolherPatrono(+a.slice(1));
  else if (k === 'x') passar();
}
// fecha o menu só de quem fez a jogada (a jogada de outro não fecha o que você está vendo)
function fecharMeu() { if (!silencio && minhaVez()) fechar(); }
function pegar(s) {
  if (E.fase !== 'acao' || !s.every(c => CORES.includes(c) && E.banco[c] > 0) || !validarSel(s).ok) return;
  const p = J(); E.ult = E.vez; if (E.modo === 'tut' && !p.bot) E.tutPg = true; s.forEach(c => { E.banco[c]--; p.fichas[c]++; }); anunciar(`${p.nome} pegou ${s.map(c => NOME[c]).join(', ')}.`); aposAcao(); }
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
  if (E.fase !== 'acao') return;
  const p = J(); let c;
  if (origem === 'm') { c = E.mercado[i] && E.mercado[i][j]; if (!c || !podeComprar(p, c)) return; E.mercado[i][j] = E.decks[i].shift() || null; }
  else { c = p.reservas[i]; if (!c || !podeComprar(p, c)) return; p.reservas.splice(i, 1); }
  E.ult = E.vez; pagar(p, c); anunciar(`${p.nome} comprou uma carta de ${NOME[c.cor]}${c.pt ? ` (+${c.pt})` : ''}.`); fecharMeu(); aposAcao();
}
function reservar(nv, j) { // j=-1: topo do monte
  const p = J(); if (E.fase !== 'acao' || p.reservas.length >= 3 || !E.decks[nv]) return;
  let c;
  if (j < 0) { c = E.decks[nv].shift(); if (!c) return; c = { ...c, oculta: true }; }
  else { c = E.mercado[nv][j]; if (!c) return; E.mercado[nv][j] = E.decks[nv].shift() || null; }
  E.ult = E.vez;
  p.reservas.push(c);
  if (E.banco.o > 0) { E.banco.o--; p.fichas.o++; }
  anunciar(`${p.nome} reservou uma carta${j < 0 ? ' do monte' : ''}.`); fecharMeu(); aposAcao();
}
function temAcao(p) {
  if (CORES.some(c => E.banco[c] > 0)) return true;
  if (p.reservas.length < 3 && (E.mercado.some(l => l.some(Boolean)) || E.decks.some(d => d.length))) return true;
  return E.mercado.flat().filter(Boolean).concat(p.reservas).some(c => podeComprar(p, c));
}
function passar() { if (E.fase !== 'acao' || temAcao(J())) return; anunciar(`${J().nome} passou a vez.`); aposAcao(); }

function aposAcao() {
  const p = J();
  if (totalFichas(p) > 10) { E.fase = 'descartar'; if (p.bot) { botDescartar(); return; } desenhar(); return; }
  verPatronos();
}
function devolver(c) {
  const p = J(); if (E.fase !== 'descartar' || !(p.fichas[c] >= 1)) return;
  E.ult = E.vez; p.fichas[c]--; E.banco[c]++;
  if (totalFichas(p) <= 10) verPatronos(); else desenhar();
}
function verPatronos() {
  const p = J();
  const ok = patronosPossiveis(p);
  if (ok.length === 0) return fimTurno();
  if (ok.length === 1 || p.bot) return receberPatrono(ok[0]);
  E.fase = 'patrono'; desenhar(); abrirPatronos();
}
const patronosPossiveis = p => E.patronos.map((n, i) => i).filter(i => CORES.every(c => p.bonus[c] >= (E.patronos[i].req[c] || 0)));
function abrirPatronos() {
  if (silencio || !minhaVez() || J().bot || E.fase !== 'patrono') return;
  abrir(`<h3>Escolha um patrono para visitar você</h3><div class="op">${patronosPossiveis(J()).map(i => `<img class="imgPat clic" src="${Arte.patronoMini(E.patronos[i])}" onclick="acao('n${i}')">`).join('')}</div>`);
}
function escolherPatrono(i) { if (E.fase === 'patrono' && patronosPossiveis(J()).includes(i)) receberPatrono(i); }
function receberPatrono(i) {
  const p = J(), n = E.patronos.splice(i, 1)[0]; E.ult = E.vez; p.patronos.push(n); p.pts += n.pt;
  anunciar(`Um patrono visitou ${p.nome} (+${n.pt}).`); fecharMeu(); fimTurno();
}
function fimTurno() {
  E.fase = 'acao';
  if (J().pts >= (E.meta || 15)) E.ultimaRodada = true;
  if (E.ultimaRodada && E.vez === E.jog.length - 1) return terminar();
  E.vez = (E.vez + 1) % E.jog.length; if (E.vez === 0) E.rodada = (E.rodada || 1) + 1; desenhar(); proximo();
}
function terminar() { E.fim = true; if (silencio) return; desenhar(); mostrarFim(); if (ON) fimOnline(); }
// quem venceu: desistência ou tempo esgotado decidem antes dos pontos
function vencedores(e) {
  e = e || E;
  const fora = e.desistiu != null ? e.desistiu : e.perdeuTempo;
  if (fora != null) return e.jog.map((p, i) => i).filter(i => i !== fora);
  const m = Math.max(...e.jog.map(p => p.pts)), top = e.jog.map((p, i) => i).filter(i => e.jog[i].pts === m);
  const mc = Math.min(...top.map(i => e.jog[i].cartas));
  return top.filter(i => e.jog[i].cartas === mc);
}
// fim: os pontos de cada um são contados um a um, e só depois aparece quem venceu
function mostrarFim() {
  fimMostrado = true;
  const vi = vencedores(), v = vi.map(i => E.jog[i]);
  const ord = [...E.jog].sort((a, b) => v.includes(b) - v.includes(a) || b.pts - a.pts || a.cartas - b.cartas);
  const motivo = E.desistiu != null ? `${E.jog[E.desistiu].nome} desistiu.` : E.perdeuTempo != null ? `O tempo de ${E.jog[E.perdeuTempo].nome} acabou.` : '';
  abrir(`<h2 id="fimTit">Contando os pontos…</h2>
  ${ord.map((p, i) => `<div class="placar" id="fl${i}"><span>${i + 1}º ${esc(p.nome)}</span><b id="fp${i}">0</b><small>${p.cartas} ${p.cartas === 1 ? 'carta' : 'cartas'} · ${p.patronos.length} patrono${p.patronos.length === 1 ? '' : 's'}</small></div>`).join('')}
  ${motivo ? `<p class="sub">${esc(motivo)}</p>` : ''}<p class="sub" id="fimPts"></p>
  ${(E.log || []).length ? `<details class="resumo"><summary>Como a partida terminou</summary><ol>${E.log.slice(-8).map(l => `<li><small>Rodada ${l.r}</small> ${esc(l.t)}</li>`).join('')}</ol></details>` : ''}<div id="fimDia"></div>
  <div class="op revela" id="fimOp">${ON && ON.host && !E.rapida ? '<button class="pri" onclick="novaRodadaSala()">Jogar de novo na sala</button>' : ''}<button class="${ON && ON.host && !E.rapida ? '' : 'pri'}" onclick="ON?sairOnline():telaInicio()">${ON ? 'Sair da sala' : 'Jogar de novo'}</button><button onclick="fechar()">Ver mesa</button></div>`);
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
    fimExtras(vi);
  }, t + 200);
}
function proximo() {
  if (!E || E.fim || silencio) return;
  const p = J();
  if (p.bot) {
    // online, só um aparelho (o primeiro jogador de verdade da mesa) joga pelos bots
    if (ON && botDono() !== eu.uid) return anunciar(`Vez de ${p.nome}.`, true);
    bloqueio = true; const e = E;
    setTimeout(() => { bloqueio = false; if (E === e && !E.fim && J() === p && E.fase === 'acao') jogadaBot(); }, 1300); return;
  }
  anunciar(`Vez de ${p.nome}.` + (temAcao(p) ? '' : ' Sem jogadas possíveis.'), true);
}
function botDono() { const h = E.jog.find(p => !p.bot && p.uid); return h ? h.uid : null; }

// --- Bot simples: compra o que der mais valor, senão junta fichas para a carta mais próxima ---
function valorCarta(p, c) {
  let v = c.pt * 3 + 1;
  const dif = p.niv === 'd';
  for (const n of E.patronos) if ((n.req[c.cor] || 0) > p.bonus[c.cor]) v += dif ? 2 : 1;
  // difícil: desconto útil para as cartas da mesa também conta
  if (dif) v += E.mercado.flat().filter(x => x && (x.custo[c.cor] || 0) > p.bonus[c.cor]).length * .35;
  return v;
}
// fácil: às vezes joga sem pensar
function jogadaBoba(p) {
  const vis = []; E.mercado.forEach((l, i) => l.forEach((c, j) => c && podeComprar(p, c) && vis.push('cm' + i + j)));
  if (vis.length && Math.random() < .5) return acao(vis[Math.random() * vis.length | 0]);
  const s = embaralhar(CORES.filter(k => E.banco[k] > 0)).slice(0, 3);
  if (s.length && validarSel(s).ok && totalFichas(p) <= 7) return acao('p' + s.join(''));
  return false;
}
// difícil: segura a carta cara que o líder está quase comprando
function bloqueioBot(p) {
  if (p.reservas.length >= 3) return false;
  const meta = E.meta || 15;
  for (const q of E.jog) {
    if (q === p || q.pts < meta - 6) continue;
    for (let i = 2; i >= 0; i--) for (let j = 0; j < 4; j++) { const c = E.mercado[i][j]; if (c && c.pt >= 3 && podeComprar(q, c) && !podeComprar(p, c)) return acao('r' + i + j); }
  }
  return false;
}
function jogadaBot() {
  const p = J();
  if (p.niv === 'f' && Math.random() < .45 && jogadaBoba(p) !== false) return;
  const vis = []; E.mercado.forEach((l, i) => l.forEach((c, j) => c && vis.push({ c, o: 'm', i, j })));
  const res = p.reservas.map((c, i) => ({ c, o: 'r', i }));
  const comp = [...vis, ...res].filter(x => podeComprar(p, x.c)).sort((a, b) => valorCarta(p, b.c) - valorCarta(p, a.c));
  const compra = x => acao(x.o === 'm' ? 'cm' + x.i + x.j : 'cr' + x.i);
  if (comp.length && (valorCarta(p, comp[0].c) > 1 || totalFichas(p) >= 8)) return compra(comp[0]);
  if (p.niv === 'd' && bloqueioBot(p) !== false) return;
  // alvo: carta com melhor valor/falta
  const alvo = [...vis, ...res].map(x => { let f = 0; for (const k of CORES) f += Math.max(0, (x.c.custo[k] || 0) - p.bonus[k] - p.fichas[k]); return { ...x, f, s: valorCarta(p, x.c) / (f + 1) }; }).sort((a, b) => b.s - a.s)[0];
  const precisa = alvo ? CORES.filter(k => (alvo.c.custo[k] || 0) - p.bonus[k] - p.fichas[k] > 0 && E.banco[k] > 0) : [];
  if (totalFichas(p) <= 8 || precisa.length) {
    const dupla = precisa.find(k => E.banco[k] >= 4 && (alvo.c.custo[k] - p.bonus[k] - p.fichas[k]) >= 2);
    if (dupla && precisa.length < 3) return acao('p' + dupla + dupla);
    const disp = embaralhar(CORES.filter(k => E.banco[k] > 0 && !precisa.includes(k)));
    const s = [...precisa, ...disp].slice(0, 3);
    if (s.length && validarSel(s).ok) return acao('p' + s.join(''));
  }
  if (comp.length) return compra(comp[0]);
  if (alvo && alvo.o === 'm' && p.reservas.length < 3) return acao('r' + alvo.i + alvo.j);
  const s = CORES.filter(k => E.banco[k] > 0).slice(0, 3);
  if (s.length && validarSel(s).ok) return acao('p' + s.join(''));
  if (p.reservas.length < 3) for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) if (E.mercado[i][j]) return acao('r' + i + j);
  acao('x');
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
  const vez = qi === E.vez && !E.fim, meta = E.meta || 15, mx = Math.max(...E.jog.map(x => x.pts));
  const lider = q.pts > 0 && q.pts === mx && E.jog.filter(x => x.pts === mx).length === 1, perto = q.pts >= meta - 3 && !E.fim;
  const mostra = ptsV && ptsV.id === E.id && ptsV.m[qi] != null ? ptsV.m[qi] : q.pts;
  return `<div class="placa ${qi === olha ? 'minha' : ''} ${vez ? 'vez' : ''} ${perto ? 'perto' : ''}" id="placa${qi}">
    <span class="av" style="background:${CORES_AV[qi % 4]}">${esc((q.nome || '?').trim().charAt(0).toUpperCase())}</span>
    <span class="nm"><b>${esc(q.nome)}${q.bot ? ` <small>bot${q.niv === 'f' ? ' fácil' : q.niv === 'd' ? ' difícil' : ''}</small>` : ''}</b><small>${q.cartas} ${q.cartas === 1 ? 'carta' : 'cartas'} · ${totalFichas(q)}/10 fichas${q.patronos.length ? ' · ' + q.patronos.length + ' patrono' + (q.patronos.length > 1 ? 's' : '') : ''}</small></span>
    ${E.rapida && ON ? `<span class="rel" id="rel${qi}">${relogio(restante(qi))}</span>` : ''}${lider ? '<span class="coroa" title="Na frente">👑</span>' : ''}<span class="pts" id="ppts${qi}">${mostra}</span></div>`;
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
  if (silencio) return;
  if (!E || !E.jog.length) { $('placas').innerHTML = ''; $('acoes').innerHTML = ''; $('mao').innerHTML = ''; if (temMesa) Mesa.atualizar(E); return; }
  const p = J(), meu = !p.bot && minhaVez() && !E.fim, humano = meu && E.fase === 'acao' && !bloqueio && !(ON && ON.esperando);
  const olha = quemOlha(), dono = donoMao();
  $('placas').innerHTML = E.jog.map((q, qi) => htmlPlaca(q, qi, olha)).join('');
  placarVivo();
  $('mao').innerHTML = htmlMao(E.jog[dono], dono, humano && dono === E.vez);
  let a = '';
  if (humano) {
    const v = validarSel(sel);
    a = sel.length ? `<span class="dica">${sel.map(c => `<img src="${Arte.iconeFicha(c)}">`).join('')}</span><button class="pri" ${v.ok ? '' : 'disabled'} onclick="confirmarFichas()">Pegar fichas</button><button onclick="sel=[];desenhar()">Devolver</button>`
      : temAcao(p) ? `<span class="dica">${E.jog.filter(x => !x.bot).length > 1 && !ON ? '<b>' + esc(p.nome) + '</b>: ' : 'Sua vez: '}pegue fichas ou arraste uma carta para a sua área (comprar) ou para a mão (reservar).</span>` : `<span class="dica">Sem jogadas possíveis.</span><button class="pri" onclick="acao('x')">Passar</button>`;
  } else if (meu && E.fase === 'descartar') a = `<span class="dica aviso">Você tem ${totalFichas(p)} fichas. Devolva ${totalFichas(p) - 10}: clique nas suas fichas que estão pulando na mesa.</span>`;
  else if (!E.fim) a = `<span class="dica">Vez de <b>${esc(p.nome)}</b>…</span>`;
  $('acoes').innerHTML = a;
  dicaTutorial(humano);
  cerimonias();
  if (temMesa) Mesa.atualizar(E, { sel, ativo: humano, descartar: meu && E.fase === 'descartar', eu: olha, mao: dono, pode: new Set(humano ? E.mercado.flat().filter(c => c && podeComprar(p, c)).map(c => c.id) : []) });
}
// momentos com cerimônia: última rodada e visita de patrono (vale também para o que chega do online)
function cerimonias() {
  const meta = E.meta || 15, agora = { id: E.id, ult: E.ultimaRodada, pats: E.jog.map(p => p.patronos.length), perto: E.jog.map(p => p.pts >= meta - 3) };
  if (cer && cer.id === E.id) {
    E.jog.forEach((p, i) => { if (agora.perto[i] && !(cer.perto || [])[i] && !E.ultimaRodada && !E.fim) setTimeout(() => { faixa(`${p.nome} está perto de vencer!`, `${p.pts} de ${meta} pontos`); Som.perigo(); }, 900); });
    E.jog.forEach((p, i) => { if (agora.pats[i] > (cer.pats[i] || 0)) setTimeout(() => faixa(`Um patrono visitou ${p.nome}`, '+3 pontos'), 700); });
    if (agora.ult && !cer.ult) setTimeout(() => { faixa('Última rodada!', `Alguém chegou a ${meta} pontos. Todos jogam até o fim desta volta.`); Som.ultima(); }, 400);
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
    if (e.clientY < innerHeight - 190) { const p = J(), c = p.reservas[g.i]; if (c && !podeComprar(p, c)) avisar(textoFaltas(p, c)); else acao('cr' + g.i); }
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
  <button class="pri" ${podeComprar(p, c) ? '' : 'disabled'} onclick="acao('cm${i}${j}')">Comprar</button>
  <button ${p.reservas.length < 3 ? '' : 'disabled'} onclick="acao('r${i}${j}')">Reservar${E.banco.o ? ' (+1 Ouro)' : ''}</button>
  <button onclick="fechar()">Cancelar</button></div>`);
}
function menuMonte(i) {
  const p = J(); if (!E.decks[i].length) return;
  abrir(`<img class="imgCarta" src="${Arte.versoMini(i)}"><p>Reservar a carta do topo do monte ${'I'.repeat(i + 1)} sem ver?</p><div class="op">
  <button class="pri" ${p.reservas.length < 3 ? '' : 'disabled'} onclick="acao('r${i}d')">Reservar${E.banco.o ? ' (+1 Ouro)' : ''}</button><button onclick="fechar()">Cancelar</button></div>`);
}
function menuReserva(i) {
  const p = J(), c = p.reservas[i]; if (!c) return;
  abrir(`<img class="imgCarta" src="${Arte.cartaGrande(c)}">${faltas(p, c)}<div class="op">
  <button class="pri" ${podeComprar(p, c) ? '' : 'disabled'} onclick="acao('cr${i}')">Comprar</button><button onclick="fechar()">Cancelar</button></div>`);
}
function abrir(h) { $('caixa').innerHTML = h; $('fundo').classList.add('on'); }
function fechar() { $('fundo').classList.remove('on'); }
function anunciar(t, soMsg) {
  // o que aconteceu fica guardado para o resumo do fim
  if (E && !soMsg) { (E.log = E.log || []).push({ r: E.rodada || 1, t }); if (E.log.length > 14) E.log.shift(); }
  $('msg').textContent = t; if (!soMsg) desenhar();
}
function alternarSom() { $('bSom').textContent = Som.alternar() ? 'Efeitos: não' : 'Efeitos: sim'; }
function alternarMusica() { $('bMus').textContent = Som.alternarMusica() ? 'Música: não' : 'Música: sim'; }

function telaInicio() {
  E = null; sel = []; cer = null; desenhar(); $('msg').textContent = '';
  if (temMesa) Mesa.atualizar(VIT = VIT || vitrine());
  abrir(`<h2 class="logo">QUILATE</h2><p class="sub">Junte gemas, compre minas, ateliês e palácios e atraia patronos. Quem chegar a 15 pontos encerra a rodada.</p>
  ${[0, 1, 2, 3].map(i => `<label>Jogador ${i + 1}: <input id="n${i}" value="${['Você', 'Ana', 'Leo', 'Rui'][i]}" size="10" maxlength="14">
  <select id="t${i}">${i > 1 ? '<option value="x">—</option>' : ''}<option value="h" ${i === 0 ? 'selected' : ''}>Pessoa</option><option value="bf">Bot fácil</option><option value="b" ${i === 1 ? 'selected' : ''}>Bot médio</option><option value="bd">Bot difícil</option></select></label>`).join('')}
  <label>Partida: <select id="meta"><option value="15">Normal (15 pontos)</option><option value="10">Rápida (10 pontos)</option></select></label>
  <div class="op"><button class="pri" onclick="iniciar()">Começar</button><button onclick="telaOnline()">Online</button><button onclick="telaDiario()">📅 Desafio diário</button></div>
  <div class="op"><button onclick="iniciarTutorial()">🎓 Tutorial</button><button onclick="telaConquistas()">🏆 Conquistas</button><button onclick="mostrarRegras(true)">Regras</button></div>`);
}
function iniciar() {
  const cfg = [0, 1, 2, 3].map(i => ({ nome: $('n' + i).value.trim() || 'J' + (i + 1), t: $('t' + i).value })).filter(c => c.t !== 'x').map(c => ({ nome: c.nome, bot: c.t[0] === 'b', niv: { bf: 'f', b: 'm', bd: 'd' }[c.t] || null }));
  if (cfg.length < 2) return;
  VIT = null; novoJogo(cfg, { meta: +($('meta') && $('meta').value) || 15 });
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
  <p>Quando alguém chega a <b>15 pontos</b> (10 na partida rápida), a rodada termina para todos jogarem o mesmo número de vezes. Vence quem tiver mais pontos; no empate, quem comprou menos cartas.</p>
  <p>Fichas: 4 de cada cor com 2 jogadores, 5 com 3, 7 com 4; sempre 5 de Ouro. Patronos na mesa = jogadores + 1.</p></div>
  <div class="op"><button onclick="${voltar || !E ? 'telaInicio()' : 'fechar()'}">Voltar</button></div>`);
}

// ===== Placar ao vivo: os pontos sobem contando e aparece um "+N" =====
let ptsV = null;
function placarVivo() {
  if (!ptsV || ptsV.id !== E.id) { ptsV = { id: E.id, m: E.jog.map(q => q.pts), alvo: E.jog.map(q => q.pts) }; return; }
  E.jog.forEach((q, qi) => {
    if (q.pts === ptsV.alvo[qi]) return;
    const ganho = q.pts - ptsV.alvo[qi]; ptsV.alvo[qi] = q.pts;
    if (ganho > 0) {
      const pl = $('placa' + qi);
      if (pl) { const r = pl.getBoundingClientRect(), b = document.createElement('div'); b.className = 'ganho'; b.textContent = '+' + ganho; b.style.left = (r.right - 20) + 'px'; b.style.top = r.top + 'px'; document.body.appendChild(b); setTimeout(() => b.remove(), 1600); }
    }
    const id = E.id, sobe = () => {
      if (!ptsV || ptsV.id !== id || ptsV.m[qi] === ptsV.alvo[qi]) return;
      ptsV.m[qi] += Math.sign(ptsV.alvo[qi] - ptsV.m[qi]);
      const el = $('ppts' + qi); if (el) { el.textContent = ptsV.m[qi]; el.classList.remove('pula'); void el.offsetWidth; el.classList.add('pula'); }
      setTimeout(sobe, 130);
    };
    setTimeout(sobe, 350);
  });
}

// ===== Tutorial: partida guiada contra um bot fácil =====
function iniciarTutorial() { VIT = null; novoJogo([{ nome: 'Você', bot: false }, { nome: 'Aprendiz', bot: true, niv: 'f' }], { modo: 'tut' }); }
function dicaTutorial(humano) {
  const el = $('tut'); if (!el) return;
  if (!E || E.modo !== 'tut' || E.fim) { el.classList.remove('on'); return; }
  const p = E.jog[0]; let d = '';
  const podeAlgo = E.mercado.flat().some(c => c && podeComprar(p, c));
  if (E.fase === 'descartar' && E.vez === 0) d = 'Você passou de 10 fichas. Clique nas suas fichas que estão pulando para devolver o excesso.';
  else if (!humano) d = 'Agora é a vez do Aprendiz. Veja o que ele faz…';
  else if (!E.tutPg) d = sel.length ? '<b>1/5</b> Boa! Pegue até 3 cores diferentes e toque em <b>Pegar fichas</b>.' : '<b>1/5</b> Clique em 3 pilhas de fichas de cores diferentes, ali à esquerda das cartas.';
  else if (!p.cartas) d = podeAlgo ? '<b>2/5</b> Uma carta ganhou contorno dourado: você já pode comprá-la! Arraste até a sua área (embaixo) ou clique nela.' : '<b>2/5</b> O preço fica embaixo de cada carta. Continue pegando as cores que faltam para uma carta barata.';
  else if (p.cartas === 1) d = '<b>3/5</b> Cada carta comprada é um desconto fixo da cor dela. Com descontos, as cartas caras ficam baratas.';
  else if (p.cartas < 4 && !p.patronos.length) d = '<b>4/5</b> Os patronos (à direita) visitam quem juntar os descontos que eles pedem: +3 pontos de graça.';
  else if (!p.reservas.length && p.cartas < 7) d = '<b>5/5</b> Arraste uma carta para a sua mão (embaixo da tela) para reservá-la e ganhar 1 Ouro, que vale qualquer cor.';
  else d = 'Agora é com você: chegue a 15 pontos antes do Aprendiz!';
  el.innerHTML = d; el.classList.add('on');
}

// ===== Conquistas e feltros da mesa (guardados no aparelho) =====
const CONQ = [
  ['aluno', '🎓', 'Aluno', 'Terminar o tutorial'],
  ['primeira', '🏆', 'Primeira vitória', 'Vencer uma partida'],
  ['cinco', '🥇', 'Veterano', 'Vencer 5 partidas'],
  ['mestre', '🧠', 'Mestre', 'Vencer um bot difícil'],
  ['palacio', '🏰', 'Palácio', 'Comprar uma carta de nível III'],
  ['patronos', '👑', 'Corte cheia', 'Receber 3 patronos numa partida'],
  ['vinte', '💎', 'Tesouro', 'Terminar com 20 pontos ou mais'],
  ['rapida', '⚡', 'Relâmpago', 'Vencer uma partida rápida'],
  ['diario', '📅', 'Desafio do dia', 'Vencer o desafio diário']
];
const FELTRO = [['roxo', 'Roxo', null], ['verde', 'Verde', 'primeira'], ['azul', 'Azul', 'cinco'], ['vinho', 'Vinho', 'mestre'], ['noite', 'Noite', 'diario']];
const lerConq = () => { try { return JSON.parse(localStorage.getItem('quilate.conq')) || {}; } catch (e) { return {}; } };
function ganhar(id) {
  const c = lerConq(); if (c[id]) return;
  c[id] = Date.now(); localStorage.setItem('quilate.conq', JSON.stringify(c));
  const q = CONQ.find(x => x[0] === id), f = FELTRO.find(x => x[2] === id);
  setTimeout(() => { faixa(`${q[1]} Conquista: ${q[2]}`, q[3] + (f ? ` · Feltro ${f[1]} liberado` : '')); Som.conquista(); }, 600);
}
function fimExtras(vi) {
  const qi = quemOlha(), me = E.jog[qi];
  if (!me || me.bot || (ON && me.uid !== eu.uid)) return;
  const venceu = vi.includes(qi) && vi.length === 1;
  if (E.modo === 'tut') ganhar('aluno');
  if (venceu) {
    ganhar('primeira');
    const n = (+localStorage.getItem('quilate.vit') || 0) + 1; localStorage.setItem('quilate.vit', n); if (n >= 5) ganhar('cinco');
    if (E.jog.some(b => b.bot && b.niv === 'd')) ganhar('mestre');
    if ((E.meta || 15) <= 10) ganhar('rapida');
  }
  if ((me.compradas || []).some(c => c.nivel === 3)) ganhar('palacio');
  if (me.patronos.length >= 3) ganhar('patronos');
  if (me.pts >= 20) ganhar('vinte');
  if (E.modo === 'dia') fimDiario(venceu, me);
}
function telaConquistas() {
  const c = lerConq(), f = localStorage.getItem('quilate.feltro') || 'roxo';
  abrir(`<h3>Conquistas</h3><div class="conqs">${CONQ.map(([id, ic, nm, ds]) => `<div class="conq ${c[id] ? 'tem' : ''}"><span>${ic}</span><b>${nm}<small>${ds}</small></b>${c[id] ? '✓' : ''}</div>`).join('')}</div>
  <h4>Feltro da mesa</h4><div class="feltros">${FELTRO.map(([k, nm, req]) => { const ok = !req || c[req]; const [c0] = Arte.FELTROS[k]; return `<button class="${k === f ? 'on' : ''}" ${ok ? '' : 'disabled'} onclick="usarFeltro('${k}')" title="${ok ? nm : 'Libere com: ' + CONQ.find(x => x[0] === req)[2]}"><i style="background:${c0}"></i>${ok ? nm : '🔒'}</button>`; }).join('')}</div>
  <div class="op"><button onclick="telaInicio()">Voltar</button></div>`);
}
function usarFeltro(k) { localStorage.setItem('quilate.feltro', k); if (temMesa) Mesa.trocarFeltro(k); telaConquistas(); }

// ===== Desafio diário: mesma mesa para todo mundo no dia, contra um bot difícil =====
// ranking em quilateDiario/AAAAMMDD/UID = { nome, r (rodadas para vencer), t }
const hojeDia = () => { const d = new Date(); return '' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
function iniciarDiario() {
  const dia = hojeDia(); let h = 7; for (const ch of 'quilate' + dia) h = Math.imul(h, 31) + ch.charCodeAt(0) | 0;
  VIT = null; novoJogo([{ nome: (CONTA.perfil && CONTA.perfil.nome) || localStorage.getItem('quilate.nome') || 'Você', bot: false }, { nome: 'Rival do dia', bot: true, niv: 'd' }], { modo: 'dia', semente: h, dia });
}
function fimDiario(venceu, me) {
  const dia = hojeDia(), el = $('fimDia'); if (!el) return;
  if (!venceu) { el.innerHTML = '<p class="sub">Desafio do dia: só vale vitória. Tente de novo!</p>'; return; }
  ganhar('diario');
  const r = E.rodada || 1, k = 'quilate.dia.' + dia, melhor = +localStorage.getItem(k) || 0;
  if (!melhor || r < melhor) localStorage.setItem(k, r);
  el.innerHTML = `<p class="sub">Desafio do dia vencido em <b>${r}</b> rodadas${melhor && melhor <= r ? ` (seu recorde hoje: ${melhor})` : ''}.</p>`;
  if (eu && db) db.ref(`quilateDiario/${dia}/${eu.uid}`).transaction(v => (v && v.r <= r ? undefined : { nome: meuNome(), r, t: TS() })).catch(() => { });
}
async function telaDiario() {
  const dia = hojeDia(), melhor = localStorage.getItem('quilate.dia.' + dia);
  abrir(`<h3>📅 Desafio diário</h3><p class="sub">Hoje todo mundo joga a mesma mesa contra o <b>Rival do dia</b> (bot difícil). Vença em menos rodadas para subir no ranking.</p>
  ${melhor ? `<p>Seu recorde hoje: <b>${melhor}</b> rodadas</p>` : ''}<div id="rkDia" class="rk-lista"><p class="vazia">Carregando ranking…</p></div>
  <div class="op"><button class="pri" onclick="iniciarDiario()">Jogar o desafio</button><button onclick="telaInicio()">Voltar</button></div>`);
  try {
    await conectar();
    const d = (await db.ref('quilateDiario/' + dia).orderByChild('r').limitToFirst(20).once('value')).val() || {};
    const l = Object.entries(d).sort((a, b) => a[1].r - b[1].r || a[1].t - b[1].t), el = $('rkDia'); if (!el) return;
    el.innerHTML = (l.length ? l.map(([u, v], i) => `<div class="rk ${eu && u === eu.uid ? 'eu' : ''}"><span>${i + 1}º</span><b>${esc(v.nome)}</b><span class="pts">${v.r}</span></div>`).join('') : '<p class="vazia">Ninguém venceu hoje ainda. Seja o primeiro!</p>')
      + (eu ? '' : '<p class="vazia"><small>Entre com Google (no menu Online) para aparecer no ranking.</small></p>');
  } catch (e) { const el = $('rkDia'); if (el) el.innerHTML = '<p class="vazia">Ranking indisponível agora.</p>'; }
}

// ===== Online (Firebase do projeto hexastra) =====
// quilate/SALA = { host, nome, senha, rapida, canal, bots, lugares/UID, jogo {inicio, t0}, acoes/N {u, a, t}, rx }
// quilateSalas (lista pública), quilateFila (partida rápida), quilateUsuarios (pontos), quilateDuelos (resultado ranqueado)
const BANCO = 'https://hexastra-9b819-default-rtdb.firebaseio.com';
const TEMPO_RAPIDA = 10 * 60000, PRAZO_ABANDONO = 30 * 60000;
let ON = null, db = null, eu = null, fimMostrado = false, offset = 0;
const CONTA = { perfil: null, ref: null };
const MENU = { aba: 'rap', ref: null, fila: null };
const TS = () => firebase.database.ServerValue.TIMESTAMP;
const agoraServ = () => Date.now() + offset;
const carregar = s => new Promise((ok, er) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = er; document.head.appendChild(e); });
let conectando = null;
function conectar() {
  return conectando = conectando || (async () => {
    const b = 'https://www.gstatic.com/firebasejs/10.12.2/';
    await carregar(b + 'firebase-app-compat.js'); await carregar(b + 'firebase-database-compat.js'); await carregar(b + 'firebase-auth-compat.js');
    firebase.initializeApp({ apiKey: 'AIzaSyAGnGDWjsBAe4B2L8UyX42WECaWkbm1NxE', authDomain: 'hexastra-9b819.firebaseapp.com', projectId: 'hexastra-9b819', databaseURL: BANCO });
    db = firebase.database();
    db.ref('.info/serverTimeOffset').on('value', s => { offset = s.val() || 0; });
    eu = await new Promise(ok => { const d = firebase.auth().onAuthStateChanged(u => { d(); ok(u); }); });
    if (eu) await abrirConta();
  })().catch(e => { conectando = null; throw e; });
}
async function entrarGoogle() {
  try {
    await conectar();
    if (!eu) { await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()); eu = firebase.auth().currentUser; await abrirConta(); }
    desenharMenu();
  } catch (e) { erroOn(e); }
}
// perfil com os pontos (começa com 1000) e partidas ranqueadas que ficaram por acertar
async function abrirConta() {
  CONTA.ref = db.ref('quilateUsuarios/' + eu.uid);
  const p = (await CONTA.ref.once('value')).val();
  if (!p || p.pontos == null) {
    const nome = limparNome(localStorage.getItem('quilate.nome') || (eu.displayName || '').split(' ')[0]) || 'Jogador';
    await CONTA.ref.update({ nome, criado: Date.now(), pontos: 1000 });
  }
  CONTA.ref.on('value', s => { CONTA.perfil = s.val(); if ($('menuOn')) desenharConta(); });
  acertarPendentes();
}
const limparNome = n => String(n || '').replace(/[<>]/g, '').trim().slice(0, 14);
const meuNome = () => (CONTA.perfil && CONTA.perfil.nome) || 'Jogador';
const erroOn = e => { const p = $('oErro'), t = 'Erro: ' + (e && e.message || e); if (p) p.textContent = t; else abrir(`<p>${esc(t)}</p><div class="op"><button onclick="telaInicio()">Voltar</button></div>`); };
const LIGAS = [[1350, 'Diamante', '#bfefff'], [1200, 'Safira', '#6aa8ff'], [1050, 'Esmeralda', '#3fcf86'], [900, 'Rubi', '#ff6b6b'], [-1e9, 'Ônix', '#b3a5c2']];
const liga = pts => { const l = LIGAS.find(x => (pts || 1000) >= x[0]); return `<span class="liga" style="--cor:${l[2]}">${l[1]}</span>`; };

// ----- menu online: partida rápida, salas e ranking -----
function telaOnline(aba) {
  if (aba) MENU.aba = aba;
  abrir(`<div id="menuOn"><h3>Jogar online</h3><div id="conta" class="conta"></div>
  <div class="abas">${[['rap', 'Partida rápida'], ['salas', 'Salas'], ['rank', 'Ranking']].map(([k, t]) => `<button data-a="${k}" onclick="trocarAba('${k}')">${t}</button>`).join('')}</div>
  <div id="aba"></div><p id="oErro" class="erro"></p>
  <div class="op"><button onclick="sairMenu()">Voltar</button></div></div>`);
  desenharMenu();
  conectar().then(desenharMenu).catch(erroOn);
}
function sairMenu() { pararAba(); sairFila(); telaInicio(); }
function trocarAba(k) { pararAba(); MENU.aba = k; desenharMenu(); }
function pararAba() { if (MENU.ref) { MENU.ref.off(); MENU.ref = null; } }
function desenharConta() {
  const c = $('conta'); if (!c) return;
  if (!db) { c.innerHTML = '<small>Conectando…</small>'; return; }
  if (!eu) { c.innerHTML = '<button class="pri" onclick="entrarGoogle()">Entrar com Google</button><small>Precisa entrar para jogar online e aparecer no ranking.</small>'; return; }
  const p = CONTA.perfil || {}, sn = $('sNome');
  if (sn && sn.value === 'Sala de Jogador') sn.value = 'Sala de ' + meuNome();
  c.innerHTML = `<span class="av" style="background:#e8b93a">${esc(meuNome().charAt(0).toUpperCase())}</span><b>${esc(meuNome())}</b>${liga(p.pontos)}<span class="pts">${p.pontos || 1000}</span><button onclick="trocarNome()">Trocar nome</button>`;
}
function trocarNome() {
  const c = $('conta');
  c.innerHTML = `<input id="novoNome" maxlength="14" size="12" value="${esc(meuNome())}"><button class="pri" onclick="salvarNome()">Salvar</button><button onclick="desenharConta()">Cancelar</button>`;
  $('novoNome').focus();
}
function salvarNome() {
  const n = limparNome($('novoNome').value); if (!n) return;
  localStorage.setItem('quilate.nome', n); CONTA.ref.child('nome').set(n).catch(erroOn);
}
function desenharMenu() {
  if (!$('menuOn')) return;
  desenharConta();
  document.querySelectorAll('.abas button').forEach(b => b.classList.toggle('on', b.dataset.a === MENU.aba));
  const a = $('aba');
  if (MENU.aba === 'rap') {
    if (MENU.fila) return mostrarFila();
    a.innerHTML = `<p class="sub">Duelo 1 contra 1 que vale pontos no ranking.<br>Cada jogador tem 10 minutos de relógio para a partida toda.</p>
    <div class="op"><button class="pri" ${eu ? '' : 'disabled'} onclick="entrarFila()">Procurar adversário</button></div>`;
  } else if (MENU.aba === 'salas') {
    a.innerHTML = `<div id="lista" class="lista"><p class="vazia">Carregando…</p></div>
    <details class="criar"><summary>Criar sala</summary>
      <label>Nome da sala: <input id="sNome" maxlength="24" size="16" value="${esc('Sala de ' + meuNome())}"></label>
      <label>Senha (opcional): <input id="sSenha" maxlength="12" size="8"></label>
      <label><input type="checkbox" id="sPub" checked> Aparecer na lista</label>
      <div class="op"><button class="pri" ${eu ? '' : 'disabled'} onclick="criarSala()">Criar</button></div></details>
    <label>Tenho um código: <input id="oCod" size="6" maxlength="5" style="text-transform:uppercase"> <button ${eu ? '' : 'disabled'} onclick="entrarSala($('oCod').value)">Entrar</button></label>`;
    if (db && !MENU.ref) { MENU.ref = db.ref('quilateSalas').orderByChild('criada').limitToLast(30); MENU.ref.on('value', s => listarSalas(s.val() || {}), () => listarSalas(null)); }
  } else {
    a.innerHTML = '<div id="rank" class="lista"><p class="vazia">Carregando…</p></div>';
    if (db) abrirRanking();
  }
}
function listarSalas(salas) {
  const l = $('lista'); if (!l) return;
  if (!salas) { l.innerHTML = '<p class="vazia">Não deu para carregar as salas.</p>'; return; }
  const limite = agoraServ() - 3 * 3600000;
  const ids = Object.keys(salas).filter(id => salas[id].criada > limite).sort((a, b) => salas[b].criada - salas[a].criada);
  l.innerHTML = ids.length ? ids.map(id => { const s = salas[id]; return `<div class="sala"><b>${s.senha ? '🔒 ' : ''}${esc(s.nome)}<small>${s.dentro || 1}/${s.vagas || 4} jogadores</small></b><button ${eu && (s.dentro || 1) < (s.vagas || 4) ? '' : 'disabled'} onclick="entrarSala('${id}')">Entrar</button></div>`; }).join('')
    : '<p class="vazia">Nenhuma sala aberta agora. Crie uma!</p>';
}
async function abrirRanking() {
  const l = $('rank'); let d;
  try { d = (await db.ref('quilateUsuarios').orderByChild('pontos').limitToLast(100).once('value')).val() || {}; }
  catch (e) { if (l) l.innerHTML = '<p class="vazia">Não deu para carregar o ranking.</p>'; return; }
  if (!$('rank')) return;
  const ids = Object.keys(d).filter(id => d[id].ranqueadas > 0).sort((a, b) => d[b].pontos - d[a].pontos).slice(0, 50);
  $('rank').innerHTML = ids.length ? ids.map((id, i) => { const p = d[id]; return `<div class="rk ${eu && id === eu.uid ? 'eu' : ''}" title="${p.vitorias || 0} vitórias · ${p.derrotas || 0} derrotas · ${p.empates || 0} empates"><span>${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1 + 'º'}</span><b>${esc(p.nome || 'Jogador')} ${liga(p.pontos)}</b><span class="pts">${p.pontos}</span></div>`; }).join('')
    : '<p class="vazia">Ninguém jogou a partida rápida ainda. Seja o primeiro!</p>';
}

// ----- partida rápida: fila/UID = { nome, pontos, t, par }; par = sala que o outro criou ('eu' = estou montando uma) -----
async function entrarFila() {
  if (!eu) return;
  sairFila();
  const f = MENU.fila = { ref: db.ref('quilateFila/' + eu.uid), t0: Date.now(), relogio: 0, ocupado: false };
  mostrarFila();
  try {
    f.ref.onDisconnect().remove();
    await f.ref.set({ nome: meuNome(), pontos: (CONTA.perfil && CONTA.perfil.pontos) || 1000, t: TS() });
  } catch (e) { if (MENU.fila === f) { sairFila(); erroOn(e); } return; }
  if (MENU.fila !== f) return;
  f.ref.child('par').on('value', s => { const v = s.val(); if (MENU.fila !== f || !v || v === 'eu') return; sairFila(); Som.patrono(); entrarSala(v); });
  f.relogio = setInterval(() => {
    if (MENU.fila !== f) return;
    const seg = Math.floor((Date.now() - f.t0) / 1000), t = $('filaTempo');
    if (t) t.textContent = Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0');
    if (seg >= 30 && $('filaBot')) $('filaBot').hidden = false;
    if (seg % 2 === 0) procurarPar(f, seg);
  }, 1000);
}
function mostrarFila() {
  const a = $('aba'); if (!a || MENU.aba !== 'rap') return;
  a.innerHTML = `<p class="sub"><span class="girando">◆</span> Procurando adversário… <b id="filaTempo">0:00</b></p>
  <div class="op"><button onclick="sairFila();desenharMenu()">Cancelar</button><button id="filaBot" hidden onclick="sairFila();jogarBot()">Jogar contra um bot</button></div>`;
}
function sairFila() {
  const f = MENU.fila; if (!f) return; MENU.fila = null;
  clearInterval(f.relogio); f.ref.child('par').off(); f.ref.onDisconnect().cancel(); f.ref.remove().catch(() => { });
}
function jogarBot() { VIT = null; novoJogo([{ nome: meuNome(), bot: false }, { nome: 'Bot', bot: true }]); }
async function procurarPar(f, seg) {
  if (f.ocupado) return; f.ocupado = true;
  try {
    const todos = (await db.ref('quilateFila').once('value')).val() || {}, meu = todos[eu.uid];
    if (MENU.fila !== f || !meu || meu.par) return;
    const agora = agoraServ(), folga = 150 + 15 * seg;
    // só quem chegou depois escolhe (evita os dois se escolherem ao mesmo tempo)
    const cand = Object.keys(todos).filter(id => { const x = todos[id]; return id !== eu.uid && x && !x.par && agora - x.t < 120000 && Math.abs((x.pontos || 1000) - meu.pontos) <= folga && (x.t < meu.t || (x.t === meu.t && id < eu.uid)); })
      .sort((a, b) => Math.abs(todos[a].pontos - meu.pontos) - Math.abs(todos[b].pontos - meu.pontos));
    if (!cand.length) return;
    const tranca = await f.ref.child('par').transaction(v => (v ? undefined : 'eu'));
    if (MENU.fila !== f || !tranca.committed) return;
    const cod = novoCodigo();
    const r = await db.ref('quilateFila/' + cand[0] + '/par').transaction(v => (v ? undefined : cod));
    if (MENU.fila !== f) return;
    if (!r.committed) { f.ref.child('par').set(null).catch(() => { }); return; }
    sairFila(); Som.patrono();
    await criarSala({ cod, rapida: true });
  } catch (e) { /* tenta de novo no próximo giro */ }
  finally { f.ocupado = false; }
}
const novoCodigo = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join('');
const novoCanal = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');

// ----- salas -----
async function criarSala(o) {
  o = o || {};
  try {
    await conectar(); if (!eu) return;
    const cod = o.cod || novoCodigo(), nome = o.rapida ? 'Partida rápida' : (String(($('sNome') && $('sNome').value) || '').replace(/[<>]/g, '').trim() || 'Sala de ' + meuNome()).slice(0, 24);
    const senha = o.rapida ? '' : (($('sSenha') && $('sSenha').value) || '').trim().slice(0, 12), pub = !o.rapida && (!$('sPub') || $('sPub').checked);
    const sala = { host: eu.uid, nome, bots: 0, t: TS(), lugares: { [eu.uid]: { nome: meuNome(), t: Date.now() } } };
    if (senha) sala.senha = senha;
    if (o.rapida) Object.assign(sala, { rapida: true, canal: novoCanal() });
    await db.ref('quilate/' + cod).set(sala);
    if (pub) { const r = db.ref('quilateSalas/' + cod); r.onDisconnect().remove(); await r.set({ nome, criada: TS(), uid: eu.uid, senha: !!senha, vagas: 4, dentro: 1 }); }
    abrirSala(cod, pub);
  } catch (e) { erroOn(e); }
}
async function entrarSala(cod, senha) {
  try {
    cod = (cod || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!cod) return;
    await conectar();
    if (!eu) { telaOnline(); return; }
    const s = (await db.ref('quilate/' + cod).once('value')).val();
    if (!s || !s.host) throw new Error('essa sala não existe mais');
    const dentro = s.lugares && s.lugares[eu.uid], jaNoJogo = s.jogo && JSON.parse(s.jogo.inicio).jog.some(p => p.uid === eu.uid);
    if (s.jogo && !jaNoJogo) throw new Error('a partida dessa sala já começou');
    if (!dentro && !jaNoJogo) {
      if (s.senha && senha !== s.senha) return pedirSenha(cod, senha != null);
      if (Object.keys(s.lugares || {}).length + (s.bots || 0) >= (s.rapida ? 2 : 4)) throw new Error('sala cheia');
      await db.ref(`quilate/${cod}/lugares/${eu.uid}`).set({ nome: meuNome(), t: Date.now() });
    }
    abrirSala(cod);
  } catch (e) { erroOn(e); }
}
function pedirSenha(cod, errou) {
  abrir(`<h3>Sala com senha</h3>${errou ? '<p class="erro">Senha errada.</p>' : ''}<label>Senha: <input id="sDig" maxlength="12" size="10"></label>
  <div class="op"><button class="pri" onclick="entrarSala('${cod}',$('sDig').value)">Entrar</button><button onclick="telaOnline('salas')">Voltar</button></div><p id="oErro" class="erro"></p>`);
  $('sDig').focus();
}
function abrirSala(cod, publica) {
  pararAba(); sairFila();
  if (ON) desligarSala();
  ON = { cod, ref: db.ref('quilate/' + cod), host: false, sala: {}, sessao: 0, jogo: false, publica, ouvintes: [] };
  Chat.ligar(cod);
  fimMostrado = false; VIT = null;
  localStorage.setItem('quilate.sala', cod); history.replaceState(null, '', '?sala=' + cod);
  const ouvir = (k, fn) => { const r = ON.ref.child(k); r.on('value', fn); ON.ouvintes.push(r); };
  ON.ref.once('value').then(s => {
    const v = s.val() || {}; if (!ON || ON.cod !== cod) return;
    Object.assign(ON, { host: v.host === eu.uid, rapida: !!v.rapida, canal: v.canal, nome: v.nome || 'Sala ' + cod });
    ouvir('lugares', s => { ON.sala.lugares = s.val() || {}; mudouSala(); });
    ouvir('bots', s => { ON.sala.bots = s.val() || 0; mudouSala(); });
    ouvir('jogo', s => { const j = s.val(); if (j && j.inicio) carregarJogo(j); else if (ON.jogo) voltarLobby(); });
    ouvir('rx', s => { const r = s.val(); if (!r || !E || r.t === ON.rx) return; ON.rx = r.t; const i = E.jog.findIndex(p => p.uid === r.u); if (i >= 0 && agoraServ() - r.t < 8000) mostrarReacao(i, r.e); });
  }).catch(erroOn);
}
function mudouSala() {
  if (!ON || ON.jogo) return;
  const n = Object.keys(ON.sala.lugares || {}).length, tot = n + (ON.sala.bots || 0);
  if (ON.host && ON.publica) db.ref('quilateSalas/' + ON.cod + '/dentro').set(tot).catch(() => { });
  // partida rápida começa sozinha quando os dois estão na sala
  if (ON.rapida && ON.host && n === 2 && !ON.iniciando) { ON.iniciando = true; return iniciarOnline(); }
  desenharSala();
}
function desenharSala() {
  const s = ON.sala, lug = Object.entries(s.lugares || {}).sort((a, b) => a[1].t - b[1].t), bots = s.bots || 0;
  if (ON.rapida) { abrir(`<div id="lobby"><h3>Partida rápida</h3><p class="sub"><span class="girando">◆</span> Preparando a mesa…</p><div class="op"><button onclick="sairOnline()">Cancelar</button></div></div>`); return; }
  const link = location.origin + location.pathname + '?sala=' + ON.cod;
  abrir(`<div id="lobby"><h3>${esc(ON.nome)}</h3><p class="sub">Código <b>${ON.cod}</b> · mande o link:<br><input value="${esc(link)}" size="34" onclick="this.select()" readonly></p>
  ${lug.map(([u, l]) => `<div class="placar"><span>${esc(l.nome)}</span><small>${u === eu.uid ? 'você' : ''}</small></div>`).join('')}${'<div class="placar"><span>Bot</span></div>'.repeat(bots)}
  ${ON.host ? `<div class="op"><button ${lug.length + bots >= 4 ? 'disabled' : ''} onclick="ON.ref.child('bots').set(${bots + 1})">+ Bot</button><button ${bots ? '' : 'disabled'} onclick="ON.ref.child('bots').set(${bots - 1})">− Bot</button>
  <button class="pri" ${lug.length + bots >= 2 ? '' : 'disabled'} onclick="iniciarOnline()">Iniciar</button></div>` : '<p>Esperando quem criou a sala iniciar…</p>'}
  <div class="op"><button onclick="sairOnline()">Sair</button></div></div>`);
}
function iniciarOnline() {
  const s = ON.sala, lug = Object.entries(s.lugares || {}).sort((a, b) => a[1].t - b[1].t);
  let cfg = lug.map(([u, l]) => ({ nome: l.nome, bot: false, uid: u })).concat(Array.from({ length: s.bots || 0 }, (_, i) => ({ nome: 'Bot ' + (i + 1), bot: true })));
  if (ON.rapida) cfg = embaralhar(cfg);
  const e = criarEstado(cfg);
  if (ON.rapida) Object.assign(e, { rapida: true, canal: ON.canal, rel: cfg.map(() => TEMPO_RAPIDA) });
  const up = { jogo: { inicio: JSON.stringify(e), t0: TS() } };
  if (!ON.rapida) up.acoes = null;
  ON.ref.update(up).catch(erroOn);
  if (ON.publica) { db.ref('quilateSalas/' + ON.cod).remove().catch(() => { }); ON.publica = false; }
}
// casual: depois do fim, quem criou a sala chama todos de volta para a sala
function novaRodadaSala() { if (ON && ON.host) ON.ref.update({ jogo: null, acoes: null }).catch(erroOn); }
function voltarLobby() {
  ON.jogo = false; ON.sessao++; if (ON.acoes) { ON.acoes.off(); ON.acoes = null; }
  E = null; fimMostrado = false; desenhar(); desenharSala();
}
// monta a partida: estado inicial + todas as jogadas, em silêncio; depois segue ao vivo
async function carregarJogo(j) {
  const sessao = ++ON.sessao; ON.j = j;
  if (ON.acoes) { ON.acoes.off(); ON.acoes = null; }
  let lista;
  try { lista = (await ON.ref.child('acoes').once('value')).val() || {}; } catch (e) { return erroOn(e); }
  if (!ON || sessao !== ON.sessao) return;
  const novo = !E || E.id !== JSON.parse(j.inicio).id;
  E = refazer(j, lista); sel = []; ON.jogo = true; ON.esperando = false; bloqueio = false;
  if ($('lobby') || novo) fechar();
  if (!E.jog.some(p => p.uid === eu.uid)) { sairOnline(); return; }
  if (novo) fimMostrado = false;
  desenhar();
  if (E.rapida) registrarDuelo();
  if (E.fim) { if (!fimMostrado) mostrarFim(); fimOnline(); }
  else { abrirPatronos(); proximo(); }
  const ref = ON.acoes = ON.ref.child('acoes');
  ref.on('child_added', s => {
    if (!ON || sessao !== ON.sessao) return;
    const k = +s.key; if (k < E.n) return;
    if (k > E.n) return ressincronizar();
    ON.esperando = false; aplicarRegistro(s.val()); abrirPatronos();
  });
  // jogada recusada pelo banco (outra chegou antes) ou hora do servidor corrigida: refaz tudo
  const conserta = s => { if (ON && sessao === ON.sessao && +s.key < E.n) ressincronizar(); };
  ref.on('child_changed', conserta); ref.on('child_removed', conserta);
}
function ressincronizar() { if (ON && ON.j) carregarJogo(ON.j); }
function refazer(j, lista) {
  const sv = silencio, salvo = E; silencio = true;
  E = JSON.parse(j.inicio); E.n = 0; E.tvez = j.t0;
  for (let i = 0; lista[i]; i++) aplicarRegistro(lista[i]);
  const r = E; E = salvo; silencio = sv; return r;
}
// aplica uma jogada vinda do banco; quem não pode jogar agora é ignorado (todos ignoram igual)
function aplicarRegistro(r) {
  E.n++;
  if (!r || E.fim) return;
  const a = String(r.a || ''), antes = E.vez, quem = E.jog.findIndex(p => p.uid === r.u);
  if (E.rapida && r.t - E.tvez > E.rel[E.vez]) { E.perdeuTempo = E.vez; terminar(); return; }
  if (a === 's') { if (quem >= 0 && !E.jog[quem].bot) desistir(quem); }
  else if (a !== 't') { const p = J(); if (p.bot ? r.u === botDono() : r.u === p.uid) aplicar(a); }
  if (E.rapida && E.vez !== antes) { E.rel[antes] -= r.t - E.tvez; E.tvez = r.t; }
}
// saiu no meio: na partida rápida perde; na sala, um bot assume o lugar
function desistir(i) {
  if (E.rapida) { E.desistiu = i; terminar(); return; }
  const p = E.jog[i]; p.bot = true; anunciar(`${p.nome} saiu; um bot joga no lugar.`);
  if (E.vez === i) { if (E.fase === 'descartar') botDescartar(); else if (E.fase === 'patrono') verPatronos(); else proximo(); }
}
function mandarAcao(a) {
  if (!ON || !E || ON.esperando && a !== 's' && a !== 't') return;
  if (a !== 't') ON.esperando = true;
  ON.ref.child('acoes/' + E.n).set({ u: eu.uid, a, t: TS() }).catch(() => { ON.esperando = false; avisar('A jogada não entrou. Atualizando a mesa…'); ressincronizar(); });
  if (!silencio) desenhar();
}
function desligarSala() {
  ON.ouvintes.forEach(r => r.off()); if (ON.acoes) ON.acoes.off(); ON.sessao++; Chat.desligar();
}
function sairOnline() {
  if (ON) {
    if (ON.jogo && E && !E.fim && E.jog.some(p => p.uid === eu.uid && !p.bot)) mandarAcao('s');
    else if (!ON.jogo) {
      if (ON.host) { ON.ref.remove().catch(() => { }); db.ref('quilateSalas/' + ON.cod).remove().catch(() => { }); }
      else ON.ref.child('lugares/' + eu.uid).remove().catch(() => { });
    }
    desligarSala();
  }
  ON = null; localStorage.removeItem('quilate.sala'); history.replaceState(null, '', location.pathname); telaInicio();
}
function sairPerguntando() {
  if (!ON) return telaInicio();
  if (!ON.jogo || !E || E.fim) return sairOnline();
  abrir(`<h3>Sair da partida?</h3><p class="sub">${E.rapida ? 'Na partida rápida, sair conta como derrota.' : 'Um bot passa a jogar no seu lugar.'}</p>
  <div class="op"><button class="pri" onclick="sairOnline()">Sair</button><button onclick="fechar()">Continuar jogando</button></div>`);
}
function minhaVez() { return !ON || !E || J().uid === eu.uid; }

// ----- relógio da partida rápida (hora do servidor de cada jogada) -----
const restante = i => E.rel[i] - (i === E.vez && !E.fim ? agoraServ() - E.tvez : 0);
const relogio = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
setInterval(() => {
  if (!ON || !ON.jogo || !E || !E.rapida) return;
  E.jog.forEach((p, i) => { const el = $('rel' + i); if (el) { const r = restante(i); el.textContent = relogio(r); el.classList.toggle('pouco', r < 60000 && i === E.vez); } });
  // o tempo do outro acabou: avisa o banco (todos conferem com a hora do servidor)
  if (!E.fim && J().uid !== eu.uid && restante(E.vez) < -1500 && Date.now() - (ON.reclamou || 0) > 5000) { ON.reclamou = Date.now(); mandarAcao('t'); }
}, 500);

// ----- pontos da partida rápida: os dois gravam o mesmo resultado; só então os pontos mudam -----
const ganho = (meu, dele) => Math.max(1, Math.min(31, 16 + Math.floor((dele - meu + 10000) / 25) - 400));
const lerPend = () => { try { return JSON.parse(localStorage.getItem('quilate.pend')) || {}; } catch (e) { return {}; } };
const guardarPend = p => localStorage.setItem('quilate.pend', JSON.stringify(p));
async function registrarDuelo() {
  const C = E.canal, riv = E.jog.find(p => p.uid !== eu.uid); if (!C || !riv) return;
  const pd = lerPend(); pd[C] = ON.cod; guardarPend(pd);
  try {
    const ref = db.ref(`quilateDuelos/${C}/${eu.uid}`);
    if ((await ref.once('value')).exists()) return;
    const pts = (await CONTA.ref.child('pontos').once('value')).val();
    await ref.set({ r: riv.uid, p: pts, t: TS() });
  } catch (e) { /* tenta de novo ao abrir o jogo */ }
}
const resultado = e => { const v = vencedores(e); return { f: v.length === 1 ? e.jog[v[0]].uid : 'E', h: e.jog.map(p => p.pts).join('x') + (e.desistiu != null ? 'd' : e.perdeuTempo != null ? 't' : '') }; };
const acertando = new Set();
function fimOnline() { if (E.rapida && E.canal && !acertando.has(E.canal)) { acertando.add(E.canal); acertarDuelo(E.canal, resultado(E)); } }
function falarPontos(t) { const p = $('fimPts'); if (p) p.textContent = t; }
async function acertarDuelo(C, res) {
  try {
    const base = db.ref('quilateDuelos/' + C), d = (await base.once('value')).val() || {}, meu = d[eu.uid];
    if (!meu || meu.pago) return tirarPend(C);
    const dele = d[meu.r] || {};
    if (!meu.f) {
      if (!res || dele.p == null) return;
      const novo = { f: res.f, h: res.h, g: ganho(meu.p, dele.p) };
      await base.child(eu.uid).update(novo); Object.assign(meu, novo);
    }
    if (!dele.f) {
      const falta = meu.t + PRAZO_ABANDONO - agoraServ();
      if (meu.f === eu.uid && falta <= 0) return pagarDuelo(C, meu.g, 'V');
      falarPontos('Esperando o adversário confirmar o resultado para mudar os pontos…');
      const r = base.child(meu.r + '/f'), fn = s => { if (s.exists()) { r.off('value', fn); acertarDuelo(C); } };
      r.on('value', fn);
      return;
    }
    if (meu.f !== dele.f || meu.h !== dele.h) { tirarPend(C); return falarPontos('Os dois aparelhos não gravaram o mesmo resultado: a partida não valeu pontos.'); }
    if (meu.f === 'E') return pagarDuelo(C, 0, 'E');
    return pagarDuelo(C, meu.f === eu.uid ? meu.g : -dele.g, meu.f === eu.uid ? 'V' : 'D');
  } catch (e) { falarPontos('Não deu para gravar o resultado agora; o jogo tenta de novo quando você voltar.'); }
}
async function pagarDuelo(C, delta, res) {
  const p = (await CONTA.ref.once('value')).val() || {}, u = 'quilateUsuarios/' + eu.uid + '/';
  if (p.aberta !== C) await CONTA.ref.child('aberta').set(C);
  const campo = { V: 'vitorias', D: 'derrotas', E: 'empates' }[res];
  const up = { [`quilateDuelos/${C}/${eu.uid}/pago`]: true, [u + 'ranqueadas']: (p.ranqueadas || 0) + 1, [u + campo]: (p[campo] || 0) + 1 };
  if (delta) up[u + 'pontos'] = p.pontos + delta;
  await db.ref().update(up);
  CONTA.ref.child('aberta').remove().catch(() => { });
  tirarPend(C);
  falarPontos(delta ? `Pontos no ranking: ${p.pontos + delta} (${delta > 0 ? '+' : '−'}${Math.abs(delta)})` : 'Empate: seus pontos continuam os mesmos.');
}
function tirarPend(C) { const pd = lerPend(); delete pd[C]; guardarPend(pd); }
// partidas rápidas que ficaram sem acertar (fechou a aba, caiu a internet…)
async function acertarPendentes() {
  const pd = lerPend();
  for (const C of Object.keys(pd)) {
    if (ON && ON.canal === C) continue;
    try {
      const s = (await db.ref('quilate/' + pd[C]).once('value')).val();
      if (!s || !s.jogo) { await acertarDuelo(C); continue; }
      const e = refazer(s.jogo, s.acoes || {});
      // o tempo do outro acabou enquanto eu estava fora: registro e acerto
      if (!e.fim && e.rapida && e.jog[e.vez].uid !== eu.uid && agoraServ() - e.tvez > e.rel[e.vez] + 1500) {
        await db.ref(`quilate/${pd[C]}/acoes/${e.n}`).set({ u: eu.uid, a: 't', t: TS() }); continue;
      }
      if (e.fim) await acertarDuelo(C, resultado(e));
    } catch (err) { /* fica para a próxima */ }
  }
}

// ----- começo -----
if (temMesa) {
  if (Mesa.iniciar()) {
    Object.assign(Mesa.ao, {
      carta: menuCarta, monte: menuMonte, ficha: clicarFicha, devolver: c => acao('d' + c), aviso: avisar, olhar: mostrarZoom,
      comprar(nv, j) { const p = J(), c = E.mercado[nv][j]; if (!c) return 'Essa carta já saiu.'; if (!podeComprar(p, c)) return textoFaltas(p, c); acao('cm' + nv + j); return ''; },
      reservar(nv, j) { if (J().reservas.length >= 3) return avisar('Você já tem 3 cartas reservadas.'); acao('r' + nv + j); },
      reservarMonte(nv) { if (J().reservas.length >= 3) return avisar('Você já tem 3 cartas reservadas.'); acao('r' + nv + 'd'); }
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
if (temMesa && localStorage.getItem('quilate.feltro')) Mesa.trocarFeltro(localStorage.getItem('quilate.feltro'));
$('reacoes').innerHTML = REACOES.map(e => `<button onclick="reagir('${e}')">${e}</button>`).join('');
if (typeof Som !== 'undefined' && $('bSom')) { $('bSom').textContent = Som.mudo ? 'Efeitos: não' : 'Efeitos: sim'; $('bMus').textContent = Som.semMusica ? 'Música: não' : 'Música: sim'; }
const p0 = new URLSearchParams(location.search).get('sala') || localStorage.getItem('quilate.sala');
if (p0 && /^[A-Z0-9]{1,8}$/.test(p0)) { telaInicio(); abrir(`<h3>Voltar para a sala ${p0}?</h3><div class="op"><button class="pri" onclick="entrarSala('${p0}')">Entrar</button><button onclick="sairOnline()">Não</button></div><p id="oErro" class="erro"></p>`); }
else telaInicio();
// partida rápida que ficou sem acertar os pontos: conecta sozinho para resolver
if (Object.keys(lerPend()).length) conectar().catch(() => { });
