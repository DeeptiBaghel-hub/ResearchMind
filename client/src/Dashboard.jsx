import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { cancelResearch, deleteResearch, getResearch, listResearch, startResearch, subscribe } from './api.js';
import { RUNNING_LABEL, settleSteps } from './format.js';
import PipelineSteps from './components/PipelineSteps.jsx';
import ReportView from './components/ReportView.jsx';
import Sidebar from './components/Sidebar.jsx';
import TopicForm from './components/TopicForm.jsx';

// The address bar is the source of truth for which report is open: #/run/<id>
const parseHash = () => window.location.hash.match(/^#\/run\/([a-f0-9]{24})$/i)?.[1] ?? null;
const goTo = (id) => { window.location.hash = id ? `#/run/${id}` : '#/'; };

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [run, setRun] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [stopping, setStopping] = useState(false);
  const unsubscribe = useRef(null);
  const inputRef = useRef(null);

  const refreshHistory = useCallback(() => listResearch().then(setHistory).catch(() => {}), []);

  const stopWatching = () => {
    unsubscribe.current?.();
    unsubscribe.current = null;
  };

  const watch = useCallback(
    (id) => {
      stopWatching();
      unsubscribe.current = subscribe(id, (data) => {
        setRun(data);
        if (data.status !== 'running') refreshHistory();
      });
    },
    [refreshHistory]
  );

  const openRun = useCallback(
    async (id) => {
      setError('');
      try {
        const data = await getResearch(id);
        setRun(data);
        stopWatching();
        if (data.status === 'running') watch(id);
      } catch (err) {
        setRun(null);
        setError(err.message === 'Not found' ? 'That research is not available in your account.' : err.message);
        window.history.replaceState(null, '', '#/');
      }
    },
    [watch]
  );

  // Open whatever the address bar points at, on load and on back/forward.
  useEffect(() => {
    const sync = () => {
      const id = parseHash();
      if (id) openRun(id);
      else {
        stopWatching();
        setRun(null);
      }
    };
    refreshHistory();
    sync();
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      stopWatching();
    };
  }, [openRun, refreshHistory]);

  // Press "/" anywhere to jump to the question box.
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target;
      const typing = t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName);
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Show progress in the browser tab so you can work elsewhere while the agents run.
  useEffect(() => {
    const running = run?.steps?.find((s) => s.status === 'running');
    if (run?.status === 'running') document.title = `${RUNNING_LABEL[running?.key] || 'Researching'}… · ResearchMind`;
    else if (run?.status === 'completed') document.title = `Report ready · ${run.topic}`;
    else document.title = 'ResearchMind';
    return () => { document.title = 'ResearchMind'; };
  }, [run?.status, run?.steps, run?.topic]);

  useEffect(() => {
    if (run?.status !== 'running') setStopping(false);
  }, [run?.status]);

  const handleStart = async (topic) => {
    setError('');
    try {
      const { id } = await startResearch(topic);
      refreshHistory();
      goTo(id);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCancel = async () => {
    setStopping(true);
    try {
      await cancelResearch(run._id);
    } catch (err) {
      setStopping(false);
      setError(err.message);
    }
  };

  const handleSelect = (id) => {
    setMenuOpen(false);
    goTo(id);
  };

  const handleDelete = async (id) => {
    try {
      await deleteResearch(id);
      if (run?._id === id) goTo(null);
      refreshHistory();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleNew = () => {
    setMenuOpen(false);
    goTo(null);
    stopWatching();
    setRun(null);
    setError('');
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const busy = run?.status === 'running';

  return (
    <div className="shell">
      <Sidebar
        items={history}
        activeId={run?._id}
        user={user}
        open={menuOpen}
        onToggle={() => setMenuOpen((o) => !o)}
        onSelect={handleSelect}
        onDelete={handleDelete}
        onNew={handleNew}
        onLogout={logout}
      />

      <main className="desk">
        <TopicForm onSubmit={handleStart} onCancel={handleCancel} busy={busy} stopping={stopping} inputRef={inputRef} />

        {error && <p className="notice" role="alert">{error}</p>}

        {run && <p className="run-topic">{run.topic}</p>}
        <PipelineSteps steps={run ? settleSteps(run) : undefined} />

        {!run && (
          <p className="idle-note">Every question goes through these four steps. Finished reports are saved to your history.</p>
        )}

        {(run?.status === 'failed' || run?.status === 'cancelled') && (
          <div className="notice" role="alert">
            <p>{run.status === 'cancelled' ? 'You stopped this run before it finished.' : `This run failed: ${run.error}`}</p>
            <button className="textlink" onClick={() => handleStart(run.topic)}>Run it again</button>
          </div>
        )}

        {run?.report && <ReportView run={run} />}
      </main>
    </div>
  );
}

