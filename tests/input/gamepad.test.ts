import { afterEach, describe, expect, it, vi } from 'vitest';
import { GamepadReader, PadButton, PadConfig, type PadFrame } from '../../src/core/Gamepad';

function frame(): PadFrame {
  return { codes: new Set(), moveX: 0, moveY: 0, lookX: 0, lookY: 0, l2: 0, r2: 0 };
}

function fakePad(pressed: number[] = [], axes = [0, 0, 0, 0], triggers: { l2?: number; r2?: number } = {}): void {
  const buttons = Array.from({ length: 18 }, (_, i) => {
    const value = i === PadButton.l2 ? (triggers.l2 ?? 0) : i === PadButton.r2 ? (triggers.r2 ?? 0) : pressed.includes(i) ? 1 : 0;
    return { pressed: pressed.includes(i) || value > 0.5, value };
  });
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, buttons, axes }] });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PlayStation gamepad layout', () => {
  it('maps face buttons on foot: X interact, Square punch (G), Triangle kick (left mouse)', () => {
    const r = new GamepadReader();
    fakePad([PadButton.cross]);
    expect(r.read(0, 0.016, false, frame()).codes).toEqual(new Set(['KeyE', 'KeyF', 'Enter']));
    fakePad([PadButton.square]);
    const square = r.read(16, 0.016, false, frame()).codes;
    expect(square.has('KeyH') && !square.has('Mouse0')).toBe(true);
    fakePad([PadButton.triangle]);
    const triangle = r.read(32, 0.016, false, frame()).codes;
    expect(triangle.has('Mouse0') && !triangle.has('KeyH')).toBe(true);
  });

  it('uses R2/L2 as attack/aim on foot and throttle/brake when riding', () => {
    const r = new GamepadReader();
    fakePad([], [0, 0, 0, 0], { r2: 1, l2: 1 });
    const foot = r.read(0, 0.016, false, frame());
    expect(foot.codes.has('Mouse0') && foot.codes.has('Mouse2')).toBe(true);
    const ride = r.read(16, 0.016, true, frame());
    expect(ride.codes.has('KeyW') && ride.codes.has('KeyS')).toBe(true);
    expect(ride.codes.has('Mouse0')).toBe(false);
  });

  it('reads the left stick as analog movement with a deadzone', () => {
    const r = new GamepadReader();
    fakePad([], [0.1, -1, 0, 0]);
    const f = r.read(0, 0.016, false, frame());
    expect(f.moveX).toBe(0);
    expect(f.moveY).toBeCloseTo(1);
    expect(f.codes.has('KeyW')).toBe(true);
  });

  it('holding Circle holsters the weapon (fists)', () => {
    const r = new GamepadReader();
    fakePad([PadButton.circle]);
    r.read(0, 0.016, false, frame());
    const f = r.read(PadConfig.holdSeconds * 1000 + 10, 0.016, false, frame());
    expect(f.codes.has('Digit1')).toBe(true);
  });

  it('double-tapping Circle opens the inventory until the next tap', () => {
    const r = new GamepadReader();
    const tap = (t: number): PadFrame => {
      fakePad([PadButton.circle]);
      r.read(t, 0.016, false, frame());
      fakePad([]);
      return r.read(t + 50, 0.016, false, frame());
    };
    expect(tap(0).codes.has('Tab')).toBe(false);
    expect(tap(200).codes.has('Tab')).toBe(true);
    fakePad([]);
    expect(r.read(1000, 0.016, false, frame()).codes.has('Tab')).toBe(true);
    expect(tap(2000).codes.has('Tab')).toBe(false);
  });
});
