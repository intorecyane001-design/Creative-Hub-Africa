import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import DashboardTabs from '../components/DashboardTabs';
import { Spinner, ErrorState } from '../components/State';
import { CATEGORY_BADGE_CLASS, CATEGORY_LABELS, PRODUCT_STATUS_META, formatPrice } from '../utils';

const TABS = [
  { to: '/seller', label: 'Overview', end: true },
  { to: '/seller/products', label: 'Products' },
  { to: '/seller/orders', label: 'Sales' },
  { to: '/seller/withdrawals', label: 'Withdrawals' },
];

export default function SellerProductsPage() {
  const [products, setProducts] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    setProducts(null);
    try {
      setProducts(await api('/products/own'));
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(product, status) {
    setBusyId(product.id);
    setNotice(null);
    try {
      await api(`/products/${product.id}`, { method: 'PATCH', body: { status } });
      setNotice(`"${product.title}" is now ${status}.`);
      await load();
    } catch (e) {
      setNotice({ error: e.message });
    } finally {
      setBusyId(null);
    }
  }

  async function archive(product) {
    if (!window.confirm(`Archive "${product.title}"? It will no longer appear on the marketplace.`)) return;
    setBusyId(product.id);
    setNotice(null);
    try {
      await api(`/products/${product.id}`, { method: 'DELETE' });
      setNotice(`"${product.title}" was archived.`);
      await load();
    } catch (e) {
      setNotice({ error: e.message });
    } finally {
      setBusyId(null);
    }
  }

  if (error) return <ErrorState title="Couldn't load your products" message={error.message} retry={load} className="mt-16" />;
  if (!products) return <Spinner label="Loading your products…" />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900 sm:text-3xl">Your products</h1>
          <p className="mt-1 text-sm text-stone-500">Create, publish and manage your listings.</p>
        </div>
        <Link
          to="/seller/products/new"
          className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700"
        >
          + New product
        </Link>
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

      {products.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
          <p className="text-lg font-semibold text-stone-700">No products yet</p>
          <p className="mt-1 text-sm text-stone-500">Add your first website, template or course.</p>
          <Link
            to="/seller/products/new"
            className="mt-5 inline-block rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Create your first product
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {products.map((p) => {
            const meta = PRODUCT_STATUS_META[p.status] || { label: p.status, class: 'bg-stone-200 text-stone-700' };
            const busy = busyId === p.id;
            return (
              <li key={p.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold text-stone-900">{p.title}</h2>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${meta.class}`}>
                        {meta.label}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${CATEGORY_BADGE_CLASS[p.category] || 'bg-stone-100 text-stone-700'}`}>
                        {CATEGORY_LABELS[p.category] || p.category}
                      </span>
                      {p.course && (
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                          {p.course.totalLessons} lessons
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-1 text-sm text-stone-500">{p.description || 'No description yet.'}</p>
                    <p className="mt-1 text-xs text-stone-400">
                      {formatPrice(p.price)} · {p.orderCount} order{p.orderCount === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {p.status === 'published' ? (
                      <button
                        onClick={() => setStatus(p, 'draft')}
                        disabled={busy}
                        className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 disabled:opacity-50"
                      >
                        Unpublish
                      </button>
                    ) : (
                      p.status !== 'archived' && (
                        <button
                          onClick={() => setStatus(p, 'published')}
                          disabled={busy}
                          className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                        >
                          Publish
                        </button>
                      )
                    )}
                    {p.status === 'archived' && (
                      <button
                        onClick={() => setStatus(p, 'draft')}
                        disabled={busy}
                        className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 disabled:opacity-50"
                      >
                        Restore draft
                      </button>
                    )}
                    <Link
                      to={`/seller/products/${p.id}/edit`}
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-100"
                    >
                      Edit
                    </Link>
                    {p.status !== 'archived' && (
                      <button
                        onClick={() => archive(p)}
                        disabled={busy}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        Archive
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
