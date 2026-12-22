// Sons gerados por código (nada baixado)
const Som = (() => {
  let ctx = null, liberado = false, mudo = false, amb = null;
  try { mudo = localStorage.getItem('quilate.mudo') === '1'; } catch (e) { /* sem armazenamento */ }
  // o navegador só deixa tocar depois de um toque do jogador
  addEventListener('pointerdown', () => { liberado = true; ambiente(); }, { once: true });
  function audio() {
    if (mudo || !liberado) return null;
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
  // fundo da sala: ruído grave bem baixo + estalos de lareira de vez em quando
  function ambiente() {
    const a = audio(); if (!a || amb) return;
    const n = a.sampleRate * 4, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    let u = 0; for (let i = 0; i < n; i++) { u = (u + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = u * 3.5; }
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = 0;
    g.gain.linearRampToValueAtTime(.05, a.currentTime + 3);
    s.connect(f); f.connect(g); g.connect(a.destination); s.start();
    const estalo = setInterval(() => { if (!mudo && Math.random() < .5) ruido(.03 + Math.random() * .05, 1800 + Math.random() * 2000, 3, .04 + Math.random() * .05); }, 700);
    amb = { s, g, estalo };
  }
  function pararAmbiente() {
    if (!amb) return;
    const { s, g, estalo } = amb; amb = null; clearInterval(estalo);
    try { g.gain.linearRampToValueAtTime(0, ctx.currentTime + .6); s.stop(ctx.currentTime + .7); } catch (e) { /* já parou */ }
  }
  return {
    ficha() { ruido(.05, 3200, 4, .3); nota(1900, .06, .04); },
    carta() { ruido(.17, 1100, .8, .2); },
    embaralhar() { for (let i = 0; i < 14; i++) ruido(.04, 1500 + Math.random() * 900, 1.5, .12, i * .045); },
    patrono() { [660, 880, 1320].forEach((f, i) => nota(f, .55, .07, i * .09)); },
    ultima() { [440, 554, 659].forEach((f, i) => nota(f, .8, .07, i * .16)); },
    tique(i) { nota(880 + i * 22, .08, .05); },
    reacao() { nota(1200, .1, .05); nota(1600, .12, .04, .06); },
    vitoria() { [523, 659, 784, 1047].forEach((f, i) => nota(f, .7, .08, i * .13)); },
    alternar() {
      mudo = !mudo; try { localStorage.setItem('quilate.mudo', mudo ? '1' : '0'); } catch (e) { /* sem armazenamento */ }
      if (mudo) pararAmbiente(); else ambiente();
      return mudo;
    },
    get mudo() { return mudo; }
  };
})();
