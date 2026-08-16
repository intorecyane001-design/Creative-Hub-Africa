export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-stone-500">
      <svg className="h-8 w-8 animate-spin text-brand-600" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
      </svg>
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, retry, className = '' }) {
  return (
    <div className={`mx-auto max-w-md rounded-2xl border border-red-200 bg-red-50 p-6 text-center ${className}`}>
      <svg className="mx-auto h-10 w-10 text-red-500" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.3 3.38a9.003 9.003 0 0117.6 0A9.75 9.75 0 012.7 16.13zM12 16.5h.008v.008H12v-.008z" />
      </svg>
      <h2 className="mt-3 text-lg font-semibold text-red-900">{title}</h2>
      {message && <p className="mt-1 text-sm text-red-700">{message}</p>}
      {retry && (
        <button
          onClick={retry}
          className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
        >
          Try again
        </button>
      )}
    </div>
  );
}
