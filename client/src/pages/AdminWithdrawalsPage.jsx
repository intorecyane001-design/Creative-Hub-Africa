import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import DashboardTabs from '../components/DashboardTabs';
import { Spinner, ErrorState } from '../components/State';
import { WITHDRAWAL_STATUS_META, formatDateTime, formatPrice } from '../utils';

const TABS = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/sellers', label: 'Sellers' },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/withdrawals', label: 'Withdrawals' },
];

export default function AdminWithdrawalsPage() {
  const [withdrawals, setWithdrawals] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    setWithdrawals(null);
    try {
      setWithdrawals(await api('/withdrawals'));
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(w, action) {
    setBusyId(w.id);
    setNotice(null);
    try {
      await api(`/withdrawals/${w.id}`, { method: 'PATCH', body: { action } });
      setNotice(
        action === 'approve'
          ? `Withdrawal #${w.id} approved — ${formatPrice(w.amount)} deducted from the seller's balance.`
          : `Withdrawal #${w.id} rejected.`
      );
      await load();
    } catch (e) {
      setNotice({ error: e.message });
    } finally {
      setBusyId(null);
    }
  }

  if (error) return <ErrorState title="Couldn't load withdrawals" message={error.message} retry={load} className="mt-16" />;
  if (!withdrawals) return <Spinner label="Loading withdrawals…" />;

  const pending = withdrawals.filter((w) => w.status === 'pending').length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900 sm:text-3xl">Withdrawals</h1>
          <p className="mt-1 text-sm text-stone-500">
            Approving a request deducts the amount from the seller's balance.
          </p>
        </div>
        {pending > 0 && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
            {pending} pending
          </span>
        )}
      </div>

      <DashboardTabs links={TABS} className="mt-6" />

      {notice && (
        <div
          className={`mt-4 rounded-lg px-3 py-2 text-sm ${
            notice.error ? 'bg-red-50 text-red-700' : 'bg-brand-50 text-brand-800'
          }`}
        >
          {notice.error || notice}
        </div>
      )}

      {withdrawals.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
          No withdrawal requests yet.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <th className="px-4 py-3 font-semibold">Request</th>
                <th className="px-4 py-3 font-semibold">Seller</th>
                <th className="px-4 py-3 font-semibold text-right">Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {withdrawals.map((w) => {
                const meta = WITHDRAWAL_STATUS_META[w.status] || { label: w.status, class: 'bg-stone-200 text-stone-700' };
                const busy = busyId === w.id;
                return (
                  <tr key={w.id} className="border-b border-stone-100 last:border-0 align-top hover:bg-stone-50/60">
                    <td className="px-4 py-3 font-mono text-xs text-stone-500">#{w.id}</td>
                    <td className="px-4 py-3 text-stone-700">
                      <p className="font-medium">{w.user?.name || '—'}</p>
                      {w.user?.email && <p className="text-xs text-stone-400">{w.user.email}</p>}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-stone-900">{formatPrice(w.amount)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${meta.class}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-500">{formatDateTime(w.createdAt)}</td>
                    <td className="px-4 py-3">
                      {w.status === 'pending' ? (
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => decide(w, 'approve')}
                            disabled={busy}
                            className="rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => decide(w, 'reject')}
                            disabled={busy}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-stone-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
