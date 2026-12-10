import type { V3 } from './entities';
import { GamepadReader, type PadFrame } from './Gamepad';

/**
 * Keyboard/mouse state with pointer lock, plus a scripted layer used by autotests.
 * Scripted presses and real keys are merged: `isDown(code)` is true if either holds it.
 *
 * Mouse buttons map to codes 'Mouse0' (LMB), 'Mouse1' (MMB), 'Mouse2' (RMB).
 *
 * Attack buttons follow the PlayStation layout: Triangle = left mouse or U ('Mouse0' / 'KeyU', fire / kick),
 * Square = H ('KeyH', punch). Touch screens also attack by tapping a person (`queueTap`).
 */
export class Input {
  private readonly down = new Set<string>();
  private readonly pressedThisFrame = new Set<string>();
  private readonly releasedThisFrame = new Set<string>();
  private readonly scripted = new Map<string, number>(); // code -> release time (ms, Infinity = hold)
  private readonly scriptedPrev = new Set<string>();

  /** Accumulated mouse movement since the last `endFrame()`. */
  mouseDeltaX = 0;
  mouseDeltaY = 0;
  /** Accumulated wheel delta since last frame (positive = scroll down). */
  wheelDelta = 0;
  pointerLocked = false;
  /** Set by `exitPointerLock()` so the UI can tell a deliberate release from the user pressing Esc. */
  unlockRequested = false;
  /** When false, real keyboard/mouse input is ignored (UI menus use this). Scripted input still works. */
  enabled = true;

  private scriptedAim = false;
  private scriptedFire = false;
  private scriptedMouseWorld: V3 | null = null;
  private readonly blockers = new Set<string>();

  /** Gamepad layer: button codes merge into `isDown`, sticks into `moveAxis` and the look delta. */
  private readonly gamepad = new GamepadReader();
  private readonly pad: PadFrame = { codes: new Set(), moveX: 0, moveY: 0, lookX: 0, lookY: 0, l2: 0, r2: 0 };
  private readonly padPrev = new Set<string>();
  private lastPollMs = performance.now();
  /** On-screen touch controls (phones, tablets): held codes and the virtual stick. */
  readonly touch = { codes: new Set<string>(), moveX: 0, moveY: 0 };
  /** Set by the game loop each frame: R2/L2 drive throttle/brake while riding. */
  mounted = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.bind();
  }

  private bind(): void {
    const c = this.canvas;
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Tab' || e.code === 'F3' || (e.code.startsWith('Digit') && e.altKey)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressedThisFrame.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      if (this.down.has(e.code)) this.releasedThisFrame.add(e.code);
      this.down.delete(e.code);
    });
    window.addEventListener('blur', () => this.releaseAll());
    c.addEventListener('mousedown', (e) => {
      if (!this.pointerLocked && this.enabled) this.requestPointerLock();
      if (!this.enabled) return;
      const code = `Mouse${e.button}`;
      if (!this.down.has(code)) this.pressedThisFrame.add(code);
      this.down.add(code);
    });
    window.addEventListener('mouseup', (e) => {
      const code = `Mouse${e.button}`;
      if (this.down.has(code)) this.releasedThisFrame.add(code);
      this.down.delete(code);
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.pointerLocked || !this.enabled) return;
      this.mouseDeltaX += e.movementX;
      this.mouseDeltaY += e.movementY;
    });
    c.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      this.wheelDelta += Math.sign(e.deltaY);
      e.preventDefault();
    }, { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === c;
      if (this.pointerLocked) this.unlockRequested = false;
      else this.releaseAll();
    });
  }

  private releaseAll(): void {
    for (const code of this.down) this.releasedThisFrame.add(code);
    this.down.clear();
  }

  // --- Queries -------------------------------------------------------------

  isDown(code: string): boolean {
    if (this.down.has(code)) return true;
    if (this.pad.codes.has(code)) return true;
    const until = this.scripted.get(code);
    return until !== undefined && until > performance.now();
  }

  /** True only on the frame the key went down. */
  wasPressed(code: string): boolean {
    return this.pressedThisFrame.has(code);
  }

  wasReleased(code: string): boolean {
    return this.releasedThisFrame.has(code);
  }

  /** -1..1 on each axis from WASD: x = right, y = forward. Arrows are reserved (Up = phone, menus). */
  moveAxis(out: { x: number; y: number }): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.isDown('KeyW')) y += 1;
    if (this.isDown('KeyS')) y -= 1;
    if (this.isDown('KeyD')) x += 1;
    if (this.isDown('KeyA')) x -= 1;
    // Analog stick wins over the digital codes it also produces.
    if (this.pad.moveX !== 0 || this.pad.moveY !== 0) {
      x = this.pad.moveX;
      y = this.pad.moveY;
    }
    out.x = x;
    out.y = y;
    return out;
  }

  get aim(): boolean {
    return this.scriptedAim || this.isDown('Mouse2');
  }

  /** Triangle on the pad, left mouse or U on PC: fire the weapon, or kick with fists. */
  get fire(): boolean {
    return this.scriptedFire || this.isDown('Mouse0') || this.isDown('KeyU');
  }

  /** Square on the pad, H on the keyboard: punch (works with any weapon in hand). */
  get punch(): boolean {
    return this.isDown('KeyH');
  }

  private tap: { x: number; y: number } | null = null;

  /** Touch screens: a quick tap at client coordinates, read once by the weapon system. */
  queueTap(x: number, y: number): void {
    if (this.enabled) this.tap = { x, y };
  }

  /** Returns and clears the pending tap. */
  takeTap(): { x: number; y: number } | null {
    const t = this.tap;
    this.tap = null;
    return t;
  }

  /** True while a gamepad is connected. */
  get padConnected(): boolean {
    return this.gamepad.connected;
  }

  /** Analog riding controls from the pad (0 when no pad): R2 throttle, L2 brake, left stick steer. */
  get padThrottle(): number {
    return this.mounted ? this.pad.r2 : 0;
  }

  get padBrake(): number {
    return this.mounted ? this.pad.l2 : 0;
  }

  get padSteer(): number {
    return this.pad.moveX;
  }

  /** World-space aim point injected by autotests; null when real mouse aim applies. */
  get mouseWorld(): V3 | null {
    return this.scriptedMouseWorld;
  }

  /** UI components register a blocker while open; systems should check `isBlocked`. */
  pushBlocker(id: string): void {
    this.blockers.add(id);
  }

  popBlocker(id: string): void {
    this.blockers.delete(id);
  }

  get isBlocked(): boolean {
    return this.blockers.size > 0;
  }

  requestPointerLock(): void {
    if (this.pointerLocked) return;
    // Browsers reject when the gesture was consumed elsewhere (menus, fresh focus); not an error.
    const result = (this.canvas.requestPointerLock as () => Promise<void> | void).call(this.canvas);
    if (result && typeof (result as Promise<void>).catch === 'function') {
      (result as Promise<void>).catch(() => undefined);
    }
  }

  exitPointerLock(): void {
    if (!this.pointerLocked) return;
    this.unlockRequested = true;
    document.exitPointerLock();
  }

  /** Drops this frame's press edge for `code` (a modal that handled the key via raw DOM events). */
  consume(code: string): void {
    this.pressedThisFrame.delete(code);
  }

  // --- Scripted layer (autotests) -----------------------------------------

  press(code: string, ms = 80): void {
    this.scripted.set(code, performance.now() + ms);
  }

  hold(code: string): void {
    this.scripted.set(code, Infinity);
  }

  release(code: string): void {
    this.scripted.delete(code);
    this.releasedThisFrame.add(code);
  }

  look(dx: number, dy: number): void {
    this.mouseDeltaX += dx;
    this.mouseDeltaY += dy;
  }

  setAim(on: boolean): void {
    this.scriptedAim = on;
  }

  setFire(on: boolean): void {
    this.scriptedFire = on;
  }

  setMouseWorld(point: V3 | null): void {
    this.scriptedMouseWorld = point ? { x: point.x, y: point.y, z: point.z } : null;
  }

  // --- Frame lifecycle (Game calls these) ----------------------------------

  /** Promote scripted key transitions into pressed/released edges. */
  beginFrame(): void {
    const now = performance.now();
    this.pollGamepad(now);
    for (const [code, until] of this.scripted) {
      if (until <= now) {
        this.scripted.delete(code);
        if (this.scriptedPrev.has(code)) this.releasedThisFrame.add(code);
        this.scriptedPrev.delete(code);
      } else if (!this.scriptedPrev.has(code)) {
        this.pressedThisFrame.add(code);
        this.scriptedPrev.add(code);
      }
    }
    for (const code of this.scriptedPrev) {
      if (!this.scripted.has(code)) {
        this.releasedThisFrame.add(code);
        this.scriptedPrev.delete(code);
      }
    }
  }

  private pollGamepad(now: number): void {
    const dt = Math.min(0.1, Math.max(0, (now - this.lastPollMs) / 1000));
    this.lastPollMs = now;
    this.gamepad.read(now, dt, this.mounted, this.pad);
    for (const code of this.touch.codes) this.pad.codes.add(code);
    if (this.pad.moveX === 0 && this.pad.moveY === 0 && (this.touch.moveX !== 0 || this.touch.moveY !== 0)) {
      this.pad.moveX = this.touch.moveX;
      this.pad.moveY = this.touch.moveY;
      if (this.touch.moveY > 0.5) this.pad.codes.add('KeyW');
      if (this.touch.moveY < -0.5) this.pad.codes.add('KeyS');
      if (this.touch.moveX > 0.5) this.pad.codes.add('KeyD');
      if (this.touch.moveX < -0.5) this.pad.codes.add('KeyA');
    }
    if (!this.enabled) this.pad.codes.clear();
    for (const code of this.pad.codes) if (!this.padPrev.has(code) && !this.down.has(code)) this.pressedThisFrame.add(code);
    for (const code of this.padPrev) if (!this.pad.codes.has(code) && !this.down.has(code)) this.releasedThisFrame.add(code);
    this.padPrev.clear();
    for (const code of this.pad.codes) this.padPrev.add(code);
    if (this.enabled) {
      this.mouseDeltaX += this.pad.lookX;
      this.mouseDeltaY += this.pad.lookY;
    }
  }

  endFrame(): void {
    this.pressedThisFrame.clear();
    this.releasedThisFrame.clear();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.wheelDelta = 0;
  }
}
