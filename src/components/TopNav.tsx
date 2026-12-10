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
          ? 'bg-gradient-to-b from-[#071510]/85 via-[#071510]/45 to-transparent'
          : 'border-b border-[#23483A]/70 bg-[#071510]/95'
      }`}
    >
      <div className="mx-auto flex h-18 max-w-[1440px] items-center justify-between gap-8 px-6 lg:px-12">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="font-manrope flex items-center gap-2.5 text-base font-semibold tracking-tight text-[#F0F3ED] whitespace-nowrap shrink-0"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-[#B9A47A]"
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
                    ? 'font-medium text-[#F0F3ED] underline decoration-[#B9A47A] decoration-1 underline-offset-8'
                    : 'text-[#D3DED6]/80 hover:text-[#F0F3ED]'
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
              className="rounded border border-[#527563]/60 bg-[#10251E]/85 px-4 py-2 text-xs font-medium tracking-wide text-[#F0F3ED] transition-colors hover:border-[#A8C5B2] hover:bg-[#23483A] whitespace-nowrap shrink-0"
            >
              {session.username}
            </Link>
          ) : (
            <Link
              to="/auth"
              onClick={() => setMobileOpen(false)}
              className="rounded border border-[#527563]/70 bg-[#10251E]/85 px-4 py-2 text-xs font-medium tracking-wide text-[#F0F3ED] transition-colors hover:border-[#A8C5B2] hover:bg-[#23483A] whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="rounded border border-[#23483A] bg-[#10251E]/85 p-2 text-[#D3DED6] transition-colors hover:border-[#527563] hover:text-[#F0F3ED] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="border-t border-[#23483A]/70 bg-[#071510]/98 px-6 py-3 md:hidden">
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
                      ? 'bg-[#10251E] font-medium text-[#F0F3ED]'
                      : 'text-[#D3DED6]/85 hover:bg-[#10251E]/60 hover:text-[#F0F3ED]'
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
