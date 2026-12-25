import type { PlayerId } from './types';

/*
 * The Mischief deck: 42 shared event cards (experimental "Mischief" mode).
 *
 *   - Each player draws one at the start of their own turn, holding at most 3.
 *     You see your own Mischief cards; your rival sees only how many you hold.
 *   - Once per turn you may reveal one. Your rival may cancel it by throwing
 *     away two of their own Mischief cards (no counter to a cancel).
 *   - Ill Omens go off the moment they are drawn, against whoever drew them.
 *     The drawer may avert one by throwing away two other Mischief cards.
 *   - Revealed, cancelled and sacrificed cards go to a shared discard pile,
 *     which is reshuffled when the draw pile runs out.
 *
 * Distribution (owner's brief): 12 boons, 8 omens, 12 global, 6 against the
 * leader, 4 for the underdog. Cards are data: effects are small ops applied by
 * the engine with its usual resource, damage and Age helpers.
 */

export type MischiefKind = 'boon' | 'omen' | 'global' | 'leader' | 'underdog';

/** What a leader/underdog card compares. A tie means no effect (no seat bias). */
export type MischiefMetric = 'farms' | 'army' | 'prosperity' | 'stability' | 'progress';

export type MischiefWho = 'self' | 'both' | { most: MischiefMetric } | { least: MischiefMetric };

export type MischiefOp =
  | { op: 'res'; res: 'prosperity' | 'progress' | 'stability' | 'momentum'; amount: number }
  /** Food kept in the granaries for next turn (eaten first, the rest sold). */
  | { op: 'food'; amount: number }
  /** Prosperity moves from the revealer to the rival. */
  | { op: 'toll'; amount: number }
  /** The strongest unit(s) take damage this turn (damage that reaches their Health kills). */
  | { op: 'wound'; amount: number; count: number }
  /** The strongest ready unit is exhausted: it cannot attack this turn. */
  | { op: 'exhaust' }
  /** One unit that has already attacked this turn may attack again. */
  | { op: 'rally' }
  /** Every unit gets +N Strength this turn. */
  | { op: 'buff'; amount: number }
  /** Draw one card from a deck (if the hand has room). */
  | { op: 'draw'; deck: 'civ' | 'mil' };

export interface MischiefDef {
  id: string;
  name: string;
  kind: MischiefKind;
  who: MischiefWho;
  ops: MischiefOp[];
  text: string;
  /** Short line of colour for the card. */
  flavor: string;
}

const R = (res: 'prosperity' | 'progress' | 'stability' | 'momentum', amount: number): MischiefOp => ({ op: 'res', res, amount });

export const MISCHIEF_CARDS: MischiefDef[] = [
  // ---- Boons: good for whoever reveals them (12)
  { id: 'M01', name: 'Wandering Merchant', kind: 'boon', who: 'self', ops: [R('prosperity', 3)], text: 'You gain 3 Prosperity.', flavor: 'A stranger with a heavy pack and good prices.' },
  { id: 'M02', name: 'Hidden Granary', kind: 'boon', who: 'self', ops: [{ op: 'food', amount: 2 }], text: 'You store 2 extra Food for next turn.', flavor: 'Sealed jars of grain, forgotten under the floor.' },
  { id: 'M03', name: 'Ancient Manuscript', kind: 'boon', who: 'self', ops: [R('progress', 2)], text: 'You gain 2 Progress.', flavor: 'Old knowledge, newly read.' },
  { id: 'M04', name: 'Festival of Hope', kind: 'boon', who: 'self', ops: [R('stability', 2)], text: 'Your city gains 2 Stability.', flavor: 'Music in the streets until dawn.' },
  { id: 'M05', name: 'Inspired Commander', kind: 'boon', who: 'self', ops: [R('momentum', 1)], text: 'You gain 1 Momentum.', flavor: 'A voice the soldiers will follow.' },
  { id: 'M06', name: 'Volunteer Militia', kind: 'boon', who: 'self', ops: [{ op: 'rally' }], text: 'One of your units that has already attacked this turn may attack again.', flavor: 'Fresh arms take up the spears of the tired.' },
  { id: 'M07', name: 'Traveling Artisan', kind: 'boon', who: 'self', ops: [{ op: 'draw', deck: 'civ' }], text: 'You draw a Civilization card.', flavor: 'Skilled hands looking for a city to build.' },
  { id: 'M08', name: 'Veteran Wanderer', kind: 'boon', who: 'self', ops: [{ op: 'draw', deck: 'mil' }], text: 'You draw a Military card.', flavor: 'An old soldier, still sharp.' },
  { id: 'M09', name: 'Buried Treasure', kind: 'boon', who: 'self', ops: [R('prosperity', 4)], text: 'You gain 4 Prosperity.', flavor: 'The ploughshare struck something that rang.' },
  { id: 'M10', name: 'Rousing Song', kind: 'boon', who: 'self', ops: [{ op: 'buff', amount: 1 }], text: 'Your units get +1 Strength this turn.', flavor: 'An old marching song, sung by everyone.' },
  { id: 'M11', name: 'Unexpected Tribute', kind: 'boon', who: 'self', ops: [R('prosperity', 2), R('stability', 1)], text: 'You gain 2 Prosperity and your city 1 Stability.', flavor: 'Gifts from a neighbour who would rather be friends.' },
  { id: 'M12', name: 'Lucky Discovery', kind: 'boon', who: 'self', ops: [R('progress', 1), R('momentum', 1)], text: 'You gain 1 Progress and 1 Momentum.', flavor: 'A child finds a better way to do it.' },

  // ---- Ill Omens: go off when drawn, against whoever drew them (8)
  { id: 'M13', name: 'Pickpockets', kind: 'omen', who: 'self', ops: [R('prosperity', -3)], text: 'Ill Omen: you lose 3 Prosperity.', flavor: 'Busy markets, light fingers.' },
  { id: 'M14', name: 'Spoiled Stores', kind: 'omen', who: 'self', ops: [{ op: 'food', amount: -2 }], text: 'Ill Omen: you lose up to 2 stored Food.', flavor: 'Damp got into the granary.' },
  { id: 'M15', name: 'False Prophet', kind: 'omen', who: 'self', ops: [R('stability', -2)], text: 'Ill Omen: your city loses 2 Stability.', flavor: 'He spoke well, and wrongly.' },
  { id: 'M16', name: 'Broken Tablets', kind: 'omen', who: 'self', ops: [R('progress', -2)], text: 'Ill Omen: you lose up to 2 Progress (never back an Age).', flavor: 'A shelf gave way in the archive.' },
  { id: 'M17', name: 'Desertion', kind: 'omen', who: 'self', ops: [{ op: 'wound', amount: 2, count: 1 }], text: 'Ill Omen: your strongest unit takes 2 damage this turn.', flavor: 'Some slipped away in the night.' },
  { id: 'M18', name: 'Fool’s Errand', kind: 'omen', who: 'self', ops: [R('momentum', -2)], text: 'Ill Omen: you lose up to 2 Momentum.', flavor: 'Everyone marched the wrong way for a day.' },
  { id: 'M19', name: 'Trickster’s Toll', kind: 'omen', who: 'self', ops: [{ op: 'toll', amount: 2 }], text: 'Ill Omen: up to 2 of your Prosperity goes to your rival.', flavor: 'The bridge-keeper works for the other side.' },
  { id: 'M20', name: 'Sudden Illness', kind: 'omen', who: 'self', ops: [{ op: 'exhaust' }], text: 'Ill Omen: your strongest ready unit cannot attack this turn.', flavor: 'A fever in the barracks.' },

  // ---- Global: both sides (12)
  { id: 'M21', name: 'Bountiful Harvest', kind: 'global', who: 'both', ops: [{ op: 'food', amount: 2 }], text: 'Both sides store 2 extra Food for next turn.', flavor: 'Rain at the right time, for once.' },
  { id: 'M22', name: 'Trade Winds', kind: 'global', who: 'both', ops: [R('prosperity', 2)], text: 'Both sides gain 2 Prosperity.', flavor: 'Every sail is full.' },
  { id: 'M23', name: 'Festival of Peace', kind: 'global', who: 'both', ops: [R('stability', 2)], text: 'Both cities gain 2 Stability.', flavor: 'For a day, the river is only a river.' },
  { id: 'M24', name: 'Great Flood', kind: 'global', who: 'both', ops: [{ op: 'food', amount: -2 }], text: 'Both sides lose up to 2 stored Food.', flavor: 'The river rose over both banks.' },
  { id: 'M25', name: 'Dust Storm', kind: 'global', who: 'both', ops: [R('prosperity', -2)], text: 'Both sides lose up to 2 Prosperity.', flavor: 'Roads closed, markets empty.' },
  { id: 'M26', name: 'Shared Discovery', kind: 'global', who: 'both', ops: [R('progress', 1)], text: 'Both sides gain 1 Progress.', flavor: 'An idea crosses the river faster than any army.' },
  { id: 'M27', name: 'Wandering Healers', kind: 'global', who: 'both', ops: [R('stability', 1)], text: 'Both cities gain 1 Stability.', flavor: 'They ask no one which side they are on.' },
  { id: 'M28', name: 'Sacred Omen', kind: 'global', who: 'both', ops: [R('momentum', 1)], text: 'Both sides gain 1 Momentum.', flavor: 'A sign in the sky, read differently on each bank.' },
  { id: 'M29', name: 'Mercenary Rumors', kind: 'global', who: 'both', ops: [{ op: 'draw', deck: 'mil' }], text: 'Both sides draw a Military card.', flavor: 'Swords for hire, on both banks.' },
  { id: 'M30', name: 'Traveling Scholars', kind: 'global', who: 'both', ops: [{ op: 'draw', deck: 'civ' }], text: 'Both sides draw a Civilization card.', flavor: 'They teach whoever feeds them.' },
  { id: 'M31', name: 'Eclipse', kind: 'global', who: 'both', ops: [R('momentum', -1)], text: 'Both sides lose up to 1 Momentum.', flavor: 'At noon, darkness. Everyone stops.' },
  { id: 'M32', name: 'Earth Tremor', kind: 'global', who: 'both', ops: [R('stability', -1)], text: 'Both cities lose 1 Stability.', flavor: 'Cracks in every wall.' },

  // ---- Against the leader: the side ahead in something is knocked back (6)
  { id: 'M33', name: 'Locust Swarm', kind: 'leader', who: { most: 'farms' }, ops: [{ op: 'food', amount: -3 }, R('prosperity', -1)], text: 'The side with more working Farms loses up to 3 stored Food and 1 Prosperity.', flavor: 'They come for the greenest fields first.' },
  { id: 'M34', name: 'Mutiny', kind: 'leader', who: { most: 'army' }, ops: [{ op: 'wound', amount: 3, count: 1 }], text: 'The side with the stronger army: its strongest unit takes 3 damage this turn.', flavor: 'The biggest army has the most complaints.' },
  { id: 'M35', name: 'Bandit Raid', kind: 'leader', who: { most: 'prosperity' }, ops: [R('prosperity', -4)], text: 'The richer side loses up to 4 Prosperity.', flavor: 'Bandits know where the gold is.' },
  { id: 'M36', name: 'Border Skirmish', kind: 'leader', who: { most: 'army' }, ops: [{ op: 'wound', amount: 1, count: 2 }], text: 'The side with the stronger army: its two strongest units take 1 damage this turn.', flavor: 'Raiders from the hills test the strongest camp.' },
  { id: 'M37', name: 'Palace Intrigue', kind: 'leader', who: { most: 'stability' }, ops: [R('stability', -2)], text: 'The steadier city loses 2 Stability.', flavor: 'Comfort breeds whispers.' },
  { id: 'M38', name: 'Rival Scholars', kind: 'leader', who: { most: 'progress' }, ops: [R('progress', -2)], text: 'The side further ahead in Progress loses up to 2 Progress (never back an Age).', flavor: 'Their best minds are lured away.' },

  // ---- For the underdog: the side behind in something is lifted (4)
  { id: 'M39', name: 'Lost Knowledge', kind: 'underdog', who: { least: 'progress' }, ops: [R('progress', 3)], text: 'The side further behind in Progress gains 3 Progress.', flavor: 'Old records, found where no one looked.' },
  { id: 'M40', name: 'People’s Resolve', kind: 'underdog', who: { least: 'stability' }, ops: [R('stability', 3)], text: 'The shakier city gains 3 Stability.', flavor: 'Hard times make hard people.' },
  { id: 'M41', name: 'Relief Caravan', kind: 'underdog', who: { least: 'prosperity' }, ops: [R('prosperity', 4)], text: 'The poorer side gains 4 Prosperity.', flavor: 'Help arrives for those who need it most.' },
  { id: 'M42', name: 'Last Rally', kind: 'underdog', who: { least: 'army' }, ops: [R('momentum', 2)], text: 'The side with the weaker army gains 2 Momentum.', flavor: 'Nothing left to lose.' },
];

const MAP = new Map(MISCHIEF_CARDS.map((c) => [c.id, c]));
export const isMischief = (id: string) => MAP.has(id);
export function getMischief(id: string): MischiefDef {
  const c = MAP.get(id);
  if (!c) throw new Error(`Unknown Mischief card: ${id}`);
  return c;
}

export const MISCHIEF_RULES = {
  /** Most Mischief cards a player may hold. */
  hold: 3,
  /** Own Mischief cards thrown away to cancel a reveal (or avert an omen). */
  cancelCost: 2,
} as const;

export const KIND_LABEL: Record<MischiefKind, string> = {
  boon: 'Boon', omen: 'Ill Omen', global: 'Both banks', leader: 'Humbles the leader', underdog: 'Lifts the underdog',
};

/** Seats a Mischief card would affect, given who reveals it and a measure for each side. */
export function pickTargets(def: MischiefDef, revealer: PlayerId, measure: (pid: PlayerId, m: MischiefMetric) => number): PlayerId[] {
  const w = def.who;
  if (w === 'self') return [revealer];
  if (w === 'both') return [revealer, revealer === 0 ? 1 : 0];
  const m = 'most' in w ? w.most : w.least;
  const a = measure(0, m), b = measure(1, m);
  if (a === b) return [];
  const most: PlayerId = a > b ? 0 : 1;
  return ['most' in w ? most : (most === 0 ? 1 : 0) as PlayerId];
}
