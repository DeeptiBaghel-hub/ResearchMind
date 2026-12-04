import { useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isRegister) await register(form.name, form.email, form.password);
      else await login(form.email, form.password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <section className="auth-intro">
        <p className="wordmark">ResearchMind</p>
        <div>
          <h1>Four agents do the reading. You get a report that has already been marked.</h1>
          <ol className="stages vertical" aria-label="What the agents do">
            <li className="stage pending"><div className="stage-title"><span className="mark once">Find sources</span></div><div className="stage-status">Searches the web for recent, reliable pages</div></li>
            <li className="stage pending"><div className="stage-title"><span className="mark">Read</span></div><div className="stage-status">Opens the most relevant page and reads it</div></li>
            <li className="stage pending"><div className="stage-title"><span className="mark">Write</span></div><div className="stage-status">Drafts a structured report</div></li>
            <li className="stage pending"><div className="stage-title"><span className="mark">Review</span></div><div className="stage-status">Scores the report and lists what to fix</div></li>
          </ol>
        </div>
        <p className="auth-fine">Your research is saved to your account and is not visible to anyone else.</p>
      </section>

      <section className="auth-panel">
        <ThemeToggle className="auth-theme" />
        <form className="auth-form" onSubmit={submit}>
          <h2>{isRegister ? 'Create an account' : 'Sign in'}</h2>

          {isRegister && (
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" value={form.name} onChange={set('name')} autoComplete="name" maxLength={50} required />
            </div>
          )}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={form.password}
              onChange={set('password')}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              minLength={isRegister ? 8 : undefined}
              aria-describedby={isRegister ? 'pw-hint' : undefined}
              required
            />
            {isRegister && <p id="pw-hint" className="field-hint">Use at least 8 characters.</p>}
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <button className="btn wide" disabled={busy}>
            {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>

          <p className="switch">
            {isRegister ? 'Already have an account?' : 'New to ResearchMind?'}{' '}
            <button type="button" className="textlink" onClick={() => { setMode(isRegister ? 'login' : 'register'); setError(''); }}>
              {isRegister ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}

