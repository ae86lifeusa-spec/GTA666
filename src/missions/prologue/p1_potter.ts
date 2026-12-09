import type { V3 } from '../../core/entities';
import { dialogue } from '../../data/dialogue';
import { STORY_BY_ID } from '../../data/story';
import { contactMarker } from '../helpers';
import { action, custom, teleportPlayer } from '../objectives';
import { cutscene } from '../objectivesWorld';
import type { MissionContext, MissionDef, Objective } from '../types';
import { ClayFigure, disposeTree } from './props';

const meta = STORY_BY_ID.get('p1')!;

/** Where God works the clay: the edge of the Wilderness, beside the future garden. */
export const POTTER_SPOT: V3 = { x: -905, y: 0, z: 236 };
/** Stick deflection that counts for calibration. */
const PUSH = 0.6;
/** Mouse pixels (or the right stick / right thumb equivalent) that count as a push. */
const LOOK_PUSH = 40;
/** Seconds of two-handed molding to finish the figure. */
const MOLD_SECONDS = 12;
const BLOCKER = 'potter';

type Dir = 'up' | 'down' | 'left' | 'right';

/**
 * Prologue 1 — The Potter (Genesis 2:7). You are God, forming man from the dust of the
 * ground. Doubles as control calibration: push the left stick (WASD, left thumb) in four
 * directions, then the right stick (mouse, right thumb drag), then work both together to
 * mold the clay into a man. No fail state.
 */
export const p1Potter: MissionDef = {
  id: meta.id,
  name: meta.name,
  contact: meta.contact,
  position: contactMarker('p1'),
  unlockedAfter: meta.unlockedAfter,
  reward: meta.reward,
  repeatable: meta.repeatable,
  next: 'p2',
  build(ctx) {
    const game = ctx.game;
    const ground = game.physics.groundHeightAt(POTTER_SPOT.x, POTTER_SPOT.z) ?? 0;
    const at: V3 = { x: POTTER_SPOT.x, y: ground, z: POTTER_SPOT.z };
    let figure: ClayFigure | null = null;

    const setup = action((c) => {
      // God is unseen: park the player out of the shot, behind the camera.
      teleportPlayer(c, { x: at.x, y: at.y, z: at.z + 14 });
      // Creation happens in morning light.
      c.game.time.setHour(8);
      figure = new ClayFigure(at);
      game.scene.add(figure.root);
      c.game.input.pushBlocker(BLOCKER);
      if (c.game.systems.has('camera')) {
        void c.game.camera.cinematic.moveTo({ x: at.x + 2.2, y: at.y + 2.2, z: at.z + 4.2 }, { x: at.x, y: at.y + 0.9, z: at.z }, 1.5);
      }
      c.onCleanup(() => {
        c.game.input.popBlocker(BLOCKER);
        if (c.game.systems.has('camera')) c.game.camera.cinematic.stop();
        c.game.ui?.progressBar.hide();
        if (figure) {
          game.scene.remove(figure.root);
          disposeTree(figure.root);
          figure = null;
        }
      });
    });

    return [
      setup,
      cutscene({ id: 'p1_start', letterbox: false, steps: [{ dialogue: dialogue('p1_start') }] }),
      calibrate('left', 'Calibrate: push the ~y~left stick~y~ (W A S D, or your left thumb) up, down, left and right'),
      calibrate('right', 'Calibrate: push the ~y~right stick~y~ (mouse, or drag your right thumb) up, down, left and right'),
      mold(() => figure),
      cutscene({ id: 'p1_breath', steps: [{ orbit: { center: { x: at.x, y: at.y + 1, z: at.z }, seconds: 2 } }, { dialogue: dialogue('p1_breath') }] }),
    ];
  },
};

function calibrate(stick: 'left' | 'right', text: string): Objective {
  const seen = new Set<Dir>();
  const acc = { x: 0, y: 0 };
  const axis = { x: 0, y: 0 };
  const obj = custom({
    text,
    start() {
      seen.clear();
      acc.x = acc.y = 0;
    },
    update(ctx: MissionContext) {
      const input = ctx.game.input;
      if (stick === 'left') {
        input.moveAxis(axis);
        if (axis.y > PUSH) seen.add('up');
        if (axis.y < -PUSH) seen.add('down');
        if (axis.x > PUSH) seen.add('right');
        if (axis.x < -PUSH) seen.add('left');
      } else {
        // Accumulate look movement; a sustained push in one direction counts.
        acc.x = acc.x * 0.9 + input.mouseDeltaX;
        acc.y = acc.y * 0.9 + input.mouseDeltaY;
        if (acc.y < -LOOK_PUSH) seen.add('up');
        if (acc.y > LOOK_PUSH) seen.add('down');
        if (acc.x > LOOK_PUSH) seen.add('right');
        if (acc.x < -LOOK_PUSH) seen.add('left');
      }
      obj.text = `${text} ~y~${seen.size}/4~y~`;
      return seen.size >= 4 ? 'done' : 'running';
    },
    skip() {
      for (const d of ['up', 'down', 'left', 'right'] as Dir[]) seen.add(d);
    },
  });
  return obj;
}

function mold(figure: () => ClayFigure | null): Objective {
  let progress = 0;
  let time = 0;
  const axis = { x: 0, y: 0 };
  return custom({
    text: 'Use ~y~both sticks together~y~ (or two thumbs) to shape man from the clay',
    start() {
      progress = 0;
      time = 0;
    },
    update(ctx, dt) {
      const input = ctx.game.input;
      input.moveAxis(axis);
      const left = Math.hypot(axis.x, axis.y);
      const right = Math.hypot(input.mouseDeltaX, input.mouseDeltaY);
      const both = left > 0.3 && right > 0.5;
      time += dt;
      const f = figure();
      if (f) {
        if (both) progress = Math.min(1, progress + dt / MOLD_SECONDS);
        f.set(progress);
        f.wobble(both ? 1 : 0, time);
        // The right hand turns the clay on the wheel.
        f.root.rotation.y += input.mouseDeltaX * 0.004;
      }
      ctx.game.ui?.progressBar.show('Shaping man from clay', progress);
      return progress >= 1 ? 'done' : 'running';
    },
    skip() {
      progress = 1;
      figure()?.set(1);
    },
    stop(ctx) {
      ctx.game.ui?.progressBar.hide();
      const f = figure();
      if (f) {
        f.wobble(0, 0);
        f.set(1);
      }
    },
  });
}
