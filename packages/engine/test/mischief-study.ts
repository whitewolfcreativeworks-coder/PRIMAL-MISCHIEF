// Classic vs Mischief on paired seeds, or difficulty head-to-head.
// usage: npx tsx test/mischief-study.ts [games-per-pairing] [modes=classic,mischief] [diffA=normal] [diffB=normal]
// Seat A always plays diffA. Reports win rates, length, lead changes, comebacks and Mischief activity.
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { actingPlayer, applyAction, chooseAction, CIVS, createGame, NORMAL_V08, setNormalTuning, totalProgress, viewFor, type CivId, type Difficulty, type GameMode, type GameState, type PlayerId } from '../src/index';

type Job = { a: CivId; b: CivId; i: number; mode: string; dA: Difficulty; dB: Difficulty };
type Res = Job & {
  winner: CivId; winnerSeatA: boolean; reason: string; turns: number; firstWon: boolean;
  progLeads: number; stabLeads: number; comeback: boolean;
  reveals: number; cancels: number; omens: number; averted: number; noop: number;
};

function play(j: Job): Res {
  const first = (j.i % 2) as PlayerId;
  const aSeat = ((j.i >> 1) % 2) as PlayerId; // seat A alternates independently of who moves first
  const civs: [CivId, CivId] = aSeat === 0 ? [j.a, j.b] : [j.b, j.a];
  let st: GameState = createGame(5000 + j.i * 7919 + j.a.length * 31 + j.b.length * 7, [{ name: 'P0', civ: civs[0] }, { name: 'P1', civ: civs[1] }], first, { mode: j.mode.split('+')[0] as GameMode, comebacks: j.mode.includes('+cb') }).state;
  const diffOf = (pid: PlayerId) => (pid === aSeat ? j.dA : j.dB);
  let progSign = 0, stabSign = 0, progLeads = 0, stabLeads = 0;
  const worst: [number, number] = [0, 0]; // deepest deficit each seat faced (total Progress)
  let reveals = 0, cancels = 0, omens = 0, averted = 0, noop = 0;
  for (let g = 0; g < 9000 && st.phase !== 'over'; g++) {
    const pid = actingPlayer(st)!;
    const r = applyAction(st, pid, chooseAction(viewFor(st, pid), pid, diffOf(pid)));
    st = r.state;
    for (const e of r.events) {
      if (e.type === 'mischief') {
        if (e.stage === 'revealed') { if (e.omen) omens++; else reveals++; }
        if (e.stage === 'cancelled') { if (e.omen) averted++; else cancels++; }
        if (e.stage === 'resolved' && e.targets.length === 0) noop++;
      }
      if (e.type === 'turnStart') {
        const d = totalProgress(st.players[0]) - totalProgress(st.players[1]);
        const s = st.players[0].stability - st.players[1].stability;
        const ps = Math.sign(d), ss = Math.sign(s);
        if (ps && progSign && ps !== progSign) progLeads++;
        if (ss && stabSign && ss !== stabSign) stabLeads++;
        if (ps) progSign = ps;
        if (ss) stabSign = ss;
        worst[0] = Math.min(worst[0], d); worst[1] = Math.min(worst[1], -d);
      }
    }
  }
  const w = st.winner ?? 0;
  return { ...j, winner: st.players[w].civ, winnerSeatA: w === aSeat, reason: (st.winReason ?? '').split(':')[0], turns: st.turn, firstWon: w === first,
    progLeads, stabLeads, comeback: worst[w] <= -8, reveals, cancels, omens, averted, noop };
}

// PM_NORMAL=v08 plays the original v0.8 Normal, for comparison.
if (process.env.PM_NORMAL === 'v08') setNormalTuning(NORMAL_V08);

if (process.env.PM_WORKER) {
  process.on('message', (jobs: Job[]) => { process.send!(jobs.map(play)); process.exit(0); });
} else {
  const n = Number(process.argv[2] ?? 4);
  const modes = (process.argv[3] ?? 'classic,mischief').split(','); // e.g. classic,mischief,mischief+cb
  const dA = (process.argv[4] ?? 'normal') as Difficulty, dB = (process.argv[5] ?? 'normal') as Difficulty;
  const jobs: Job[] = [];
  for (const mode of modes) for (const x of CIVS) for (const y of CIVS) if (x.id !== y.id) for (let i = 0; i < n; i++) jobs.push({ a: x.id, b: y.id, i, mode, dA, dB });
  const k = availableParallelism();
  const chunks: Job[][] = Array.from({ length: k }, (_, c) => jobs.filter((_, j) => j % k === c));
  const t0 = Date.now();
  const results = (await Promise.all(chunks.map((chunk) => new Promise<Res[]>((ok) => {
    const w = fork(fileURLToPath(import.meta.url), [], { env: { ...process.env, PM_WORKER: '1' }, execArgv: ['--import', 'tsx'] });
    w.on('message', (m) => ok(m as Res[]));
    w.send(chunk);
  })))).flat();
  const pct = (x: number, t: number) => `${Math.round((100 * x) / Math.max(1, t))}%`;
  const avg = (rs: Res[], f: (r: Res) => number) => (rs.reduce((s, r) => s + f(r), 0) / Math.max(1, rs.length)).toFixed(2);
  console.log(`Normal tuning: ${process.env.PM_NORMAL === 'v08' ? 'v0.8 original' : 'new'}. seat A ${dA} vs seat B ${dB}; ${n} games per ordered pairing per mode; ${Math.round((Date.now() - t0) / 1000)}s`);
  for (const mode of modes) {
    const rs = results.filter((r) => r.mode === mode);
    const reasons: Record<string, number> = {};
    for (const r of rs) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
    console.log(`\n[${mode}] games=${rs.length} turns=${avg(rs, (r) => r.turns)} first=${pct(rs.filter((r) => r.firstWon).length, rs.length)} seatA=${pct(rs.filter((r) => r.winnerSeatA).length, rs.length)}`);
    console.log(`  lead changes/game: progress ${avg(rs, (r) => r.progLeads)}, stability ${avg(rs, (r) => r.stabLeads)}; comebacks (winner was 8+ Progress behind): ${pct(rs.filter((r) => r.comeback).length, rs.length)}`);
    if (mode.startsWith('mischief')) console.log(`  per game: reveals ${avg(rs, (r) => r.reveals)}, cancels ${avg(rs, (r) => r.cancels)}, omens ${avg(rs, (r) => r.omens)}, averted ${avg(rs, (r) => r.averted)}, no-op ${avg(rs, (r) => r.noop)}`);
    console.log(`  endings: ${JSON.stringify(reasons)}`);
    const civLine = CIVS.map((c) => {
      const g = rs.filter((r) => r.a === c.id || r.b === c.id).length;
      return `${c.id.slice(0, 5)} ${pct(rs.filter((r) => r.winner === c.id).length, g)}`;
    }).join('  ');
    console.log(`  ${civLine}`);
  }
}
