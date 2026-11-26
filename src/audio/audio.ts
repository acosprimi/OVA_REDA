/**
 * Audio 100% sintetizado con Web Audio API. No se carga ningún archivo externo.
 * Solo se activa tras una interacción del usuario (init() desde un botón).
 * Buses independientes: música, ambiente y efectos.
 */
type SfxName = 'ok' | 'err' | 'click' | 'brake' | 'arm' | 'gate' | 'scan' | 'drone' | 'step' | 'board' | 'medal' | 'place';

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  buses!: { music: GainNode; amb: GainNode; sfx: GainNode };
  private noise!: AudioBuffer;
  private wheel?: { g: GainNode; f: BiquadFilterNode };
  private motor?: { g: GainNode; o: OscillatorNode; f: BiquadFilterNode };
  private timers: number[] = [];
  private started = false;
  private vol = { music: 0.5, amb: 0.6, sfx: 0.8 };

  setVolumes(music: number, amb: number, sfx: number) {
    this.vol = { music, amb, sfx };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.buses.music.gain.setTargetAtTime(music * 0.5, t, 0.1);
    this.buses.amb.gain.setTargetAtTime(amb, t, 0.1);
    this.buses.sfx.gain.setTargetAtTime(sfx, t, 0.1);
  }

  init() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(c.destination);
    const mk = () => {
      const g = c.createGain();
      g.connect(this.master);
      return g;
    };
    this.buses = { music: mk(), amb: mk(), sfx: mk() };
    this.setVolumes(this.vol.music, this.vol.amb, this.vol.sfx);
    const len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startAmbient();
    this.startDrive();
    this.startMusic();
  }

  suspend() {
    void this.ctx?.suspend();
  }
  resume() {
    if (this.ctx) void this.ctx.resume();
  }

  private noiseSrc(): AudioBufferSourceNode {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    return s;
  }

  private startAmbient() {
    const c = this.ctx!;
    // Agua: ruido filtrado con modulación lenta
    const water = this.noiseSrc();
    const wf = c.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 650;
    wf.Q.value = 0.6;
    const wg = c.createGain();
    wg.gain.value = 0.12;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.23;
    const lg = c.createGain();
    lg.gain.value = 0.05;
    lfo.connect(lg).connect(wg.gain);
    water.connect(wf).connect(wg).connect(this.buses.amb);
    water.start();
    lfo.start();
    // Viento
    const wind = this.noiseSrc();
    const hf = c.createBiquadFilter();
    hf.type = 'lowpass';
    hf.frequency.value = 380;
    const hg = c.createGain();
    hg.gain.value = 0.08;
    const l2 = c.createOscillator();
    l2.frequency.value = 0.07;
    const l2g = c.createGain();
    l2g.gain.value = 0.06;
    l2.connect(l2g).connect(hg.gain);
    wind.connect(hf).connect(hg).connect(this.buses.amb);
    wind.start();
    l2.start();
    // Aves: trinos aleatorios
    const bird = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t = c.currentTime;
      const n = 2 + Math.floor(Math.random() * 3);
      const base = 1800 + Math.random() * 1600;
      for (let i = 0; i < n; i++) {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = 'sine';
        const st = t + i * 0.13;
        o.frequency.setValueAtTime(base, st);
        o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.5), st + 0.09);
        g.gain.setValueAtTime(0, st);
        g.gain.linearRampToValueAtTime(0.05, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.11);
        o.connect(g).connect(this.buses.amb);
        o.start(st);
        o.stop(st + 0.14);
      }
    };
    const loop = () => {
      bird();
      this.timers.push(window.setTimeout(loop, 2500 + Math.random() * 6000));
    };
    this.timers.push(window.setTimeout(loop, 1500));
  }

  private startDrive() {
    const c = this.ctx!;
    const n = this.noiseSrc();
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 300;
    f.Q.value = 1.2;
    const g = c.createGain();
    g.gain.value = 0;
    n.connect(f).connect(g).connect(this.buses.sfx);
    n.start();
    this.wheel = { g, f };
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 60;
    const mf = c.createBiquadFilter();
    mf.type = 'lowpass';
    mf.frequency.value = 400;
    const mg = c.createGain();
    mg.gain.value = 0;
    o.connect(mf).connect(mg).connect(this.buses.sfx);
    o.start();
    this.motor = { g: mg, o, f: mf };
  }

  /** speed01: 0..1 ; active: si se conduce */
  setDrive(speed01: number, active: boolean) {
    if (!this.ctx || !this.wheel || !this.motor) return;
    const t = this.ctx.currentTime;
    const s = active ? Math.min(1, Math.abs(speed01)) : 0;
    this.wheel.g.gain.setTargetAtTime(s * 0.22, t, 0.08);
    this.wheel.f.frequency.setTargetAtTime(200 + s * 900, t, 0.1);
    this.motor.g.gain.setTargetAtTime(active ? 0.03 + s * 0.05 : 0, t, 0.1);
    this.motor.o.frequency.setTargetAtTime(55 + s * 90, t, 0.1);
    this.motor.f.frequency.setTargetAtTime(300 + s * 700, t, 0.1);
  }

  private startMusic() {
    const c = this.ctx!;
    // Música generativa original: acordes lentos (Am – F – C – G) con arpegio pentatónico suave
    const chords = [
      [220, 261.63, 329.63],
      [174.61, 220, 261.63],
      [261.63, 329.63, 392],
      [196, 246.94, 293.66],
    ];
    const scale = [440, 493.88, 587.33, 659.25, 784, 880];
    let step = 0;
    const tick = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t = c.currentTime;
      const ch = chords[Math.floor(step / 8) % chords.length];
      if (step % 8 === 0) {
        ch.forEach((f) => {
          const o = c.createOscillator();
          const g = c.createGain();
          o.type = 'triangle';
          o.frequency.value = f / 2;
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.1, t + 1.2);
          g.gain.linearRampToValueAtTime(0.0001, t + 6);
          o.connect(g).connect(this.buses.music);
          o.start(t);
          o.stop(t + 6.2);
        });
      }
      if (Math.random() < 0.7) {
        const f = scale[Math.floor(Math.random() * scale.length)];
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.07, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        o.connect(g).connect(this.buses.music);
        o.start(t);
        o.stop(t + 1.7);
      }
      step++;
    };
    this.timers.push(window.setInterval(tick, 750));
    this.started = true;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slideTo?: number) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.buses.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  private burst(dur: number, freq: number, q: number, vol: number, delay = 0, sweepTo?: number) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const s = this.noiseSrc();
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.buses.sfx);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  sfx(name: SfxName) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    switch (name) {
      case 'ok':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.18, i * 0.08));
        break;
      case 'err':
        this.tone(220, 0.22, 'square', 0.08);
        this.tone(165, 0.3, 'square', 0.08, 0.12);
        break;
      case 'click':
        this.tone(880, 0.06, 'sine', 0.1);
        break;
      case 'place':
        this.tone(440, 0.1, 'triangle', 0.15, 0, 660);
        break;
      case 'brake':
        this.burst(0.9, 2400, 4, 0.12, 0, 1200);
        break;
      case 'arm':
        this.tone(180, 0.6, 'sawtooth', 0.05, 0, 320);
        this.burst(0.5, 3000, 8, 0.03);
        break;
      case 'gate':
        this.tone(70, 1.4, 'sawtooth', 0.12, 0, 110);
        this.burst(1.2, 400, 1, 0.12, 0, 150);
        break;
      case 'scan':
        this.tone(300, 0.8, 'sine', 0.1, 0, 1800);
        break;
      case 'drone':
        this.tone(660, 0.07, 'sine', 0.09);
        this.tone(990, 0.09, 'sine', 0.09, 0.08);
        break;
      case 'step':
        this.burst(0.07, 500, 1, 0.05);
        break;
      case 'board':
        this.tone(140, 0.25, 'square', 0.1, 0, 90);
        this.burst(0.2, 800, 2, 0.08);
        break;
      case 'medal':
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.16, i * 0.11));
        break;
    }
  }

  dispose() {
    this.timers.forEach((t) => {
      window.clearTimeout(t);
      window.clearInterval(t);
    });
    this.timers = [];
    void this.ctx?.close();
    this.ctx = null;
    this.started = false;
  }
}

export const audio = new AudioEngine();
