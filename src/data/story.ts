/**
 * Story data (the Leonida design spec §14): the eight missions plus the post-finale jobs.
 * Beats live in `src/missions/m*.ts`; this table holds what the phone, the map and
 * the mission list need without loading any mission code.
 */
export type ContactId = 'samson' | 'ezer' | 'achan' | 'laban' | 'moses' | 'creator';

export interface ContactDef {
  id: ContactId;
  name: string;
  /** Landmark whose door the contact hangs out at. */
  landmarkId: string;
  /** Meters from the door along the door heading where the marker sits (keeps the E prompt off the door). */
  doorOffset: number;
}

export const CONTACTS: Record<ContactId, ContactDef> = {
  samson: { id: 'samson', name: 'Samson', landmarkId: 'safehouse', doorOffset: 6 },
  ezer: { id: 'ezer', name: 'Ezer the Fence', landmarkId: 'chop_shop', doorOffset: 7 },
  achan: { id: 'achan', name: 'Achan', landmarkId: 'waffle_hut', doorOffset: 6 },
  laban: { id: 'laban', name: 'Laban', landmarkId: 'casino', doorOffset: 7 },
  /** BIBLE VI: Moses, at the edge of the Wilderness — the Burning Bush. */
  creator: { id: 'creator', name: 'The Potter', landmarkId: 'mud_club', doorOffset: 40 },
  moses: { id: 'moses', name: 'Moses', landmarkId: 'mud_club', doorOffset: 6 },
};

export interface StoryMissionDef {
  id: string;
  name: string;
  contact: ContactId;
  /** Overrides the contact's landmark for the marker (mission 1 starts at the prison gate). */
  markerLandmarkId?: string;
  markerOffset?: number;
  unlockedAfter?: string;
  /** Base cash reward; some missions compute the final amount from what happened. */
  reward: number;
  repeatable: boolean;
  /** One-line pitch for the phone contact list. */
  blurb: string;
}

export const STORY_MISSIONS: readonly StoryMissionDef[] = [
  { id: 'p1', name: 'The Potter', contact: 'creator', markerLandmarkId: 'mud_club', markerOffset: 40, reward: 0, repeatable: false, blurb: 'In the beginning: shape man from the dust of the ground.' },
  { id: 'p2', name: 'The Garden', contact: 'creator', unlockedAfter: 'p1', markerLandmarkId: 'mud_club', markerOffset: 44, reward: 0, repeatable: false, blurb: 'Plant Eden: choose its trees and animals, then open the gate.' },
  { id: 'ot1', name: 'Moses and the Egyptian', contact: 'moses', unlockedAfter: 'p2', markerLandmarkId: 'store_goshen', markerOffset: 10, reward: 0, repeatable: false, blurb: 'A street event: an Egyptian is beating a Hebrew. Moses looks this way and that way.' },
  { id: 'ot2', name: 'The Burning Bush', contact: 'moses', unlockedAfter: 'ot1', markerLandmarkId: 'mud_club', markerOffset: 8, reward: 100, repeatable: false, blurb: 'Moses, tending the flock in Midian, sees a bush that burns — and is not consumed.' },
  { id: 'ot3', name: 'The Exodus', contact: 'moses', unlockedAfter: 'ot2', markerLandmarkId: 'prison', markerOffset: 30, reward: 500, repeatable: false, blurb: "Egypt is broken. Arm yourself, take Pharaoh's horses and lead the people through the Red Sea." },
  { id: 'm1', name: 'Out of Prison', contact: 'samson', markerLandmarkId: 'prison', markerOffset: 8, reward: 500, repeatable: false, blurb: "Delilah walks out of Pharaoh's prison. Samson is waiting." },
  { id: 'm2', name: 'Well Money', contact: 'samson', unlockedAfter: 'm1', reward: 300, repeatable: false, blurb: "We're broke. The well in Goshen isn't." },
  { id: 'm3', name: 'Repo', contact: 'ezer', unlockedAfter: 'm2', reward: 1500, repeatable: false, blurb: 'A swift cart outside an inn on the Shore has a new owner.' },
  { id: 'm4', name: 'Bad Debt', contact: 'ezer', unlockedAfter: 'm3', reward: 800, repeatable: false, blurb: 'A debtor in the Lower City owes Ezer. Collect.' },
  { id: 'm5', name: 'Marsh Camp', contact: 'achan', unlockedAfter: 'm4', reward: 2000, repeatable: false, blurb: 'Run a bundle out to the Marsh Camp in the Wilderness.' },
  { id: 'm6', name: 'High Roller', contact: 'laban', unlockedAfter: 'm5', reward: 2500, repeatable: false, blurb: 'Meet the inside man at the dice house. Win big.' },
  { id: 'm7', name: 'Heat', contact: 'laban', unlockedAfter: 'm6', reward: 1000, repeatable: false, blurb: 'Find out how hard Rome really hits back.' },
  { id: 'm8', name: 'The Score', contact: 'samson', unlockedAfter: 'm7', reward: 25000, repeatable: false, blurb: 'The Goldsmith. Samson. One shot.' },
  { id: 'job_chopshop', name: 'Wanted Wheels', contact: 'ezer', unlockedAfter: 'm8', reward: 3000, repeatable: true, blurb: "Bring Ezer today's wanted ride." },
  { id: 'job_robbery', name: 'Register Run', contact: 'achan', unlockedAfter: 'm8', reward: 500, repeatable: true, blurb: 'Knock over any stall and get away clean.' },
];

export const STORY_BY_ID: ReadonlyMap<string, StoryMissionDef> = new Map(STORY_MISSIONS.map((m) => [m.id, m]));

/** Story order used for unlock checks and the "next mission" hint. */
export const STORY_ORDER: readonly string[] = STORY_MISSIONS.filter((m) => !m.repeatable).map((m) => m.id);
