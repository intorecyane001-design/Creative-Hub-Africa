import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { formatDateTime, formatPrice } from '../utils';
import { Spinner, ErrorState } from '../components/State';

/**
 * Flutterwave inline checkout (milestone 5).
 *
 * The modal script (https://checkout.flutterwave.com/v3.js) is injected ONLY
 * when the public key is configured — never on pages that don't need it, and
 * never when the platform hasn't been set up yet. The key comes from
 * VITE_FLW_PUBLIC_KEY (build-time), mirroring the backend's FLW_PUBLIC_KEY.
 */
const FLW_PUBLIC_KEY = (import.meta.env.VITE_FLW_PUBLIC_KEY || '').trim();
const FLW_SCRIPT_URL = 'https://checkout.flutterwave.com/v3.js';
const FLW_CURRENCY = 'USD';
const FLW_PAYMENT_OPTIONS = 'card, mobilemoneyrw, mobilemoneyug, mobilemoneygh, mobilemoneyzm, ussd';

let flwScriptPromise = null;

/** Loads checkout.flutterwave.com/v3.js exactly once and resolves when ready. */
function loadFlwScript() {
  if (typeof window !== 'undefined' && window.FlutterwaveCheckout) {
    return Promise.resolve();
  }
  if (!flwScriptPromise) {
    flwScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = FLW_SCRIPT_URL;
      script.async = true;
      script.onload = () =>
        window.FlutterwaveCheckout ? resolve() : reject(new Error('Flutterwave script loaded but the checkout API is missing.'));
      script.onerror = () => {
        flwScriptPromise = null; // allow a retry next time
        reject(new Error('Could not load the Flutterwave payment script. Check your connection and try again.'));
      };
      document.body.appendChild(script);
    });
  }
  return flwScriptPromise;
}

/** Opens the Flutterwave inline modal for a pending order. */
function openFlutterwaveModal({ order, user, onSuccess, onFailure }) {
  loadFlwScript()
    .then(() => {
      const redirectUrl = `${window.location.origin}/checkout/${order.id}`;
      window.FlutterwaveCheckout({
        public_key: FLW_PUBLIC_KEY,
        tx_ref: order.flutterwaveRef,
        amount: Number(order.amount),
        currency: FLW_CURRENCY,
        payment_options: FLW_PAYMENT_OPTIONS,
        redirect_url: redirectUrl,
        customer: {
          email: user.email || '',
          name: user.name || user.email || 'CreativeHub buyer',
        },
        customizations: {
          title: `CreativeHub Africa — ${order.product?.title || 'purchase'}`,
          description: order.product?.description || 'Digital product purchase',
        },
        // Some Flutterwave builds call `callback`, newer ones `onSuccess`.
        callback: (data) => onSuccess(data),
        onSuccess: (data) => onSuccess(data),
        onFailure: (data) => onFailure(data),
      });
    })
    .catch(onFailure);
}

/**
 * /checkout/:orderId — order confirmation + payment.
 *
 * After POST /orders the buyer lands here. If Flutterwave is configured the
 * page can open the inline modal (and handles the redirect-back flow via the
 * URL params Flutterwave appends). If it isn't configured yet, the page shows
 * an honest "payments are being set up" notice and keeps the order summary.
 */
export default function CheckoutPage() {
  const { orderId } = useParams();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const verifiedOnce = useRef(false);

  const loadOrder = useCallback(
    async (opts = {}) => {
      if (!opts.silent) setLoading(true);
      try {
        setOrder(await api(`/orders/${orderId}`));
        setError(null);
      } catch (e) {
        setError(e);
      } finally {
        if (!opts.silent) setLoading(false);
      }
    },
    [orderId]
  );

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  /** GET /payments/verify/:orderId — completes the order when the webhook
   *  hasn't landed yet (idempotent server-side), then refreshes the order. */
  const verifyPayment = useCallback(async () => {
    setVerifying(true);
    setPayError(null);
    try {
      const result = await api(`/payments/verify/${orderId}`);
      if (result.order) setOrder(result.order);
      return result;
    } catch (e) {
      setPayError(e.message || 'Could not verify the payment.');
      return null;
    } finally {
      setVerifying(false);
    }
  }, [orderId]);

  // Flutterwave redirect-back (hosted/redirect payment methods append
  // ?status=...&tx_ref=...). Verify once on mount when those params exist.
  useEffect(() => {
    if (verifiedOnce.current) return;
    const hasReturn = searchParams.get('status') || searchParams.get('tx_ref');
    if (hasReturn) {
      verifiedOnce.current = true;
      verifyPayment().then(() => {
        setSearchParams({}, { replace: true });
      });
    }
  }, [searchParams, setSearchParams, verifyPayment]);

  async function handlePay() {
    if (!order || paying) return;
    setPaying(true);
    setPayError(null);
    openFlutterwaveModal({
      order,
      user,
      onSuccess: async () => {
        await verifyPayment();
        setPaying(false);
      },
      onFailure: (data) => {
        setPayError(
          (data && data.message) ||
            'The payment was not completed. Your order is still saved — you can try again.'
        );
        setPaying(false);
      },
    });
  }

  if (loading) return <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6"><Spinner label="Loading your order…" /></div>;
  if (error || !order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <ErrorState title="Order not found" message={error?.message || 'This order could not be loaded.'} />
        <div className="mt-6 text-center">
          <Link to="/orders" className="text-sm font-semibold text-brand-700 hover:underline">View my orders →</Link>
        </div>
      </div>
    );
  }

  const isCourse = order.product?.category === 'course';
  const completed = order.status === 'completed';
  const failed = order.status === 'failed';
  const refunded = order.status === 'refunded';
  const paymentsConfigured = !!FLW_PUBLIC_KEY;

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${completed ? 'bg-emerald-100' : 'bg-sand-100'}`}>
          {completed ? (
            <svg className="h-9 w-9 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          ) : (
            <svg className="h-8 w-8 text-sand-600" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
            </svg>
          )}
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-stone-900">
          {completed ? 'Payment received!' : failed ? 'Payment failed' : refunded ? 'Order refunded' : 'Order created!'}
        </h1>
        <p className="mt-2 text-sm text-stone-500">
          Order <span className="font-mono font-semibold text-stone-700">#{order.id}</span> ·{' '}
          {formatDateTime(order.createdAt)}
        </p>
      </div>

      <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-4 border-b border-stone-100 pb-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" />
            </svg>
          </div>
          <div className="flex-1">
            <p className="font-semibold text-stone-900">{order.product?.title}</p>
            <p className="text-sm text-stone-500">
              {order.product?.seller?.businessName || 'CreativeHub seller'} ·{' '}
              <span className="capitalize">{order.product?.category}</span>
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${completed ? 'bg-emerald-100 text-emerald-800' : failed ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>
            {order.status}
          </span>
        </div>

        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-stone-500">Item total</dt>
            <dd className="font-semibold text-stone-800">{formatPrice(order.amount)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-stone-500">Platform fee (commission)</dt>
            <dd className="text-stone-700">−{formatPrice(order.platformFee)}</dd>
          </div>
          <div className="flex justify-between border-t border-stone-100 pt-3">
            <dt className="text-stone-500">Seller earnings</dt>
            <dd className="font-semibold text-emerald-700">{formatPrice(order.sellerEarnings)}</dd>
          </div>
        </dl>

        <p className="mt-4 rounded-lg bg-stone-50 px-3 py-2 font-mono text-xs text-stone-500">
          Reference: {order.flutterwaveRef}
        </p>

        {/* ------------------------------------------------- payment area */}
        {completed ? (
          <div className="mt-5 space-y-3">
            <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Thanks for your purchase! Your {isCourse ? 'course' : 'download'} is ready below.
            </p>
            {isCourse && order.product?.course?.id ? (
              <Link
                to={`/courses/${order.product.course.id}`}
                className="block w-full rounded-xl bg-brand-600 px-5 py-3 text-center text-base font-bold text-white shadow-sm transition hover:bg-brand-700"
              >
                Go to course player →
              </Link>
            ) : (
              order.product?.fileUrl && (
                <a
                  href={order.product.fileUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="block w-full rounded-xl bg-brand-600 px-5 py-3 text-center text-base font-bold text-white shadow-sm transition hover:bg-brand-700"
                >
                  Download your file
                </a>
              )
            )}
            <div className="flex items-center justify-center gap-6 pt-1 text-sm">
              <Link to="/orders" className="font-semibold text-brand-700 hover:underline">My orders</Link>
              <Link to="/" className="font-semibold text-brand-700 hover:underline">Continue browsing</Link>
            </div>
          </div>
        ) : failed ? (
          <div className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            <p className="font-semibold">The payment was not completed.</p>
            <p className="mt-1">
              No money was taken. You can create a fresh order from the product page to try again.
            </p>
            <Link
              to={`/products/${order.productId}`}
              className="mt-3 inline-block rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              Back to product
            </Link>
          </div>
        ) : refunded ? (
          <div className="mt-5 rounded-xl bg-stone-100 px-4 py-3 text-sm text-stone-600">
            This order was refunded.
          </div>
        ) : (
          <div className="mt-5">
            {payError && (
              <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{payError}</p>
            )}

            {paymentsConfigured ? (
              <>
                <button
                  onClick={handlePay}
                  disabled={paying || verifying}
                  className="w-full rounded-xl bg-brand-600 px-5 py-3 text-base font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
                >
                  {paying ? 'Opening Flutterwave…' : verifying ? 'Checking payment…' : 'Pay with Flutterwave'}
                </button>
                <p className="mt-2 text-center text-xs text-stone-400">
                  Card · Mobile money (Rwanda, Uganda, Ghana, Zambia) · USSD
                </p>
                {verifying && <p className="mt-2 text-center text-xs text-stone-500">Confirming your payment…</p>}
              </>
            ) : (
              <div className="rounded-xl bg-amber-50 p-4 text-center">
                <p className="text-sm font-semibold text-amber-800">
                  Payments are being set up — order recorded, payment not processed.
                </p>
                <p className="mt-1 text-xs text-amber-800/80">
                  Your order is safely saved (reference above). Once payments go
                  live you'll be able to complete it from{' '}
                  <Link to="/orders" className="font-semibold underline">My orders</Link>.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {!completed && !failed && !refunded && (
        <div className="mt-6 flex items-center justify-center gap-6 text-sm">
          <Link to="/" className="font-semibold text-brand-700 hover:underline">Continue browsing</Link>
          <Link to="/orders" className="font-semibold text-brand-700 hover:underline">My orders</Link>
        </div>
      )}
    </div>
  );
}
