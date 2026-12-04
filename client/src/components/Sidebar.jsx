import { useState } from 'react';
import { timeAgo } from '../format.js';
import ThemeToggle from './ThemeToggle.jsx';

export default function Sidebar({ items, activeId, user, open, onToggle, onSelect, onDelete, onNew, onLogout }) {
  const [query, setQuery] = useState('');
  const [confirmId, setConfirmId] = useState(null);

  const q = query.trim().toLowerCase();
  const shown = q ? items.filter((i) => i.topic.toLowerCase().includes(q)) : items;

  return (
    <aside className={`side${open ? ' open' : ''}`}>
      <div className="side-head">
        <p className="wordmark">ResearchMind</p>
        <button className="side-toggle textlink" onClick={onToggle} aria-expanded={open} aria-controls="side-body">
          {open ? 'Close' : 'History'}
        </button>
      </div>

      <div className="side-body" id="side-body">
        <button className="btn-new" onClick={onNew}>New research</button>

        <h2 className="side-h">Your research</h2>

        {items.length > 4 && (
          <div className="side-search">
            <label htmlFor="hist-search" className="sr-only">Search your research</label>
            <input
              id="hist-search"
              type="search"
              placeholder="Search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
              autoComplete="off"
            />
          </div>
        )}

        {items.length === 0 ? (
          <p className="side-empty">Nothing yet. Finished reports are saved here.</p>
        ) : shown.length === 0 ? (
          <p className="side-empty" role="status">No research matches “{query.trim()}”.</p>
        ) : (
          <ul className="hist">
            {shown.map((item) => (
              <li key={item._id} className={item._id === activeId ? 'active' : ''}>
                <button className="hist-open" onClick={() => onSelect(item._id)} aria-current={item._id === activeId ? 'true' : undefined}>
                  <span className="hist-topic">{item.topic}</span>
                  <span className="hist-time">{timeAgo(item.createdAt)}</span>
                  {item.status === 'completed' && item.score != null && <span className="hist-score">{item.score}/10</span>}
                  {item.status === 'running' && <span className="hist-state mark">Running</span>}
                  {item.status === 'failed' && <span className="hist-state failed">Failed</span>}
                  {item.status === 'cancelled' && <span className="hist-state stopped">Stopped</span>}
                </button>

                {confirmId === item._id ? (
                  <div className="hist-confirm" role="group" aria-label={`Delete “${item.topic}”?`}>
                    <span>Delete this report?</span>
                    <button className="textlink danger" onClick={() => { setConfirmId(null); onDelete(item._id); }}>Delete</button>
                    <button className="textlink" onClick={() => setConfirmId(null)} autoFocus>Keep</button>
                  </div>
                ) : (
                  <button className="hist-delete" aria-label={`Delete “${item.topic}”`} onClick={() => setConfirmId(item._id)}>×</button>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="side-user">
          <span className="side-name">{user.name}</span>
          <button className="textlink" onClick={onLogout}>Sign out</button>
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
}

