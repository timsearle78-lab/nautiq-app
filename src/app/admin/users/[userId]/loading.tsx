export default function AdminUserDetailLoading() {
  return (
    <div className="animate-pulse space-y-6">
      {/* Back link */}
      <div className="h-4 w-24 rounded bg-slate-200" />

      {/* User header */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 space-y-3">
        <div className="h-5 w-64 rounded bg-slate-200" />
        <div className="h-3.5 w-40 rounded bg-slate-200" />
        <div className="flex gap-2 mt-2">
          <div className="h-8 w-28 rounded-xl bg-slate-200" />
          <div className="h-8 w-28 rounded-xl bg-slate-200" />
        </div>
      </div>

      {/* Subscription */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 space-y-3">
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="h-3.5 w-48 rounded bg-slate-200" />
        <div className="h-3.5 w-36 rounded bg-slate-200" />
      </div>

      {/* Activity */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
          <div className="h-3.5 w-24 rounded bg-slate-200" />
        </div>
        <div className="divide-y divide-slate-100">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="px-4 py-3 flex items-center gap-4">
              <div className="h-5 w-24 rounded-full bg-slate-200" />
              <div className="h-3.5 flex-1 rounded bg-slate-200" />
              <div className="h-3 w-28 rounded bg-slate-200 hidden sm:block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
