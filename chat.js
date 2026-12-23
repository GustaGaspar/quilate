// Chat da sala online: quilate/COD/chat (push {uid, nome, txt, t})
const Chat = (() => {
  const RAPIDAS = ['😂', '😱', '👍', '😡', '🎉', '💎', 'Boa!', 'Essa era minha!', 'Pensa logo!', 'Quase!', 'GG'];
  const FEIAS = ['porra', 'caralho', 'merda', 'puta', 'puto', 'fdp', 'foda', 'fode', 'foder', 'fudido', 'cu', 'buceta', 'viado', 'arrombado', 'arrombada', 'vsf', 'pqp', 'cacete', 'bosta', 'desgraçado', 'desgraçada', 'otario', 'otário', 'corno', 'piranha', 'vagabundo', 'vagabunda', 'babaca', 'retardado', 'fuck', 'shit'];
  const reFeia = new RegExp('(^|[^\\p{L}])(' + FEIAS.join('|') + ')(?=$|[^\\p{L}])', 'giu');
  const filtrar = t => t.replace(reFeia, (m, a, w) => a + w[0] + '*'.repeat(w.length - 1));
  let ref = null, aberto = false, naoLidas = 0, ultimoEnvio = 0, el = null, tToast = 0, inicio = 0;
  function montar() {
    if (el) return;
    const st = document.createElement('style');
    st.textContent = `#qChat{position:fixed;right:10px;top:56px;z-index:20;display:flex;flex-direction:column;align-items:flex-end;gap:6px;opacity:0;pointer-events:none;transition:opacity .3s;font-size:14px}
#qChat.on{opacity:1}#qChat.on>#qChatBt{pointer-events:auto}
#qChatBt{position:relative;width:42px;height:42px;border-radius:50%;padding:0;font-size:20px;background:rgba(27,18,41,.94);box-shadow:0 4px 14px rgba(0,0,0,.5)}
#qChatBt i{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;border-radius:9px;background:#c0392b;color:#fff;font:700 11px/18px sans-serif;font-style:normal;opacity:0;transition:opacity .3s}
#qChatBt i.on{opacity:1}
#qChatP{width:min(320px,calc(100vw - 20px));height:min(380px,55vh);display:flex;flex-direction:column;background:rgba(22,15,34,.96);border:1px solid #5a4378;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.7);opacity:0;transform:translateY(-6px);pointer-events:none;transition:opacity .25s,transform .25s}
#qChat.aberto #qChatP{opacity:1;transform:none;pointer-events:auto}
#qChatL{flex:1;overflow-y:auto;padding:8px 10px;display:flex;flex-direction:column;gap:4px;text-align:left}
#qChatL div{animation:qcFade .3s;word-wrap:break-word}#qChatL b{color:#f0c75a}#qChatL .eu b{color:#8fd18f}#qChatL .big{font-size:22px}
#qChatR{display:flex;flex-wrap:wrap;gap:4px;padding:6px 8px;border-top:1px solid rgba(255,255,255,.08)}
#qChatR button{padding:3px 8px;font-size:13px;border-radius:14px}
#qChatF{display:flex;gap:6px;padding:6px 8px 8px}#qChatF input{flex:1;min-width:0}#qChatF button{padding:5px 12px}
#qChatT{max-width:min(260px,70vw);background:rgba(22,15,34,.94);border:1px solid #5a4378;border-radius:10px;padding:6px 10px;opacity:0;transition:opacity .4s;pointer-events:none;text-align:left}
#qChatT.on{opacity:1}#qChatT b{color:#f0c75a}
@keyframes qcFade{from{opacity:0}to{opacity:1}}`;
    document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'qChat';
    el.innerHTML = `<button id="qChatBt" title="Chat" onclick="Chat.alternar()">💬<i id="qChatN"></i></button><div id="qChatT"></div>
    <div id="qChatP"><div id="qChatL"></div><div id="qChatR">${RAPIDAS.map(t => `<button>${t}</button>`).join('')}</div>
    <form id="qChatF"><input id="qChatI" maxlength="120" placeholder="Mensagem…" autocomplete="off"><button class="pri">➤</button></form></div>`;
    document.body.appendChild(el);
    el.querySelectorAll('#qChatR button').forEach(b => b.onclick = () => mandar(b.textContent));
    el.querySelector('#qChatF').onsubmit = ev => { ev.preventDefault(); const i = $('qChatI'); if (mandar(i.value)) i.value = ''; };
    // teclas digitadas no chat não vão para o jogo
    el.addEventListener('keydown', ev => ev.stopPropagation());
  }
  function mandar(txt) {
    txt = String(txt || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!txt || !ref || !eu) return false;
    if (Date.now() - ultimoEnvio < 1200) return false;
    ultimoEnvio = Date.now();
    ref.push({ uid: eu.uid, nome: meuNome(), txt: filtrar(txt), t: TS() }).catch(() => { });
    return true;
  }
  function chegou(sn) {
    const m = sn.val(); if (!m || !m.txt) return;
    const minha = eu && m.uid === eu.uid, txt = filtrar(String(m.txt).slice(0, 120)), so = /^\p{Extended_Pictographic}+$/u.test(txt);
    const l = $('qChatL'), d = document.createElement('div');
    d.className = minha ? 'eu' : ''; d.innerHTML = `<b>${esc(m.nome || '?')}:</b> <span class="${so ? 'big' : ''}">${esc(txt)}</span>`;
    l.appendChild(d); while (l.children.length > 60) l.firstChild.remove(); l.scrollTop = l.scrollHeight;
    if (minha || (m.t && m.t < inicio)) return;
    Som.msg();
    if (!aberto) {
      naoLidas++; const n = $('qChatN'); n.textContent = naoLidas; n.classList.add('on');
      const t = $('qChatT'); t.innerHTML = `<b>${esc(m.nome || '?')}:</b> ${esc(txt)}`; t.classList.add('on');
      clearTimeout(tToast); tToast = setTimeout(() => t.classList.remove('on'), 4000);
    }
  }
  return {
    ligar(cod) {
      montar(); this.desligar();
      inicio = agoraServ() - 2000;
      ref = db.ref('quilate/' + cod + '/chat');
      ref.limitToLast(40).on('child_added', chegou, () => { });
      el.classList.add('on');
    },
    desligar() {
      if (ref) ref.off(); ref = null; naoLidas = 0;
      if (!el) return;
      el.classList.remove('on', 'aberto'); aberto = false; $('qChatL').innerHTML = ''; $('qChatN').classList.remove('on'); $('qChatT').classList.remove('on');
    },
    alternar() {
      if (!el || !ref) return;
      aberto = !aberto; el.classList.toggle('aberto', aberto);
      if (aberto) { naoLidas = 0; $('qChatN').classList.remove('on'); $('qChatT').classList.remove('on'); const l = $('qChatL'); l.scrollTop = l.scrollHeight; setTimeout(() => $('qChatI').focus(), 50); }
    }
  };
})();
