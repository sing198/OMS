import { useEffect } from 'react';
import { AlertTriangleIcon, XIcon } from './Icons';

export default function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger', // 'danger' | 'warning' | 'emerald'
  loading = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) onCancel?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const toneStyles = {
    danger: {
      iconWrap: 'bg-rose-500/15 text-rose-400 border-rose-500/25',
      button: 'bg-rose-600 hover:bg-rose-500 text-white shadow-[0_8px_24px_-6px_rgba(244,63,94,0.55)]',
    },
    warning: {
      iconWrap: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
      button: 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-[0_8px_24px_-6px_rgba(245,158,11,0.45)]',
    },
    emerald: {
      iconWrap: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
      button: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_8px_24px_-6px_rgba(16,185,129,0.45)]',
    },
  }[tone] || {
    iconWrap: 'bg-rose-500/15 text-rose-400 border-rose-500/25',
    button: 'bg-rose-600 hover:bg-rose-500 text-white',
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn"
      onClick={() => !loading && onCancel?.()}
    >
      <div
        className="glass-panel rounded-3xl w-full max-w-md p-6 sm:p-7 animate-scaleIn relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="absolute top-5 right-5 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          aria-label="Close"
        >
          <XIcon className="w-4 h-4" />
        </button>

        <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center mb-5 ${toneStyles.iconWrap}`}>
          <AlertTriangleIcon className="w-6 h-6" />
        </div>

        <h3 className="text-xl font-display font-bold text-white tracking-tight mb-2 pr-6">
          {title}
        </h3>
        <p className="text-sm text-slate-400 leading-relaxed mb-7">
          {description}
        </p>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-all cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 ${toneStyles.button}`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
