const styleMap: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  verified: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  connected: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  trial: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  pending_review: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  verifying: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  not_started: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  starter: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  growth: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  enterprise: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  suspended: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  failed: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  canceled: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  past_due: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  archived: 'bg-slate-100 text-slate-500 ring-slate-400/20',
  pending_payment: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  placed: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  confirmed: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  preparing: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  ready: 'bg-teal-50 text-teal-700 ring-teal-600/20',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  cancelled: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  unpaid: 'bg-slate-100 text-slate-700 ring-slate-500/20',
};

export function StatusBadge({ value, label }: { value: string; label?: string }) {
  const classes = styleMap[value] ?? 'bg-slate-100 text-slate-700 ring-slate-500/20';
  const text = label ?? value.replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${classes}`}
    >
      {text}
    </span>
  );
}
