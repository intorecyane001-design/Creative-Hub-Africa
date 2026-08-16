import { Link } from 'react-router-dom';
import {
  CATEGORY_BADGE_CLASS,
  CATEGORY_LABELS,
  formatPrice,
} from '../utils';
import Stars from './Stars';

export default function ProductCard({ product }) {
  return (
    <Link
      to={`/products/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      {/* Visual header: category-toned block with a stylized preview */}
      <div
        className={`relative flex h-36 items-center justify-center ${
          product.category === 'website'
            ? 'bg-gradient-to-br from-brand-600 to-brand-800'
            : product.category === 'template'
              ? 'bg-gradient-to-br from-sand-500 to-sand-700'
              : 'bg-gradient-to-br from-indigo-500 to-indigo-800'
        }`}
      >
        <svg viewBox="0 0 48 48" className="h-14 w-14 text-white/85" fill="currentColor" aria-hidden="true">
          {product.category === 'course' ? (
            <path d="M24 8l16 8v16l-16 8-16-8V16l16-8zm0 5.5L14 19.7v12.6L24 37l10-4.7V19.7L24 13.5zM21 19h6v10h-2.5v-7.5H21V19zm10 1h3v6h-3v-6z" />
          ) : (
            <path d="M12 10h24a4 4 0 014 4v20a4 4 0 01-4 4H12a4 4 0 01-4-4V14a4 4 0 014-4zm0 4v20h24V14H12zm4 4h16v2H16v-2zm0 4h10v2H16v-2zm0 4h16v2H16v-2zm0 4h8v2h-8v-2z" />
          )}
        </svg>
        <span
          className={`absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${CATEGORY_BADGE_CLASS[product.category] || 'bg-stone-100 text-stone-700'}`}
        >
          {CATEGORY_LABELS[product.category] || product.category}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium text-stone-500">{product.seller?.businessName || 'CreativeHub seller'}</p>
        <h3 className="mt-1 line-clamp-2 font-semibold text-stone-900 group-hover:text-brand-700">
          {product.title}
        </h3>
        <div className="mt-2 flex items-center gap-1.5 text-xs text-stone-500">
          {product.avgRating ? (
            <>
              <Stars value={product.avgRating} className="h-3.5 w-3.5" />
              <span className="font-medium text-stone-700">{Number(product.avgRating).toFixed(1)}</span>
              <span>({product.reviewCount})</span>
            </>
          ) : (
            <span>No reviews yet</span>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-3">
          <span className="text-lg font-bold text-brand-700">{formatPrice(product.price)}</span>
          <span className="text-xs font-semibold text-brand-600 group-hover:underline">View →</span>
        </div>
      </div>
    </Link>
  );
}
