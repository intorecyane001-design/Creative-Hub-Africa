import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import DashboardTabs from '../components/DashboardTabs';
import StatCard from '../components/StatCard';
import { Spinner, ErrorState } from '../components/State';
import {
  ORDER_STATUS_META,
  PRODUCT_STATUS_META,
  SELLER_STATUS_META,
  formatDateTime,
  formatPrice,
} from '../utils';

const TABS = [
  { to: '/seller', label: 'Overview', end: true },
  { to: '/seller/products', label: 'Products' },
  { to: '/seller/orders', label: 'Sales' },
  { to: '/seller/withdrawals', label: 'Withdrawals' },
];

export default function SellerDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    setData(null);
    try {
      setData(await api('/users/seller/overview'));
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <ErrorState title="Couldn't load your dashboard" message={error.message} retry={load} className="mt-16" />;
  if (!data) return <Spinner label="Loading your dashboard…" />;

  const statusMeta = SELLER_STATUS_META[data.status] || { label: data.status, class: 'bg-stone-200 text-stone-700' };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900 sm:text-3xl">{data.businessName || 'Seller dashboard'}</h1>
          <p className="mt-1 text-sm text-stone-500">
            Signed in as <span className="font-medium text-stone-700">{user?.email}</span>
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusMeta.class}`}>
          {statusMeta.label}
        </span>
      </div>

      {data.status !== 'approved' && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Your seller application is <strong>{data.status}</strong>. You can prepare products and
          explore the dashboard, but buyers will only see them once an admin approves your account.
        </div>
      )}

      <DashboardTabs links={TABS} className="mt-6" />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Balance" value={formatPrice(data.balance)} hint="Ready to withdraw" />
        <StatCard label="Total sales" value={data.sales} hint={`${data.products} products listed`} />
        <StatCard label="Products" value={data.products} hint="Across all statuses" />
        <StatCard label="Pending withdrawals" value={data.pendingWithdrawals} hint="Awaiting admin review" />
      </div>

      <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-stone-900">Recent orders</h2>
          <Link to="/seller/orders" className="text-sm font-semibold text-brand-700 hover:underline">
            View all sales
          </Link>
        </div>
        {!data.recentOrders?.length ? (
          <p className="mt-4 text-sm text-stone-500">No orders on your products yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
                  <th className="py-2 pr-4 font-semibold">Product</th>
                  <th className="py-2 pr-4 font-semibold">Buyer</th>
                  <th className="py-2 pr-4 font-semibold">Amount</th>
                  <th className="py-2 pr-4 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody>
                {data.recentOrders.map((o) => {
                  const meta = ORDER_STATUS_META[o.status] || { label: o.status, class: 'bg-stone-200 text-stone-700' };
                  return (
                    <tr key={o.id} className="border-b border-stone-100 last:border-0">
                      <td className="py-2.5 pr-4 font-medium text-stone-800">{o.product?.title || `Product #${o.productId}`}</td>
                      <td className="py-2.5 pr-4 text-stone-600">{o.buyer?.name || '—'}</td>
                      <td className="py-2.5 pr-4 font-semibold text-stone-900">{formatPrice(o.amount)}</td>
                      <td className="py-2.5 pr-4">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${meta.class}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-2.5 text-stone-500">{formatDateTime(o.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link to="/seller/products/new" className="rounded-2xl border border-brand-200 bg-brand-50 p-5 transition hover:bg-brand-100">
          <p className="font-bold text-brand-900">Add a product</p>
          <p className="mt-1 text-sm text-brand-800">List a website, template or course as a draft.</p>
        </Link>
        <Link to="/seller/products" className="rounded-2xl border border-stone-200 bg-white p-5 transition hover:bg-stone-50">
          <p className="font-bold text-stone-900">Manage products</p>
          <p className="mt-1 text-sm text-stone-600">Publish, edit or archive your listings.</p>
        </Link>
        <Link to="/seller/withdrawals" className="rounded-2xl border border-stone-200 bg-white p-5 transition hover:bg-stone-50">
          <p className="font-bold text-stone-900">Withdraw earnings</p>
          <p className="mt-1 text-sm text-stone-600">Request a payout from your balance.</p>
        </Link>
      </div>

      <div className="mt-6 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-600">
        Commission rate: <strong>{data.commissionRate}%</strong> · Total earnings (completed sales):{' '}
        <strong>{formatPrice(data.totalEarnings)}</strong>
      </div>
    </div>
  );
}
