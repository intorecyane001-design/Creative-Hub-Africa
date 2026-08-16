import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import {
  CATEGORY_BADGE_CLASS,
  CATEGORY_LABELS,
  formatDate,
  formatDuration,
  formatPrice,
} from '../utils';
import Stars from '../components/Stars';
import { Spinner, ErrorState } from '../components/State';

export default function ProductPage() {
  const { id } = useParams();
  const { user, ready } = useAuth();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewMsg, setReviewMsg] = useState(null); // {type:'ok'|'error', text}
  const [reviewFormOpen, setReviewFormOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prod, revs] = await Promise.all([
        api(`/products/${id}`, { auth: !!user }),
        api(`/products/${id}/reviews`, { auth: false }),
      ]);
      setProduct(prod);
      setReviews(revs || []);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6"><Spinner label="Loading product…" /></div>;
  if (error) {
    const gone = error.status === 404;
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <ErrorState
          title={gone ? 'Product not found' : "Couldn't load this product"}
          message={gone ? 'It may have been removed by the seller.' : error.message}
          retry={gone ? undefined : load}
        />
      </div>
    );
  }
  if (!product) return null;

  const isCourse = product.category === 'course';
  const isOwner = user && product.seller && user.id === product.seller.id && user.role === 'seller';

  async function handleBuy() {
    if (!ready) return;
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/products/${product.id}`)}`);
      return;
    }
    setBuying(true);
    setBuyError(null);
    try {
      const order = await api('/orders', { method: 'POST', body: { productId: product.id } });
      navigate(`/checkout/${order.id}`);
    } catch (e) {
      setBuyError(e.message || 'Could not create the order.');
    } finally {
      setBuying(false);
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    setReviewBusy(true);
    setReviewMsg(null);
    try {
      const created = await api(`/products/${product.id}/reviews`, {
        method: 'POST',
        body: { rating: reviewRating, comment: reviewComment.trim() },
      });
      setReviews((r) => [created, ...r]);
      setReviewComment('');
      setReviewFormOpen(false);
      setReviewMsg({ type: 'ok', text: 'Thanks! Your review has been posted.' });
      load(); // refresh avg rating
    } catch (e) {
      setReviewMsg({ type: 'error', text: e.message || 'Could not post the review.' });
    } finally {
      setReviewBusy(false);
    }
  }

  const canReview = !!user && user.role === 'buyer' && !isOwner;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-stone-500">
        <Link to="/" className="hover:text-brand-700">Browse</Link>
        <span aria-hidden="true">/</span>
        <span className="capitalize text-stone-700">{CATEGORY_LABELS[product.category] || product.category}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_360px]">
        {/* -------------------------------------------- Main column */}
        <div>
          <span className={`inline-block rounded-full px-3 py-0.5 text-xs font-semibold capitalize ${CATEGORY_BADGE_CLASS[product.category] || 'bg-stone-100 text-stone-700'}`}>
            {CATEGORY_LABELS[product.category] || product.category}
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-stone-900">{product.title}</h1>
          <p className="mt-2 text-sm text-stone-500">
            by <span className="font-semibold text-stone-700">{product.seller?.businessName || 'CreativeHub seller'}</span>
            {' · '}published {formatDate(product.createdAt)}
          </p>

          <div className="mt-3 flex items-center gap-2">
            {product.avgRating ? (
              <>
                <Stars value={product.avgRating} />
                <span className="text-sm font-semibold text-stone-800">{Number(product.avgRating).toFixed(1)}</span>
                <span className="text-sm text-stone-500">({product.reviewCount} review{product.reviewCount === 1 ? '' : 's'})</span>
              </>
            ) : (
              <span className="text-sm text-stone-500">No reviews yet</span>
            )}
          </div>

          {/* Preview block */}
          <div className="mt-6 flex h-56 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-700 to-brand-900 text-white">
            <div className="text-center">
              <svg viewBox="0 0 48 48" className="mx-auto h-16 w-16 text-white/80" fill="currentColor" aria-hidden="true">
                {isCourse ? (
                  <path d="M24 8l16 8v16l-16 8-16-8V16l16-8zm0 5.5L14 19.7v12.6L24 37l10-4.7V19.7L24 13.5zM21 19h6v10h-2.5v-7.5H21V19zm10 1h3v6h-3v-6z" />
                ) : (
                  <path d="M12 10h24a4 4 0 014 4v20a4 4 0 01-4 4H12a4 4 0 01-4-4V14a4 4 0 014-4zm0 4v20h24V14H12zm4 4h16v2H16v-2zm0 4h10v2H16v-2zm0 4h16v2H16v-2zm0 4h8v2h-8v-2z" />
                )}
              </svg>
              <p className="mt-3 text-sm text-brand-100">Preview</p>
            </div>
          </div>

          {product.previewUrl && (
            <a
              href={product.previewUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-brand-600 px-4 py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
            >
              Open live preview
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
              </svg>
            </a>
          )}

          <div className="mt-8">
            <h2 className="text-lg font-bold text-stone-900">About this {isCourse ? 'course' : 'product'}</h2>
            <p className="mt-2 whitespace-pre-line leading-relaxed text-stone-600">{product.description}</p>
          </div>

          {/* Course lesson preview */}
          {isCourse && product.course && (
            <div className="mt-8">
              <h2 className="text-lg font-bold text-stone-900">Course content</h2>
              <p className="mt-1 text-sm text-stone-500">
                {product.course.totalLessons} lesson{product.course.totalLessons === 1 ? '' : 's'}
                {product.course.description ? ` · ${product.course.description}` : ''}
              </p>
              <ul className="mt-4 divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
                {product.course.lessons?.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-sm font-bold text-brand-700">
                      {l.lessonOrder}
                    </span>
                    <span className="flex-1 text-sm font-medium text-stone-800">{l.title}</span>
                    <span className="text-xs text-stone-400">{formatDuration(l.durationSeconds)}</span>
                    <svg className="h-4 w-4 text-stone-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                    </svg>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-stone-400">
                {product.hasAccess
                  ? 'You have access to this course — open the player to start learning.'
                  : 'Lessons unlock after purchase — buy now to start learning.'}
              </p>
            </div>
          )}

          {/* ------------------------------------------ Reviews */}
          <div className="mt-10">
            <h2 className="text-lg font-bold text-stone-900">Reviews</h2>
            {reviews.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-stone-300 bg-white p-6 text-sm text-stone-500">
                No reviews yet. Buyers with a completed purchase can leave the first one.
              </p>
            ) : (
              <ul className="mt-4 space-y-4">
                {reviews.map((r) => (
                  <li key={r.id} className="rounded-2xl border border-stone-200 bg-white p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-800">
                          {r.buyer?.name?.charAt(0)?.toUpperCase() || '?'}
                        </div>
                        <span className="text-sm font-semibold text-stone-800">{r.buyer?.name || 'Buyer'}</span>
                        <Stars value={r.rating} className="h-3.5 w-3.5" />
                      </div>
                      <span className="text-xs text-stone-400">{formatDate(r.createdAt)}</span>
                    </div>
                    {r.comment && <p className="mt-2 text-sm leading-relaxed text-stone-600">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}

            {canReview && (
              <div className="mt-6">
                {reviewMsg && (
                  <p className={`mb-3 rounded-lg px-3 py-2 text-sm ${reviewMsg.type === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
                    {reviewMsg.text}
                  </p>
                )}
                {reviewFormOpen ? (
                  <form onSubmit={submitReview} className="rounded-2xl border border-stone-200 bg-white p-5">
                    <label className="text-sm font-semibold text-stone-800">Your rating</label>
                    <div className="mt-1 flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setReviewRating(n)}
                          aria-label={`${n} star${n === 1 ? '' : 's'}`}
                          className={`p-0.5 ${n <= reviewRating ? 'opacity-100' : 'opacity-30'}`}
                        >
                          <svg viewBox="0 0 20 20" className="h-7 w-7 fill-sand-400 text-sand-400">
                            <path d="M9.05 2.93c.3-.92 1.6-.92 1.9 0l1.29 3.97a1 1 0 00.95.7h4.18c.97 0 1.37 1.24.59 1.81l-3.39 2.46a1 1 0 00-.36 1.12l1.29 3.97c.3.92-.75 1.69-1.54 1.12l-3.38-2.46a1 1 0 00-1.18 0l-3.38 2.46c-.79.57-1.84-.2-1.54-1.12l1.29-3.97a1 1 0 00-.36-1.12L2.04 9.41c-.78-.57-.38-1.81.6-1.81h4.17a1 1 0 00.95-.7l1.3-3.97z" />
                          </svg>
                        </button>
                      ))}
                    </div>
                    <label className="mt-4 block text-sm font-semibold text-stone-800">Your review</label>
                    <textarea
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      rows={3}
                      placeholder="What did you think of this product?"
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                    />
                    <div className="mt-3 flex gap-2">
                      <button
                        type="submit"
                        disabled={reviewBusy}
                        className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                      >
                        {reviewBusy ? 'Posting…' : 'Post review'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewFormOpen(false)}
                        className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    onClick={() => setReviewFormOpen(true)}
                    className="rounded-lg border border-brand-600 px-4 py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
                  >
                    Write a review
                  </button>
                )}
              </div>
            )}
            {!user && (
              <p className="mt-4 text-sm text-stone-500">
                <Link to={`/login?next=${encodeURIComponent(`/products/${product.id}`)}`} className="font-semibold text-brand-700 hover:underline">
                  Sign in
                </Link>{' '}
                to review a product you've purchased.
              </p>
            )}
            {user && user.role !== 'buyer' && !isOwner && (
              <p className="mt-4 text-xs text-stone-400">Only buyers can leave reviews.</p>
            )}
          </div>
        </div>

        {/* -------------------------------------------- Purchase sidebar */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-extrabold text-stone-900">{formatPrice(product.price)}</span>
              {isCourse && (
                <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                  One-time purchase
                </span>
              )}
            </div>

            {buyError && (
              <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{buyError}</p>
            )}

            {isOwner ? (
              <div className="mt-5 rounded-xl bg-stone-100 p-4 text-center text-sm text-stone-600">
                This is your own listing.
              </div>
            ) : (
              <button
                onClick={handleBuy}
                disabled={buying}
                className="mt-5 w-full rounded-xl bg-brand-600 px-5 py-3 text-base font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
              >
                {buying ? 'Creating order…' : isCourse ? 'Buy course' : 'Buy now'}
              </button>
            )}

            {/* Backlog item: course players are linked from the product page
                once the buyer has access (completed order) — and stay
                purchase-required for everyone else. */}
            {isCourse && product.course && product.hasAccess && (
              <Link
                to={`/courses/${product.course.id}`}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-base font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                Go to course player
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                </svg>
              </Link>
            )}

            {!user && (
              <p className="mt-3 text-center text-xs text-stone-500">
                You'll be asked to sign in to complete your purchase.
              </p>
            )}

            {user?.role !== 'buyer' && user && !isOwner && (
              <p className="mt-3 text-center text-xs text-stone-400">
                Purchases are made with a buyer account.
              </p>
            )}

            <ul className="mt-6 space-y-2.5 border-t border-stone-100 pt-5 text-sm text-stone-600">
              <li className="flex items-center gap-2">
                <svg className="h-4 w-4 text-brand-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                Instant delivery after payment
              </li>
              <li className="flex items-center gap-2">
                <svg className="h-4 w-4 text-brand-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                Full source ownership
              </li>
              <li className="flex items-center gap-2">
                <svg className="h-4 w-4 text-brand-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                Mobile money & card payment
              </li>
            </ul>

            <div className="mt-6 rounded-xl bg-stone-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Seller</p>
              <p className="mt-1 font-semibold text-stone-800">{product.seller?.businessName || 'CreativeHub seller'}</p>
              <p className="text-xs text-stone-500">Verified African creator</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
