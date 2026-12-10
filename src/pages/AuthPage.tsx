import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, UserCheck } from 'lucide-react';
import { ASSET_MANIFEST } from '../assets/manifest';
import { TopNav } from '../components/TopNav';
import { useGameStore } from '../store/useGameStore';
import {
  authenticateLocalAccount,
  registerLocalAccount,
  validateRegistrationInput,
} from '../utils/cryptoAuth';

export function AuthPage() {
  const navigate = useNavigate();
  const session = useGameStore((s) => s.session);
  const setSession = useGameStore((s) => s.setSession);
  const enterGuestMode = useGameStore((s) => s.enterGuestMode);
  const logout = useGameStore((s) => s.logout);

  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await authenticateLocalAccount(identifier, password, rememberMe);
      if (!res.ok) {
        setError(res.error);
      } else {
        setSession(res.session);
        navigate('/campaign');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const validationErr = validateRegistrationInput(username, email, password, confirmPassword);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setBusy(true);
    try {
      const res = await registerLocalAccount(username, email, password, rememberMe);
      if (!res.ok) {
        setError(res.error);
      } else {
        setSession(res.session);
        navigate('/dynasty/princess/intro');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = () => {
    enterGuestMode();
    navigate('/campaign');
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col bg-[#071510] text-[#F0F3ED]">
      <TopNav transparent />

      {/* Full-height medieval palace courtyard background */}
      <div className="pointer-events-none fixed inset-0">
        <img
          src={ASSET_MANIFEST.auth.courtyardBackdrop}
          alt={ASSET_MANIFEST.auth.courtyardAlt}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071510]/94 via-[#071510]/76 to-[#071510]/50" />
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 items-center justify-center px-6 pt-24 pb-12 lg:justify-between lg:px-12">
        {/* Left Atmospheric Column */}
        <div className="hidden max-w-lg lg:block">
          <p className="font-cinzel text-xs tracking-[0.3em] text-[#B9A47A]">
            COMMANDER REGISTRY
          </p>
          <h1 className="font-manrope mt-4 text-4xl leading-tight font-light text-[#F0F3ED]">
            Preserve your siege chronicle across all four dynasties.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#D3DED6]/80">
            Each commander profile maintains independent chapter unlocks, best scores, earned
            stars, attempt history, and audio preferences on this workstation.
          </p>

          <div className="mt-8 border-t border-[#23483A] pt-5 text-xs leading-relaxed text-[#A8C5B2]">
            <div className="flex items-center gap-2 font-medium text-[#D3DED6]">
              <ShieldCheck className="h-4 w-4 text-[#B9A47A]" />
              <span>Local Demonstration Authentication System</span>
            </div>
            <p className="mt-2">
              Credentials are verified exclusively in your browser using the Web Crypto API with
              per-account salted PBKDF2 (SHA-256, 100,000 iterations). Plaintext passwords are never
              stored, and no external authentication server or database is used.
            </p>
          </div>
        </div>

        {/* Minimal Forest-Green Authentication Panel */}
        <div className="w-full max-w-md rounded-lg border border-[#23483A] bg-[#10251E]/94 p-7 sm:p-8">
          {session ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <UserCheck className="h-5 w-5 text-[#B9A47A]" />
                <div>
                  <h2 className="font-cinzel text-lg text-[#F0F3ED]">{session.username}</h2>
                  <p className="text-xs text-[#A8C5B2]">
                    {session.isGuest ? 'Guest Session Active' : session.email}
                  </p>
                </div>
              </div>
              <p className="text-sm text-[#D3DED6]/85">
                Your campaign progress is saved locally under this profile. Signing out will retain
                all saved chapters and scores.
              </p>
              <div className="flex flex-col gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/campaign')}
                  className="w-full rounded bg-[#23483A] px-4 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#F0F3ED] uppercase transition-colors hover:bg-[#2E5B4A]"
                >
                  Open Campaign Map
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  className="w-full rounded border border-[#527563]/60 px-4 py-2.5 text-xs font-medium tracking-[0.14em] text-[#D3DED6] uppercase transition-colors hover:border-[#A8C5B2] hover:text-[#F0F3ED]"
                >
                  View Player Profile
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full rounded border border-[#23483A] px-4 py-2.5 text-xs text-[#A8C5B2] transition-colors hover:border-[#527563] hover:text-[#F0F3ED]"
                >
                  Sign Out (Keep Saved Progress)
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Mode Switcher */}
              <div className="mb-6 flex border-b border-[#23483A]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                  className={`flex-1 pb-3 text-xs font-medium tracking-[0.16em] uppercase transition-colors ${
                    mode === 'signin'
                      ? 'border-b-2 border-[#B9A47A] text-[#F0F3ED]'
                      : 'text-[#A8C5B2] hover:text-[#F0F3ED]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`flex-1 pb-3 text-xs font-medium tracking-[0.16em] uppercase transition-colors ${
                    mode === 'register'
                      ? 'border-b-2 border-[#B9A47A] text-[#F0F3ED]'
                      : 'text-[#A8C5B2] hover:text-[#F0F3ED]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <div className="mb-5 rounded border border-[#23483A] bg-[#071510]/65 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#A8C5B2] lg:hidden">
                Local Demonstration Authentication — Web Crypto PBKDF2 password hashing stored in
                LocalStorage.
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-5 rounded border border-[#B9A47A]/60 bg-[#071510]/85 px-3.5 py-2.5 text-xs text-[#F0F3ED]"
                >
                  {error}
                </div>
              )}

              {mode === 'signin' ? (
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div>
                    <label htmlFor="signin-id" className="block text-xs text-[#A8C5B2]">
                      Username or Email
                    </label>
                    <input
                      id="signin-id"
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="commander@kingdom.local"
                      className="mt-1.5 w-full rounded border border-[#23483A] bg-[#071510]/80 px-3.5 py-2.5 text-sm text-[#F0F3ED] placeholder:text-[#527563] focus:border-[#A8C5B2] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="signin-pw" className="block text-xs text-[#A8C5B2]">
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="signin-pw"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="w-full rounded border border-[#23483A] bg-[#071510]/80 px-3.5 py-2.5 pr-10 text-sm text-[#F0F3ED] placeholder:text-[#527563] focus:border-[#A8C5B2] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute top-1/2 right-3 -translate-y-1/2 text-[#A8C5B2] hover:text-[#F0F3ED]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-[#D3DED6]">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#527563]"
                    />
                    <span>Remember me on this browser</span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded bg-[#23483A] px-4 py-3 text-xs font-semibold tracking-[0.18em] text-[#F0F3ED] uppercase transition-colors hover:bg-[#2E5B4A] disabled:opacity-50"
                  >
                    {busy ? 'Verifying PBKDF2 Hash...' : 'Sign In'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div>
                    <label htmlFor="reg-user" className="block text-xs text-[#A8C5B2]">
                      Username
                    </label>
                    <input
                      id="reg-user"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Commander Aldric"
                      className="mt-1.5 w-full rounded border border-[#23483A] bg-[#071510]/80 px-3.5 py-2.5 text-sm text-[#F0F3ED] placeholder:text-[#527563] focus:border-[#A8C5B2] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-xs text-[#A8C5B2]">
                      Email
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="commander@university.edu"
                      className="mt-1.5 w-full rounded border border-[#23483A] bg-[#071510]/80 px-3.5 py-2.5 text-sm text-[#F0F3ED] placeholder:text-[#527563] focus:border-[#A8C5B2] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-pw" className="block text-xs text-[#A8C5B2]">
                      Password (minimum 6 characters)
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="reg-pw"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create strong password"
                        className="w-full rounded border border-[#23483A] bg-[#071510]/80 px-3.5 py-2.5 pr-10 text-sm text-[#F0F3ED] placeholder:text-[#527563] focus:border-[#A8C5B2] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute top-1/2 right-3 -translate-y-1/2 text-[#A8C5B2] hover:text-[#F0F3ED]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-cpw" className="block text-xs text-[#A8C5B2]">
                      Confirm Password
                    </label>
                    <input
                      id="reg-cpw"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="mt-1.5 w-full rounded border border-[#23483A] bg-[#071510]/80 px-3.5 py-2.5 text-sm text-[#F0F3ED] placeholder:text-[#527563] focus:border-[#A8C5B2] focus:outline-none"
                    />
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-[#D3DED6]">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#527563]"
                    />
                    <span>Remember session across visits</span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded bg-[#23483A] px-4 py-3 text-xs font-semibold tracking-[0.18em] text-[#F0F3ED] uppercase transition-colors hover:bg-[#2E5B4A] disabled:opacity-50"
                  >
                    {busy ? 'Deriving Salted Key...' : 'Create Local Account'}
                  </button>
                </form>
              )}

              <div className="mt-6 border-t border-[#23483A] pt-5">
                <button
                  type="button"
                  onClick={handleGuest}
                  className="w-full rounded border border-[#527563]/65 bg-transparent px-4 py-2.5 text-xs font-medium tracking-[0.14em] text-[#D3DED6] uppercase transition-colors hover:border-[#A8C5B2] hover:text-[#F0F3ED]"
                >
                  Continue in Guest Mode
                </button>
                <p className="mt-2.5 text-center text-[11px] text-[#A8C5B2]">
                  Guest progress is saved independently in LocalStorage.
                </p>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
