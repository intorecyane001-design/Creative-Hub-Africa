import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { Spinner } from './State';
import { ROLE_LABELS } from '../utils';

const ROLE_HINTS = {
  buyer: {
    title: 'Buyer account required',
    body: 'This page is part of the buyer experience. Sign in with a buyer account to continue.',
  },
  seller: {
    title: 'Seller dashboard is for sellers',
    body: 'This area is for sellers managing their products, sales and withdrawals. Sign in with a seller account to continue.',
  },
  admin: {
    title: 'Admin panel is restricted',
    body: 'This area is for platform administrators only. Sign in with an admin account to continue.',
  },
};

/**
 * Guards a route.
 *  - waits for the auth bootstrap to finish,
 *  - redirects guests to /login (remembering where they came from),
 *  - optionally enforces a role (e.g. role="seller" for the seller
 *    dashboard, role="admin" for the admin panel).
 */
export default function RequireAuth({ children, role }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) {
    return (
      <div className="py-24">
        <Spinner label="Checking your session…" />
      </div>
    );
  }

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (role && user.role !== role) {
    const hint = ROLE_HINTS[role] || {
      title: `${ROLE_LABELS[role] || role} account required`,
      body: `This page is only available to ${ROLE_LABELS[role] || role} accounts.`,
    };
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <svg className="mx-auto h-12 w-12 text-sand-500" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
        </svg>
        <h1 className="mt-4 text-xl font-bold text-stone-900">{hint.title}</h1>
        <p className="mt-2 text-sm text-stone-600">{hint.body}</p>
      </div>
    );
  }

  return children;
}
