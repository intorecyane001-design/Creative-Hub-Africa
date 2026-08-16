import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = searchParams.get('next') || '/';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(searchParams.get('role') === 'seller' ? 'seller' : 'buyer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sellerNotice, setSellerNotice] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSellerNotice('');
    try {
      const user = await register({ name, email, password, role });
      if (user.role === 'seller') {
        // Seller registrations create a pending profile (admin approval is a
        // later milestone). Send them somewhere sensible for now.
        setSellerNotice(
          'Your seller application has been submitted and is awaiting admin approval. Meanwhile you have a buyer-style account — sign out and back in when approved.'
        );
        navigate('/');
      } else {
        navigate(next);
      }
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-stone-900">Create your account</h1>
        <p className="mt-1 text-sm text-stone-500">Join the African digital marketplace.</p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        )}
        {sellerNotice && (
          <div className="mt-4 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800">{sellerNotice}</div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {/* Role choice */}
          <div>
            <span className="block text-sm font-semibold text-stone-800">I want to…</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('buyer')}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  role === 'buyer' ? 'border-brand-600 bg-brand-50' : 'border-stone-300 bg-white hover:bg-stone-50'
                }`}
              >
                <span className="block text-sm font-bold text-stone-900">Buy</span>
                <span className="block text-xs text-stone-500">Websites, templates & courses</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('seller')}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  role === 'seller' ? 'border-brand-600 bg-brand-50' : 'border-stone-300 bg-white hover:bg-stone-50'
                }`}
              >
                <span className="block text-sm font-bold text-stone-900">Sell</span>
                <span className="block text-xs text-stone-500">List products & earn</span>
              </button>
            </div>
            {role === 'seller' && (
              <p className="mt-2 rounded-lg bg-sand-50 px-3 py-2 text-xs text-sand-700">
                Seller accounts start in <b>pending</b> status — an admin must
                approve your profile before you can list products.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="name" className="block text-sm font-semibold text-stone-800">Full name</label>
            <input
              id="name"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aline Uwase"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="email" className="block text-sm font-semibold text-stone-800">Email</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-semibold text-stone-800">Password</label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
          >
            {busy ? 'Creating account…' : role === 'seller' ? 'Apply as seller' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-500">
          Already have an account?{' '}
          <Link
            to={`/login${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`}
            className="font-semibold text-brand-700 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
