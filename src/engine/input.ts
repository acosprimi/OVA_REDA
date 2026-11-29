/** Entradas unificadas: teclado, ratón (bloqueo de puntero) y táctil (vía componentes React). */
export class Input {
  keys = new Set<string>();
  stick = { x: 0, y: 0 };
  look = { x: 0, y: 0 };
  touchThrottle = 0;
  touchBrake = 0;
  touchRun = false;
  /** Solo se aceptan entradas de juego cuando está activo (no con paneles abiertos). */
  enabled = false;
  flags = { interact: false, board: false, cam: false, pause: false, help: false, journal: false, route: false };
  used = { move: false, run: false, cam: false, look: false, throttle: false, brake: false };
  private el: HTMLElement | null = null;
  private dragging = false;
  onUnlock: (() => void) | null = null;
  sensitivity = 1;

  private isTyping(e: Event) {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
  }

  private kd = (e: KeyboardEvent) => {
    if (this.isTyping(e)) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      this.flags.pause = true;
      return;
    }
    if (!this.enabled) return;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) {
      if (k === 'e') this.flags.interact = true;
      else if (k === 'f') this.flags.board = true;
      else if (k === 'c') {
        this.flags.cam = true;
        this.used.cam = true;
      } else if (k === 'h') this.flags.help = true;
      else if (k === 'j') this.flags.journal = true;
      else if (k === 'r') this.flags.route = true;
    }
    this.keys.add(k);
  };
  private ku = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };
  private mm = (e: MouseEvent) => {
    if (!this.enabled) return;
    if (document.pointerLockElement === this.el || this.dragging) {
      this.look.x += e.movementX * 0.0022 * this.sensitivity;
      this.look.y += e.movementY * 0.0022 * this.sensitivity;
    }
  };
  private md = (e: MouseEvent) => {
    if (!this.enabled || e.button !== 0) return;
    this.dragging = true;
  };
  private dbl = () => {
    if (!this.enabled || !matchMedia('(pointer: fine)').matches) return;
    try {
      void (this.el as HTMLElement).requestPointerLock?.();
    } catch {
      /* no disponible */
    }
  };
  private mu = () => {
    this.dragging = false;
  };
  private plc = () => {
    if (!document.pointerLockElement && this.enabled) this.onUnlock?.();
  };
  private blur = () => {
    this.keys.clear();
    this.stick.x = this.stick.y = 0;
    this.look.x = this.look.y = 0;
    this.dragging = false;
  };

  attach(el: HTMLElement) {
    this.el = el;
    window.addEventListener('keydown', this.kd);
    window.addEventListener('keyup', this.ku);
    window.addEventListener('mousemove', this.mm);
    el.addEventListener('mousedown', this.md);
    el.addEventListener('dblclick', this.dbl);
    window.addEventListener('mouseup', this.mu);
    document.addEventListener('pointerlockchange', this.plc);
    window.addEventListener('blur', this.blur);
  }
  detach() {
    window.removeEventListener('keydown', this.kd);
    window.removeEventListener('keyup', this.ku);
    window.removeEventListener('mousemove', this.mm);
    this.el?.removeEventListener('mousedown', this.md);
    this.el?.removeEventListener('dblclick', this.dbl);
    window.removeEventListener('mouseup', this.mu);
    document.removeEventListener('pointerlockchange', this.plc);
    window.removeEventListener('blur', this.blur);
    this.el = null;
  }
  clearFlags() {
    this.flags = { interact: false, board: false, cam: false, pause: false, help: false, journal: false, route: false };
  }
  releaseLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }
  setEnabled(v: boolean) {
    this.enabled = v;
    if (!v) {
      this.keys.clear();
      this.stick.x = this.stick.y = 0;
      this.touchThrottle = this.touchBrake = 0;
      this.look.x = this.look.y = 0;
      this.dragging = false;
    }
  }

  addLook(dx: number, dy: number) {
    if (this.enabled) {
      this.look.x += dx * this.sensitivity;
      this.look.y += dy * this.sensitivity;
    }
  }
  consumeLook() {
    const l = { x: this.look.x, y: this.look.y };
    if (Math.abs(l.x) + Math.abs(l.y) > 0.02) this.used.look = true;
    this.look.x = this.look.y = 0;
    return l;
  }
  pulse(name: 'interact' | 'board' | 'cam' | 'pause' | 'help' | 'journal' | 'route') {
    this.flags[name] = true;
    if (name === 'cam') this.used.cam = true;
  }
  take(name: keyof Input['flags']) {
    const v = this.flags[name];
    this.flags[name] = false;
    return v;
  }

  /** Movimiento relativo: x derecha, y adelante. */
  moveVec() {
    if (!this.enabled) return { x: 0, y: 0 };
    let x = this.stick.x;
    let y = this.stick.y;
    const k = this.keys;
    if (k.has('w') || k.has('arrowup')) y += 1;
    if (k.has('s') || k.has('arrowdown')) y -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    if (l > 0.1) this.used.move = true;
    return { x, y };
  }
  get run() {
    const r = this.keys.has('shift') || this.touchRun;
    return r;
  }
  get throttle() {
    if (!this.enabled) return 0;
    const v = Math.max(this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0, this.touchThrottle);
    if (v > 0) this.used.throttle = true;
    return v;
  }
  get brake() {
    if (!this.enabled) return 0;
    const v = Math.max(this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0, this.touchBrake);
    if (v > 0) this.used.brake = true;
    return v;
  }
}
