import type { V3 } from '../../core/entities';
import { dialogue } from '../../data/dialogue';
import { STORY_BY_ID } from '../../data/story';
import { contactMarker } from '../helpers';
import { action, custom, goto, horizontal, playerPos, teleportPlayer } from '../objectives';
import { cutscene } from '../objectivesWorld';
import type { MissionContext, MissionDef, Objective } from '../types';
import { Animal, ANIMALS, disposeTree, FruitTree, FRUITS, GardenGate } from './props';

const meta = STORY_BY_ID.get('p2')!;

/** Eden sits just north of the potter's spot. */
export const EDEN: V3 = { x: -905, y: 0, z: 250 };
const TREE_PICKS = 2;
const ANIMAL_PICKS = 2;
const REACH = 3.5;
const BLOCKER = 'eden-choice';

/** Everything the garden spawned, torn down when the mission ends. */
interface Garden {
  trees: FruitTree[];
  animals: Animal[];
  gate: GardenGate | null;
}

/**
 * Prologue 2 — The Garden (Genesis 2). You are Adam. Choose which fruit trees and
 * animals fill Eden (left/right to browse, X to choose), pick a fruit, then open the
 * garden gate. Teaches select, pick up and open. No fail state.
 */
export const p2Garden: MissionDef = {
  id: meta.id,
  name: meta.name,
  contact: meta.contact,
  position: contactMarker('p2'),
  unlockedAfter: meta.unlockedAfter,
  reward: meta.reward,
  repeatable: meta.repeatable,
  build(ctx) {
    const game = ctx.game;
    const y = game.physics.groundHeightAt(EDEN.x, EDEN.z) ?? 0;
    const center: V3 = { x: EDEN.x, y, z: EDEN.z };
    const garden: Garden = { trees: [], animals: [], gate: null };
    const gateAt: V3 = { x: center.x, y, z: center.z - 16 };
    const outside: V3 = { x: center.x, y, z: center.z - 24 };

    const tick = (dt: number): void => {
      for (const a of garden.animals) a.update(dt);
      garden.gate?.update(dt);
    };
    const setup = action((c) => {
      teleportPlayer(c, center);
      c.game.time.setHour(9);
      garden.gate = new GardenGate(gateAt, 0);
      game.scene.add(garden.gate.root);
      c.onCleanup(() => {
        for (const t of garden.trees) {
          game.scene.remove(t.root);
          disposeTree(t.root);
        }
        for (const a of garden.animals) {
          game.scene.remove(a.root);
          disposeTree(a.root);
        }
        if (garden.gate) {
          game.scene.remove(garden.gate.root);
          disposeTree(garden.gate.root);
        }
      });
    });

    const steps: Objective[] = [
      cutscene({ id: 'p2_start', letterbox: false, steps: [{ dialogue: dialogue('p2_start') }] }),
      choose('tree', TREE_PICKS, (i, n) => {
        const def = FRUITS[i];
        const a = (n / TREE_PICKS) * Math.PI + 0.6;
        const t = new FruitTree(def, { x: center.x + Math.sin(a) * 7, y, z: center.z + Math.cos(a) * 7 });
        garden.trees.push(t);
        game.scene.add(t.root);
        return def.name;
      }),
      choose('animal', ANIMAL_PICKS, (i, n) => {
        const def = ANIMALS[i];
        const a = (n / ANIMAL_PICKS) * Math.PI + 3.6;
        const animal = new Animal(def, { x: center.x + Math.sin(a) * 6, y, z: center.z + Math.cos(a) * 6 });
        garden.animals.push(animal);
        game.scene.add(animal.root);
        return def.name;
      }),
      pickFruit(() => garden.trees),
      openGate(() => garden.gate),
      goto(outside, 3, 'Walk out through the ~y~gate~y~'),
      cutscene({ id: 'p2_done', letterbox: false, steps: [{ dialogue: dialogue('p2_done') }] }),
      // No chain into the Moses arc: it opens with a street encounter (ot1) that fires on
      // its own once the player walks out of the Wilderness into Egypt.
      action((c) => c.game.ui?.notify('Walk east into ~y~Egypt~y~. Keep your eyes open on the streets.', 'info')),
    ];
    // Animals wander and the gate swings while any step runs.
    return [setup, ...steps.map((o) => withTick(o, tick))];
  },
};

function withTick(inner: Objective, tick: (dt: number) => void): Objective {
  return {
    get text() {
      return inner.text;
    },
    set text(v: string) {
      inner.text = v;
    },
    blipKind: inner.blipKind,
    target: () => inner.target(),
    start: (ctx) => inner.start(ctx),
    update(ctx, dt) {
      tick(dt);
      return inner.update(ctx, dt);
    },
    skip: (ctx) => inner.skip(ctx),
    stop: (ctx) => inner.stop(ctx),
  };
}

/** Browse a list with left/right and choose with X (E / Enter). Spawns each choice. */
function choose(kind: 'tree' | 'animal', picks: number, spawn: (index: number, n: number) => string): Objective {
  const list = kind === 'tree' ? FRUITS : ANIMALS;
  let index = 0;
  let chosen = 0;
  const label = kind === 'tree' ? 'fruit tree' : 'animal';
  const obj = custom({
    text: '',
    start(ctx: MissionContext) {
      index = 0;
      chosen = 0;
      ctx.game.input.pushBlocker(BLOCKER);
    },
    update(ctx) {
      const input = ctx.game.input;
      if (input.wasPressed('KeyD') || input.wasPressed('ArrowRight')) index = (index + 1) % list.length;
      if (input.wasPressed('KeyA') || input.wasPressed('ArrowLeft')) index = (index + list.length - 1) % list.length;
      if (input.wasPressed('KeyE') || input.wasPressed('Enter')) {
        const name = spawn(index, chosen);
        chosen++;
        ctx.game.ui?.notify(`${name} placed in the garden`, 'info');
      }
      obj.text = `Choose a ${label} (${chosen + 1}/${picks}): ◀ ~y~${list[index].name}~y~ ▶ — press X to place it`;
      return chosen >= picks ? 'done' : 'running';
    },
    skip() {
      while (chosen < picks) spawn(chosen % list.length, chosen++);
    },
    stop(ctx) {
      ctx.game.input.popBlocker(BLOCKER);
    },
  });
  return obj;
}

function pickFruit(trees: () => FruitTree[]): Objective {
  let picked = false;
  return custom({
    text: 'Walk to a tree and press ~y~X~y~ to pick a fruit',
    target: () => trees()[0]?.at ?? null,
    start() {
      picked = false;
    },
    update(ctx) {
      const p = playerPos(ctx);
      if (p && (ctx.game.input.wasPressed('KeyE') || ctx.game.input.wasPressed('Enter'))) {
        for (const t of trees()) {
          if (horizontal(p, t.at) <= REACH && t.pick()) {
            picked = true;
            ctx.game.ui?.notify(`You picked a fruit from the ${t.def.name.toLowerCase()}`, 'info');
            break;
          }
        }
      }
      return picked ? 'done' : 'running';
    },
    skip() {
      trees()[0]?.pick();
      picked = true;
    },
  });
}

function openGate(gate: () => GardenGate | null): Objective {
  return custom({
    text: 'Press ~y~X~y~ at the garden gate to open it',
    target: () => gate()?.at ?? null,
    update(ctx) {
      const g = gate();
      if (!g) return 'done';
      const p = playerPos(ctx);
      if (p && !g.opening && horizontal(p, g.at) <= REACH && (ctx.game.input.wasPressed('KeyE') || ctx.game.input.wasPressed('Enter'))) {
        g.opening = true;
      }
      return g.isOpen ? 'done' : 'running';
    },
    skip() {
      const g = gate();
      if (g) {
        g.opening = true;
        g.update(10);
      }
    },
  });
}
