// Small shared helpers.

export const CATEGORY_LABELS = {
  website: 'Website',
  template: 'Template',
  course: 'Course',
};

export const CATEGORY_PLURAL = {
  website: 'Websites',
  template: 'Templates',
  course: 'Courses',
};

export const CATEGORY_BADGE_CLASS = {
  website: 'bg-brand-100 text-brand-800',
  template: 'bg-sand-100 text-sand-700',
  course: 'bg-indigo-100 text-indigo-800',
};

export const ORDER_STATUS_META = {
  pending: { label: 'Pending', class: 'bg-amber-100 text-amber-800' },
  completed: { label: 'Completed', class: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'Failed', class: 'bg-red-100 text-red-700' },
  refunded: { label: 'Refunded', class: 'bg-stone-200 text-stone-700' },
};

export const PRODUCT_STATUS_META = {
  draft: { label: 'Draft', class: 'bg-stone-200 text-stone-700' },
  published: { label: 'Published', class: 'bg-emerald-100 text-emerald-800' },
  archived: { label: 'Archived', class: 'bg-red-100 text-red-800' },
};

export const SELLER_STATUS_META = {
  pending: { label: 'Pending', class: 'bg-amber-100 text-amber-800' },
  approved: { label: 'Approved', class: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'Rejected', class: 'bg-red-100 text-red-800' },
};

export const WITHDRAWAL_STATUS_META = {
  pending: { label: 'Pending', class: 'bg-amber-100 text-amber-800' },
  processed: { label: 'Processed', class: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'Rejected', class: 'bg-red-100 text-red-800' },
};

export const ROLE_LABELS = {
  admin: 'Admin',
  seller: 'Seller',
  buyer: 'Buyer',
};

/**
 * Format a price. Prices arrive as strings/decimals ("399.00").
 * Demo data is USD-ish; to localize (e.g. RWF) change the prefix here —
 * one place to swap when the plan's currency is finalized.
 */
export function formatPrice(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return value ?? '';
  const max = Number.isInteger(n) ? 0 : 2;
  return `$${n.toLocaleString('en-US', { maximumFractionDigits: max })}`;
}

export function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function formatDateTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

/** "720" -> "12:00" */
export function formatDuration(seconds) {
  if (!seconds && seconds !== 0) return '';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ratingLabel(avg) {
  if (avg === null || avg === undefined) return 'No reviews yet';
  return `${Number(avg).toFixed(1)} out of 5`;
}
