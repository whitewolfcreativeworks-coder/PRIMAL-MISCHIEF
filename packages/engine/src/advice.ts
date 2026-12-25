import { getCard, getCiv, progressNeeded, RULES } from './data';
import { cityLedger, costOf, incomeOf, mischiefTargets, other, unitStr } from './engine';
import { readyAttackers } from './legal';
import { getMischief, MISCHIEF_RULES, type MischiefMetric } from './mischief';
import type { GameState, PlayerId } from './types';

/*
 * Plain-words advice for Mischief cards: is now a good moment to reveal this
 * card, and why? And when the rival reveals one, is it worth two cards to
 * cancel? Uses only what the asking seat can see, so the same helper serves
 * the human's screen and could serve the computer.
 */

export type Verdict = 'good' | 'later' | 'hold';
export interface Advice { verdict: Verdict; headline: string; why: string }

const METRIC: Record<MischiefMetric, string> = {
  farms: 'working Farms', army: 'army Strength', prosperity: 'Prosperity', stability: 'Stability', progress: 'Progress',
};

/** Should `pid` reveal this card now? */
export function mischiefAdvice(st: GameState, pid: PlayerId, cardId: string): Advice {
  const def = getMischief(cardId);
  const me = st.players[pid], opp = st.players[other(pid)];
  const rival = opp.name;
  const t = mischiefTargets(st, cardId, pid);
  const w = def.who;
  const cancelRisk = (opp.reserve ?? []).length >= MISCHIEF_RULES.cancelCost ? ` ${rival} holds ${(opp.reserve ?? []).length} Mischief cards and could cancel it.` : '';
  const done = (verdict: Verdict, headline: string, why: string): Advice => ({ verdict, headline, why: why + (verdict === 'good' ? cancelRisk : '') });

  // Leader and underdog cards depend entirely on who is ahead right now.
  if (typeof w === 'object') {
    const m = METRIC['most' in w ? w.most : w.least];
    if (t.length === 0) return done('hold', 'Would do nothing now', `You and ${rival} are tied in ${m}. Wait until one side pulls ahead, or keep it to pay for a cancel.`);
    const hitsRival = t[0] !== pid;
    if (def.kind === 'leader') {
      if (hitsRival) {
        const wound = def.ops.some((o) => o.op === 'wound');
        return done('good', `Strikes ${rival}`, `${rival} leads in ${m}, so this hits them.${wound ? ' The damage lasts this turn only: cross the river right after.' : ''}`);
      }
      return done('hold', 'Would hit you', `You lead in ${m}, so it would land on you. Keep it: two Mischief cards cancel a rival's reveal.`);
    }
    return hitsRival
      ? done('hold', `Would help ${rival}`, `${rival} is behind in ${m}, so it would lift them. Keep it until you are the one behind, or spend it on a cancel.`)
      : done('good', 'Lifts you', `You are behind in ${m}, so it lifts you. This is what underdog cards are for.`);
  }

  // Cards that touch both banks: good when the rival feels it more, or when you can use the gain first.
  if (w === 'both') {
    const op = def.ops[0];
    if (op.op === 'res' && op.amount < 0) {
      const mine = Math.min(-op.amount, me[op.res]), theirs = Math.min(-op.amount, opp[op.res]);
      if (op.res === 'stability') {
        return opp.stability < me.stability
          ? done('good', `Pushes ${rival} closer to the edge`, `Both cities lose ${-op.amount} Stability, and ${rival}'s city is the shakier one.`)
          : done('hold', 'Hurts you as much as them', `Both cities lose ${-op.amount} Stability and yours is no steadier. Better saved for when they are weaker.`);
      }
      const res = op.res[0].toUpperCase() + op.res.slice(1);
      if (theirs > mine) return done('good', `${rival} loses more`, `Both sides lose up to ${-op.amount} ${res}: you would lose ${mine}, ${rival} ${theirs}.`);
      return done('hold', 'Costs you as much as them', `Both sides lose up to ${-op.amount} ${res}: you would lose ${mine}, ${rival} ${theirs}. Wait until they have more to lose.`);
    }
    if (op.op === 'food' && op.amount < 0) {
      return opp.stored > me.stored ? done('good', `${rival} loses more`, `Both lose stored Food; ${rival} has more in store.`) : done('hold', 'Costs you as much as them', 'Both lose stored Food, and you have as much to lose.');
    }
    if (op.op === 'draw') {
      const roomMe = me.hand.length < RULES.handLimit, roomThem = opp.hand.length < RULES.handLimit;
      return roomMe && !roomThem ? done('good', 'Only you can take a card', `${rival}'s hand is full.`) : done('later', 'Gives both a card', 'You get to play yours first, on your turn. Fine any time, best when you have Prosperity left to use it.');
    }
    return done('later', 'Helps both banks equally', 'You get to use the gain first, since it is your turn. A good filler when nothing better is in your hand, or keep it to pay for a cancel.');
  }

  // Your own boons: the right moment depends on what you can do with them.
  const op = def.ops[0];
  if (op.op === 'res' && op.res === 'progress') {
    const n = def.ops.filter((o) => o.op === 'res' && o.res === 'progress').reduce((s, o) => s + (o as { amount: number }).amount, 0);
    return me.progress + n >= progressNeeded(me.age)
      ? done('good', me.age === 5 ? 'Completes your Golden Age!' : `Takes you into Age ${['I', 'II', 'III', 'IV', 'V'][me.age]}`, `You need ${progressNeeded(me.age) - me.progress} more Progress and this gives ${n}.`)
      : done('good', `+${n} Progress`, 'Progress is always worth having: it moves you toward the next Age and the Golden Age.');
  }
  if (op.op === 'res' && op.res === 'prosperity') {
    const after = me.prosperity + op.amount;
    const unlock = me.hand.map((c) => (c.cardId === '?' ? null : getCard(c.cardId))).find((c) => c && costOf(me, c) > me.prosperity && costOf(me, c) <= after);
    if (unlock) return done('good', `Lets you afford ${unlock.name}`, `You have ${me.prosperity} Prosperity; with ${op.amount} more you can play ${unlock.name} this turn.`);
    if (me.prosperity + op.amount > RULES.prosperityCap) return done('hold', 'Would be wasted', `Prosperity tops out at ${RULES.prosperityCap}. Spend some first.`);
    return done('later', `+${op.amount} Prosperity`, 'Best when it lets you buy something this turn. Nothing in your hand needs it right now.');
  }
  if (op.op === 'res' && op.res === 'stability') {
    return me.stability <= RULES.startingStability * 0.6
      ? done('good', 'Shores up your city', `Your city is down to ${me.stability} Stability.`)
      : done('later', `+${op.amount} Stability`, 'Your city is steady. Save it for when you are under attack.');
  }
  if (op.op === 'res' && op.res === 'momentum') {
    const sig = getCiv(me.civ).signature;
    return !me.signatureUsed && me.momentum < sig.cost && me.momentum + op.amount >= sig.cost
      ? done('good', `Unlocks ${sig.name}`, `It brings you to ${sig.cost} Momentum: you can use your Signature this turn.`)
      : done('later', `+${op.amount} Momentum`, `Best when it brings you to ${sig.cost} Momentum for ${sig.name}.`);
  }
  if (op.op === 'food') {
    return incomeOf(me).foodShort > 0 || cityLedger(me).hungry.length
      ? done('good', 'Feeds the hungry', 'Something in your city or army is short of Food. This fills the gap next turn.')
      : done('later', `+${op.amount} stored Food`, 'Eaten first next turn; whatever is spare is sold for Prosperity. Best before a hungry turn.');
  }
  if (op.op === 'rally') {
    const spent = me.units.filter((u) => u.attacked);
    return spent.length
      ? done('good', 'Send a unit again', `Your ${getCard([...spent].sort((a, b) => unitStr(me, b) - unitStr(me, a))[0].cardId).name} can cross the river a second time.`)
      : done('later', 'Play it after attacking', 'Once your army has crossed, this lets your strongest unit attack again.');
  }
  if (op.op === 'buff') {
    return readyAttackers(st, pid).length
      ? done('good', 'Play it, then attack', 'Every unit gets +1 Strength this turn. Reveal it, then cross the river.')
      : done('later', 'Best right before an attack', 'Your units are not ready to attack this turn.');
  }
  if (op.op === 'draw') {
    return me.hand.length < RULES.handLimit ? done('good', `Draw a ${op.deck === 'civ' ? 'Civilization' : 'Military'} card`, 'An extra card now, on top of your usual refill.') : done('hold', 'Your hand is full', 'Play some cards first.');
  }
  return done('later', def.name, def.text);
}

/** The rival revealed a card (or an Omen fell on you): is it worth two cards to stop it? */
export function cancelAdvice(st: GameState, pid: PlayerId): Advice | null {
  const pend = st.pending;
  if (!pend || pend.kind !== 'mischief' || pend.decider !== pid) return null;
  const def = getMischief(pend.card.cardId);
  const me = st.players[pid];
  const held = (me.reserve ?? []).length;
  const cost = `It costs ${MISCHIEF_RULES.cancelCost} of your ${held} Mischief cards.`;
  const hitsMe = pend.targets.includes(pid);
  const hitsOnlyRival = pend.targets.length === 1 && !hitsMe;
  const losses = def.ops.some((o) => (o.op === 'res' || o.op === 'food') && o.amount < 0) || ['wound', 'exhaust', 'toll'].some((k) => def.ops.some((o) => o.op === k));
  const progressLoss = def.ops.some((o) => o.op === 'res' && o.res === 'progress' && o.amount < 0);
  if (pend.targets.length === 0) return { verdict: 'hold', headline: 'Let it go', why: 'It touches no one. Do not waste cards on it.' };
  if (pend.omen) {
    return progressLoss || def.ops.some((o) => o.op === 'res' && o.res === 'stability')
      ? { verdict: 'good', headline: 'Worth averting', why: `If it falls: ${def.text.replace(/^Ill Omen: /, '')} ${cost}` }
      : { verdict: 'hold', headline: 'Probably accept it', why: `A small loss. ${cost} Those cards may be worth more later.` };
  }
  if (hitsMe && losses) return { verdict: progressLoss || held >= 3 ? 'good' : 'later', headline: 'It hurts you', why: `${def.text} ${cost}` };
  if (hitsOnlyRival) {
    const big = def.ops.some((o) => o.op === 'res' && o.res === 'progress' && o.amount >= 2) || def.ops.some((o) => o.op === 'res' && o.res === 'prosperity' && o.amount >= 4);
    return big ? { verdict: 'later', headline: 'A big gift to them', why: `${def.text} Cancelling denies it. ${cost}` } : { verdict: 'hold', headline: 'A small gain for them', why: `Usually not worth two cards. ${cost}` };
  }
  return { verdict: 'hold', headline: 'Touches both banks', why: `It affects you both alike. Usually not worth two cards. ${cost}` };
}
