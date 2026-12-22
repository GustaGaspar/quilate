// Simula partidas só de bots para conferir as regras. Rodar: node testes/simular.js
const fs = require('fs'), path = require('path');
const js = fs.readFileSync(path.join(__dirname, '..', 'jogo.js'), 'utf8');
const el = () => ({ innerHTML: '', textContent: '', value: '', classList: { add() { }, remove() { }, toggle() { } }, addEventListener() { }, getBoundingClientRect() { return {}; } }), els = {};
global.document = { getElementById: id => els[id] || (els[id] = el()) };
global.location = { search: '', origin: '', pathname: '' };
global.localStorage = { getItem() { return null; }, setItem() { }, removeItem() { } };
global.history = { replaceState() { } };
global.Arte = new Proxy({}, { get: () => () => '' }); global.Som = new Proxy({}, { get: () => () => { } });
const fila = []; global.setTimeout = f => fila.push(f);
let falhou = false;
for (const N of [2, 3, 4]) {
  const res = [];
  eval(js + `;for(let g=0;g<150;g++){novoJogo(Array.from({length:${N}},(_,i)=>({nome:'B'+i,bot:true})));let k=0;while(fila.length&&k<6000){fila.shift()();k++}
  const qt={2:4,3:5,4:7}[${N}],tot=['w','u','g','r','k','o'].map(c=>E.banco[c]+E.jog.reduce((a,p)=>a+p.fichas[c],0));
  res.push({fim:E.fim,k,limite:E.jog.every(p=>totalFichas(p)<=10),soma:tot.join()===[qt,qt,qt,qt,qt,5].join(),reservas:E.jog.every(p=>p.reservas.length<=3)})}`);
  const ok = res.every(r => r.fim && r.limite && r.soma && r.reservas); if (!ok) falhou = true;
  console.log(`${N} jogadores: ${ok ? 'OK' : 'FALHOU'} (150 partidas, média de ${(res.reduce((a, r) => a + r.k, 0) / 150 / N).toFixed(1)} rodadas)`);
}
process.exit(falhou ? 1 : 0);
