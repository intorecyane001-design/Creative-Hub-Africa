import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-auto bg-brand-950 text-brand-100">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
              <rect width="32" height="32" rx="7" fill="#059669" />
              <path
                d="M16 6c-4.4 0-8 3.6-8 8 0 1.9.7 3.7 1.8 5.1l2.9-5.1-1.6-1.2 3.1-2.3 3.1 2.3-1.6 1.2 3.1 5.1c1.1-1.4 1.8-3.2 1.8-5.1 0-4.4-3.6-8-8-8z"
                fill="#fff"
              />
              <circle cx="16" cy="14" r="2.2" fill="#fbbf24" />
            </svg>
            <span className="text-lg font-bold text-white">
              CreativeHub<span className="text-brand-400"> Africa</span>
            </span>
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-brand-200">
            The digital marketplace for African creators. Buy ready-made
            websites, templates and courses — built by local talent, paid with
            local payments.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-brand-300">
            Marketplace
          </h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/?category=website" className="text-brand-100 hover:text-white">Websites</Link></li>
            <li><Link to="/?category=template" className="text-brand-100 hover:text-white">Templates</Link></li>
            <li><Link to="/?category=course" className="text-brand-100 hover:text-white">Courses</Link></li>
            <li><Link to="/register?role=seller" className="text-brand-100 hover:text-white">Sell on CreativeHub</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-brand-300">
            About
          </h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><span className="text-brand-100">Launch market: Rwanda</span></li>
            <li><span className="text-brand-100">Payments via Flutterwave (coming)</span></li>
            <li><span className="text-brand-100">hello@creativehub.africa</span></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-brand-900 py-4 text-center text-xs text-brand-300">
        © {new Date().getFullYear()} CreativeHub Africa. Built for African creators.
      </div>
    </footer>
  );
}
