import { cancelAdvice, getMischief, HIDDEN_CARD, isMischief, KIND_LABEL, mischiefAdvice, mischiefTargets, MISCHIEF_RULES, other, revealable, type Action, type Advice, type GameState, type MischiefKind, type PlayerId } from '@pm/engine';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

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

export interface MischiefFlashData { key: number; cardId: string; outcome: 'resolved' | 'cancelled'; omen: boolean; revealer: PlayerId; by?: PlayerId; targets: PlayerId[] }

// ================================================================== the docked layer (v0.9.1)
// Mischief cards live in a 3D hand docked at the side of the board. Tap one to
// lift it out beside the hand, with advice on whether now is the moment. A
// rival's reveal slides in from their side; to cancel, you choose two cards
// straight from your docked hand.

const VERDICT_LABEL: Record<Advice['verdict'], string> = { good: 'Good now', later: 'Better later', hold: 'Hold it' };
const CANCEL_LABEL: Record<Advice['verdict'], string> = { good: 'Worth it', later: 'Maybe', hold: 'Let it go' };

function AdviceBox({ advice, title, cancel }: { advice: Advice; title?: string; cancel?: boolean }) {
  return (
    <div className={`madvice v-${advice.verdict}`}>
      {title && <div className="madvice-title">{title}</div>}
      <div className="madvice-head"><span className="madvice-chip">{(cancel ? CANCEL_LABEL : VERDICT_LABEL)[advice.verdict]}</span><b>{advice.headline}</b></div>
      <p>{advice.why}</p>
    </div>
  );
}

export function MischiefLayer({ view, me, send, flash, myMain, glow = '', coached = false }: {
  view: GameState; me: PlayerId; send: (a: Action) => void; flash: MischiefFlashData | null; myMain: boolean; glow?: string;
  /** A lesson's coach panel is on screen: keep clear of it. */
  coached?: boolean;
}) {
  const mine = view.players[me].reserve ?? [];
  const rival = view.players[other(me)];
  const pend = view.pending?.kind === 'mischief' ? view.pending : null;
  const deciding = !!pend && pend.decider === me;
  const canReveal = revealable(view, me);
  const [focus, setFocus] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [nudge, setNudge] = useState<{ uid: string; advice: Advice } | null>(null);
  const advice = (cardId: string) => mischiefAdvice(view, me, cardId);

  // Reset choices when the situation changes.
  const pendKey = pend ? `${pend.card.uid}:${pend.decider}` : '';
  useEffect(() => { setPicking(false); setPicked([]); }, [pendKey]);
  useEffect(() => { if (focus && !mine.some((c) => c.uid === focus)) setFocus(null); }, [mine.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // At the start of your turn, point out a card whose moment has come.
  useEffect(() => {
    if (!myMain || canReveal.length === 0) { setNudge(null); return; }
    const best = mine.find((c) => canReveal.includes(c.uid) && advice(c.cardId).verdict === 'good');
    if (!best) { setNudge(null); return; }
    setNudge({ uid: best.uid, advice: advice(best.cardId) });
    const t = setTimeout(() => setNudge(null), 9000);
    return () => clearTimeout(t);
  }, [myMain, view.turn, canReveal.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const tapCard = (uid: string) => {
    if (picking) { setPicked((p) => (p.includes(uid) ? p.filter((x) => x !== uid) : p.length >= MISCHIEF_RULES.cancelCost ? [p[1], uid] : [...p, uid])); return; }
    setNudge(null);
    setFocus((f) => (f === uid ? null : uid));
  };
  const focused = focus ? mine.find((c) => c.uid === focus) : undefined;
  const ca = pend && deciding ? cancelAdvice(view, me) : null;

  return (
    <>
      {/* the rival's hand: backs only */}
      <div className="mdock mdock-rival" aria-label={`${rival.name} holds ${(rival.reserve ?? []).length} Mischief cards`}>
        <div className="mdock-label">{rival.name}</div>
        <div className="mdock-fan">{(rival.reserve ?? []).map((c, i) => <div key={c.uid} className="mdock-card" style={{ '--i': i } as CSSProperties}><MischiefBack size="xs" /></div>)}</div>
      </div>

      {/* your docked hand */}
      <div className={`mdock mdock-me ${picking ? 'picking' : ''} ${canReveal.length ? 'can-play' : ''} ${glow}`} aria-label="Your Mischief cards">
        <div className="mdock-label">Mischief <em>{mine.length}/{MISCHIEF_RULES.hold}</em></div>
        <div className="mdock-fan">
          {mine.map((c, i) => {
            const v = advice(c.cardId).verdict;
            return (
              <div key={c.uid} className={`mdock-card ${focus === c.uid ? 'lifted' : ''} ${picked.includes(c.uid) ? 'picked' : ''}`} style={{ '--i': i } as CSSProperties}>
                <MischiefCard cardId={c.cardId} size="sm" onClick={() => tapCard(c.uid)} />
                {!picking && myMain && <span className={`mdock-dot v-${v}`} aria-label={VERDICT_LABEL[v]} />}
              </div>
            );
          })}
          {mine.length === 0 && <div className="mdock-empty">You draw one at the start of your turn</div>}
        </div>
        {myMain && canReveal.length === 0 && mine.length > 0 && view.mischief?.revealedTurn === view.turn && <div className="mdock-note">Revealed one this turn</div>}
      </div>

      {/* nudge: the timing is right */}
      {nudge && !focused && !pend && (
        <button className="mnudge" onClick={() => { setFocus(nudge.uid); setNudge(null); }}>
          <b>Good moment for a Mischief card</b>
          <span>{getMischief(mine.find((c) => c.uid === nudge.uid)?.cardId ?? 'M01').name}: {nudge.advice.headline}</span>
        </button>
      )}

      {/* a card lifted out of your hand, with advice */}
      {focused && !pend && (
        <div className="mfocus" role="dialog" aria-label="Mischief card">
          <button className="mfocus-scrim" aria-label="Put it back" onClick={() => setFocus(null)} />
          <div className="mfocus-panel">
            <div className="mfocus-card"><MischiefCard cardId={focused.cardId} size="lg" /></div>
            <div className="mfocus-side">
              <div className="mfocus-q">{canReveal.includes(focused.uid) ? 'Play this card now?' : view.active === me ? 'You have revealed a card this turn.' : 'You can play it on your turn.'}</div>
              <div className="mfocus-who">{targetsText(view, me, mischiefTargets(view, focused.cardId, me)).replace(/^Touches/, 'Right now it would touch')}</div>
              <AdviceBox advice={advice(focused.cardId)} />
              <div className="mfocus-actions">
                {canReveal.includes(focused.uid) && <button className="btn primary big" onClick={() => { send({ type: 'reveal', uid: focused.uid }); setFocus(null); }}>Play it now</button>}
                <button className="btn ghost big" onClick={() => setFocus(null)}>Keep it</button>
              </div>
              <p className="mfocus-tip">Every card you keep is also insurance: throw away two to cancel a card your rival plays.</p>
            </div>
          </div>
        </div>
      )}

      {/* a revealed card waiting on a decision: slides in from the revealer's side */}
      {pend && (
        <div className={`mincoming from-${pend.revealer === me ? 'me' : 'rival'} ${pend.omen ? 'omen' : ''} ${coached ? 'coached' : ''}`} role="dialog" aria-label="Mischief card revealed">
          <div className="mincoming-card"><MischiefCard cardId={pend.card.cardId} size="md" /></div>
          <div className="mincoming-side">
            <div className="mincoming-head">{pend.omen ? (pend.revealer === me ? 'An Ill Omen falls on you' : `An Ill Omen falls on ${view.players[pend.revealer].name}`) : pend.revealer === me ? 'You play a Mischief card' : `${view.players[pend.revealer].name} plays a Mischief card`}</div>
            <div className="mincoming-who">{targetsText(view, me, pend.targets)}</div>
            {deciding && ca ? (
              <>
                <AdviceBox advice={ca} title={pend.omen ? 'Avert it?' : 'Cancel it?'} cancel />
                {!picking ? (
                  <div className="mfocus-actions">
                    <button className="btn ghost big" onClick={() => send({ type: 'respond', blockerUids: [] })}>Let it happen</button>
                    <button className="btn danger big" onClick={() => { setPicking(true); setPicked([]); }}>{pend.omen ? 'Avert it' : 'Cancel it'}…</button>
                  </div>
                ) : (
                  <>
                    <p className="mincoming-pick">Tap {MISCHIEF_RULES.cancelCost} of your Mischief cards to give up ({picked.length}/{MISCHIEF_RULES.cancelCost}). They glow at the side.</p>
                    <div className="mfocus-actions">
                      <button className="btn ghost big" onClick={() => { setPicking(false); setPicked([]); }}>Back</button>
                      <button className="btn danger big" disabled={picked.length !== MISCHIEF_RULES.cancelCost} onClick={() => send({ type: 'respond', blockerUids: [], cancelUids: picked })}>Give these up</button>
                    </div>
                  </>
                )}
              </>
            ) : (
              <p className="mincoming-wait">{view.players[pend.decider].name} is deciding whether to {pend.omen ? 'avert it' : 'cancel it'}…</p>
            )}
          </div>
        </div>
      )}

      {/* what just happened */}
      {flash && !pend && <MischiefToast flash={flash} view={view} me={me} coached={coached} />}
    </>
  );
}

function MischiefToast({ flash, view, me, coached }: { flash: MischiefFlashData; view: GameState; me: PlayerId; coached?: boolean }) {
  const def = getMischief(flash.cardId);
  const name = (p: PlayerId) => (p === me ? 'You' : view.players[p].name);
  const line = flash.outcome === 'cancelled'
    ? (flash.omen ? `${name(flash.by ?? flash.revealer)} averted it.` : `${name(flash.by ?? other(flash.revealer))} cancelled it!`)
    : flash.targets.length === 0 ? 'It touched no one: a tie.' : body(def.text);
  return (
    <div className={`mtoast ${flash.outcome} from-${flash.revealer === me ? 'me' : 'rival'} ${coached ? 'coached' : ''}`} key={flash.key} aria-live="polite">
      <MischiefCard cardId={flash.cardId} size="sm" />
      <div className="mtoast-line"><b>{flash.omen ? 'Ill Omen' : `${name(flash.revealer)} played ${def.name}`}</b><span>{line}</span></div>
    </div>
  );
}
