// Collects every line the Academy lessons speak (step texts and hints), keyed by
// the same hash the client uses, for recording with scripts/record-narration.py.
// usage (from apps/client): npx tsx ../../scripts/narration-lines.ts > /tmp/lines.json
import { LESSONS } from '../apps/client/src/game/lessons';
import { LAYER_LESSONS } from '../apps/client/src/game/lessons2';
import { MISCHIEF_LESSONS } from '../apps/client/src/game/lessons3';
import { narrationKey, speakable } from '../apps/client/src/narration-key';

const lines = new Map<string, string>();
for (const l of [...LESSONS, ...LAYER_LESSONS, ...MISCHIEF_LESSONS]) {
  for (const s of l.steps) {
    for (const t of [s.text, s.hint]) if (t) lines.set(narrationKey(t), speakable(t));
  }
}
for (const t of ['Tap Next to continue the lesson.', 'Wait for your rival to finish.', 'Follow the highlighted step for this lesson.', 'Lesson complete.']) lines.set(narrationKey(t), speakable(t));
process.stdout.write(JSON.stringify(Object.fromEntries(lines), null, 0));
