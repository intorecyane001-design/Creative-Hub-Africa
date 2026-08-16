import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import DashboardTabs from '../components/DashboardTabs';
import { Spinner, ErrorState } from '../components/State';
import { SELLER_STATUS_META, formatDateTime, formatPrice } from '../utils';

const TABS = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/sellers', label: 'Sellers' },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/withdrawals', label: 'Withdrawals' },
];

export default function AdminSellersPage() {
  const [sellers, setSellers] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [rateDraft, setRateDraft] = useState('');
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    setSellers(null);
    try {
      setSellers(await api('/admin/sellers'));
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(seller, status) {
    setBusyId(seller.id);
    setNotice(null);
    try {
      await api(`/admin/sellers/${seller.id}`, { method: 'PATCH', body: { status } });
      setNotice(`${seller.businessName} is now ${status}.`);
      await load();
    } catch (e) {
      setNotice({ error: e.message });
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(seller) {
    setEditingId(seller.id);
    setRateDraft(String(seller.commissionRate));
  }

  async function saveRate(seller) {
    const rate = Number(rateDraft);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      setNotice({ error: 'Commission rate must be between 0 and 100.' });
      return;
    }
    setBusyId(seller.id);
    setNotice(null);
    try {
      await api(`/admin/sellers/${seller.id}`, { method: 'PATCH', body: { commissionRate: rate } });
      setNotice(`Commission rate for ${seller.businessName} set to ${rate}%.`);
      setEditingId(null);
      await load();
    } catch (e) {
      setNotice({ error: e.message });
    } finally {
      setBusyId(null);
    }
  }

  if (error) return <ErrorState title="Couldn't load sellers" message={error.message} retry={load} className="mt-16" />;
  if (!sellers) return <Spinner label="Loading sellers…" />;

  const pendingCount = sellers.filter((s) => s.status === 'pending').length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900 sm:text-3xl">Sellers</h1>
          <p className="mt-1 text-sm text-stone-500">
            Approve applications, reject them, and set per-seller commission rates.
          </p>
        </div>
        {pendingCount > 0 && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
            {pendingCount} pending application{pendingCount === 1 ? '' : 's'}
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

      <div className="mt-6 overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
              <th className="px-4 py-3 font-semibold">Seller</th>
              <th className="px-4 py-3 font-semibold">Contact</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Commission</th>
              <th className="px-4 py-3 font-semibold text-right">Products</th>
              <th className="px-4 py-3 font-semibold text-right">Balance</th>
              <th className="px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sellers.map((s) => {
              const meta = SELLER_STATUS_META[s.status] || { label: s.status, class: 'bg-stone-200 text-stone-700' };
              const busy = busyId === s.id;
              const editing = editingId === s.id;
              return (
                <tr key={s.id} className="border-b border-stone-100 last:border-0 align-top hover:bg-stone-50/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-stone-900">{s.businessName}</p>
                    {s.bio && <p className="mt-0.5 max-w-[240px] text-xs text-stone-500">{s.bio}</p>}
                  </td>
                  <td className="px-4 py-3 text-stone-600">
                    <p>{s.user?.name}</p>
                    <p className="text-xs text-stone-400">{s.user?.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${meta.class}`}>
                      {meta.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {editing ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={rateDraft}
                          onChange={(e) => setRateDraft(e.target.value)}
                          className="w-16 rounded-lg border border-stone-300 px-2 py-1 text-right text-sm focus:border-brand-500 focus:outline-none"
                        />
                        <span className="text-xs text-stone-500">%</span>
                        <button
                          onClick={() => saveRate(s)}
                          disabled={busy}
                          className="rounded-lg bg-brand-600 px-2 py-1 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-stone-300 px-2 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-100"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => startEdit(s)}
                        className="rounded-lg border border-stone-300 px-2 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                        title="Set commission rate"
                      >
                        {s.commissionRate}% · change
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-stone-600">{s.productCount}</td>
                  <td className="px-4 py-3 text-right font-semibold text-stone-900">{formatPrice(s.balance)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {s.status === 'pending' && (
                        <>
                          <button
                            onClick={() => setStatus(s, 'approved')}
                            disabled={busy}
                            className="rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => setStatus(s, 'rejected')}
                            disabled={busy}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {s.status === 'approved' && (
                        <button
                          onClick={() => setStatus(s, 'rejected')}
                          disabled={busy}
                          className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          Suspend
                        </button>
                      )}
                      {s.status === 'rejected' && (
                        <button
                          onClick={() => setStatus(s, 'approved')}
                          disabled={busy}
                          className="rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                        >
                          Re-approve
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-stone-400">Applied {sellers.length ? formatDateTime(sellers[sellers.length - 1].createdAt) : ''}</p>
    </div>
  );
}
