import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  SearchIcon,
  BoxIcon,
  BagIcon,
  TicketIcon,
  UsersIcon,
  ShieldCheckIcon,
  StoreIcon,
  CommandIcon,
  ChevronRightIcon,
  XIcon,
} from './Icons';

function CommandPaletteDialog({ onClose, userRole, currentPath }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const itemRefs = useRef([]);

  const commands = useMemo(() => {
    const base = [
      {
        id: 'products',
        group: 'Admin Workspace',
        label: 'Products',
        description: 'Manage game catalog, pricing, discounts & stock',
        path: '/admin',
        icon: BoxIcon,
        accent: 'text-sky-400 bg-sky-500/12 border-sky-500/20',
        keywords: 'products catalog games inventory stock pricing dashboard',
      },
      {
        id: 'orders',
        group: 'Admin Workspace',
        label: 'Orders',
        description: 'Track revenue, order status & delivered game keys',
        path: '/admin/orders',
        icon: BagIcon,
        accent: 'text-emerald-400 bg-emerald-500/12 border-emerald-500/20',
        keywords: 'orders sales fulfillment keys revenue transactions',
      },
      {
        id: 'coupons',
        group: 'Admin Workspace',
        label: 'Coupons',
        description: 'Create, generate & manage promo discount codes',
        path: '/admin/coupons',
        icon: TicketIcon,
        accent: 'text-rose-400 bg-rose-500/12 border-rose-500/20',
        keywords: 'coupons promo discount vouchers codes',
      },
      {
        id: 'users',
        group: 'Admin Workspace',
        label: 'Users',
        description: 'Manage customer accounts, admin roles & bans',
        path: '/admin/users',
        icon: UsersIcon,
        accent: 'text-violet-400 bg-violet-500/12 border-violet-500/20',
        keywords: 'users accounts permissions roles ban customers',
      },
    ];

    if (userRole === 'superadmin') {
      base.push({
        id: 'logs',
        group: 'Admin Workspace',
        label: 'System Logs',
        description: 'Inspect real-time superadmin security audit trail',
        path: '/admin/logs',
        icon: ShieldCheckIcon,
        accent: 'text-amber-400 bg-amber-500/12 border-amber-500/20',
        badge: 'SUPER',
        keywords: 'system logs audit security trail history superadmin',
      });
    }

    base.push({
      id: 'storefront',
      group: 'Storefront',
      label: 'Storefront',
      description: 'Jump to live customer-facing DGKeys shop',
      path: '/products',
      icon: StoreIcon,
      accent: 'text-emerald-400 bg-emerald-500/12 border-emerald-500/20',
      keywords: 'storefront shop store browse customer exit back',
    });

    return base;
  }, [userRole]);

  const filteredCommands = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return commands;
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(trimmed) ||
        cmd.description.toLowerCase().includes(trimmed) ||
        cmd.keywords.toLowerCase().includes(trimmed) ||
        cmd.path.toLowerCase().includes(trimmed)
    );
  }, [commands, query]);

  const safeIndex =
    filteredCommands.length > 0 ? Math.min(selectedIndex, filteredCommands.length - 1) : 0;

  const groupedCommands = useMemo(() => {
    const groups = [];
    const seen = new Map();

    filteredCommands.forEach((cmd, flatIndex) => {
      if (!seen.has(cmd.group)) {
        const entry = { name: cmd.group, items: [] };
        seen.set(cmd.group, entry);
        groups.push(entry);
      }
      seen.get(cmd.group).items.push({ ...cmd, flatIndex });
    });

    return groups;
  }, [filteredCommands]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    itemRefs.current[safeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [safeIndex]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (filteredCommands.length > 0) {
          setSelectedIndex((prev) => (prev + 1) % filteredCommands.length);
        }
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (filteredCommands.length > 0) {
          setSelectedIndex(
            (prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length
          );
        }
        return;
      }
      if (e.key === 'Enter') {
        if (e.target instanceof HTMLButtonElement) return;
        const target = filteredCommands[safeIndex];
        if (target) {
          e.preventDefault();
          onClose();
          navigate(target.path);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [filteredCommands, safeIndex, navigate, onClose]);

  const handleSelect = (item) => {
    onClose();
    navigate(item.path);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Admin Command Palette"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-start justify-center pt-[12vh] px-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl glass-panel rounded-2xl overflow-hidden border border-white/[0.11] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.95)] animate-scaleIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08] bg-white/[0.02]">
          <SearchIcon className="w-4 h-4 text-rose-400 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Jump to Products, Orders, Coupons, Users, Storefront..."
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedIndex(0);
                inputRef.current?.focus();
              }}
              aria-label="Clear filter"
              className="p-1 rounded-md text-slate-500 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-0.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[10px] font-mono font-bold text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[360px] overflow-y-auto p-2 space-y-3 custom-scrollbar">
          {groupedCommands.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto mb-3 text-slate-500">
                <SearchIcon className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-slate-300">No matching destinations</p>
              <p className="text-xs text-slate-500 mt-1">
                Try searching for Products, Orders, Coupons, Users, or Storefront.
              </p>
            </div>
          ) : (
            groupedCommands.map((group) => (
              <div key={group.name}>
                <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                  {group.name}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isSelected = item.flatIndex === safeIndex;
                    const isCurrent = currentPath === item.path;

                    return (
                      <button
                        key={item.id}
                        ref={(el) => {
                          itemRefs.current[item.flatIndex] = el;
                        }}
                        type="button"
                        onClick={() => handleSelect(item)}
                        onMouseEnter={() => setSelectedIndex(item.flatIndex)}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer border ${
                          isSelected
                            ? 'bg-rose-500/14 border-rose-500/30 shadow-[0_8px_20px_-14px_rgba(244,63,94,0.8)]'
                            : 'bg-transparent border-transparent hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl border flex items-center justify-center flex-shrink-0 transition-transform ${
                              item.accent
                            } ${isSelected ? 'scale-105' : ''}`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white truncate">
                                {item.label}
                              </span>
                              {item.badge && (
                                <span className="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25">
                                  {item.badge}
                                </span>
                              )}
                              {isCurrent && (
                                <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                                  Current
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 truncate mt-0.5">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="hidden sm:inline font-mono text-[10px] text-slate-500">
                            {item.path}
                          </span>
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors ${
                              isSelected
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                : 'text-slate-600'
                            }`}
                          >
                            <ChevronRightIcon className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Legend */}
        <div className="px-4 py-2.5 border-t border-white/[0.07] bg-[#080a12]/90 flex items-center justify-between gap-3 text-[11px] text-slate-500">
          <div className="flex items-center gap-3.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] font-mono text-[10px] text-slate-300">
                ↑↓
              </kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] font-mono text-[10px] text-slate-300">
                ↵
              </kbd>
              Jump
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] font-mono text-[10px] text-slate-300">
                ESC
              </kbd>
              Close
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <CommandIcon className="w-3.5 h-3.5 text-rose-400" />
            DGKeys Command
          </span>
        </div>
      </div>
    </div>
  );
}

export default function AdminCommandPalette({ open, onClose, userRole, currentPath }) {
  if (!open) return null;
  return <CommandPaletteDialog onClose={onClose} userRole={userRole} currentPath={currentPath} />;
}
