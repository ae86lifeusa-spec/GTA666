import type { IPed, PedBrain, PedContext, V3 } from '../core/entities';
import { dialogue } from '../data/dialogue';
import { DISTRICT_BY_ID, rectContains } from '../data/districts';
import { STORY_BY_ID } from '../data/story';
import { contactMarker, forwardOf, sceneOrbit, sceneTalk, sidewalkNear, spawnPed } from './helpers';
import { action, custom, kill, playerPos, teleportPlayer } from './objectives';
import { cutscene } from './objectivesWorld';
import type { MissionContext, MissionDef } from './types';

const meta = STORY_BY_ID.get('ot1')!;

/** How far ahead of Moses the beating starts (m). */
const SCENE_AHEAD = 22;
/** Seconds Moses must hold ✕ / E over the body to cover it with sand. */
const BURY_SECONDS = 2;
const BURY_RANGE = 2.6;
const WANTED_AFTER_TALK = 3;
/** Prompt keycap: the button to hold. */
const PROMPT_KEY = '✕ / E';
const MIDIAN = DISTRICT_BY_ID.wilderness.rect;

/** Taskmaster: stands over the Hebrew and keeps striking him until someone stops it. */
class TaskmasterBrain implements PedBrain {
  private beat = 0;
  constructor(
    private readonly victim: () => IPed | null,
    private readonly onHit: (at: V3) => void,
  ) {}

  update(ped: IPed, _ctx: PedContext, dt: number): void {
    ped.state = 'scripted';
    const v = this.victim();
    if (!v || !v.isAlive) {
      ped.stop();
      return;
    }
    const d = Math.hypot(v.position.x - ped.position.x, v.position.z - ped.position.z);
    if (d > 1.4) {
      ped.moveToward(v.position, 2);
      return;
    }
    ped.stop();
    ped.face(v.position);
    this.beat += dt;
    if (this.beat >= 0.9) {
      this.beat = 0;
      this.onHit(v.position);
    }
  }
}

/** The Hebrew: cowers while beaten, runs off once the taskmaster is down. */
class SlaveBrain implements PedBrain {
  constructor(private readonly free: () => boolean) {}

  update(ped: IPed, ctx: PedContext): void {
    ped.state = 'scripted';
    if (!this.free()) {
      ped.handsUp = true;
      ped.stop();
      return;
    }
    ped.handsUp = false;
    const away = { x: ped.position.x * 2 - ctx.playerPosition.x, y: ped.position.y, z: ped.position.z * 2 - ctx.playerPosition.z };
    ped.moveToward(away, 5);
  }
}

/**
 * Old Testament 1 — Moses and the Egyptian (Exodus 2:11–15). A street encounter, not a
 * marker mission: once the prologue is done it fires on its own while Moses walks the
 * city. He sees an Egyptian beating a Hebrew, looks this way and that way, kills him,
 * hides the body in the sand, is found out the next day and flees to Midian (the Wilderness).
 */
export const ot1Egyptian: MissionDef = {
  id: meta.id,
  name: meta.name,
  contact: meta.contact,
  position: contactMarker('ot1'),
  unlockedAfter: meta.unlockedAfter,
  reward: meta.reward,
  repeatable: meta.repeatable,
  encounter: { minDelay: 20, maxDelay: 60, notIn: ['wilderness'] },
  build(ctx) {
    let egyptian: IPed | null = null;
    let hebrew: IPed | null = null;
    let body: V3 | null = null;
    let freed = false;
    let buried = 0;
    let skipped = false;

    const hit = (at: V3): void => {
      ctx.game.particles?.emit('blood', { x: at.x, y: at.y + 1.3, z: at.z });
    };

    return [
      action((c) => {
        const here = scenePoint(c);
        hebrew = spawnPed(c, 'israelite', here, { brain: new SlaveBrain(() => freed) });
        egyptian = spawnPed(c, 'egyptian', forwardOf(here, 0, 1.2), { brain: new TaskmasterBrain(() => hebrew, hit) });
      }),
      cutscene(() => sceneOrbit('ot1_seen', egyptian?.position ?? scenePoint(ctx), dialogue('ot1_seen'))),
      kill(() => (egyptian ? [egyptian] : []), 'Look this way and that way, then strike down the ~r~Egyptian~r~'),
      action((c) => {
        freed = true;
        const e = egyptian as IPed | null;
        body = e ? { x: e.position.x, y: e.position.y, z: e.position.z } : playerPos(c);
        // No one saw it: whatever heat the kill drew is gone.
        c.game.wanted?.clear('ot1_unseen');
      }),
      custom({
        text: 'Hide the body in the ~y~sand~y~ (hold ✕ / E)',
        target: () => body,
        start() {
          buried = 0;
          skipped = false;
        },
        update(c, dt) {
          if (skipped) return 'done';
          const p = playerPos(c);
          if (!p || !body) return 'running';
          const near = Math.hypot(p.x - body.x, p.z - body.z) <= BURY_RANGE;
          if (!near) {
            buried = 0;
            c.game.ui?.clearPrompt(PROMPT_KEY);
            return 'running';
          }
          const holding = c.game.input.isDown('KeyE') || c.game.input.isDown('KeyF');
          buried = holding ? buried + dt : 0;
          c.game.ui?.prompt(PROMPT_KEY, `Hold to hide him in the sand ${Math.min(100, Math.round((buried / BURY_SECONDS) * 100))}%`);
          if (holding && Math.random() < 0.3) c.game.particles?.emit('dust', { x: body.x, y: body.y + 0.2, z: body.z });
          if (buried < BURY_SECONDS) return 'running';
          c.game.ui?.clearPrompt(PROMPT_KEY);
          return 'done';
        },
        stop(c) {
          c.game.ui?.clearPrompt(PROMPT_KEY);
        },
        skip(c) {
          skipped = true;
          c.game.ui?.clearPrompt(PROMPT_KEY);
        },
      }),
      action((c) => {
        if (body) for (let i = 0; i < 4; i++) c.game.particles?.emit('dust', { x: body.x, y: body.y + 0.2, z: body.z }, { scale: 1.5 });
        if (egyptian) c.game.peds?.despawn(egyptian);
        if (hebrew?.isAlive) c.game.peds?.despawn(hebrew);
        c.game.ui?.notify('The body is hidden. No one saw.', 'info');
      }),
      cutscene(sceneTalk('ot1_next_day', dialogue('ot1_next_day'))),
      action((c) => {
        c.game.wanted?.setLevel(WANTED_AFTER_TALK);
        c.game.ui?.notify('Pharaoh seeks to kill you', 'warning');
      }),
      custom({
        text: 'Flee from Pharaoh to ~y~Midian~y~ in the Wilderness',
        target: () => midianPoint(ctx),
        update(c) {
          const p = playerPos(c);
          return p && rectContains(MIDIAN, p.x, p.z) ? 'done' : 'running';
        },
        skip(c) {
          teleportPlayer(c, midianPoint(c));
        },
      }),
      action((c) => {
        c.game.wanted?.clear('ot1_midian');
        c.game.ui?.notify('Pharaoh\'s men will not follow you into Midian', 'info');
      }),
      cutscene(sceneTalk('ot1_midian', dialogue('ot1_midian'))),
    ];
  },
};

/** A sidewalk spot a little way ahead of the player (or by the marker when no player). */
function scenePoint(ctx: MissionContext): V3 {
  const game = ctx.game;
  if (!game.systems.has('player')) return contactMarker('ot1');
  const p = game.player.position;
  return sidewalkNear(game, forwardOf(p, game.player.heading, SCENE_AHEAD));
}

/** Nearest edge point of the Wilderness, a few meters inside. */
function midianPoint(ctx: MissionContext): V3 {
  const p = playerPos(ctx) ?? contactMarker('ot1');
  const z = Math.min(MIDIAN.z1 - 20, Math.max(MIDIAN.z0 + 20, p.z));
  return { x: MIDIAN.x1 - 10, y: 0, z };
}
