import type { V3 } from '../core/entities';
import { dialogue } from '../data/dialogue';
import { STORY_BY_ID } from '../data/story';
import type { CutsceneDef } from '../systems/cutscene';
import { contactMarker, doorFront } from './helpers';
import { action, custom, teleportPlayer } from './objectives';
import { cutscene } from './objectivesWorld';
import type { MissionDef } from './types';

const meta = STORY_BY_ID.get('ot2')!;

/**
 * Old Testament 2 — The Burning Bush (Exodus 3): the tutorial template.
 * Moses walks to the bush on the Wilderness edge; the bush burns but is not
 * consumed. Teaches movement, camera, sprint and jump. No fail state.
 *
 * The bush itself is fire particles only (no bush mesh exists yet): a burst
 * every 0.25 s while the player walks in, and re-ignited by cutscene hooks so
 * it is still burning through the orbit and the dialogue.
 */
export const ot2BurningBush: MissionDef = {
  id: meta.id,
  name: meta.name,
  contact: meta.contact,
  position: contactMarker('ot2'),
  unlockedAfter: meta.unlockedAfter,
  reward: meta.reward,
  repeatable: meta.repeatable,
  build(ctx) {
    // The bush: 60 m out from the Marsh Camp door, on the Wilderness edge.
    const bush: V3 = doorFront('mud_club', 60);
    const burn = (game: typeof ctx.game): void => {
      game.particles?.emit('fire', { x: bush.x, y: bush.y + 0.6, z: bush.z }, { scale: 2 });
      game.particles?.emit('fire', { x: bush.x, y: bush.y + 1.4, z: bush.z }, { scale: 1.4 });
    };
    const scene: CutsceneDef = {
      id: 'ot2_bush',
      steps: [
        { run: (game) => burn(game) },
        { orbit: { center: { x: bush.x, y: bush.y + 1.2, z: bush.z }, seconds: 2 } },
        { run: (game) => burn(game) },
        { dialogue: dialogue('ot2_bush') },
        { run: (game) => burn(game) },
      ],
    };
    let timer = 0;
    return [
      action((c) => {
        teleportPlayer(c, doorFront('mud_club', 12));
        c.game.ui?.notify('Walk to the ~y~burning bush~y~ — WASD to move, Shift to sprint, Space to jump', 'info');
      }),
      custom({
        text: 'Walk to the ~y~burning bush~y~',
        target: () => bush,
        update(c, dt) {
          timer += dt;
          if (timer >= 0.25) {
            timer = 0;
            burn(c.game);
          }
          const p = c.game.systems.has('player') ? c.game.player.position : null;
          if (!p) return 'running';
          const dx = p.x - bush.x;
          const dz = p.z - bush.z;
          return Math.hypot(dx, dz) <= 5 ? 'done' : 'running';
        },
        skip(c) {
          teleportPlayer(c, { x: bush.x, y: bush.y, z: bush.z - 3 });
        },
      }),
      cutscene(scene),
      action((c) => {
        c.game.ui?.notify('The bush burns — and is not consumed.', 'info');
      }),
    ];
  },
};
