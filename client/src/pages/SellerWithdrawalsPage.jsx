import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import DashboardTabs from '../components/DashboardTabs';
import { Spinner, ErrorState } from '../components/State';
import { WITHDRAWAL_STATUS_META, formatDateTime, formatPrice } from '../utils';

const TABS = [
  { to: '/seller', label: 'Overview', end: true },
  { to: '/seller/products', label: 'Products' },
  { to: '/seller/orders', label: 'Sales' },
  { to: '/seller/withdrawals', label: 'Withdrawals' },
];

export default function SellerWithdrawalsPage() {
  const [balance, setBalance] = useState(null);
  const [withdrawals, setWithdrawals] = useState(null);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [overview, list] = await Promise.all([
        api('/users/seller/overview'),
        api('/withdrawals'),
      ]);
      setBalance(overview.balance);
      setWithdrawals(list);
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api('/withdrawals', { method: 'POST', body: { amount: Number(amount) } });
      setAmount('');
      setNotice(`Withdrawal of ${formatPrice(amount)} requested. An admin will review it.`);
      await load();
    } catch (err) {
      setError(err.message || 'Could not request the withdrawal.');
    } finally {
      setBusy(false);
    }
  }

  if (error && !withdrawals) {
    return <ErrorState title="Couldn't load withdrawals" message={error.message} retry={load} className="mt-16" />;
  }
  if (!withdrawals || balance === null) return <Spinner label="Loading withdrawals…" />;

  const maxAmount = Number(balance);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-extrabold text-stone-900 sm:text-3xl">Withdrawals</h1>
      <p className="mt-1 text-sm text-stone-500">Request payouts from your seller balance.</p>

      <DashboardTabs links={TABS} className="mt-6" />

      <div className="mt-6 grid gap-6 md:grid-cols-5">
        <div className="rounded-2xl border border-brand-200 bg-brand-50 p-5 md:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-800">Available balance</p>
          <p className="mt-1 text-3xl font-extrabold text-brand-900">{formatPrice(balance)}</p>
          <p className="mt-2 text-xs text-brand-800">
            Credited from completed sales, minus platform commission. Requests are reviewed by an
            admin before payout.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            <div>
              <label htmlFor="amount" className="block text-sm font-semibold text-stone-800">Amount (USD)</label>
              <input
                id="amount"
                type="number"
                required
                min="0.01"
                max={maxAmount}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
              />
              <p className="mt-1 text-xs text-stone-500">Up to {formatPrice(balance)}</p>
            </div>
            {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
            {notice && <div className="rounded-lg bg-white/70 px-3 py-2 text-sm text-brand-900">{notice}</div>}
            <button
              type="submit"
              disabled={busy || maxAmount <= 0}
              className="w-full rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? 'Requesting…' : 'Request withdrawal'}
            </button>
          </form>
        </div>

        <div className="md:col-span-3">
          <h2 className="text-lg font-bold text-stone-900">Withdrawal history</h2>
          {withdrawals.length === 0 ? (
            <div className="mt-3 rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
              <p className="text-sm font-semibold text-stone-700">No withdrawal requests yet</p>
              <p className="mt-1 text-xs text-stone-500">Your requests will appear here.</p>
            </div>
          ) : (
            <ul className="mt-3 space-y-3">
              {withdrawals.map((w) => {
                const meta = WITHDRAWAL_STATUS_META[w.status] || { label: w.status, class: 'bg-stone-200 text-stone-700' };
                return (
                  <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                    <div>
                      <p className="font-bold text-stone-900">{formatPrice(w.amount)}</p>
                      <p className="text-xs text-stone-500">Requested {formatDateTime(w.createdAt)}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${meta.class}`}>
                      {meta.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
