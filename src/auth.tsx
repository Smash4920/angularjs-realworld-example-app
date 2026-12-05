import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, session, type User } from './api';

const AuthContext = createContext<{
  user: User | null;
  loading: boolean;
  setUser: (user: User | null) => void;
} | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => Boolean(session.get()));

  useEffect(() => {
    const controller = new AbortController();
    const invalidate = () => setCurrentUser(null);
    window.addEventListener('conduit:unauthorized', invalidate);
    if (session.get()) {
      api.user(controller.signal).then(
        current => setCurrentUser(current),
        () => { if (!controller.signal.aborted) session.clear(); },
      ).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }
    return () => {
      controller.abort();
      window.removeEventListener('conduit:unauthorized', invalidate);
    };
  }, []);

  function setUser(current: User | null) {
    if (current) session.set(current.token);
    else session.clear();
    setCurrentUser(current);
  }

  return <AuthContext.Provider value={{ user, loading, setUser }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider is missing.');
  return context;
}
