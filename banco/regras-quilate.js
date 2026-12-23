// Gera as regras do Realtime Database do Quilate (projeto hexastra-9b819, que é compartilhado com o Hexastra).
// Rodar: node banco/regras-quilate.js  -> escreve banco/regras-linha.txt
// No console do Firebase (Realtime Database > Regras), a linha entra dentro de "rules" no lugar da chave "quilate" antiga.

// conta banida não escreve nada
const NB = "!root.child('banidos').child('contas').child(auth.uid).exists()";
const logado = 'auth != null && ' + NB;
const dono = "auth != null && auth.uid === $uid && " + NB;
const str = n => ({ '.validate': 'newData.isString() && newData.val().length <= ' + n });
const num = { '.validate': 'newData.isNumber()' };

// sala de jogo: quem criou monta a partida; cada jogada é gravada uma vez só, com a conta e a hora do servidor
const SALA = "root.child('quilate').child($sala)";
const HOST = `${SALA}.child('host').val() === auth.uid`;
const RAP = `${SALA}.child('rapida').val() === true`;
const quilate = { '$sala': {
  '.read': 'auth != null',
  '.write': `${logado} && (!data.exists() || (!newData.exists() && data.child('host').val() === auth.uid))`,
  '.validate': '$sala.matches(/^[A-Z0-9]{5}$/)',
  host: { '.validate': 'newData.isString()' },
  rapida: { '.validate': 'newData.isBoolean()' },
  canal: { '.validate': 'newData.isString() && newData.val().matches(/^[a-f0-9]{32}$/)' },
  jogo: { '.write': `${logado} && ${HOST} && (!data.exists() || !(${RAP}))` },
  acoes: { '.write': `${logado} && !newData.exists() && ${HOST} && !(${RAP})`,
    '$n': { '.write': `${logado} && !data.exists()`, '.validate': "$n.matches(/^[0-9]{1,4}$/) && newData.hasChildren(['u', 'a', 't'])",
      u: { '.validate': 'newData.val() === auth.uid' }, a: str(8), t: { '.validate': 'newData.val() === now' }, '$o': { '.validate': false } } },
  '$campo': { '.write': logado } } };

// lista pública de salas
const salas = { '.read': true, '.indexOn': ['criada'], '$cod': {
  '.write': `${logado} && (!data.exists() || data.child('uid').val() === auth.uid)`,
  '.validate': "$cod.matches(/^[A-Z0-9]{5}$/) && newData.hasChildren(['nome', 'criada', 'uid'])",
  nome: str(24), criada: { '.validate': 'newData.isNumber() && newData.val() <= now' }, uid: { '.validate': 'newData.val() === auth.uid' },
  senha: { '.validate': 'newData.isBoolean()' }, vagas: num, dentro: num, '$o': { '.validate': false } } };

// fila da partida rápida: o outro só pode marcar "par" se ainda estiver vazio
const fila = { '.read': 'auth != null', '$uid': {
  '.write': dono, '.validate': "newData.hasChildren(['nome', 'pontos', 't'])",
  nome: str(16), pontos: num, t: { '.validate': 'newData.isNumber() && newData.val() <= now' },
  par: { '.write': `${logado} && (!data.exists() || auth.uid === $uid)`, '.validate': 'newData.isString() && newData.val().matches(/^([A-Z0-9]{5}|eu)$/)' },
  '$o': { '.validate': false } } };

// pontos: só mudam com os dois registros do duelo batendo (mesmo esquema do Hexastra)
const nr = { '.write': dono, '.validate': 'newData.isNumber()' };
const C = "data.parent().child('aberta').val()";
const M = `root.child('quilateDuelos').child(${C}).child($uid)`;
const V = `root.child('quilateDuelos').child(${C}).child(${M}.child('r').val())`;
const NR = `newData.parent().parent().parent().child('quilateDuelos').child(${C}).child($uid)`;
const acordo = `${V}.child('f').exists() && ${M}.child('f').val() === ${V}.child('f').val() && ${M}.child('h').val() === ${V}.child('h').val() && ((${M}.child('f').val() === $uid && newData.val() === data.val() + ${M}.child('g').val()) || (${M}.child('f').val() === ${M}.child('r').val() && newData.val() === data.val() - ${V}.child('g').val()))`;
const abandono = `!${V}.child('f').exists() && ${M}.child('f').val() === $uid && now - ${M}.child('t').val() > 1800000 && newData.val() === data.val() + ${M}.child('g').val()`;
const pontos = `${dono} && ((!data.exists() && newData.val() === 1000) || (data.exists() && ${M}.child('pago').val() !== true && ${NR}.child('pago').val() === true && ${V}.child('r').val() === $uid && ${M}.child('f').exists() && ((${acordo}) || (${abandono}))))`;
const usuarios = { '.read': true, '.indexOn': ['pontos'], '$uid': {
  nome: { '.write': dono, '.validate': 'newData.isString() && newData.val().length >= 1 && newData.val().length <= 16' },
  criado: { '.write': dono + ' && !data.exists()', '.validate': 'newData.isNumber()' },
  vitorias: nr, derrotas: nr, empates: nr, ranqueadas: nr,
  aberta: { '.write': dono, '.validate': 'newData.isString() && newData.val().length === 32' },
  pontos: { '.write': pontos, '.validate': 'newData.isNumber()' } } };
const W1 = dono + ' && !data.exists() && data.parent().exists()';
const MP = "newData.parent().child('p').val()";
const RP = "root.child('quilateDuelos').child($canal).child(newData.parent().child('r').val()).child('p').val()";
const S = `(${RP} - ${MP} + 10000)`;
const Q = `((${S} - ${S} % 25) / 25 - 384)`;
const g = `newData.isNumber() && ((${Q} <= 1 && newData.val() === 1) || (${Q} >= 31 && newData.val() === 31) || (newData.val() > 1 && newData.val() < 31 && newData.val() === ${Q}))`;
const duelos = { '$canal': { '.read': 'auth != null', '.validate': '$canal.matches(/^[a-f0-9]{32}$/)', '$uid': {
  '.write': dono + ' && !data.exists()',
  '.validate': "newData.hasChildren(['r', 'p', 't'])",
  r: { '.validate': 'newData.isString() && newData.val() !== $uid && newData.val().length <= 60' },
  p: { '.validate': "newData.isNumber() && (data.exists() || newData.val() === root.child('quilateUsuarios').child($uid).child('pontos').val())" },
  t: { '.validate': 'data.exists() || newData.val() === now' },
  f: { '.write': W1, '.validate': "newData.isString() && (newData.val() === $uid || newData.val() === 'E' || newData.val() === newData.parent().child('r').val())" },
  h: { '.write': W1, '.validate': 'newData.isString() && newData.val().length >= 1 && newData.val().length <= 40' },
  g: { '.write': W1, '.validate': g },
  pago: { '.write': W1, '.validate': 'newData.val() === true' },
  '$o': { '.validate': false } } } };

// desafio diário: cada um grava só o próprio resultado, e só se melhorar
const diario = { '.read': true, '$dia': { '.validate': '$dia.matches(/^[0-9]{8}$/)', '.indexOn': ['r'], '$uid': {
  '.write': dono + " && (!data.exists() || newData.child('r').val() < data.child('r').val())",
  '.validate': "newData.hasChildren(['nome', 'r', 't'])",
  nome: str(16), r: { '.validate': 'newData.isNumber() && newData.val() >= 1 && newData.val() <= 99' }, t: { '.validate': 'newData.val() === now' },
  '$o': { '.validate': false } } } };

const linha = '"quilate": ' + JSON.stringify(quilate) + ', "quilateSalas": ' + JSON.stringify(salas) + ', "quilateFila": ' + JSON.stringify(fila) +
  ', "quilateUsuarios": ' + JSON.stringify(usuarios) + ', "quilateDuelos": ' + JSON.stringify(duelos) + ', "quilateDiario": ' + JSON.stringify(diario);
require('fs').writeFileSync(__dirname + '/regras-linha.txt', linha);
console.log('ok', linha.length);
