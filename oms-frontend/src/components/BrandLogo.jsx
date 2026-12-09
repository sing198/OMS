import { KeyIcon } from './Icons';

export default function BrandLogo({ onClick, badge, size = 'md' }) {
  const sizes = {
    sm: { box: 'w-8 h-8 rounded-lg', icon: 'w-4 h-4', text: 'text-xl' },
    md: { box: 'w-9 h-9 rounded-xl', icon: 'w-4.5 h-4.5', text: 'text-2xl' },
    lg: { box: 'w-11 h-11 rounded-2xl', icon: 'w-5 h-5', text: 'text-3xl' },
  }[size];

  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center gap-2.5 select-none ${onClick ? 'cursor-pointer group' : ''}`}
    >
      <div
        className={`${sizes.box} bg-gradient-to-br from-rose-500 via-rose-600 to-pink-700 flex items-center justify-center text-white shadow-[0_0_24px_rgba(244,63,94,0.38)] ring-1 ring-white/20 group-hover:scale-105 transition-transform`}
      >
        <KeyIcon className={sizes.icon} />
      </div>
      <div className="flex items-center gap-2">
        <span className={`${sizes.text} font-display font-bold tracking-tight text-white leading-none`}>
          DGKeys<span className="text-rose-500">.</span>
        </span>
        {badge && (
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-400 border border-rose-500/25">
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}
