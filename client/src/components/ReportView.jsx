import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { hostname, parseReview, parseSources } from '../format.js';

const mdComponents = {
  a: (props) => <a {...props} target="_blank" rel="noreferrer noopener" />,
};

function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

function Review({ run }) {
  if (!run.feedback) {
    return (
      <p className="review-wait">
        {run.status === 'running' ? 'The reviewer is reading the draft.' : 'No review was produced for this report.'}
      </p>
    );
  }
  const review = parseReview(run.feedback);
  const score = review.score ?? run.score;

  return (
    <div className="review">
      <h2 className="review-title">Review</h2>
      {score != null && (
        <p className="score">
          <span className="score-num">{score}</span>
          <span className="score-of">out of 10</span>
        </p>
      )}
      {review.ok ? (
        <>
          {review.verdict && <p className="verdict">{review.verdict}</p>}
          {review.strengths.length > 0 && (
            <>
              <h3 className="review-h">What works</h3>
              <ul>{review.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </>
          )}
          {review.improve.length > 0 && (
            <>
              <h3 className="review-h">What to improve</h3>
              <ul>{review.improve.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </>
          )}
        </>
      ) : (
        <p className="review-raw">{run.feedback}</p>
      )}
    </div>
  );
}

export default function ReportView({ run }) {
  const [copyLabel, setCopyLabel] = useState('Copy report');

  const search = run.steps.find((s) => s.key === 'search')?.output || '';
  const read = run.steps.find((s) => s.key === 'read')?.output || '';
  const sources = parseSources(search);
  const slug = run.topic.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(run.report);
      setCopyLabel('Copied');
    } catch {
      setCopyLabel('Copy failed');
    }
    setTimeout(() => setCopyLabel('Copy report'), 1800);
  };

  return (
    <section className="sheet" aria-label="Research report">
      <div className="sheet-main">
        <div className="sheet-actions">
          <button className="textlink" onClick={copy}>{copyLabel}</button>
          <button className="textlink" onClick={() => download(`${slug}.md`, run.report)}>Download as Markdown</button>
          <button className="textlink" onClick={() => window.print()}>Print or save as PDF</button>
        </div>

        <article className="article">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>{run.report}</ReactMarkdown>
        </article>

        <div className="more-wrap">
          {sources.length > 0 && (
            <details className="more">
              <summary>Sources the agents found ({sources.length})</summary>
              <ul className="sources">
                {sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer noopener">{s.title}</a>
                    <span>{hostname(s.url)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <details className="more">
            <summary>Raw agent output</summary>
            <div className="raw">
              <h3>Search results</h3>
              <pre>{search}</pre>
              <h3>Page the reader scraped</h3>
              <pre>{read}</pre>
            </div>
          </details>
        </div>
      </div>

      <aside className="sheet-margin" aria-label="Review of this report">
        <Review run={run} />
      </aside>
    </section>
  );
}

