export const wordCount = (text = '') => (text.trim() ? text.trim().split(/\s+/).length : 0);
export const fmt = (n) => n.toLocaleString('en-IN');
export const plural = (n, word) => `${fmt(n)} ${word}${n === 1 ? '' : 's'}`;

export function timeAgo(iso) {
  const mins = Math.round((Date.now() - new Date(iso)) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export const hostname = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** Pulls {title, url} pairs out of the search agent's text; falls back to bare URLs. */
export function parseSources(text = '') {
  const found = new Map();
  for (const m of text.matchAll(/Title:\s*(.+?)\s*\r?\n\s*URL:\s*(https?:\/\/\S+)/gi)) {
    found.set(m[2], m[1]);
  }
  for (const m of text.matchAll(/https?:\/\/[^\s)\]>"']+/g)) {
    if (!found.has(m[0])) found.set(m[0], '');
  }
  return [...found].map(([url, title]) => ({ url, title: title || hostname(url) }));
}

const HEADS = [
  [/^\W*score\b/i, 'score'],
  [/^\W*strengths?\b/i, 'strengths'],
  [/^\W*areas?\s+to\s+improve\b/i, 'improve'],
  [/^\W*(one[- ]line\s+)?verdict\b/i, 'verdict'],
];

/** Splits the critic's text into score, strengths, things to improve and a verdict. */
export function parseReview(text = '') {
  const out = { score: null, strengths: [], improve: [], verdict: [] };
  const m = text.match(/Score:\s*(\d+(?:\.\d+)?)\s*\/\s*10/i);
  if (m) out.score = Number(m[1]);

  let current = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const head = HEADS.find(([re]) => re.test(line));
    if (head) {
      current = head[1];
      const colon = line.indexOf(':');
      const rest = colon >= 0 ? line.slice(colon + 1).replace(/\*+/g, '').trim() : '';
      if (rest && current !== 'score') out[current].push(rest);
      continue;
    }
    if (current && current !== 'score') out[current].push(line.replace(/^([-*\u2022]\s+|\d+[.)]\s+)/, '').replace(/\*\*/g, ''));
  }
  out.verdict = out.verdict.join(' ');
  out.ok = out.strengths.length > 0 || out.improve.length > 0 || out.verdict.length > 0;
  return out;
}

/** A finished run can't have a step that is still "running" (e.g. it was stopped or the server restarted). */
export function settleSteps(run) {
  if (run.status === 'running') return run.steps;
  return run.steps.map((s) =>
    s.status === 'running' ? { ...s, status: run.status === 'cancelled' ? 'pending' : 'failed' } : s
  );
}

export const RUNNING_LABEL = { search: 'Searching', read: 'Reading', write: 'Writing', critic: 'Reviewing' };

