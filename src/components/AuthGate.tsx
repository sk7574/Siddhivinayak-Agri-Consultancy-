import React, {useState} from 'react';
import {Eye, EyeOff, Lock, ShieldCheck, UserCheck} from 'lucide-react';
import {createConsultantAccount, loginConsultant} from '../db/storage';
import type {AuthSession} from '../utils/authLogic';

interface AuthGateProps {
  hasAccount: boolean;
  onAccountCreated: () => void;
  onAuthenticated: (session: AuthSession) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  hasAccount,
  onAccountCreated,
  onAuthenticated,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const result = await createConsultantAccount(username, password, confirmPassword);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPassword('');
      setConfirmPassword('');
      setNotice('Account created. Please log in with your username and password.');
      onAccountCreated();
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await loginConsultant(username, password);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onAuthenticated(result.session);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh w-full bg-[#FFF8EC] flex flex-col justify-center pt-[max(2rem,var(--safe-top))] pb-[max(2rem,var(--safe-bottom))] pl-[max(1rem,var(--safe-left))] pr-[max(1rem,var(--safe-right))] sm:pl-[max(1.5rem,var(--safe-left))] sm:pr-[max(1.5rem,var(--safe-right))]">
      <div className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-[#E8D5A3] bg-[#FFFFFF] shadow-sm">
        <div className="bg-[#5C0A1E] border-b-2 border-[#C9A227] px-6 py-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#C9A227] bg-[#0B3D2E] text-[#E8D5A3]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#FFF8EC]">
            Siddhivinayak Agri Consultancy
          </h1>
          <p className="mt-1.5 text-sm text-[#E8D5A3]">
            {hasAccount ? 'Consultant Sign In' : 'First-Time Account Setup'}
          </p>
        </div>

        <div className="p-6 sm:p-7">
          {notice && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-[#0B3D2E]/25 bg-[#0B3D2E]/10 px-4 py-3 text-sm font-medium text-[#0B3D2E]"
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-[#5C0A1E]/30 bg-[#5C0A1E]/10 px-4 py-3 text-sm font-medium text-[#5C0A1E]"
            >
              {error}
            </div>
          )}

          <form
            onSubmit={hasAccount ? handleLogin : handleCreateAccount}
            className="space-y-4"
            noValidate
          >
            <div>
              <label
                htmlFor="auth-username"
                className="mb-1.5 block text-sm font-semibold text-[#2B2118]"
              >
                Username
              </label>
              <input
                id="auth-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="min-h-[46px] w-full rounded-xl border border-[#E8D5A3] bg-[#FFF8EC]/60 px-3.5 py-2.5 text-base text-[#2B2118] placeholder:text-[#2B2118]/45 focus:border-[#5C0A1E] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C9A227]/40"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-sm font-semibold text-[#2B2118]"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={hasAccount ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={hasAccount ? 'Enter password' : 'Create password (min 4 chars)'}
                  className="min-h-[46px] w-full rounded-xl border border-[#E8D5A3] bg-[#FFF8EC]/60 pl-3.5 pr-12 py-2.5 text-base text-[#2B2118] placeholder:text-[#2B2118]/45 focus:border-[#5C0A1E] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C9A227]/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 flex h-10 w-10 items-center justify-center rounded-lg text-[#2B2118]/70 hover:text-[#5C0A1E] focus-visible:outline-2 focus-visible:outline-[#C9A227]"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {!hasAccount && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="mb-1.5 block text-sm font-semibold text-[#2B2118]"
                >
                  Confirm Password
                </label>
                <input
                  id="auth-confirm-password"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="min-h-[46px] w-full rounded-xl border border-[#E8D5A3] bg-[#FFF8EC]/60 px-3.5 py-2.5 text-base text-[#2B2118] placeholder:text-[#2B2118]/45 focus:border-[#5C0A1E] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C9A227]/40"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#5C0A1E] px-5 py-3 text-base font-semibold text-[#FFF8EC] transition-colors hover:bg-[#5C0A1E]/90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227]"
            >
              {hasAccount ? (
                <>
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>{submitting ? 'Signing In...' : 'Log In'}</span>
                </>
              ) : (
                <>
                  <UserCheck className="h-4 w-4 shrink-0" />
                  <span>{submitting ? 'Creating Account...' : 'Create Username & Password'}</span>
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-xs leading-relaxed text-[#2B2118]/70">
            {hasAccount
              ? 'Your login stays active offline on this device until you manually tap Logout in Settings.'
              : 'Create your local consultant credentials first, then sign in to unlock the workspace.'}
          </p>
        </div>
      </div>
    </div>
  );
};
