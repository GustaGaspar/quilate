// Sons gerados por código (nada baixado)
const Som = (() => {
  let ctx = null, liberado = false, mudo = false;
  try { mudo = localStorage.getItem('quilate.mudo') === '1'; } catch (e) { /* sem armazenamento */ }
  // o navegador só deixa tocar depois de um toque do jogador
  addEventListener('pointerdown', () => { liberado = true; }, { once: true });
  function audio() {
    if (mudo || !liberado) return null;
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { return null; }
    return ctx;
  }
  function ruido(dur, freq, q, vol) {
    const a = audio(); if (!a) return;
    const n = a.sampleRate * dur | 0, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  function nota(freq, dur, vol, atraso = 0) {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + atraso;
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .05);
  }
  return {
    ficha() { ruido(.05, 3200, 4, .3); nota(1900, .06, .04); },
    carta() { ruido(.17, 1100, .8, .2); },
    patrono() { [660, 880, 1320].forEach((f, i) => nota(f, .55, .07, i * .09)); },
    vitoria() { [523, 659, 784, 1047].forEach((f, i) => nota(f, .7, .08, i * .13)); },
    alternar() { mudo = !mudo; try { localStorage.setItem('quilate.mudo', mudo ? '1' : '0'); } catch (e) { /* sem armazenamento */ } return mudo; },
    get mudo() { return mudo; }
  };
})();
