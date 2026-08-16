import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import DashboardTabs from '../components/DashboardTabs';
import { Spinner, ErrorState } from '../components/State';
import { CATEGORY_BADGE_CLASS, CATEGORY_LABELS, PRODUCT_STATUS_META, formatDateTime, formatPrice } from '../utils';

const TABS = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/sellers', label: 'Sellers' },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/withdrawals', label: 'Withdrawals' },
];

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];

export default function AdminProductsPage() {
  const [products, setProducts] = useState(null);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    setProducts(null);
    try {
      setProducts(await api('/admin/products', { params: { status: filter } }));
    } catch (e) {
      setError(e);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  async function moderate(product, status) {
    setBusyId(product.id);
    setNotice(null);
    try {
      await api(`/admin/products/${product.id}`, { method: 'PATCH', body: { status } });
      setNotice(`"${product.title}" is now ${status}.`);
      await load();
    } catch (e) {
      setNotice({ error: e.message });
    } finally {
      setBusyId(null);
    }
  }

  if (error) return <ErrorState title="Couldn't load products" message={error.message} retry={load} className="mt-16" />;
  if (!products) return <Spinner label="Loading products…" />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-extrabold text-stone-900 sm:text-3xl">Products</h1>
      <p className="mt-1 text-sm text-stone-500">Moderate all listings across the marketplace.</p>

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

      {notice && (
        <div
          className={`mt-4 rounded-lg px-3 py-2 text-sm ${
            notice.error ? 'bg-red-50 text-red-700' : 'bg-brand-50 text-brand-800'
          }`}
        >
          {notice.error || notice}
        </div>
      )}

      {products.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
          No products{filter ? ` with status "${filter}"` : ''}.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">Seller</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Orders</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-4 py-3 font-semibold">Moderation</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const meta = PRODUCT_STATUS_META[p.status] || { label: p.status, class: 'bg-stone-200 text-stone-700' };
                const busy = busyId === p.id;
                return (
                  <tr key={p.id} className="border-b border-stone-100 last:border-0 align-top hover:bg-stone-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-stone-900">{p.title}</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${CATEGORY_BADGE_CLASS[p.category] || 'bg-stone-100 text-stone-700'}`}>
                          {CATEGORY_LABELS[p.category] || p.category}
                        </span>
                        <span className="font-mono text-xs text-stone-400">#{p.id}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      <p className="font-medium">{p.seller?.businessName || '—'}</p>
                      {p.seller?.user && <p className="text-xs text-stone-400">{p.seller.user.email}</p>}
                    </td>
                    <td className="px-4 py-3 font-semibold text-stone-900">{formatPrice(p.price)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${meta.class}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-600">{p.orderCount}</td>
                    <td className="px-4 py-3 text-stone-500">{formatDateTime(p.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {p.status !== 'published' && (
                          <button
                            onClick={() => moderate(p, 'published')}
                            disabled={busy}
                            className="rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                          >
                            {p.status === 'archived' ? 'Restore + publish' : 'Publish'}
                          </button>
                        )}
                        {p.status === 'published' && (
                          <button
                            onClick={() => moderate(p, 'draft')}
                            disabled={busy}
                            className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                          >
                            Unpublish
                          </button>
                        )}
                        {p.status !== 'archived' && (
                          <button
                            onClick={() => moderate(p, 'archived')}
                            disabled={busy}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Archive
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
      )}
    </div>
  );
}
