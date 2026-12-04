import { useState } from 'react';

const EXAMPLES = ['Solid-state batteries', 'How LLMs change software jobs', 'Quantum error correction'];

export default function TopicForm({ onSubmit, onCancel, busy, stopping, inputRef }) {
  const [topic, setTopic] = useState('');
  const valid = topic.trim().length >= 3;

  const submit = (e) => {
    e.preventDefault();
    if (valid && !busy) onSubmit(topic.trim());
  };

  return (
    <form className="prompt" onSubmit={submit}>
      <label htmlFor="topic" className="sr-only">Research topic</label>
      <input
        id="topic"
        ref={inputRef}
        className="prompt-input"
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        placeholder="What do you want to find out?"
        maxLength={200}
        disabled={busy}
        autoComplete="off"
      />
      {busy ? (
        <button type="button" className="btn outline" onClick={onCancel} disabled={stopping}>
          {stopping ? 'Stopping…' : 'Stop'}
        </button>
      ) : (
        <button className="btn" disabled={!valid}>Start research</button>
      )}
      <div className="examples">
        <span>For example:</span>
        {EXAMPLES.map((ex) => (
          <button type="button" key={ex} className="textlink" onClick={() => setTopic(ex)} disabled={busy}>
            {ex}
          </button>
        ))}
        <span className="hint-keys">Press <kbd>/</kbd> to jump here</span>
      </div>
    </form>
  );
}

