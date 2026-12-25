import { getMischief, HIDDEN_CARD, isMischief, KIND_LABEL, mischiefTargets, MISCHIEF_RULES, other, type GameState, type MischiefKind, type PlayerId } from '@pm/engine';
import { useState, type CSSProperties, type ReactNode } from 'react';

/*
 * Mischief mode: the cards, the tray, the reveal prompt and the flash that
 * shows what a revealed card did. Everything shown comes from the engine's
 * view and events: a rival's cards are only ever face down here.
 */

export const KIND_COLOR: Record<MischiefKind, string> = {
  boon: '#e2b65a', omen: '#d0503f', global: '#4fb6b2', leader: '#e2873f', underdog: '#86c46f',
};

/** A card's effect, without the 'Ill Omen:' prefix (the ribbon already says so). */
const body = (text: string) => { const t = text.replace(/^Ill Omen: /, ''); return t[0].toUpperCase() + t.slice(1); };

/** A small emblem per kind of Mischief card. */
function Emblem({ kind }: { kind: MischiefKind }) {
  const c = KIND_COLOR[kind];
  const common = { fill: 'none', stroke: c, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (kind) {
    case 'boon': // a sun-coin: a gift
      return (<g {...common}><circle cx="32" cy="32" r="11" />{Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return <path key={i} d={`M${32 + Math.cos(a) * 16},${32 + Math.sin(a) * 16}L${32 + Math.cos(a) * (i % 2 ? 21 : 24)},${32 + Math.sin(a) * (i % 2 ? 21 : 24)}`} />; })}<path d="M27,32h10M32,27v10" /></g>);
    case 'omen': // a cracked eye
      return (<g {...common}><path d="M8,32Q32,10 56,32Q32,54 8,32Z" /><circle cx="32" cy="32" r="7" /><path d="M32,12L29,22L35,27L31,36L34,44L30,52" strokeWidth={1.6} /></g>);
    case 'global': // two banks and the river between
      return (<g {...common}><path d="M8,22h14l4,-6l4,6h4M30,42h4l4,-6l4,6h14" /><path d="M6,32q6,-4 12,0t12,0t12,0t12,0t6,0" /><path d="M10,38q5,-3 10,0t10,0" strokeWidth={1.4} opacity={0.7} /></g>);
    case 'leader': // a crown tipping over
      return (<g {...common} transform="rotate(-18 32 32)"><path d="M14,40L12,22L22,30L32,16L42,30L52,22L50,40Z" /><path d="M14,46h36" /><path d="M48,52l8,4" strokeWidth={1.6} /></g>);
    case 'underdog': // a sprout through stone
      return (<g {...common}><path d="M10,50h44M16,50l4,-8h24l4,8" /><path d="M32,42V24" /><path d="M32,30q-10,-2 -12,-12q10,0 12,10M32,26q8,-2 10,-10q-8,0 -10,8" /></g>);
  }
}

/** The face-down side: shared by both players' cards and the draw pile. */
export function MischiefBack({ size = 'sm', style }: { size?: 'xs' | 'sm' | 'md' | 'lg'; style?: CSSProperties }) {
  return (
    <div className={`mcard mback size-${size}`} style={style} aria-label="Face-down Mischief card">
      <svg viewBox="0 0 64 64" className="mback-sigil" aria-hidden>
        <g fill="none" stroke="#d8b46a" strokeWidth="1.8" strokeLinecap="round">
          <path d="M32,6a26,26 0 1,0 0.1,0" opacity=".45" />
          <path d="M20,32Q32,18 44,32Q32,46 20,32Z" />
          <circle cx="32" cy="32" r="4.5" fill="#d8b46a" />
          <path d="M14,18q6,-8 14,-6M50,18q-6,-8 -14,-6M14,46q6,8 14,6M50,46q-6,8 -14,6" opacity=".7" />
        </g>
      </svg>
    </div>
  );
}

/** A Mischief card face. `cardId` may be hidden ('?'), which draws the back. */
export function MischiefCard({ cardId, size = 'md', selected, dim, onClick, children }: {
  cardId: string; size?: 'xs' | 'sm' | 'md' | 'lg'; selected?: boolean; dim?: boolean; onClick?: () => void; children?: ReactNode;
}) {
  if (cardId === HIDDEN_CARD || !isMischief(cardId)) return <MischiefBack size={size} />;
  const def = getMischief(cardId);
  const color = KIND_COLOR[def.kind];
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`mcard mface size-${size} kind-${def.kind} ${selected ? 'selected' : ''} ${dim ? 'dim' : ''}`} style={{ '--k': color } as CSSProperties}
      onClick={onClick} aria-label={`${def.name}: ${def.text}`} aria-pressed={onClick ? !!selected : undefined}>
      <div className="m-kind">{KIND_LABEL[def.kind]}</div>
      <svg viewBox="0 0 64 64" className="m-emblem" aria-hidden><Emblem kind={def.kind} /></svg>
      <div className="m-name">{def.name}</div>
      {size !== 'xs' && <div className="m-text">{body(def.text)}</div>}
      {(size === 'lg' || size === 'md') && <div className="m-flavor">{def.flavor}</div>}
      {children}
    </Tag>
  );
}

/** Who a revealed card touches, in plain words for this viewer. */
export function targetsText(view: GameState, me: PlayerId, targets: PlayerId[]): string {
  if (targets.length === 0) return 'Touches no one: the two sides are tied.';
  if (targets.length === 2) return 'Touches both banks.';
  return targets[0] === me ? 'Touches you.' : `Touches ${view.players[targets[0]].name}.`;
}

/** The river-bar button: your Mischief cards, and whether you may reveal one this turn. */
export function MischiefTray({ view, me, canReveal, onOpen }: { view: GameState; me: PlayerId; canReveal: boolean; onOpen: () => void }) {
  const mine = view.players[me].reserve ?? [];
  return (
    <button className={`mtray ${canReveal ? 'ready' : ''}`} onClick={onOpen} aria-label={`Your Mischief cards: ${mine.length} of ${MISCHIEF_RULES.hold}${canReveal ? ', you may reveal one' : ''}`}>
      <span className="mtray-fan">
        {Array.from({ length: MISCHIEF_RULES.hold }, (_, i) => (i < mine.length
          ? <MischiefCard key={mine[i].uid} cardId={mine[i].cardId} size="xs" />
          : <span key={`e${i}`} className="mcard mslot size-xs" aria-hidden />))}
      </span>
      <span className="mtray-label">Mischief{canReveal ? <em>reveal</em> : null}</span>
    </button>
  );
}

/** The rival's Mischief cards: backs only. */
export function RivalMischief({ count }: { count: number }) {
  return (
    <div className="mrival" aria-label={`Rival holds ${count} Mischief card${count === 1 ? '' : 's'}`}>
      {Array.from({ length: MISCHIEF_RULES.hold }, (_, i) => (i < count ? <MischiefBack key={i} size="xs" /> : <span key={i} className="mcard mslot size-xs" aria-hidden />))}
    </div>
  );
}

/** Sheet content: your Mischief cards, with Reveal on each when allowed. */
export function MischiefHand({ view, me, revealable, onReveal, onClose }: { view: GameState; me: PlayerId; revealable: string[]; onReveal: (uid: string) => void; onClose: () => void }) {
  const mine = view.players[me].reserve ?? [];
  const M = view.mischief!;
  const revealedThisTurn = M.revealedTurn === view.turn && view.active === me;
  const theirs = (view.players[other(me)].reserve ?? []).length;
  return (
    <div className="mhand">
      <h3 className="sheet-title">Your Mischief cards</h3>
      <p className="sheet-sub">
        You draw one at the start of each turn and may hold {MISCHIEF_RULES.hold}. Reveal one per turn, for free. Your rival holds {theirs} and can cancel your reveal by throwing away {MISCHIEF_RULES.cancelCost} of theirs.
        {' '}{revealedThisTurn ? 'You have revealed one this turn.' : view.active !== me ? 'You can reveal on your own turn.' : ''}
      </p>
      <div className="mhand-row">
        {mine.length === 0 && <div className="mhand-empty">No Mischief cards yet. You draw one at the start of your turn.</div>}
        {mine.map((c) => (
          <div key={c.uid} className="mhand-slot">
            <MischiefCard cardId={c.cardId} size="lg" />
            <div className="mhand-would">{targetsText(view, me, mischiefTargets(view, c.cardId, me)).replace(/^Touches/, 'Now it would touch')}</div>
            {revealable.includes(c.uid) && <button className="btn primary big" onClick={() => onReveal(c.uid)}>Reveal</button>}
          </div>
        ))}
      </div>
      <p className="mhand-note">Ill Omens never sit in your hand: they go off the moment they are drawn. A full hand of {MISCHIEF_RULES.hold} means you draw none, so no Omen can find you.</p>
      <div className="sheet-actions"><button className="btn ghost big" onClick={onClose}>Close</button></div>
    </div>
  );
}

/** A revealed card waiting on a decision: the decider sees Cancel / Let it happen, the other player waits. */
export function MischiefPrompt({ view, me, onCancel, onPass }: { view: GameState; me: PlayerId; onCancel: (uids: string[]) => void; onPass: () => void }) {
  const pend = view.pending;
  const [picked, setPicked] = useState<string[]>([]);
  if (!pend || pend.kind !== 'mischief') return null;
  const deciding = pend.decider === me;
  const mine = view.players[me].reserve ?? [];
  const revealer = pend.revealer === me ? 'You reveal' : `${view.players[pend.revealer].name} reveals`;
  const head = pend.omen ? (pend.revealer === me ? 'An Ill Omen falls on you' : `An Ill Omen falls on ${view.players[pend.revealer].name}`) : revealer;
  const toggle = (uid: string) => setPicked((p) => (p.includes(uid) ? p.filter((x) => x !== uid) : p.length >= MISCHIEF_RULES.cancelCost ? [p[1], uid] : [...p, uid]));
  const cancelWord = pend.omen ? 'Avert it' : 'Cancel it';
  return (
    <div className="mprompt-backdrop" role="dialog" aria-label="Mischief card revealed">
      <div className={`mprompt ${pend.omen ? 'omen' : ''}`}>
        <div className="mprompt-head">{head}</div>
        <div className="mprompt-card"><MischiefCard cardId={pend.card.cardId} size="lg" /></div>
        <div className="mprompt-targets">{targetsText(view, me, pend.targets)}</div>
        {deciding ? (
          <>
            <p className="mprompt-ask">{pend.omen ? `${cancelWord} by throwing away ${MISCHIEF_RULES.cancelCost} of your other Mischief cards, or let it fall.` : `${cancelWord} by throwing away ${MISCHIEF_RULES.cancelCost} of your Mischief cards, or let it happen.`} Choose the two to give up:</p>
            <div className="mprompt-pick">
              {mine.map((c) => <MischiefCard key={c.uid} cardId={c.cardId} size="sm" selected={picked.includes(c.uid)} onClick={() => toggle(c.uid)} />)}
            </div>
            <div className="mprompt-actions">
              <button className="btn ghost big" onClick={onPass}>Let it happen</button>
              <button className="btn danger big" disabled={picked.length !== MISCHIEF_RULES.cancelCost} onClick={() => onCancel(picked)}>
                {cancelWord} ({picked.length}/{MISCHIEF_RULES.cancelCost})
              </button>
            </div>
          </>
        ) : (
          <p className="mprompt-wait">{view.players[pend.decider].name} is deciding whether to {pend.omen ? 'avert it' : 'cancel it'}…</p>
        )}
      </div>
    </div>
  );
}

export interface MischiefFlashData { key: number; cardId: string; outcome: 'resolved' | 'cancelled'; omen: boolean; revealer: PlayerId; by?: PlayerId; targets: PlayerId[] }

/** A short look at a card that just resolved or was cancelled. */
export function MischiefFlash({ flash, view, me }: { flash: MischiefFlashData; view: GameState; me: PlayerId }) {
  const def = getMischief(flash.cardId);
  const name = (p: PlayerId) => (p === me ? 'You' : view.players[p].name);
  const line = flash.outcome === 'cancelled'
    ? (flash.omen ? `${name(flash.by ?? flash.revealer)} averted it` : `${name(flash.by ?? other(flash.revealer))} cancelled it!`)
    : flash.targets.length === 0 ? 'No one is touched: a tie' : body(def.text);
  return (
    <div className={`mflash ${flash.outcome}`} key={flash.key} aria-live="polite">
      <MischiefCard cardId={flash.cardId} size="md" />
      <div className="mflash-line"><b>{flash.omen ? 'Ill Omen' : `${name(flash.revealer)} revealed`}</b><span>{line}</span></div>
    </div>
  );
}
