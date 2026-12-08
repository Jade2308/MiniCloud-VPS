export default function StatusBadge({ status, throttled }) {
  const styles = {
    running: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    stopped: 'bg-slate-100 text-slate-600 border-slate-200',
    suspended: 'bg-rose-50 text-rose-700 border-rose-200',
    provisioning: 'bg-amber-50 text-amber-700 border-amber-200',
  };
  const dots = {
    running: 'bg-emerald-500 animate-pulse',
    stopped: 'bg-slate-400',
    suspended: 'bg-rose-500',
    provisioning: 'bg-amber-500 animate-ping',
  };

  return (
    <div className="inline-flex items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
          styles[status] || styles.stopped
        }`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${dots[status] || dots.stopped}`} />
        {status}
      </span>
      {throttled && (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-orange-50 text-orange-700 border border-orange-200">
          CPU Throttled
        </span>
      )}
    </div>
  );
}
