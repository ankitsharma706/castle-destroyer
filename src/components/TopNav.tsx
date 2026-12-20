import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

interface TopNavProps {
  transparent?: boolean;
}

export function TopNav({ transparent = false }: TopNavProps) {
  const location = useLocation();
  const session = useGameStore((s) => s.session);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Home' },
    { to: '/campaign', label: 'Campaign' },
    { to: '/how-to-play', label: 'How to Play' },
    { to: '/about', label: 'About Project' },
  ];

  return (
    <header
      className={`fixed top-0 right-0 left-0 z-40 transition-colors ${
        transparent && !mobileOpen
          ? 'bg-gradient-to-b from-[var(--bg)]/95 via-[var(--bg)]/70 to-transparent'
          : 'border-b border-[var(--panel-border)]/70 bg-[var(--bg)]/96 shadow-sm'
      }`}
    >
      <div className="mx-auto flex h-18 max-w-[1280px] items-center justify-between gap-8 px-6 lg:px-10">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="font-manrope flex items-center gap-2.5 text-base font-semibold tracking-tight text-[var(--text)] whitespace-nowrap shrink-0"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-[var(--accent-2)]"
          >
            <path
              d="M4 20V9h3V5h2v3h6V5h2v4h3v11H4Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M10 20v-5a2 2 0 0 1 4 0v5" stroke="currentColor" strokeWidth="1.6" />
          </svg>
          <span>Castle Destroyer</span>
        </Link>

        {/* Zone 2: 4 clean single-line text links */}
        <nav className="hidden items-center gap-7 md:flex">
          {navItems.map((item) => {
            const active =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`text-sm transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'font-semibold text-[var(--accent)] underline decoration-[var(--panel-border)] decoration-2 underline-offset-8'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Single primary account/profile action + mobile drawer toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {session ? (
            <Link
              to="/profile"
              onClick={() => setMobileOpen(false)}
              className="rounded border border-[var(--panel-border)] bg-[var(--accent)] px-4 py-2 text-xs font-medium tracking-wide text-[var(--bg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
            >
              {session.username}
            </Link>
          ) : (
            <Link
              to="/auth"
              onClick={() => setMobileOpen(false)}
              className="rounded border border-[var(--panel-border)] bg-[var(--accent)] px-4 py-2 text-xs font-medium tracking-wide text-[var(--bg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="rounded border border-[var(--panel-border)] bg-[var(--panel)] p-2 text-[var(--text)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--bg)] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="border-t border-[var(--panel-border)]/70 bg-[var(--bg)]/98 px-6 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active =
                item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded px-3 py-2 text-sm transition-colors ${
                    active
                      ? 'bg-[var(--panel)] font-semibold text-[var(--accent)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--panel)]/65 hover:text-[var(--text)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
