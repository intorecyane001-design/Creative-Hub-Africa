import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import {
  CATEGORY_LABELS,
  ORDER_STATUS_META,
  formatDateTime,
  formatPrice,
} from '../utils';
import { Spinner, ErrorState } from '../components/State';

export default function OrdersPage() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    setOrders(null);
    try {
      setOrders(await api('/orders'));
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <ErrorState title="Couldn't load your orders" message={error.message} retry={load} className="mt-16" />;
  if (!orders) return <Spinner label="Loading your orders…" />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold text-stone-900">My orders</h1>
      <p className="mt-1 text-sm text-stone-500">Everything you've purchased on CreativeHub Africa.</p>

      {orders.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
          <svg className="mx-auto h-12 w-12 text-stone-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" />
          </svg>
          <p className="mt-4 text-lg font-semibold text-stone-700">No orders yet</p>
          <p className="mt-1 text-sm text-stone-500">When you buy something, it will show up here.</p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Browse the marketplace
          </Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {orders.map((o) => {
            const status = ORDER_STATUS_META[o.status] || { label: o.status, class: 'bg-stone-200 text-stone-700' };
            const isCourse = o.product?.category === 'course';
            return (
              <li key={o.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 font-bold text-brand-700">
                      <span className="text-lg">#{o.id}</span>
                    </div>
                    <div>
                      <Link
                        to={`/products/${o.product?.id}`}
                        className="font-semibold text-stone-900 hover:text-brand-700"
                      >
                        {o.product?.title}
                      </Link>
                      <p className="text-sm text-stone-500">
                        {o.product?.seller?.businessName || 'CreativeHub seller'} ·{' '}
                        <span className="capitalize">{CATEGORY_LABELS[o.product?.category] || o.product?.category}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-stone-400">{formatDateTime(o.createdAt)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${status.class}`}>
                      {status.label}
                    </span>
                    <span className="text-lg font-bold text-stone-900">{formatPrice(o.amount)}</span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-stone-100 pt-3 text-sm">
                  <span className="text-stone-500">
                    Fee {formatPrice(o.platformFee)} · Seller earns {formatPrice(o.sellerEarnings)}
                  </span>
                  <span className="font-mono text-xs text-stone-400">{o.flutterwaveRef}</span>
                  <span className="flex-1" />
                  {o.status === 'completed' && isCourse && o.product?.course?.id && (
                    <Link
                      to={`/courses/${o.product.course.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      Go to course
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" /></svg>
                    </Link>
                  )}
                  {o.status === 'completed' && !isCourse && o.product?.fileUrl && (
                    <a
                      href={o.product.fileUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-brand-600 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                    >
                      Download
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>
                    </a>
                  )}
                  {o.status === 'pending' && (
                    <Link
                      to={`/checkout/${o.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                    >
                      Complete payment →
                    </Link>
                  )}
                  {o.status === 'failed' && (
                    <Link
                      to={`/products/${o.product?.id}`}
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Payment failed — view product to retry
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
