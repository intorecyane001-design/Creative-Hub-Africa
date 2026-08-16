import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import DashboardTabs from '../components/DashboardTabs';
import { Spinner, ErrorState } from '../components/State';
import { ORDER_STATUS_META, formatDateTime, formatPrice } from '../utils';

const TABS = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/sellers', label: 'Sellers' },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/withdrawals', label: 'Withdrawals' },
];

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
  { value: 'refunded', label: 'Refunded' },
];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState(null);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    setOrders(null);
    try {
      setOrders(await api('/orders', { params: { status: filter } }));
    } catch (e) {
      setError(e);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <ErrorState title="Couldn't load orders" message={error.message} retry={load} className="mt-16" />;
  if (!orders) return <Spinner label="Loading orders…" />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-extrabold text-stone-900 sm:text-3xl">Orders</h1>
      <p className="mt-1 text-sm text-stone-500">Every purchase on the platform, filterable by status.</p>

      <DashboardTabs links={TABS} className="mt-6" />

      <div className="mt-4 flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              filter === f.value
                ? 'bg-brand-600 text-white'
                : 'border border-stone-300 bg-white text-stone-600 hover:bg-stone-100'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
          No orders{filter ? ` with status "${filter}"` : ''}.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">Buyer</th>
                <th className="px-4 py-3 font-semibold">Seller</th>
                <th className="px-4 py-3 font-semibold text-right">Amount</th>
                <th className="px-4 py-3 font-semibold text-right">Fee</th>
                <th className="px-4 py-3 font-semibold text-right">Earnings</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Date</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const meta = ORDER_STATUS_META[o.status] || { label: o.status, class: 'bg-stone-200 text-stone-700' };
                return (
                  <tr key={o.id} className="border-b border-stone-100 last:border-0 align-top hover:bg-stone-50/60">
                    <td className="px-4 py-3 font-mono text-xs text-stone-500">
                      #{o.id}
                      <p className="mt-0.5 font-sans normal-case tracking-normal text-stone-400">{o.flutterwaveRef}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-stone-800">{o.product?.title || `Product #${o.productId}`}</td>
                    <td className="px-4 py-3 text-stone-600">
                      <p>{o.buyer?.name || '—'}</p>
                      {o.buyer?.email && <p className="text-xs text-stone-400">{o.buyer.email}</p>}
                    </td>
                    <td className="px-4 py-3 text-stone-600">{o.product?.seller?.businessName || '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold text-stone-900">{formatPrice(o.amount)}</td>
                    <td className="px-4 py-3 text-right text-stone-600">{formatPrice(o.platformFee)}</td>
                    <td className="px-4 py-3 text-right text-brand-700">{formatPrice(o.sellerEarnings)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${meta.class}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-500">{formatDateTime(o.createdAt)}</td>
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
