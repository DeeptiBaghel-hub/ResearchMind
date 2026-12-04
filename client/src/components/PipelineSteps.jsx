import { useEffect, useState } from 'react';
import { fmt, parseReview, parseSources, plural, wordCount } from '../format.js';

export const IDLE_STEPS = ['search', 'read', 'write', 'critic'].map((key) => ({ key, status: 'pending' }));

const COPY = {
  search: {
    title: 'Find sources',
    idle: 'Searches the web for recent, reliable pages',
    running: 'Searching the web',
    done: (out) => {
      const n = parseSources(out).length;
      return n ? `${plural(n, 'source')} found` : 'Search complete';
    },
  },
  read: {
    title: 'Read',
    idle: 'Opens the most relevant page and reads it',
    running: 'Reading the best source',
    done: (out) => (wordCount(out) ? `${fmt(wordCount(out))} words read` : 'Reading complete'),
  },
  write: {
    title: 'Write',
    idle: 'Drafts a structured report',
    running: 'Writing the report',
    done: (out) => (wordCount(out) ? `${fmt(wordCount(out))}-word report` : 'Draft complete'),
  },
  critic: {
    title: 'Review',
    idle: 'Scores the report and lists what to fix',
    running: 'Reviewing the draft',
    done: (out) => {
      const { score } = parseReview(out);
      return score != null ? `Scored ${score} out of 10` : 'Review complete';
    },
  },
};

function Elapsed({ since }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const seconds = Math.max(0, Math.floor((now - new Date(since)) / 1000));
  return <span className="stage-time">{seconds} s</span>;
}

export default function PipelineSteps({ steps = IDLE_STEPS }) {
  return (
    <ol className="stages" aria-label="Research progress">
      {steps.map((step) => {
        const copy = COPY[step.key];
        const status =
          step.status === 'done' ? copy.done(step.output)
          : step.status === 'running' ? copy.running
          : step.status === 'failed' ? 'Failed'
          : copy.idle;
        return (
          <li key={step.key} className={`stage ${step.status}`} aria-current={step.status === 'running' ? 'step' : undefined}>
            <div className="stage-title"><span className="mark">{copy.title}</span></div>
            <div className="stage-status">
              <span>{status}</span>
              {step.status === 'running' && step.startedAt && <Elapsed since={step.startedAt} />}
              {step.durationMs != null && step.status === 'done' && (
                <span className="stage-time">{(step.durationMs / 1000).toFixed(1)} s</span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

