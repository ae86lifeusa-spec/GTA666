import { Vector3 } from 'three';
import { isDamageable, type DamageInfo, type Entity, type IPed, type V3 } from '../../core/entities';
import type { Game } from '../../core/Game';
import { Groups, type RaycastHit } from '../../physics/Physics';
import { WeaponsConfig } from './config';
import type { Hitscan } from './Hitscan';

const M = WeaponsConfig.melee;
const K = WeaponsConfig.kick;

/**
 * Unarmed fighting: Square/H = 3-hit punch combo, Triangle/U/left mouse = kick. Targets come from the ped spatial query (facing test) or, without a
 * peds system, from a short chest-height raycast so dummies and vehicles can be punched.
 */
export class Melee {
  combo = 0;
  private cooldown = 0;
  private sinceHit = Infinity;
  private readonly peds: IPed[] = [];
  private readonly forward = new Vector3();
  private readonly toTarget = new Vector3();
  private readonly origin = new Vector3();
  private readonly hit: RaycastHit = {
    entity: null,
    point: new Vector3(),
    normal: new Vector3(),
    toi: 0,
    collider: null as unknown as RaycastHit['collider'],
  };

  constructor(
    private readonly game: Game,
    private readonly hitscan: Hitscan,
  ) {}

  update(dt: number): void {
    this.cooldown -= dt;
    this.sinceHit += dt;
    if (this.sinceHit > M.comboReset) this.combo = 0;
  }

  /** Attempts a punch (Square / H); returns false while the previous hit is still recovering. */
  punch(target?: Entity | null): boolean {
    if (this.cooldown > 0) return false;
    this.cooldown = M.hitInterval;
    this.sinceHit = 0;
    this.combo = (this.combo % 3) + 1;
    const hit = this.strike(M.damage, M.reach, target);
    if (hit && this.combo === 3) this.knockdown(hit, M.knockdownForward, M.knockdownUp);
    this.feedback(this.combo === 3 ? 3 : 1.5);
    this.game.events.emit('weapon:meleeSwung', { combo: this.combo, hit, move: 'punch' });
    return true;
  }

  /** Attempts a kick (Triangle / U / left mouse / tap); slower than a punch, always knocks down. */
  kick(target?: Entity | null): boolean {
    if (this.cooldown > 0) return false;
    this.cooldown = K.recovery;
    this.sinceHit = 0;
    this.combo = 0;
    const hit = this.strike(K.damage, K.reach, target);
    if (hit) this.knockdown(hit, K.knockdownForward, K.knockdownUp);
    this.feedback(3);
    this.game.events.emit('weapon:meleeSwung', { combo: 1, hit, move: 'kick' });
    return true;
  }

  /** Swing sound + damage on the target in front (or the given one, if in reach). */
  private strike(damage: number, reach: number, forced?: Entity | null): Entity | null {
    const player = this.game.player;
    const pos = player.position;
    // Rig heading 0 faces +Z.
    this.forward.set(Math.sin(player.heading), 0, Math.cos(player.heading));
    let target: Entity | null = null;
    if (forced && Math.hypot(forced.position.x - pos.x, forced.position.z - pos.z) <= reach + 0.4) target = forced;
    else if (!forced) target = this.findTarget(pos, reach);
    this.game.audio.play('weapon.melee.swing', { position: pos });
    if (target && isDamageable(target)) {
      const info: DamageInfo = {
        amount: damage,
        type: 'melee',
        point: { x: target.position.x, y: target.position.y + 1.2, z: target.position.z },
        direction: { x: this.forward.x, y: 0, z: this.forward.z },
        part: 'body',
        source: 'player',
      };
      this.hitscan.applyDamage(target, info);
      this.game.audio.play('weapon.melee.hit', { position: target.position });
      this.game.particles?.emit(target.kind === 'ped' ? 'blood' : 'dust', info.point as V3, { direction: this.forward, scale: 0.6 });
      return target;
    }
    return null;
  }

  private knockdown(target: Entity, forward: number, up: number): void {
    const ragdoll = (target as { ragdoll?: (impulse: V3) => void }).ragdoll;
    if (typeof ragdoll !== 'function' || target.kind !== 'ped') return;
    ragdoll.call(target, { x: this.forward.x * forward, y: up, z: this.forward.z * forward });
    this.game.audio.play('weapon.melee.knockdown', { position: target.position });
  }

  private feedback(fov: number): void {
    if (!this.game.systems.has('camera')) return;
    this.game.camera.shake(0.015, 0.1);
    this.game.camera.fovKick(fov);
  }

  private findTarget(pos: V3, reach: number): Entity | null {
    const peds = this.game.peds;
    if (peds) {
      this.peds.length = 0;
      peds.query(pos, Math.max(M.queryRadius, reach + 0.4), this.peds, (p) => p.isAlive && p.state !== 'dead');
      let best: IPed | null = null;
      let bestDist = Infinity;
      for (const p of this.peds) {
        this.toTarget.set(p.position.x - pos.x, 0, p.position.z - pos.z);
        const d = this.toTarget.length();
        if (d > reach + 0.4 || d < 1e-3) continue;
        this.toTarget.divideScalar(d);
        if (this.toTarget.dot(this.forward) < M.facingDot) continue;
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      if (best) return best;
    }
    this.origin.set(pos.x, pos.y + 1.2, pos.z);
    const h = this.game.physics.raycastInto(this.hit, this.origin, this.forward, reach + 0.35, {
      groups: Groups.PED | Groups.VEHICLE,
      exclude: this.game.player.entity,
    });
    return h && h.entity && isDamageable(h.entity) ? h.entity : null;
  }
}
