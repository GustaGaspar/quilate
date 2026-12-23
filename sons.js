// Sons gerados por código (nada baixado)
const Som = (() => {
  let ctx = null, liberado = false, mudo = false, amb = null, semMusica = false;
  const volMus = .5;
  try { mudo = localStorage.getItem('quilate.mudo') === '1'; semMusica = localStorage.getItem('quilate.musica') === '0'; } catch (e) { /* sem armazenamento */ }
  // o navegador só deixa tocar depois de um toque do jogador
  addEventListener('pointerdown', () => { liberado = true; if (!semMusica) ambiente(); }, { once: true });
  function audio(efeito = true) {
    if ((efeito && mudo) || !liberado) return null;
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { return null; }
    return ctx;
  }
  function ruido(dur, freq, q, vol, atraso = 0) {
    const a = audio(); if (!a) return;
    const n = a.sampleRate * dur | 0, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(a.destination); s.start(a.currentTime + atraso);
  }
  function nota(freq, dur, vol, atraso = 0) {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + atraso;
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .05);
  }
  // música de fundo: acordes suaves de piano gerados por código, em canal separado dos efeitos
  const ACORDES = [[220, 277, 330, 415], [196, 247, 294, 370], [175, 220, 262, 330], [165, 208, 247, 311]];
  function tecla(a, saida, f, t, dur, vol) {
    const o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain();
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); o2.connect(g); g.connect(saida); o.start(t); o2.start(t); o.stop(t + dur + .1); o2.stop(t + dur + .1);
  }
  function ambiente() {
    const a = audio(false); if (!a || amb) return;
    const g = a.createGain(), f = a.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 2200; g.gain.value = 0; g.gain.linearRampToValueAtTime(volMus, a.currentTime + 3);
    g.connect(f); f.connect(a.destination);
    let k = 0, prox = a.currentTime + .3;
    // agenda um compasso por vez (arpejo lento + baixo)
    const passo = () => {
      while (prox < a.currentTime + 1.2) {
        const ac = ACORDES[k++ % ACORDES.length];
        tecla(a, g, ac[0] / 2, prox, 4, .12);
        [0, 1, 2, 3, 2, 1].forEach((n, j) => tecla(a, g, ac[n] * 2, prox + j * .55, 1.8, .045 + Math.random() * .015));
        prox += 3.3;
      }
    };
    passo(); const relogio = setInterval(passo, 400);
    amb = { g, relogio };
  }
  function pararAmbiente() {
    if (!amb) return;
    const { g, relogio } = amb; amb = null; clearInterval(relogio);
    try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(g.gain.value, ctx.currentTime); g.gain.linearRampToValueAtTime(0, ctx.currentTime + .6); } catch (e) { /* já parou */ }
  }
  return {
    // cada cor de gema tem um tom próprio
    ficha(c) { const f = { w: 2093, u: 1760, g: 1568, r: 1319, k: 1047, o: 2349 }[c] || 1900; ruido(.05, 3200, 4, .3); nota(f, .09, .045); },
    compra(pt) { nota(784, .25, .05); nota(988, .3, .045, .06); if (pt) nota(1319, .45, .05, .12); },
    perigo() { nota(392, .35, .07); nota(370, .5, .07, .22); },
    conquista() { [784, 988, 1175, 1568].forEach((f, i) => nota(f, .5, .06, i * .08)); },
    carta() { ruido(.17, 1100, .8, .2); },
    embaralhar() { for (let i = 0; i < 14; i++) ruido(.04, 1500 + Math.random() * 900, 1.5, .12, i * .045); },
    patrono() { [660, 880, 1320].forEach((f, i) => nota(f, .55, .07, i * .09)); },
    ultima() { [440, 554, 659].forEach((f, i) => nota(f, .8, .07, i * .16)); },
    tique(i) { nota(880 + i * 22, .08, .05); },
    reacao() { nota(1200, .1, .05); nota(1600, .12, .04, .06); },
    vitoria() { [523, 659, 784, 1047].forEach((f, i) => nota(f, .7, .08, i * .13)); },
    alternar() {
      mudo = !mudo; try { localStorage.setItem('quilate.mudo', mudo ? '1' : '0'); } catch (e) { /* sem armazenamento */ }
      return mudo;
    },
    msg() { nota(990, .09, .05); nota(1320, .12, .04, .07); },
    alternarMusica() {
      semMusica = !semMusica; try { localStorage.setItem('quilate.musica', semMusica ? '0' : '1'); } catch (e) { /* sem armazenamento */ }
      if (semMusica) pararAmbiente(); else ambiente();
      return semMusica;
    },
    get semMusica() { return semMusica; },
    get mudo() { return mudo; }
  };
})();
