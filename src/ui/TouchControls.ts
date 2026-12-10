import type { Input } from '../core/Input';
import { el } from './dom';
import './touch-controls.css';

/**
 * On-screen controls for phones and tablets, mirroring the controller layout:
 * left thumb = virtual stick, right half drag = camera, buttons = the PlayStation
 * face buttons, and a quick tap on a person attacks them. Shown only on touch devices. Everything feeds `input.touch` and
 * the look delta, so gameplay reads it exactly like keys and the gamepad.
 */

/** Two-finger look: pixels of drag -> mouse pixels. */
const LOOK_SCALE = 2.2;
/** Stick radius in CSS pixels. */
const STICK_RADIUS = 56;
const HOLD_MS = 350;
const DOUBLE_TAP_MS = 300;
/** A touch shorter and stiller than this is a tap (attack the person under the finger). */
const TAP_MS = 250;
const TAP_MOVE_PX = 12;

interface ButtonDef {
  id: string;
  label: string;
  /** Codes held while the button is down. */
  codes: string[];
  className: string;
}

const BUTTONS: ButtonDef[] = [
  { id: 'cross', label: '✕', codes: ['KeyE', 'KeyF', 'Enter'], className: 'touch-btn touch-cross' },
  { id: 'square', label: '□', codes: ['KeyH'], className: 'touch-btn touch-square' },
  { id: 'triangle', label: '△', codes: ['Mouse0'], className: 'touch-btn touch-triangle' },
  { id: 'jump', label: 'JUMP', codes: ['Space'], className: 'touch-btn touch-jump' },
  { id: 'aim', label: 'AIM', codes: ['Mouse2'], className: 'touch-btn touch-aim' },
  { id: 'power', label: 'POWER', codes: ['CapsLock'], className: 'touch-btn touch-power' },
  { id: 'map', label: 'MAP', codes: ['KeyM'], className: 'touch-btn touch-small touch-map' },
  { id: 'pause', label: 'II', codes: ['Escape'], className: 'touch-btn touch-small touch-pause' },
];

export function isTouchDevice(): boolean {
  return typeof window !== 'undefined' && ('ontouchstart' in window || (window.matchMedia?.('(pointer: coarse)').matches ?? false));
}

export class TouchControls {
  readonly el = el('div', 'touch-controls');
  private readonly stickBase = el('div', 'touch-stick');
  private readonly stickKnob = el('div', 'touch-knob');
  private readonly weapon = el('div', 'touch-btn touch-weapon');
  private stickId: number | null = null;
  private stickOrigin = { x: 0, y: 0 };
  private lookId: number | null = null;
  private lookLast = { x: 0, y: 0 };
  /** Where and when each stick/look touch started, for tap detection. */
  private readonly touchStart = new Map<number, { x: number; y: number; t: number; moved: boolean }>();
  /** Codes held per button so two buttons sharing a code release correctly. */
  private readonly held = new Map<string, string[]>();
  private weaponHoldTimer: number | null = null;
  private lastWeaponTap = -Infinity;
  private inventoryOpen = false;

  constructor(private readonly input: Input) {
    this.stickBase.append(this.stickKnob);
    this.weapon.textContent = 'WPN';
    const pad = el('div', 'touch-pad');
    for (const def of BUTTONS) pad.append(this.button(def));
    this.el.append(el('div', 'touch-look'), this.stickBase, pad, this.weapon);
    this.bindStickAndLook();
    this.bindWeapon();
  }

  private button(def: ButtonDef): HTMLElement {
    const b = el('div', def.className);
    b.textContent = def.label;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      b.setPointerCapture(e.pointerId);
      b.classList.add('down');
      this.held.set(def.id, def.codes);
      this.sync();
    });
    const up = (e: PointerEvent): void => {
      e.preventDefault();
      b.classList.remove('down');
      this.held.delete(def.id);
      this.sync();
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    return b;
  }

  private sync(): void {
    const codes = this.input.touch.codes;
    codes.clear();
    for (const list of this.held.values()) for (const c of list) codes.add(c);
    if (this.inventoryOpen) codes.add('Tab');
  }

  private bindStickAndLook(): void {
    const root = this.el;
    root.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      this.touchStart.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), moved: false });
      const leftHalf = e.clientX < window.innerWidth / 2;
      if (leftHalf && this.stickId === null) {
        this.stickId = e.pointerId;
        this.stickOrigin = { x: e.clientX, y: e.clientY };
        this.stickBase.style.left = `${e.clientX - STICK_RADIUS}px`;
        this.stickBase.style.top = `${e.clientY - STICK_RADIUS}px`;
        this.stickBase.classList.add('active');
      } else if (!leftHalf && this.lookId === null) {
        this.lookId = e.pointerId;
        this.lookLast = { x: e.clientX, y: e.clientY };
      }
    });
    root.addEventListener('pointermove', (e) => {
      const start = this.touchStart.get(e.pointerId);
      if (start && !start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > TAP_MOVE_PX) start.moved = true;
      if (start && !start.moved) return; // still a possible tap: no stick or camera motion yet
      if (e.pointerId === this.stickId) {
        let dx = e.clientX - this.stickOrigin.x;
        let dy = e.clientY - this.stickOrigin.y;
        const len = Math.hypot(dx, dy);
        if (len > STICK_RADIUS) {
          dx = (dx / len) * STICK_RADIUS;
          dy = (dy / len) * STICK_RADIUS;
        }
        this.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.input.touch.moveX = dx / STICK_RADIUS;
        this.input.touch.moveY = -dy / STICK_RADIUS;
        // Stick pushed to the edge = sprint.
        if (len >= STICK_RADIUS * 0.95) this.held.set('sprint', ['ShiftLeft']);
        else this.held.delete('sprint');
        this.sync();
      } else if (e.pointerId === this.lookId) {
        this.input.look((e.clientX - this.lookLast.x) * LOOK_SCALE, (e.clientY - this.lookLast.y) * LOOK_SCALE);
        this.lookLast = { x: e.clientX, y: e.clientY };
      }
    });
    const end = (e: PointerEvent): void => {
      const start = this.touchStart.get(e.pointerId);
      this.touchStart.delete(e.pointerId);
      if (e.type === 'pointerup' && start && !start.moved && performance.now() - start.t <= TAP_MS) {
        this.input.queueTap(e.clientX, e.clientY);
      }
      if (e.pointerId === this.stickId) {
        this.stickId = null;
        this.stickKnob.style.transform = '';
        this.stickBase.classList.remove('active');
        this.input.touch.moveX = 0;
        this.input.touch.moveY = 0;
        this.held.delete('sprint');
        this.sync();
      } else if (e.pointerId === this.lookId) {
        this.lookId = null;
      }
    };
    root.addEventListener('pointerup', end);
    root.addEventListener('pointercancel', end);
  }

  /** Weapon icon: tap = weapon wheel, long-press = holster, double-tap = inventory. */
  private bindWeapon(): void {
    const w = this.weapon;
    w.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.weaponHoldTimer = window.setTimeout(() => {
        this.weaponHoldTimer = null;
        this.pulse('Digit1');
      }, HOLD_MS);
    });
    w.addEventListener('pointerup', (e) => {
      e.preventDefault();
      if (this.weaponHoldTimer === null) return; // long-press already fired
      window.clearTimeout(this.weaponHoldTimer);
      this.weaponHoldTimer = null;
      const now = performance.now();
      if (this.inventoryOpen) {
        this.inventoryOpen = false;
      } else if (now - this.lastWeaponTap <= DOUBLE_TAP_MS) {
        this.inventoryOpen = true;
        this.lastWeaponTap = -Infinity;
        this.sync();
        return;
      } else {
        this.lastWeaponTap = now;
      }
      this.sync();
    });
  }

  private pulse(code: string): void {
    this.held.set(`pulse-${code}`, [code]);
    this.sync();
    window.setTimeout(() => {
      this.held.delete(`pulse-${code}`);
      this.sync();
    }, 120);
  }
}
