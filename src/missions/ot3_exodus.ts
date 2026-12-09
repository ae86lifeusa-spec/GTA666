import type { IPed, IVehicle, V3 } from '../core/entities';
import { dialogue } from '../data/dialogue';
import { STORY_BY_ID } from '../data/story';
import { HostileBrain } from './brains/HostileBrain';
import { contactMarker, doorFront, sceneOrbit, sceneTalk, sidewalkNear, spawnPed, spawnVehicle } from './helpers';
import { action, enterVehicle, goto, kill, teleportPlayer, timed } from './objectives';
import { PartedSea, RED_SEA } from './redSea';
import { cutscene } from './objectivesWorld';
import type { MissionContext, MissionDef } from './types';

const meta = STORY_BY_ID.get('ot3')!;

/** Acacia grove at the Goshen fields (west of the well). */
const WOOD_AREA = { x: -420, y: 0, z: -700 };
const GUARD_COUNT = 4;
const HORSE_COUNT = 3;
const CROSSING_SECONDS = 60;
const WANTED_AFTER_THEFT = 3;
const WANTED_AT_SHORE = 5;

/**
 * Old Testament 3 — The Exodus (Exodus 12–14). The first mission with no tutorial.
 * Craft Moses' staff, strike down Pharaoh's guards at the stables, steal a horse,
 * ride for the Red Sea with chariots behind you, raise the staff and cross on dry
 * ground before the water closes on the pursuers.
 */
export const ot3Exodus: MissionDef = {
  id: meta.id,
  name: meta.name,
  contact: meta.contact,
  position: contactMarker('ot3'),
  unlockedAfter: meta.unlockedAfter,
  reward: meta.reward,
  repeatable: meta.repeatable,
  build(ctx) {
    const game = ctx.game;
    const guards: IPed[] = [];
    const horses: IVehicle[] = [];
    let ride: IVehicle | null = null;
    const sea = new PartedSea(game);
    ctx.onCleanup(() => sea.close());

    const camp = doorFront('store_goshen', 10);
    const wood = sidewalkNear(game, WOOD_AREA);
    const smith = doorFront('gas_station', 7);
    const stables = doorFront('prison', 22);
    const shore: V3 = { x: RED_SEA.x0 - 6, y: 0, z: RED_SEA.z };
    const farShore: V3 = { x: RED_SEA.x1 + 6, y: 0, z: RED_SEA.z };

    return [
      action((c) => teleportPlayer(c, camp)),
      cutscene(sceneOrbit('ot3_start', camp, dialogue('ot3_start'))),
      goto(wood, 4, 'Gather ~y~acacia wood~y~ by the fields'),
      action((c) => c.game.ui?.notify('Acacia wood collected', 'info')),
      goto(smith, 5, 'Take the wood to the ~y~smith~y~ at the well'),
      action((c) => {
        const w = c.game.weapons;
        if (w) {
          w.give('staff', 999);
          w.equip('staff');
        }
        c.game.ui?.notify("You crafted ~y~Moses' staff~y~. Click to strike.", 'info');
      }),
      goto(stables, 10, "Go to ~y~Pharaoh's stables~y~ at the prison"),
      action((c) => spawnStables(c, stables, guards, horses)),
      kill(() => guards, 'Strike down the ~y~Egyptian guards~y~ with your staff'),
      enterVehicle(() => (ride = pickHorse(ctx, horses)), "Steal one of ~y~Pharaoh's horses~y~"),
      action((c) => {
        c.game.wanted?.setLevel(WANTED_AFTER_THEFT);
        c.game.ui?.notify("Pharaoh's chariots are coming", 'warning');
      }),
      goto(shore, 10, 'Ride for the ~y~Red Sea~y~', { vehicle: () => ride }),
      action((c) => c.game.wanted?.setLevel(WANTED_AT_SHORE)),
      cutscene({
        id: 'ot3_sea',
        steps: [
          { orbit: { center: { x: shore.x + 25, y: 4, z: shore.z }, seconds: 1.5 } },
          { dialogue: dialogue('ot3_sea') },
          { run: () => sea.open() },
          { orbit: { center: { x: (RED_SEA.x0 + RED_SEA.x1) / 2, y: 6, z: RED_SEA.z }, seconds: 2.5 } },
        ],
      }),
      timed(goto(farShore, 10, 'Cross the ~y~Red Sea~y~ before the waters close', { vehicle: () => ride }), CROSSING_SECONDS, 'the sea closed'),
      action((c) => {
        sea.close();
        c.game.wanted?.clear('red_sea');
        c.game.ui?.notify('The waters return', 'info');
      }),
      cutscene(sceneTalk('ot3_done', dialogue('ot3_done'))),
    ];
  },
};

/** The horse the player is on, or the nearest one still alive. */
function pickHorse(ctx: MissionContext, horses: IVehicle[]): IVehicle | null {
  const current = ctx.game.vehicles?.playerVehicle ?? null;
  if (current && horses.includes(current)) return current;
  const p = ctx.game.systems.has('player') ? ctx.game.player.position : null;
  let best: IVehicle | null = null;
  let bestD = Infinity;
  for (const h of horses) {
    if (!h.isAlive) continue;
    const d = p ? Math.hypot(h.position.x - p.x, h.position.z - p.z) : 0;
    if (d < bestD) {
      bestD = d;
      best = h;
    }
  }
  return best;
}

function spawnStables(ctx: MissionContext, at: V3, guards: IPed[], horses: IVehicle[]): void {
  for (let i = 0; i < GUARD_COUNT; i++) {
    const a = (i / GUARD_COUNT) * Math.PI * 2;
    const pos = { x: at.x + Math.sin(a) * 9, y: at.y, z: at.z + Math.cos(a) * 9 };
    const brain = new HostileBrain({ weapon: 'sword', fireRate: 0.9, accuracy: 0.6, minRange: 1.2, maxRange: 2, runSpeed: 5, engageRange: 40 });
    const ped = spawnPed(ctx, 'egyptian', pos, { brain, weaponId: 'sword', heading: a + Math.PI });
    if (ped) guards.push(ped);
  }
  for (let i = 0; i < HORSE_COUNT; i++) {
    const pos = { x: at.x - 8 + i * 4, y: at.y, z: at.z + 14 };
    const v = spawnVehicle(ctx, 'horse', pos, 0, { parked: true });
    if (v) horses.push(v);
  }
}
