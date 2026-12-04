import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../..'); // where runner.py lives
const MARKER = '@@EVENT@@ ';
const RUN_TIMEOUT_MS = 5 * 60 * 1000;

/** One channel per research id; SSE connections subscribe to it. */
export const bus = new EventEmitter();
bus.setMaxListeners(0);

/** Runs that are currently executing, so they can be stopped. id -> { cancel } */
const active = new Map();

export function cancelRun(id) {
  const run = active.get(id);
  if (!run) return false;
  run.cancel();
  return true;
}

const parseScore = (text = '') => {
  const m = text.match(/Score:\s*(\d+(?:\.\d+)?)\s*\/\s*10/i);
  return m ? Number(m[1]) : undefined;
};

function applyEvent(doc, ev) {
  if (ev.type === 'step') {
    const step = doc.steps.find((s) => s.key === ev.step);
    if (!step) return;
    step.status = ev.status;
    if (ev.status === 'running') step.startedAt = new Date();
    if (ev.output !== undefined) step.output = ev.output;
    if (ev.durationMs !== undefined) step.durationMs = ev.durationMs;
    if (ev.step === 'write' && ev.status === 'done') doc.report = ev.output;
    if (ev.step === 'critic' && ev.status === 'done') {
      doc.feedback = ev.output;
      doc.score = parseScore(ev.output);
    }
  } else if (ev.type === 'done') {
    doc.status = 'completed';
  } else if (ev.type === 'error') {
    doc.status = 'failed';
    doc.error = ev.message;
  }
}

/** Spawns runner.py for a research document and streams its events into MongoDB + the bus. */
export function startRun(doc) {
  const id = String(doc._id);
  const child = spawn(process.env.PYTHON_BIN || 'python', [path.join(PROJECT_ROOT, 'runner.py')], {
    cwd: PROJECT_ROOT,
    env: { ...process.env, PYTHONUNBUFFERED: '1', PYTHONIOENCODING: 'utf-8' },
  });

  let cancelled = false;
  active.set(id, {
    cancel() {
      cancelled = true;
      child.kill('SIGTERM');
      setTimeout(() => child.kill('SIGKILL'), 3000).unref(); // in case it ignores SIGTERM
    },
  });

  // Saves must happen in order, so chain them.
  let queue = Promise.resolve();
  const persist = (fn) => {
    queue = queue.then(fn).catch((err) => console.error('[pipeline] save failed:', err.message));
    return queue;
  };

  let stderrTail = '';
  child.stderr.on('data', (chunk) => {
    stderrTail = (stderrTail + chunk.toString()).slice(-2000);
  });

  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    if (!line.startsWith(MARKER)) return;
    let ev;
    try {
      ev = JSON.parse(line.slice(MARKER.length));
    } catch {
      return;
    }
    persist(async () => {
      applyEvent(doc, ev);
      await doc.save();
      bus.emit(id, doc.toJSON());
    });
  });

  const timer = setTimeout(() => child.kill('SIGKILL'), RUN_TIMEOUT_MS);

  const finish = (fallbackError) =>
    persist(async () => {
      clearTimeout(timer);
      active.delete(id);
      if (doc.status === 'running') {
        doc.status = cancelled ? 'cancelled' : 'failed';
        doc.error = cancelled
          ? 'Stopped before it finished.'
          : fallbackError || stderrTail.trim().split('\n').pop() || 'Pipeline exited unexpectedly';
        // A step that was mid-flight never completed: don't leave it showing as "running".
        for (const step of doc.steps) {
          if (step.status === 'running') step.status = cancelled ? 'pending' : 'failed';
        }
        await doc.save();
      }
      bus.emit(id, doc.toJSON());
      bus.emit(`${id}:finished`);
    });

  child.on('error', (err) => finish(`Could not start Python: ${err.message}`));
  child.on('close', () => finish());

  child.stdin.write(JSON.stringify({ topic: doc.topic }));
  child.stdin.end();
}

