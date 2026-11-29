/**
 * V5 · Audio 100 % sintetizado con Web Audio API (no se descarga ningún archivo y no hay grabaciones: nada se «inventa»).
 * Solo se activa tras una interacción del usuario (init() desde un botón).
 * Buses independientes: música, ambiente y efectos (la voz de SINU-01 tiene su propio volumen en voice.ts).
 * Novedades V5: agua del río espacializada (PannerNode), mezcla de ambiente según cercanía al río, aves de tres tipos,
 * insectos suaves, pasos por material (pasto, madera, metal), mecanismos (servo, válvula, compuerta),
 * efectos de error NO estridentes y música generativa con varias progresiones (sin bucle fijo).
 */
export type SfxName = 'ok' | 'err' | 'click' | 'brake' | 'arm' | 'gate' | 'scan' | 'drone' | 'step' | 'board' | 'medal' | 'place' | 'thud' | 'splash' | 'knock' | 'valve' | 'servo' | 'page';
export type StepMaterial = 'grass' | 'wood' | 'metal';
export const SFX_NAMES: SfxName[] = ['ok', 'err', 'click', 'brake', 'arm', 'gate', 'scan', 'drone', 'step', 'board', 'medal', 'place', 'thud', 'splash', 'knock', 'valve', 'servo', 'page'];

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  buses!: { music: GainNode; amb: GainNode; sfx: GainNode };
  private noise!: AudioBuffer;
  private wheel?: { g: GainNode; f: BiquadFilterNode };
  private motor?: { g: GainNode; o: OscillatorNode; f: BiquadFilterNode };
  private river?: { panner: PannerNode; gain: GainNode };
  private timers: number[] = [];
  private nodes: AudioScheduledSourceNode[] = [];
  private started = false;
  private vol = { music: 0.5, amb: 0.6, sfx: 0.8 };
  /** destino de los efectos que se programan en este instante (bus normal o un panner espacial) */
  private dest: AudioNode | null = null;
  private lastStep = 0;
  /** registro para pruebas y para el panel de desarrollo */
  readonly stats = { sfx: 0, last: '' as string };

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
    // compresor suave: evita picos estridentes cuando coinciden varios sonidos
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    this.master.connect(comp).connect(c.destination);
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
    let b0 = 0;
    for (let i = 0; i < len; i++) {
      // ruido marrón suave: más cercano al agua real que el ruido blanco
      const w = Math.random() * 2 - 1;
      b0 = (b0 + 0.04 * w) / 1.04;
      d[i] = b0 * 5 + w * 0.15;
    }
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
    this.nodes.push(s);
    return s;
  }
  private out(): AudioNode {
    return this.dest ?? this.buses.sfx;
  }

  /* ------------------------------ Ambiente ------------------------------ */
  private startAmbient() {
    const c = this.ctx!;
    // Río: ruido filtrado, espacializado (la posición la fija setRiver)
    const water = this.noiseSrc();
    const wf = c.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 520;
    wf.Q.value = 0.5;
    const wg = c.createGain();
    wg.gain.value = 0.16;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.21;
    const lg = c.createGain();
    lg.gain.value = 0.05;
    lfo.connect(lg).connect(wg.gain);
    const panner = c.createPanner();
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = 12;
    panner.rolloffFactor = 0.8;
    const rg = c.createGain();
    rg.gain.value = 0.7;
    water.connect(wf).connect(wg).connect(panner).connect(rg).connect(this.buses.amb);
    this.river = { panner, gain: rg };
    water.start();
    lfo.start();
    this.nodes.push(lfo);
    // Viento entre la vegetación
    const wind = this.noiseSrc();
    const hf = c.createBiquadFilter();
    hf.type = 'lowpass';
    hf.frequency.value = 340;
    const hg = c.createGain();
    hg.gain.value = 0.07;
    const l2 = c.createOscillator();
    l2.frequency.value = 0.06;
    const l2g = c.createGain();
    l2g.gain.value = 0.05;
    l2.connect(l2g).connect(hg.gain);
    wind.connect(hf).connect(hg).connect(this.buses.amb);
    wind.start();
    l2.start();
    this.nodes.push(l2);
    // Insectos: banda alta con modulación rápida, muy baja
    const ins = this.noiseSrc();
    const bf = c.createBiquadFilter();
    bf.type = 'bandpass';
    bf.frequency.value = 5200;
    bf.Q.value = 6;
    const ig = c.createGain();
    ig.gain.value = 0.012;
    const il = c.createOscillator();
    il.frequency.value = 7;
    const ilg = c.createGain();
    ilg.gain.value = 0.01;
    il.connect(ilg).connect(ig.gain);
    ins.connect(bf).connect(ig).connect(this.buses.amb);
    ins.start();
    il.start();
    this.nodes.push(il);
    // Aves de tres tipos con pausas irregulares
    const call = (kind: number) => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t = c.currentTime;
      const base = 1500 + Math.random() * 1700;
      const seq = kind === 0 ? [1, 1.25, 1.1] : kind === 1 ? [1, 0.8] : [1, 1.5, 1.5, 1.2];
      const pan = c.createStereoPanner();
      pan.pan.value = Math.random() * 1.6 - 0.8;
      pan.connect(this.buses.amb);
      seq.forEach((m, i) => {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = kind === 1 ? 'triangle' : 'sine';
        const st = t + i * (kind === 2 ? 0.09 : 0.16);
        o.frequency.setValueAtTime(base * m, st);
        o.frequency.exponentialRampToValueAtTime(base * m * (kind === 1 ? 0.8 : 1.25), st + 0.1);
        g.gain.setValueAtTime(0, st);
        g.gain.linearRampToValueAtTime(0.035, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.13);
        o.connect(g).connect(pan);
        o.start(st);
        o.stop(st + 0.16);
      });
    };
    const loop = () => {
      call(Math.floor(Math.random() * 3));
      this.timers.push(window.setTimeout(loop, 3500 + Math.random() * 9000));
    };
    this.timers.push(window.setTimeout(loop, 2000));
  }

  /** V5 · Escucha: posición y rumbo de la cámara (audio espacial del río). */
  setListener(x: number, y: number, z: number, yaw: number) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(x, t, 0.05);
      l.positionY.setTargetAtTime(y, t, 0.05);
      l.positionZ.setTargetAtTime(z, t, 0.05);
      l.forwardX.setTargetAtTime(Math.sin(yaw), t, 0.05);
      l.forwardZ.setTargetAtTime(Math.cos(yaw), t, 0.05);
      l.forwardY.value = 0;
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    }
  }
  /** V5 · Punto del río más cercano (fuente del sonido del agua). `level` 0..1 según cercanía. */
  setRiver(x: number, y: number, z: number, level: number) {
    if (!this.ctx || !this.river) return;
    const t = this.ctx.currentTime;
    this.river.panner.positionX.setTargetAtTime(x, t, 0.1);
    this.river.panner.positionY.setTargetAtTime(y, t, 0.1);
    this.river.panner.positionZ.setTargetAtTime(z, t, 0.1);
    this.river.gain.gain.setTargetAtTime(0.25 + 0.75 * Math.max(0, Math.min(1, level)), t, 0.4);
  }

  /* ------------------------------ Vehículos ------------------------------ */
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
    this.nodes.push(o);
    this.motor = { g: mg, o, f: mf };
  }

  /** speed01: 0..1 ; active: si se conduce la vagoneta */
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

  /* ------------------------------ Música generativa ------------------------------ */
  private startMusic() {
    const c = this.ctx!;
    // Varias progresiones y escalas: se alternan al azar cada cuatro compases para no repetir un bucle fijo
    const progressions = [
      [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]],
      [[196, 246.94, 293.66], [220, 261.63, 329.63], [174.61, 220, 261.63], [220, 277.18, 329.63]],
      [[174.61, 220, 261.63], [196, 246.94, 293.66], [220, 261.63, 329.63], [164.81, 196, 246.94]],
    ];
    const scales = [[440, 493.88, 587.33, 659.25, 784, 880], [392, 440, 523.25, 587.33, 659.25, 784], [349.23, 440, 493.88, 587.33, 698.46, 783.99]];
    let step = 0;
    let prog = 0;
    const tick = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t = c.currentTime;
      if (step % 32 === 0) prog = Math.floor(Math.random() * progressions.length);
      const chords = progressions[prog];
      const scale = scales[prog];
      const ch = chords[Math.floor(step / 8) % chords.length];
      if (step % 8 === 0) {
        ch.forEach((f) => {
          const o = c.createOscillator();
          const g = c.createGain();
          o.type = 'triangle';
          o.frequency.value = f / 2;
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.07, t + 1.4);
          g.gain.linearRampToValueAtTime(0.0001, t + 6);
          o.connect(g).connect(this.buses.music);
          o.start(t);
          o.stop(t + 6.2);
        });
      }
      if (Math.random() < 0.45 && step % 8 !== 7) {
        const f = scale[Math.floor(Math.random() * scale.length)];
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.045, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
        o.connect(g).connect(this.buses.music);
        o.start(t);
        o.stop(t + 1.9);
      }
      step++;
    };
    this.timers.push(window.setInterval(tick, 800));
    this.started = true;
  }

  /* ------------------------------ Efectos ------------------------------ */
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
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out());
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  private burst(dur: number, freq: number, q: number, vol: number, delay = 0, sweepTo?: number, type: BiquadFilterType = 'bandpass') {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const s = this.noiseSrc();
    const f = c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out());
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  /** Paso sobre un material. Se limita la cadencia para no saturar. */
  step(m: StepMaterial = 'metal') {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastStep < 0.12) return;
    this.lastStep = now;
    this.stats.sfx++;
    this.stats.last = 'step:' + m;
    if (m === 'grass') this.burst(0.09, 700 + Math.random() * 200, 0.7, 0.05, 0, 350, 'lowpass');
    else if (m === 'wood') {
      this.tone(150 + Math.random() * 30, 0.1, 'triangle', 0.07, 0, 90);
      this.burst(0.05, 1200, 1.5, 0.03);
    } else this.burst(0.07, 520 + Math.random() * 80, 1.2, 0.05);
  }

  /** Reproduce un efecto. Con `at` se espacializa (paneo y distancia respecto del oyente). */
  sfx(name: SfxName, at?: { x: number; y: number; z: number }) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.stats.sfx++;
    this.stats.last = name;
    let panner: PannerNode | null = null;
    if (at) {
      panner = this.ctx.createPanner();
      panner.panningModel = 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = 8;
      panner.rolloffFactor = 1.1;
      panner.positionX.value = at.x;
      panner.positionY.value = at.y;
      panner.positionZ.value = at.z;
      panner.connect(this.buses.sfx);
      this.dest = panner;
    }
    try {
      this.play(name);
    } finally {
      this.dest = null;
    }
  }

  private play(name: SfxName) {
    switch (name) {
      case 'ok':
        [523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.13, i * 0.09));
        break;
      case 'err':
        // retroalimentación amable: dos notas suaves y descendentes, sin ondas cuadradas ni agudos
        this.tone(330, 0.26, 'sine', 0.07);
        this.tone(262, 0.34, 'sine', 0.06, 0.14);
        break;
      case 'click':
        this.tone(760, 0.06, 'sine', 0.08);
        break;
      case 'place':
        this.tone(440, 0.1, 'triangle', 0.12, 0, 640);
        this.burst(0.05, 1500, 2, 0.02);
        break;
      case 'brake':
        this.burst(0.8, 2000, 3, 0.07, 0, 1000);
        break;
      case 'arm':
      case 'servo':
        this.tone(150, 0.55, 'sawtooth', 0.03, 0, 260);
        this.burst(0.5, 2400, 7, 0.02);
        break;
      case 'valve':
        this.tone(95, 0.35, 'triangle', 0.1, 0, 60);
        this.burst(0.45, 700, 1.5, 0.07, 0.05, 300);
        break;
      case 'gate':
        this.tone(70, 1.3, 'sawtooth', 0.08, 0, 105);
        this.burst(1.1, 380, 1, 0.09, 0, 150);
        break;
      case 'scan':
        this.tone(300, 0.8, 'sine', 0.08, 0, 1500);
        break;
      case 'drone':
        this.tone(660, 0.07, 'sine', 0.07);
        this.tone(990, 0.09, 'sine', 0.07, 0.08);
        break;
      case 'step':
        this.burst(0.07, 500, 1, 0.05);
        break;
      case 'board':
        this.tone(130, 0.28, 'triangle', 0.1, 0, 85);
        this.burst(0.22, 700, 1.5, 0.06);
        break;
      case 'thud':
        this.tone(110, 0.22, 'sine', 0.12, 0, 60);
        this.burst(0.12, 400, 1, 0.05, 0, 200, 'lowpass');
        break;
      case 'splash':
        this.burst(0.5, 1400, 0.8, 0.07, 0, 500);
        break;
      case 'knock':
        this.tone(190, 0.09, 'triangle', 0.09, 0, 120);
        this.tone(170, 0.09, 'triangle', 0.08, 0.1, 110);
        break;
      case 'page':
        this.burst(0.22, 3200, 0.9, 0.03, 0, 1800);
        break;
      case 'medal':
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.12, i * 0.11));
        break;
    }
  }

  dispose() {
    this.timers.forEach((t) => {
      window.clearTimeout(t);
      window.clearInterval(t);
    });
    this.timers = [];
    this.nodes.forEach((n) => {
      try { n.stop(); } catch { /* ya detenido */ }
      n.disconnect();
    });
    this.nodes = [];
    void this.ctx?.close();
    this.ctx = null;
    this.started = false;
  }
}

export const audio = new AudioEngine();
