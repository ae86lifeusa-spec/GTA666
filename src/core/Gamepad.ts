/**
 * PlayStation-first gamepad layer (standard mapping from the browser Gamepad API, so any
 * USB or Bluetooth pad works; Xbox pads map by position). Buttons become the same key
 * codes the keyboard produces, so every system works unchanged; sticks and triggers are
 * exposed as analog values.
 *
 * Layout (see CONTROLS.md):
 *   Cross (X)  interact / pick up / open / select / enter-exit ride   -> KeyE + KeyF
 *   Square     punch                                                  -> KeyH (on foot, same as H on PC)
 *   Triangle   kick / fire                                            -> Mouse0 (on foot, same as left mouse / U on PC)
 *   Circle     hold = holster (fists), double-tap = inventory (weapon wheel toggle)
 *   R2 / L2    attack (= Triangle) / aim on foot; throttle / brake when riding
 *   R1 jump (handbrake when riding), L1 hold weapon wheel, L3 sprint, R3 hero power,
 *   D-pad left/right switch hero, D-pad up scroll (phone), touchpad map, Options pause.
 */

/** Standard-mapping button indices. */
export const PadButton = {
  cross: 0,
  circle: 1,
  square: 2,
  triangle: 3,
  l1: 4,
  r1: 5,
  l2: 6,
  r2: 7,
  share: 8,
  options: 9,
  l3: 10,
  r3: 11,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
  ps: 16,
  touchpad: 17,
} as const;

export const PadConfig = {
  deadzone: 0.18,
  triggerThreshold: 0.25,
  /** Right-stick look speed in mouse pixels per second at full deflection. */
  lookSpeed: 900,
  /** Circle held this long holsters the weapon. */
  holdSeconds: 0.35,
  /** Two Circle taps within this window open the inventory. */
  doubleTapSeconds: 0.3,
};

export interface PadFrame {
  /** Codes held down this frame by the pad. */
  codes: Set<string>;
  /** Left stick, deadzoned: x = right, y = forward (up on the stick). */
  moveX: number;
  moveY: number;
  /** Right stick look delta in mouse pixels for this frame. */
  lookX: number;
  lookY: number;
  /** Triggers 0..1. */
  l2: number;
  r2: number;
}

function dz(v: number): number {
  const a = Math.abs(v);
  if (a < PadConfig.deadzone) return 0;
  return (Math.sign(v) * (a - PadConfig.deadzone)) / (1 - PadConfig.deadzone);
}

export class GamepadReader {
  private circleDownAt = -1;
  private circleHoldFired = false;
  private lastCircleTap = -Infinity;
  private inventoryOpen = false;
  /** Codes that fire for exactly one frame (holster, inventory toggles). */
  private readonly pulses = new Set<string>();
  connected = false;

  /** Polls the first connected pad. `mounted` switches R2/L2 to throttle/brake. */
  read(now: number, dt: number, mounted: boolean, out: PadFrame): PadFrame {
    out.codes.clear();
    out.moveX = out.moveY = out.lookX = out.lookY = out.l2 = out.r2 = 0;
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    let pad: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) {
        pad = p;
        break;
      }
    }
    this.connected = pad !== null;
    if (!pad) return out;

    const b = (i: number): boolean => pad.buttons[i]?.pressed ?? false;
    const v = (i: number): number => pad.buttons[i]?.value ?? 0;
    const ax = (i: number): number => dz(pad.axes[i] ?? 0);

    out.moveX = ax(0);
    out.moveY = -ax(1);
    out.lookX = ax(2) * PadConfig.lookSpeed * dt;
    out.lookY = ax(3) * PadConfig.lookSpeed * dt;
    out.l2 = v(PadButton.l2);
    out.r2 = v(PadButton.r2);
    const c = out.codes;

    // Digital WASD from the left stick for systems that read keys (menus, wheels).
    if (out.moveY > 0.5) c.add('KeyW');
    if (out.moveY < -0.5) c.add('KeyS');
    if (out.moveX > 0.5) c.add('KeyD');
    if (out.moveX < -0.5) c.add('KeyA');

    if (b(PadButton.cross)) {
      c.add('KeyE');
      c.add('KeyF');
      c.add('Enter');
    }
    if (mounted) {
      if (out.r2 > PadConfig.triggerThreshold) c.add('KeyW');
      if (out.l2 > PadConfig.triggerThreshold) c.add('KeyS');
      if (b(PadButton.r1) || b(PadButton.square)) c.add('Space');
    } else {
      if (b(PadButton.square)) c.add('KeyH');
      if (b(PadButton.triangle) || out.r2 > PadConfig.triggerThreshold) c.add('Mouse0');
      if (out.l2 > PadConfig.triggerThreshold) c.add('Mouse2');
      if (b(PadButton.r1)) c.add('Space');
      if (b(PadButton.l3)) c.add('ShiftLeft');
    }
    if (b(PadButton.l1)) c.add('Tab');
    if (b(PadButton.r3)) c.add('CapsLock');
    if (b(PadButton.left) || b(PadButton.right)) c.add('KeyQ');
    if (b(PadButton.up)) c.add('ArrowUp');
    if (b(PadButton.down)) c.add('ArrowDown');
    if (b(PadButton.touchpad)) c.add('KeyM');
    if (b(PadButton.options)) c.add('Escape');

    this.circle(now, b(PadButton.circle));
    if (this.inventoryOpen) c.add('Tab');
    for (const p of this.pulses) c.add(p);
    this.pulses.clear();
    return out;
  }

  private circle(now: number, down: boolean): void {
    const t = now / 1000;
    if (down) {
      if (this.circleDownAt < 0) {
        this.circleDownAt = t;
        this.circleHoldFired = false;
      } else if (!this.circleHoldFired && t - this.circleDownAt >= PadConfig.holdSeconds) {
        this.circleHoldFired = true;
        this.inventoryOpen = false;
        this.pulses.add('Digit1'); // fists = weapon holstered
      }
      return;
    }
    if (this.circleDownAt < 0) return;
    const wasHold = this.circleHoldFired;
    this.circleDownAt = -1;
    if (wasHold) return;
    if (this.inventoryOpen) {
      this.inventoryOpen = false;
    } else if (t - this.lastCircleTap <= PadConfig.doubleTapSeconds) {
      this.inventoryOpen = true;
      this.lastCircleTap = -Infinity;
      return;
    }
    this.lastCircleTap = t;
  }
}
