import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

function BrandMark({ className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#059669" />
      <path
        d="M16 6c-4.4 0-8 3.6-8 8 0 1.9.7 3.7 1.8 5.1l2.9-5.1-1.6-1.2 3.1-2.3 3.1 2.3-1.6 1.2 3.1 5.1c1.1-1.4 1.8-3.2 1.8-5.1 0-4.4-3.6-8-8-8z"
        fill="#fff"
      />
      <circle cx="16" cy="14" r="2.2" fill="#fbbf24" />
    </svg>
  );
}

const navLinkClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-brand-50 text-brand-700' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
  }`;

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  function handleLogout() {
    logout();
    setMenuOpen(false);
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-lg font-bold tracking-tight text-brand-900">
            CreativeHub<span className="text-brand-600"> Africa</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            Browse
          </NavLink>
          {user?.role === 'buyer' && (
            <NavLink to="/orders" className={navLinkClass}>
              My orders
            </NavLink>
          )}
          {user?.role === 'seller' && (
            <NavLink to="/seller" className={navLinkClass}>
              Seller dashboard
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin
            </NavLink>
          )}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-semibold leading-tight text-stone-800">{user.name}</p>
                <p className="text-xs capitalize leading-tight text-stone-500">{user.role}</p>
              </div>
              <button
                onClick={handleLogout}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-medium text-stone-700 transition hover:bg-stone-100"
              >
                Sign out
              </button>
            </div>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg border border-brand-600 px-4 py-1.5 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
              >
                Create account
              </Link>
            </>
          )}
        </div>

        {/* Mobile hamburger */}
        <button
          className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 md:hidden"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            {menuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="border-t border-stone-200 bg-white px-4 pb-4 pt-2 md:hidden">
          <nav className="flex flex-col gap-1">
            <Link to="/" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100">
              Browse
            </Link>
            {user?.role === 'buyer' && (
              <Link to="/orders" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100">
                My orders
              </Link>
            )}
            {user?.role === 'seller' && (
              <Link to="/seller" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100">
                Seller dashboard
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link to="/admin" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100">
                Admin panel
              </Link>
            )}
          </nav>
          <div className="mt-3 flex items-center gap-3 border-t border-stone-100 pt-3">
            {user ? (
              <>
                <p className="flex-1 truncate text-sm font-semibold text-stone-800">
                  {user.name} <span className="font-normal capitalize text-stone-500">({user.role})</span>
                </p>
                <button
                  onClick={handleLogout}
                  className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-medium text-stone-700"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex-1 rounded-lg border border-brand-600 px-3 py-1.5 text-center text-sm font-semibold text-brand-700"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMenuOpen(false)}
                  className="flex-1 rounded-lg bg-brand-600 px-3 py-1.5 text-center text-sm font-semibold text-white"
                >
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
