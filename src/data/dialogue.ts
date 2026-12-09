import type { DialogueLine } from '../core/peers';

/**
 * Every cutscene / mission line, keyed by scene. Speaker names match `nameColor()`
 * in the UI so Delilah is pink and Samson cyan. Lines without `seconds` use reading time.
 */
export const DIALOGUE = {
  p1_start: [
    { speaker: 'The Voice', text: 'In the beginning there was dust, and water rising from the ground.' },
    { speaker: 'The Voice', text: 'Take the clay in both hands. Let us make man in our image.' },
  ],
  p1_breath: [
    { speaker: 'The Voice', text: 'Now, the breath of life.' },
    { speaker: 'Adam', text: '...I am.' },
  ],
  p2_start: [
    { speaker: 'The Voice', text: 'A garden in Eden, eastward. Fill it as you will, Adam.' },
  ],
  p2_done: [
    { speaker: 'Adam', text: 'The world beyond the gate is wide.' },
    { speaker: 'The Voice', text: 'Go out. Generations will walk this road before your people stand at the sea.' },
  ],
  // Old Testament 1 — Moses and the Egyptian (Exodus 2:11-15). Told straight, in plain words.
  ot1_seen: [
    { speaker: 'Moses', text: 'An Egyptian, beating one of my own people.' },
    { speaker: 'Moses', text: 'This way... that way. No one is watching.' },
  ],
  ot1_next_day: [
    { speaker: 'Moses', text: 'Two Hebrews fighting each other now. Why do you strike your own brother?' },
    { speaker: 'Hebrew', text: 'Who made you a prince and a judge over us? Will you kill me like you killed the Egyptian?' },
    { speaker: 'Moses', text: 'So it is known.' },
    { speaker: 'Hebrew', text: "Pharaoh has heard. He wants you dead." },
  ],
  ot1_midian: [
    { speaker: 'Moses', text: 'Midian. A well, a flock, and nobody here who knows my face.' },
    { speaker: 'Moses', text: 'I will keep sheep in the wilderness.' },
  ],
  ot3_start: [
    { speaker: 'Elder', text: 'The firstborn of Egypt are dead. Pharaoh says go. By morning he will say otherwise.' },
    { speaker: 'Moses', text: 'Then we go tonight. I need a staff, and we need horses.' },
    { speaker: 'Elder', text: 'Acacia wood by the fields. The smith at the well has bronze. The horses are in Pharaoh\'s stables, behind his guards.' },
  ],
  ot3_sea: [
    { speaker: 'Moses', text: 'The sea in front. Chariots behind.' },
    { speaker: 'Moses', text: 'Stand firm. Watch.' },
  ],
  ot3_done: [
    { speaker: 'Moses', text: 'The water has taken them. Not one chariot is left.' },
    { speaker: 'Elder', text: 'We are free. Where now?' },
    { speaker: 'Moses', text: 'The mountain. Something is waiting there.' },
  ],
  // Old Testament 2 — The Burning Bush (Exodus 3). Wording follows the design doc:
  // the bush burns and is not consumed; you are called, not chasing a score.
  ot2_bush: [
    { speaker: 'Moses', text: 'The bush burns — and is not consumed.' },
    { speaker: 'The Voice', text: 'Moses. You are called, not chasing a score.' },
    { speaker: 'Moses', text: 'Then I will go.' },
  ],
  m1_gate: [
    { speaker: 'Samson', text: 'Two years in Pharaoh\'s prison. You look good for two years.' },
    { speaker: 'Delilah', text: "Don't. Just drive." },
    { speaker: 'Samson', text: 'Swift cart, fresh horse, no brand on it. Welcome back to the Land.' },
  ],
  m1_safehouse: [
    { speaker: 'Samson', text: "It's not much. Lower City rent, Lower City walls." },
    { speaker: 'Delilah', text: "It's got a door that bars from the inside. That's plenty." },
    { speaker: 'Samson', text: 'Sleep. Tomorrow we figure out silver.' },
  ],
  m2_start: [
    { speaker: 'Samson', text: "We're broke. Counting-copper-coins broke." },
    { speaker: 'Delilah', text: 'The well out in Goshen. One water-seller, one strongbox.' },
    { speaker: 'Samson', text: 'I hold the door. You do the talking. Show the blade, take the purse, we walk.' },
  ],
  m2_done: [
    { speaker: 'Samson', text: 'Told you. Easy silver.' },
    { speaker: 'Delilah', text: 'Two stars of guards on our heels is not easy silver, Samson.' },
  ],
  m3_start: [
    { speaker: 'Ezer the Fence', text: 'Ezer. I turn carts into coin and questions into silence.' },
    { speaker: 'Ezer the Fence', text: 'A red swift cart outside an inn on the Shore. Bring it here in one piece, without a tail.' },
    { speaker: 'Delilah', text: 'And the owner?' },
    { speaker: 'Ezer the Fence', text: 'A tax collector. Nobody on the Shore will weep for him.' },
  ],
  m3_done: [{ speaker: 'Ezer the Fence', text: 'Clean. You want more work, you know where the harbor is.' }],
  m4_start: [
    { speaker: 'Ezer the Fence', text: 'A man in the Lower City owes me eight hundred shekels and thinks I forgot.' },
    { speaker: 'Ezer the Fence', text: "Remind him. Scare him, break him, I don't care. Just make him remember." },
    { speaker: 'Delilah', text: 'Scaring is cheaper.' },
  ],
  m4_intimidated: [{ speaker: 'Ezer the Fence', text: 'He paid. Weeping, but he paid. Good work.' }],
  m4_killed: [{ speaker: 'Ezer the Fence', text: 'Dead men pay slow, but the message got around. Here.' }],
  m5_start: [
    { speaker: 'Achan', text: 'Achan. The tavern is a front. The plunder is the business.' },
    { speaker: 'Achan', text: "Take this bundle out to the Marsh Camp in the Wilderness. Don't open it." },
    { speaker: 'Delilah', text: "What's in it?" },
    { speaker: 'Achan', text: 'Reasons not to open it.' },
  ],
  m5_ambush: [
    { speaker: 'Delilah', text: "That's not the camp's welcome party." },
    { speaker: 'Achan', text: 'Weapons are in the cart. Hold them off, then take the ox cart and go!' },
  ],
  m5_done: [{ speaker: 'Achan', text: "You're still breathing. Around here that counts as a reference." }],
  m6_start: [
    { speaker: 'Laban', text: 'Laban. I keep the dice house. I know where every shekel in this building sleeps.' },
    { speaker: 'Laban', text: 'Prove you can keep your head at a table. Walk out two thousand up and we talk about something bigger.' },
    { speaker: 'Delilah', text: 'And if I lose?' },
    { speaker: 'Laban', text: "Then you're just another pilgrim." },
  ],
  m6_done: [{ speaker: 'Laban', text: 'Two thousand. Cool hands. Come see me again; I have a goldsmith in mind.' }],
  m7_start: [
    { speaker: 'Laban', text: 'Before the big one I need to know what Rome sends when you really anger them.' },
    { speaker: 'Laban', text: 'Four stars, three minutes on your feet, then vanish. I pay per star you survive.' },
    { speaker: 'Delilah', text: "You're mad." },
    { speaker: 'Laban', text: "I'm thorough." },
  ],
  m7_done: [{ speaker: 'Laban', text: 'Legionaries, cavalry, and you still walked away. Good. Then we are ready.' }],
  m8_start: [
    { speaker: 'Samson', text: 'The Goldsmith. Jerusalem. Laban bribes the watch for ninety heartbeats.' },
    { speaker: 'Delilah', text: 'Guards?' },
    { speaker: 'Samson', text: 'Two. We grab what we can, then it is five stars all the way to the harbor. A boat is waiting.' },
    { speaker: 'Delilah', text: 'After this we are done, Samson.' },
    { speaker: 'Samson', text: 'After this we are rich.' },
  ],
  m8_end: [
    { speaker: 'Samson', text: 'Twenty-five thousand shekels. And nobody followed us to the water.' },
    { speaker: 'Delilah', text: 'The Land looks better from out here.' },
    { speaker: 'Samson', text: 'Everything does.' },
  ],
  job_chopshop: [{ speaker: 'Ezer the Fence', text: "The board says what I'm paying double for today. Bring me one." }],
  job_robbery: [{ speaker: 'Achan', text: 'Any strongbox in the city. Empty it, lose the guards, come back.' }],
} satisfies Record<string, DialogueLine[]>;

export type DialogueKey = keyof typeof DIALOGUE;

export function dialogue(key: DialogueKey): DialogueLine[] {
  return DIALOGUE[key];
}
