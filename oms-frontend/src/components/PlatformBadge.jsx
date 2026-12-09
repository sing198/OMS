const PLATFORM_META = {
  Steam: {
    label: 'Steam',
    classes: 'bg-sky-500/12 text-sky-300 border-sky-400/25',
    dot: 'bg-sky-400',
  },
  Epic: {
    label: 'Epic Games',
    classes: 'bg-violet-500/12 text-violet-300 border-violet-400/25',
    dot: 'bg-violet-400',
  },
  Origin: {
    label: 'EA / Origin',
    classes: 'bg-amber-500/12 text-amber-300 border-amber-400/25',
    dot: 'bg-amber-400',
  },
  Ubisoft: {
    label: 'Ubisoft',
    classes: 'bg-indigo-500/12 text-indigo-300 border-indigo-400/25',
    dot: 'bg-indigo-400',
  },
};

export default function PlatformBadge({ platform = 'Steam', compact = false, className = '' }) {
  const key = platform || 'Steam';
  const meta = PLATFORM_META[key] || {
    label: key,
    classes: 'bg-slate-500/15 text-slate-300 border-slate-500/25',
    dot: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider border rounded-md ${
        compact ? 'text-[10px] px-2 py-0.5' : 'text-[11px] px-2.5 py-1'
      } ${meta.classes} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
      {compact ? key : meta.label}
    </span>
  );
}
