import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import DashboardTabs from '../components/DashboardTabs';
import StatCard from '../components/StatCard';
import { Spinner, ErrorState } from '../components/State';
import { ORDER_STATUS_META, formatDateTime, formatPrice } from '../utils';

const TABS = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/sellers', label: 'Sellers' },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/withdrawals', label: 'Withdrawals' },
];

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    setData(null);
    try {
      setData(await api('/users/admin/overview'));
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <ErrorState title="Couldn't load platform stats" message={error.message} retry={load} className="mt-16" />;
  if (!data) return <Spinner label="Loading platform stats…" />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-extrabold text-stone-900 sm:text-3xl">Admin overview</h1>
      <p className="mt-1 text-sm text-stone-500">Platform revenue, activity and moderation queue.</p>

      <DashboardTabs links={TABS} className="mt-6" />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Platform revenue" value={formatPrice(data.platformRevenue)} hint="From completed orders" />
        <StatCard label="Users" value={data.users} hint={`${data.sellers} seller accounts`} />
        <StatCard label="Products" value={data.products} hint="All statuses" />
        <StatCard label="Orders" value={data.orders} hint={`${data.completedOrders} completed`} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-stone-900">Pending withdrawals</h2>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
              {data.pendingWithdrawals}
            </span>
          </div>
          <Link to="/admin/withdrawals" className="mt-2 inline-block text-sm font-semibold text-brand-700 hover:underline">
            Review withdrawals →
          </Link>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-stone-900">Seller applications</h2>
          <Link to="/admin/sellers" className="mt-2 inline-block text-sm font-semibold text-brand-700 hover:underline">
            Approve or reject sellers →
          </Link>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-stone-900">Recent orders</h2>
          <Link to="/admin/orders" className="text-sm font-semibold text-brand-700 hover:underline">
            View all orders
          </Link>
        </div>
        {!data.recentOrders?.length ? (
          <p className="mt-4 text-sm text-stone-500">No orders yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
                  <th className="py-2 pr-4 font-semibold">Order</th>
                  <th className="py-2 pr-4 font-semibold">Product</th>
                  <th className="py-2 pr-4 font-semibold">Buyer</th>
                  <th className="py-2 pr-4 font-semibold">Amount</th>
                  <th className="py-2 pr-4 font-semibold">Fee</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.recentOrders.map((o) => {
                  const meta = ORDER_STATUS_META[o.status] || { label: o.status, class: 'bg-stone-200 text-stone-700' };
                  return (
                    <tr key={o.id} className="border-b border-stone-100 last:border-0">
                      <td className="py-2.5 pr-4 font-mono text-xs text-stone-500">#{o.id}</td>
                      <td className="py-2.5 pr-4 font-medium text-stone-800">{o.product?.title || `Product #${o.productId}`}</td>
                      <td className="py-2.5 pr-4 text-stone-600">{o.buyer?.name || '—'}</td>
                      <td className="py-2.5 pr-4 font-semibold text-stone-900">{formatPrice(o.amount)}</td>
                      <td className="py-2.5 pr-4 text-stone-600">{formatPrice(o.platformFee)}</td>
                      <td className="py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${meta.class}`}>
                          {meta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="mt-3 text-xs text-stone-400">Data refreshed at {formatDateTime(new Date().toISOString())}</p>
    </div>
  );
}
