import { getMischief, progressNeeded, type GameState } from '@pm/engine';
import type { Lesson, TutorApi } from './tutorial';

/*
 * Training: the Mischief deck. One guided lesson that walks through the whole
 * flow: the docked hand and its timing dots, revealing a card at the right
 * moment, cancelling a rival's card by giving up two, and what an Ill Omen does.
 * The shared pile is stacked so the lesson always plays out the same way.
 */

const ins = (st: GameState, id: string) => ({ uid: `L${++st.uidCounter}`, cardId: id });
const mineUid = (st: GameState, id: string) => (st.players[0].reserve ?? []).find((c) => c.cardId === id)?.uid ?? '';
const n = (id: string) => getMischief(id).name;

/** Put these cards on top of the shared Mischief pile, in order (removing them from anywhere else in it). */
function stackPile(st: GameState, ...ids: string[]) {
  const M = st.mischief!;
  const all = [...M.pile, ...M.discard, ...st.players.flatMap((p) => p.reserve ?? [])];
  M.discard = [];
  M.pile = [...ids.map((id) => all.find((c) => c.cardId === id) ?? ins(st, id)), ...all.filter((c) => !ids.includes(c.cardId))];
}

function oppDraft(t: TutorApi) {
  const k = Math.max(0, 6 - t.state.players[1].hand.length);
  t.opp({ type: 'draft', civ: Math.ceil(k / 2), mil: Math.floor(k / 2) });
}

const MANUSCRIPT = 'M03', TRADE = 'M22', ECLIPSE = 'M31', INTRIGUE = 'M37', MERCHANT = 'M01', ERRAND = 'M18';

export const MISCHIEF_TRAINING: Lesson = {
  id: 'training-mischief-deck',
  civ: 'sumer',
  opponent: 'kush',
  mode: 'mischief',
  title: 'The Mischief deck',
  summary: 'Learn when to play a Mischief card, how to cancel your rival’s, and what an Ill Omen does.',
  setup: (t) => {
    t.build(0, 'farm', 'sumer_reeds', 'village');
    t.build(1, 'kush_cattle', 'village');
    t.edit((st) => {
      st.pending = null; st.phase = 'main';
      const me = st.players[0], opp = st.players[1];
      me.progress = progressNeeded(1) - 2;
      me.stability = 30; opp.stability = 26;
      // Your three cards, and Kush's one; the pile is stacked for what comes next.
      stackPile(st, MANUSCRIPT, TRADE, ECLIPSE, INTRIGUE, MERCHANT, ERRAND);
      me.reserve = st.mischief!.pile.splice(0, 3);
      opp.reserve = st.mischief!.pile.splice(0, 1);
      st.mischief!.revealedTurn = -1;
    });
  },
  steps: [
    {
      text: 'Welcome to the Mischief deck. Both players share a deck of 42 event cards. Your Mischief cards wait at the right edge of the board, held like a hand of cards. Kush’s are the face-down cards above them: you see how many they hold, never what.',
      highlight: [{ kind: 'button', name: 'mischief' }],
    },
    {
      text: 'Each of your cards wears a coloured dot. Green: now is a good moment to play it. Amber: better later. Grey: hold it. Tap any card to lift it out and read why, then put it back with Keep it. Tap Next when you are ready.',
      highlight: [{ kind: 'button', name: 'mischief' }],
    },
    {
      text: `You are 2 Progress short of Age II, and ${n(MANUSCRIPT)} gives exactly 2: perfect timing. Tap ${n(MANUSCRIPT)} (green dot), then Play it now.`,
      expect: (a, st) => a.type === 'reveal' && a.uid === mineUid(st, MANUSCRIPT),
      solution: (st) => ({ type: 'reveal', uid: mineUid(st, MANUSCRIPT) }),
      hint: `Tap ${n(MANUSCRIPT)} at the right edge, then Play it now.`,
      highlight: [{ kind: 'button', name: 'mischief' }],
    },
    {
      text: 'Into Age II! You may reveal one Mischief card per turn, and it costs nothing. The cards you keep matter too: throw away two of them to cancel a card your rival plays. Kush could not cancel this one: they held only one card.',
    },
    {
      text: 'End your turn and watch what Kush does.',
      expect: (a) => a.type === 'endTurn',
      solution: () => ({ type: 'endTurn' }),
      hint: 'Tap End turn.',
      highlight: [{ kind: 'button', name: 'endTurn' }],
    },
    {
      text: `Kush plays ${n(INTRIGUE)}: the steadier city loses 2 Stability, and the steadier city is yours. The panel beside the card weighs it up for you: it would cost both your cards. Stop it this time: tap Cancel it, then tap your two Mischief cards at the right edge, then Give these up.`,
      onEnter: (t) => {
        oppDraft(t);
        const uid = (t.state.players[1].reserve ?? []).find((c) => c.cardId === INTRIGUE)!.uid;
        t.opp({ type: 'reveal', uid });
      },
      expect: (a) => a.type === 'respond' && (a.cancelUids ?? []).length === 2,
      solution: (st) => ({ type: 'respond', blockerUids: [], cancelUids: (st.players[0].reserve ?? []).map((c) => c.uid).slice(0, 2) }),
      hint: 'Tap Cancel it on the left, then tap two of your Mischief cards, then Give these up.',
      highlight: [{ kind: 'button', name: 'mischief' }],
    },
    {
      text: `Cancelled: your two cards and ${n(INTRIGUE)} are all gone. Then, as your new turn began, you drew an Ill Omen: ${n(ERRAND)} took 2 Momentum. Omens go off the moment they are drawn. With two other Mischief cards you could have thrown them away to avert it, and holding three means you draw nothing, so no Omen can find you.`,
      onEnter: (t) => t.opp({ type: 'endTurn' }),
    },
    {
      text: 'Now pick your cards for the turn as usual.',
      expect: (a) => a.type === 'draft' && !(a.discard?.length),
      solution: (st) => { const k = Math.max(0, 6 - st.players[0].hand.length); return { type: 'draft', civ: Math.ceil(k / 2), mil: Math.floor(k / 2) }; },
      hint: 'Pick any mix and tap Draw.',
      highlight: [{ kind: 'button', name: 'draft' }],
    },
    {
      text: 'That is Mischief. Play a card when its dot is green, keep some as insurance, cancel what really hurts, and beware the Omens. Cards that humble the leader hit whoever is ahead; cards that lift the underdog help whoever is behind, so save those for when you are losing.',
    },
  ],
};

export const MISCHIEF_LESSONS: Lesson[] = [MISCHIEF_TRAINING];
