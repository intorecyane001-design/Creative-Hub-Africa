import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { Spinner, ErrorState } from '../components/State';
import { CATEGORY_LABELS } from '../utils';

const CATEGORIES = ['website', 'template', 'course'];

const EMPTY = {
  title: '',
  category: 'website',
  price: '',
  description: '',
  previewUrl: '',
  fileUrl: '',
};

/**
 * One form for both create (/seller/products/new) and edit
 * (/seller/products/:id/edit). New products are created as drafts;
 * publishing happens from the products list.
 */
export default function SellerProductFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(isEdit);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [loadError, setLoadError] = useState(null);

  const load = useCallback(async () => {
    if (!isEdit) return;
    try {
      const p = await api(`/products/${id}`);
      setForm({
        title: p.title,
        category: p.category,
        price: String(p.price),
        description: p.description || '',
        previewUrl: p.previewUrl || '',
        fileUrl: p.fileUrl || '',
      });
    } catch (e) {
      setLoadError(e);
    } finally {
      setLoading(false);
    }
  }, [id, isEdit]);

  useEffect(() => {
    load();
  }, [load]);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = {
        title: form.title,
        category: form.category,
        price: Number(form.price),
        description: form.description,
        previewUrl: form.previewUrl,
        fileUrl: form.fileUrl,
      };
      if (isEdit) {
        await api(`/products/${id}`, { method: 'PATCH', body });
        navigate('/seller/products');
      } else {
        const created = await api('/products', { method: 'POST', body });
        navigate(`/seller/products?created=${encodeURIComponent(created.title)}`);
      }
    } catch (err) {
      setError(err.message || 'Could not save the product.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Loading product…" />;
  if (loadError) return <ErrorState title="Couldn't load this product" message={loadError.message} retry={load} className="mt-16" />;

  const inputClass =
    'mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none';

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <p className="text-sm text-stone-500">
        <Link to="/seller/products" className="font-semibold text-brand-700 hover:underline">
          ← Back to products
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-extrabold text-stone-900 sm:text-3xl">
        {isEdit ? 'Edit product' : 'New product'}
      </h1>
      <p className="mt-1 text-sm text-stone-500">
        {isEdit
          ? 'Update the details below. Changes save immediately.'
          : 'Create a draft — publish it from the products list when it is ready.'}
      </p>

      {error && <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div>
          <label htmlFor="title" className="block text-sm font-semibold text-stone-800">Title</label>
          <input
            id="title"
            required
            minLength={3}
            value={form.title}
            onChange={(e) => update('title', e.target.value)}
            placeholder="e.g. Restaurant Website Pro"
            className={inputClass}
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="category" className="block text-sm font-semibold text-stone-800">Category</label>
            <select
              id="category"
              value={form.category}
              onChange={(e) => update('category', e.target.value)}
              className={inputClass}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="price" className="block text-sm font-semibold text-stone-800">Price (USD)</label>
            <input
              id="price"
              type="number"
              required
              min="0.01"
              step="0.01"
              value={form.price}
              onChange={(e) => update('price', e.target.value)}
              placeholder="49.00"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="description" className="block text-sm font-semibold text-stone-800">Description</label>
          <textarea
            id="description"
            rows={4}
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
            placeholder="What does the buyer get? Keep it short and clear."
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="previewUrl" className="block text-sm font-semibold text-stone-800">Preview URL</label>
          <input
            id="previewUrl"
            type="url"
            value={form.previewUrl}
            onChange={(e) => update('previewUrl', e.target.value)}
            placeholder="https://demo.creativehub.africa/..."
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="fileUrl" className="block text-sm font-semibold text-stone-800">File URL (download)</label>
          <input
            id="fileUrl"
            type="url"
            value={form.fileUrl}
            onChange={(e) => update('fileUrl', e.target.value)}
            placeholder="https://... or /uploads/..."
            className={inputClass}
          />
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
          >
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create draft'}
          </button>
          <Link to="/seller/products" className="text-sm font-semibold text-stone-600 hover:text-stone-900">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
