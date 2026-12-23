// Simula partidas só de bots para conferir as regras. Rodar: node testes/simular.js
// Também confere que refazer as jogadas gravadas (como no online) chega exatamente no mesmo estado.
const fs = require('fs'), path = require('path');
const js = fs.readFileSync(path.join(__dirname, '..', 'jogo.js'), 'utf8');
const el = () => ({ innerHTML: '', textContent: '', value: '', style: {}, classList: { add() { }, remove() { }, toggle() { } }, addEventListener() { }, remove() { }, querySelector() { return el(); }, getBoundingClientRect() { return {}; } }), els = {};
global.document = { getElementById: id => els[id] || (els[id] = el()), querySelectorAll: () => [], createElement: () => el(), body: { appendChild() { } } };
global.location = { search: '', origin: '', pathname: '' };
global.localStorage = { getItem() { return null; }, setItem() { }, removeItem() { } };
global.history = { replaceState() { } };
global.addEventListener = () => { }; global.matchMedia = () => ({ matches: false }); global.innerWidth = 1000; global.innerHeight = 800;
global.setInterval = () => 0;
global.Arte = new Proxy({}, { get: () => () => '' }); global.Som = new Proxy({}, { get: () => () => { } });
const fila = []; global.setTimeout = f => fila.push(f);
let falhou = false;
for (const N of [2, 3, 4]) {
  const res = [];
  eval(js + `;const _ap = aplicar; let log = []; aplicar = a => { log.push(a); _ap(a); };
  for(let g=0;g<150;g++){novoJogo(Array.from({length:${N}},(_,i)=>({nome:'B'+i,bot:true})));log=[];const ini=JSON.stringify({...E,n:0});let k=0;while(fila.length&&k<6000){fila.shift()();k++}
  const qt={2:4,3:5,4:7}[${N}],tot=['w','u','g','r','k','o'].map(c=>E.banco[c]+E.jog.reduce((a,p)=>a+p.fichas[c],0));
  const fim=JSON.stringify(E), L=log.slice(), r=refazer({inicio:ini,t0:0},L.map(a=>({u:null,a,t:0})));
  res.push({fim:E.fim,k,limite:E.jog.every(p=>totalFichas(p)<=10),soma:tot.join()===[qt,qt,qt,qt,qt,5].join(),reservas:E.jog.every(p=>p.reservas.length<=3),
    igual:JSON.stringify({...r,n:E.n,tvez:E.tvez})===fim && r.n===L.length})}`);
  const ok = res.every(r => r.fim && r.limite && r.soma && r.reservas && r.igual); if (!ok) { falhou = true; console.log(res.filter(r => !(r.fim && r.limite && r.soma && r.reservas && r.igual)).slice(0, 3)); }
  console.log(`${N} jogadores: ${ok ? 'OK' : 'FALHOU'} (150 partidas, média de ${(res.reduce((a, r) => a + r.k, 0) / 150 / N).toFixed(1)} passos)`);
}
process.exit(falhou ? 1 : 0);
