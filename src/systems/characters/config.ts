import type { CharacterId } from '../../core/peers';

/** Dual-protagonist tunables (the Leonida design spec §15). */
export const CharactersConfig = {
  wheel: {
    key: 'KeyQ',
    timeScale: 0.2,
    /** Horizontal mouse travel that flips the selection (px). */
    selectThresholdPx: 40,
    blocker: 'characterWheel',
  },
  switch: {
    /** Camera rises this high above the character before the cut. */
    skyHeight: 120,
    upSeconds: 0.6,
    downSeconds: 0.6,
    blocker: 'characterSwitch',
    /** Where a never-used character waits: in front of the safehouse door. */
    defaultLandmark: 'safehouse',
    defaultDoorOffset: 5,
  },
  ability: {
    key: 'CapsLock',
    timeScale: 0.3,
    /** Real-time seconds the slow-mo lasts. */
    seconds: 4,
    rechargeSeconds: 60,
    /** Samson: peds this close get a head marker. */
    markerRange: 40,
    maxMarkers: 20,
    /** Delilah: damage multiplier until her next shot lands. */
    delilahDamage: 2,
    headHeight: 1.7,
  },
  stats: {
    delilah: { sprintMultiplier: 1.08, recoilMultiplier: 1, damageMultiplier: 1 },
    samson: { sprintMultiplier: 1, recoilMultiplier: 0.8, damageMultiplier: 1 },
  } satisfies Record<CharacterId, { sprintMultiplier: number; recoilMultiplier: number; damageMultiplier: number }>,
  names: { delilah: 'Delilah', samson: 'Samson' } satisfies Record<CharacterId, string>,
  traits: { delilah: 'Faster · Focus: 2x damage', samson: 'Steadier aim · Focus: marks heads' } satisfies Record<CharacterId, string>,
} as const;

export const CHARACTER_IDS: readonly CharacterId[] = ['delilah', 'samson'];
