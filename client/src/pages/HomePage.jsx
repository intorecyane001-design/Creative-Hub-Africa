import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { CATEGORY_PLURAL } from '../utils';
import ProductCard from '../components/ProductCard';
import Pagination from '../components/Pagination';
import { Spinner, ErrorState } from '../components/State';

const CATEGORIES = ['website', 'template', 'course'];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
];

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category') || '';
  const search = searchParams.get('search') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const query = useMemo(
    () => ({
      category: category || undefined,
      search: search || undefined,
      sort,
      page,
      limit: 12,
    }),
    [category, search, sort, page]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api('/products', { params: query, auth: false });
      setData(result);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  const updateParams = useCallback(
    (patch) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(patch).forEach(([k, v]) => {
        if (v === undefined || v === null || v === '') next.delete(k);
        else next.set(k, String(v));
      });
      if (!('page' in patch)) next.delete('page'); // reset to page 1 on filter change
      setSearchParams(next, { replace: false });
    },
    [searchParams, setSearchParams]
  );

  return (
    <div>
      {/* ------------------------------------------------ Hero */}
      <section className="bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-brand-100">
              <span className="h-1.5 w-1.5 rounded-full bg-sand-400" />
              Launching in Rwanda — built for Africa
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Beautiful digital products,
              <span className="text-sand-400"> built by African creators.</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-brand-100">
              Ready-made websites, templates and courses for your business —
              locally built, affordable, and paid for the way you pay.
            </p>

            {/* Search */}
            <form
              className="mt-8 flex max-w-xl overflow-hidden rounded-xl bg-white p-1.5 shadow-lg"
              onSubmit={(e) => {
                e.preventDefault();
                const q = new FormData(e.currentTarget).get('q')?.toString().trim() || '';
                updateParams({ search: q });
              }}
            >
              <input
                name="q"
                type="search"
                defaultValue={search}
                placeholder="Search websites, templates, courses…"
                className="w-full border-0 bg-transparent px-3 py-2 text-stone-800 placeholder:text-stone-400 focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
              >
                Search
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-brand-100">
              <Link to="/register?role=seller" className="inline-flex items-center gap-1.5 font-semibold text-sand-400 hover:text-sand-300">
                Sell on CreativeHub
                <span aria-hidden="true">→</span>
              </Link>
              <span className="text-brand-300">|</span>
              <span>Websites · Templates · Courses</span>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Browse */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <h2 className="text-2xl font-bold text-stone-900">Browse the marketplace</h2>

          {/* Category pills */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => updateParams({ category: '' })}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                !category ? 'bg-brand-600 text-white' : 'bg-white text-stone-600 ring-1 ring-stone-300 hover:bg-stone-50'
              }`}
            >
              All
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => updateParams({ category: c })}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition ${
                  category === c ? 'bg-brand-600 text-white' : 'bg-white text-stone-600 ring-1 ring-stone-300 hover:bg-stone-50'
                }`}
              >
                {CATEGORY_PLURAL[c]}
              </button>
            ))}
          </div>

          {/* Sort */}
          <select
            value={sort}
            onChange={(e) => updateParams({ sort: e.target.value })}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 focus:border-brand-500 focus:outline-none"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* Active filter summary */}
        {search && (
          <p className="mt-4 text-sm text-stone-500">
            Results for “<span className="font-semibold text-stone-700">{search}</span>”
            {category && (
              <>
                {' '}in <span className="font-semibold capitalize text-stone-700">{CATEGORY_PLURAL[category]}</span>
              </>
            )}
            {' '}
            <button onClick={() => updateParams({ search: '', category: '' })} className="font-semibold text-brand-600 hover:underline">
              Clear
            </button>
          </p>
        )}

        {loading ? (
          <Spinner label="Loading products…" />
        ) : error ? (
          <ErrorState title="Couldn't load products" message={error.message} retry={load} className="mt-10" />
        ) : !data?.items?.length ? (
          <div className="mt-10 rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
            <p className="text-lg font-semibold text-stone-700">No products found</p>
            <p className="mt-1 text-sm text-stone-500">Try a different search or category.</p>
            <button
              onClick={() => updateParams({ search: '', category: '' })}
              className="mt-4 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Show everything
            </button>
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {data.items.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
            <Pagination
              page={data.pagination.page}
              totalPages={data.pagination.totalPages}
              onChange={(p) => updateParams({ page: p })}
            />
            <p className="mt-4 text-center text-xs text-stone-400">
              {data.pagination.total} product{data.pagination.total === 1 ? '' : 's'}
            </p>
          </>
        )}
      </section>

      {/* ------------------------------------------------ Value props */}
      <section className="border-t border-stone-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-3">
          {[
            {
              title: 'Built by local creators',
              body: 'Every product is made by an African designer, developer or educator — and vetted before it goes live.',
              icon: 'M17.982 18.725A7.488 7.488 0 0012 15.75a7.488 7.488 0 00-5.982 2.975m11.963 0a9 9 0 10-11.963 0m11.963 0A8.966 8.966 0 0112 21a8.966 8.966 0 01-5.982-2.275M15 9.75a3 3 0 11-6 0 3 3 0 016 0z',
            },
            {
              title: 'Afro-centric payment options',
              body: 'Flutterwave payments with mobile money and local cards — coming in the next milestone.',
              icon: 'M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z',
            },
            {
              title: 'Own your product, instantly',
              body: 'Buy once, download forever. Websites and templates come with full source ownership.',
              icon: 'M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3',
            },
          ].map((f) => (
            <div key={f.title} className="flex gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d={f.icon} />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-stone-900">{f.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-stone-500">{f.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
