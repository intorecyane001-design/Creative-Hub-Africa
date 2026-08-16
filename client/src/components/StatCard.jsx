/**
 * Stat card used on the seller dashboard and admin overview pages.
 * `label`, `value` (string), optional `hint`, optional `icon` (React node).
 */
export default function StatCard({ label, value, hint, icon }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</p>
        {icon}
      </div>
      <p className="mt-2 text-2xl font-extrabold text-stone-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  );
}
