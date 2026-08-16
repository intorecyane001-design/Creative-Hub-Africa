import { NavLink } from 'react-router-dom';

/**
 * Tab bar used at the top of the seller dashboard and admin panel pages.
 * `links`: [{ to, label, end? }] — matches the app's NavLink styling.
 */
export default function DashboardTabs({ links, className = '' }) {
  return (
    <nav className={`flex gap-1 overflow-x-auto border-b border-stone-200 pb-0 ${className}`}>
      {links.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          end={l.end}
          className={({ isActive }) =>
            `whitespace-nowrap rounded-t-lg px-3 py-2 text-sm font-semibold transition ${
              isActive
                ? 'border-b-2 border-brand-600 bg-brand-50 text-brand-800'
                : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
            }`
          }
        >
          {l.label}
        </NavLink>
      ))}
    </nav>
  );
}
