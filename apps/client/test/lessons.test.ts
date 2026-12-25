import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/game/lessons';
import { LAYER_LESSONS } from '../src/game/lessons2';
import { MISCHIEF_LESSONS } from '../src/game/lessons3';
import { TutorialRunner } from '../src/game/tutorial';
import { CIVS } from '@pm/engine';
import { NARRATION_KEYS } from '../src/narration-manifest';
import { narrationKey } from '../src/narration-key';

describe('Academy lessons', () => {
  it('every lesson line has a recorded narration (re-run scripts/record-narration.py after changing lesson text)', () => {
    const have = new Set(NARRATION_KEYS);
    const missing = [...LESSONS, ...LAYER_LESSONS, ...MISCHIEF_LESSONS].flatMap((l) => l.steps.flatMap((s) => [s.text, s.hint]).filter((t): t is string => !!t && !have.has(narrationKey(t))));
    expect(missing).toEqual([]);
  });
  it('has a lesson for every civilization', () => {
    expect(LESSONS.map((l) => l.civ).sort()).toEqual(CIVS.map((c) => c.id).sort());
  });
  it('has Build, Army and Mischief lessons for every civilization', () => {
    for (const c of CIVS) for (const layer of ['build', 'army', 'mischief']) expect(LAYER_LESSONS.some((l) => l.id === `${c.id}-${layer}`)).toBe(true);
  });
  for (const lesson of [...LESSONS, ...LAYER_LESSONS, ...MISCHIEF_LESSONS]) {
    it(`${lesson.id}: every step can be completed with its solution`, () => {
      const r = new TutorialRunner(lesson);
      const errors: string[] = [];
      r.onError = (m) => errors.push(`step ${r.index}: ${m}`);
      for (let guard = 0; guard < 40 && r.coach.mode !== 'done'; guard++) {
        const before = r.index;
        const step = r.coach.step;
        if (step.expect) {
          expect(step.solution, `step ${r.index} needs a solution`).toBeTruthy();
          const a = step.solution!(r.state);
          expect(step.expect(a, r.state), `step ${r.index} solution must satisfy expect`).toBe(true);
        }
        r.solve();
        expect(errors).toEqual([]);
        expect(r.index).toBe(before + 1);
      }
      expect(r.coach.mode).toBe('done');
      expect(r.state.phase).not.toBe('response');
    });
    it(`${lesson.id}: rejects an off-script move with a hint`, () => {
      const r = new TutorialRunner(lesson);
      while (r.coach.mode === 'info') r.next();
      let msg = '';
      r.onError = (m) => { msg = m; };
      expect(r.send({ type: 'concede' })).toBe(false);
      expect(msg.length).toBeGreaterThan(0);
    });
  }
});
