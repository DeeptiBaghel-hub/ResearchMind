import { useEffect, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import AuthPage from './AuthPage.jsx';
import Dashboard from './Dashboard.jsx';

function Splash() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="splash" role="status">
      <p>Loading…</p>
      {slow && (
        <p className="splash-note">
          Waking up the server. The free hosting plan puts it to sleep when it is idle, so the first visit can take up
          to a minute.
        </p>
      )}
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  // key resets all dashboard state when a different user signs in
  return user ? <Dashboard key={user.id} /> : <AuthPage />;
}

