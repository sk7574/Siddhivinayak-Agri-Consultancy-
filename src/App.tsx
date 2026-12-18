import {useEffect, useState} from 'react';
import {AppShell} from './components/AppShell';
import {AuthGate} from './components/AuthGate';
import {ToastHost} from './components/ToastHost';
import {
  getSyncInitialAuthState,
  loadPersistedAuthState,
  logoutConsultant,
  type HydratedAuthState,
} from './db/storage';
import type {AuthSession} from './utils/authLogic';
import {configureNativeStatusBar} from './utils/statusBar';

export default function App() {
  const [auth, setAuth] = useState<HydratedAuthState>(() => getSyncInitialAuthState());

  useEffect(() => {
    void configureNativeStatusBar();
    let mounted = true;
    loadPersistedAuthState().then((hydrated) => {
      if (mounted) {
        setAuth(hydrated);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleAccountCreated = () => {
    setAuth((prev) => ({...prev, hasAccount: true}));
  };

  const handleAuthenticated = (session: AuthSession) => {
    setAuth((prev) => ({
      ...prev,
      hasAccount: true,
      session,
    }));
  };

  const handleLogout = async () => {
    await logoutConsultant();
    setAuth((prev) => ({
      ...prev,
      session: null,
    }));
  };

  const handleAccountSynced = (restoredUsername: string) => {
    setAuth((prev) => ({
      ...prev,
      hasAccount: true,
      session: prev.session ? {...prev.session, username: restoredUsername} : prev.session,
    }));
  };

  return (
    <>
      {!auth.session ? (
        <AuthGate
          hasAccount={auth.hasAccount}
          onAccountCreated={handleAccountCreated}
          onAuthenticated={handleAuthenticated}
        />
      ) : (
        <AppShell
          username={auth.session.username}
          onLogout={handleLogout}
          onAccountSynced={handleAccountSynced}
        />
      )}
      <ToastHost />
    </>
  );
}
