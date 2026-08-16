import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { formatDuration, formatPrice } from '../utils';
import { Spinner, ErrorState } from '../components/State';

/**
 * Course player.
 *
 * Access is enforced by the backend: GET /api/courses/:id/lessons returns
 * 401 without a token, 403 unless the buyer has a completed order (or the
 * caller is the owning seller / an admin). We render a friendly
 * "purchase required" state for 403 and redirect guests to /login.
 */
export default function CoursePlayerPage() {
  const { courseId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const [lessons, setLessons] = useState(null);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setForbidden(false);
    setError(null);
    try {
      const [list, prod] = await Promise.all([
        api(`/courses/${courseId}/lessons`),
        // Course listing gives the course title/price for the locked state.
        api('/products?category=course&limit=50', { auth: false }),
      ]);
      setLessons(list);
      const courses = prod?.items || [];
      const matched = courses.find((p) => p.course && String(p.course.id) === String(courseId));
      setProduct(matched || null);
    } catch (e) {
      if (e.status === 403) {
        setForbidden(true);
        // Still try to fetch the product title for the locked state.
        try {
          const prod = await api('/products?category=course&limit=50', { auth: false });
          const courses = prod?.items || [];
          setProduct(courses.find((p) => p.course && String(p.course.id) === String(courseId)) || null);
        } catch {
          /* ignore */
        }
      } else {
        setError(e);
      }
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    load();
  }, [load]);

  // Default to the first lesson when none is selected yet.
  useEffect(() => {
    if (lessons?.length && !searchParams.get('lesson')) {
      setSearchParams({ lesson: lessons[0].id }, { replace: true });
    }
  }, [lessons, searchParams, setSearchParams]);

  const selectedId = parseInt(searchParams.get('lesson'), 10) || null;
  const selected = useMemo(
    () => lessons?.find((l) => l.id === selectedId) || lessons?.[0] || null,
    [lessons, selectedId]
  );

  if (loading) return <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6"><Spinner label="Loading course…" /></div>;

  /* ---------------------------------------------- Purchase required state */
  if (forbidden) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center sm:px-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-sand-100">
          <svg className="h-8 w-8 text-sand-600" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
          </svg>
        </div>
        <h1 className="mt-5 text-2xl font-extrabold text-stone-900">Purchase required</h1>
        <p className="mt-2 text-stone-600">
          {product
            ? `“${product.title}” is a paid course. You need a completed purchase to watch its lessons.`
            : 'You need a completed purchase to watch this course.'}
        </p>
        {product && (
          <p className="mt-1 text-sm text-stone-500">
            {product.seller?.businessName} · {formatPrice(product.price)}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          {product && (
            <Link
              to={`/products/${product.id}`}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
            >
              View course & buy
            </Link>
          )}
          <Link
            to="/orders"
            className="rounded-xl border border-stone-300 px-5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
          >
            My orders
          </Link>
        </div>
        <p className="mt-6 text-xs text-stone-400">
          If you've purchased this course and still see this message, your order
          may still be pending payment — it unlocks once completed.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <ErrorState title="Couldn't load this course" message={error.message} retry={load} />
      </div>
    );
  }

  if (!lessons || lessons.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="text-lg font-semibold text-stone-700">No lessons in this course yet</p>
        <p className="mt-1 text-sm text-stone-500">The creator hasn't published any lessons.</p>
      </div>
    );
  }

  /* ---------------------------------------------- Player */
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/" className="text-sm font-semibold text-brand-700 hover:underline">← Back to browse</Link>
          <h1 className="mt-1 text-2xl font-extrabold text-stone-900">{product?.title || 'Course'}</h1>
        </div>
        <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
          {lessons.length} lesson{lessons.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Lesson list */}
        <aside className="rounded-2xl border border-stone-200 bg-white p-3 lg:sticky lg:top-24 lg:self-start">
          <h2 className="px-2 py-1.5 text-xs font-bold uppercase tracking-wide text-stone-400">Course content</h2>
          <ul className="space-y-1">
            {lessons.map((l) => {
              const active = selected?.id === l.id;
              return (
                <li key={l.id}>
                  <button
                    onClick={() => setSearchParams({ lesson: l.id })}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      active ? 'bg-brand-600 text-white' : 'text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                        active ? 'bg-white/20 text-white' : 'bg-brand-50 text-brand-700'
                      }`}
                    >
                      {l.lessonOrder}
                    </span>
                    <span className="flex-1 truncate text-sm font-medium">{l.title}</span>
                    <span className={`text-xs ${active ? 'text-brand-100' : 'text-stone-400'}`}>
                      {formatDuration(l.durationSeconds)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Lesson view */}
        <div className="min-w-0">
          <div className="overflow-hidden rounded-2xl bg-black shadow-lg">
            {selected?.videoUrl ? (
              <video
                key={selected.id}
                src={selected.videoUrl}
                controls
                className="aspect-video w-full bg-black"
                poster=""
              >
                Your browser doesn't support HTML5 video.
              </video>
            ) : (
              <div className="flex aspect-video items-center justify-center bg-stone-900 text-stone-400">
                <p className="text-sm">Video not available</p>
              </div>
            )}
          </div>
          <h2 className="mt-5 text-xl font-bold text-stone-900">
            {selected.lessonOrder}. {selected.title}
          </h2>
          <p className="mt-1 text-sm text-stone-500">{formatDuration(selected.durationSeconds)}</p>
          <p className="mt-4 text-sm leading-relaxed text-stone-600">
            Lesson {selected.lessonOrder} of {lessons.length}. Video streams from
            the creator's CDN — source: <code className="rounded bg-stone-100 px-1.5 py-0.5 text-xs">{selected.videoUrl}</code>
          </p>
        </div>
      </div>
    </div>
  );
}
