import { Vector3 } from 'three';
import type { Entity, IPed } from '../../core/entities';
import type { Game } from '../../core/Game';
import { WeaponsConfig } from './config';

const T = WeaponsConfig.tap;
/** Standing body height and shoulder width used to outline a person on screen. */
const BODY_HEIGHT = 1.8;
const BODY_WIDTH_RATIO = 0.45;

/**
 * Touch tap-to-attack: finds the person drawn under a screen tap. Each nearby ped (and
 * target dummy) is projected to a screen-space box from feet to head; the tap must land
 * inside it, padded by `slopPx` for fingers. When boxes overlap, the closest one wins.
 */
export class TapTargeter {
  private readonly peds: IPed[] = [];
  private readonly feet = new Vector3();
  private readonly head = new Vector3();

  constructor(private readonly game: Game) {}

  pick(clientX: number, clientY: number, extra: readonly Entity[] = []): Entity | null {
    const game = this.game;
    if (!game.systems.has('camera')) return null;
    const pos = game.player.position;
    const candidates: Entity[] = [];
    const peds = game.peds;
    if (peds) {
      this.peds.length = 0;
      peds.query(pos, T.range, this.peds, (p) => p.isAlive && p.state !== 'dead');
      candidates.push(...this.peds);
    }
    for (const e of extra) {
      if (Math.hypot(e.position.x - pos.x, e.position.z - pos.z) <= T.range) candidates.push(e);
    }
    const cam = game.camera.three;
    const rect = game.renderer.domElement.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    const { left, top } = rect;
    let best: Entity | null = null;
    let bestDist = Infinity;
    for (const e of candidates) {
      const p = e.position;
      this.feet.set(p.x, p.y, p.z).project(cam);
      this.head.set(p.x, p.y + BODY_HEIGHT, p.z).project(cam);
      if (this.feet.z > 1 || this.head.z > 1 || this.feet.z < -1) continue; // behind the camera
      const fy = top + ((1 - this.feet.y) / 2) * h;
      const hy = top + ((1 - this.head.y) / 2) * h;
      const cx = left + ((this.feet.x + this.head.x) / 4 + 0.5) * w;
      const height = Math.abs(fy - hy);
      const halfW = (height * BODY_WIDTH_RATIO) / 2 + T.slopPx;
      if (clientX < cx - halfW || clientX > cx + halfW) continue;
      if (clientY < Math.min(fy, hy) - T.slopPx || clientY > Math.max(fy, hy) + T.slopPx) continue;
      const d = cam.position.distanceTo(this.feet.set(p.x, p.y + 1, p.z));
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }
}
