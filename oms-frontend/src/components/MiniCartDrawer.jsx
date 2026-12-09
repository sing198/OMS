import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import PlatformBadge from './PlatformBadge';
import {
  CartIcon,
  XIcon,
  PlusIcon,
  MinusIcon,
  ArrowRightIcon,
  ZapIcon,
  TagIcon,
  TrashIcon,
} from './Icons';
import { resolveImageUrl, handleImageError, formatCurrency, getNetPrice } from '../utils/media';

function readCartItems() {
  try {
    const parsed = JSON.parse(localStorage.getItem('cart'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function MiniCartDrawer({ open, onClose }) {
  const [items, setItems] = useState(readCartItems);
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    const syncCart = () => setItems(readCartItems());
    window.addEventListener('cartUpdated', syncCart);
    window.addEventListener('storage', syncCart);
    return () => {
      window.removeEventListener('cartUpdated', syncCart);
      window.removeEventListener('storage', syncCart);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const persistCart = (nextItems) => {
    setItems(nextItems);
    try {
      localStorage.setItem('cart', JSON.stringify(nextItems));
    } catch {
      // Ignore storage quota errors
    }
    window.dispatchEvent(new Event('cartUpdated'));
  };

  const handleChangeQuantity = (productId, delta) => {
    let blockedItem = null;
    const nextItems = items.map((item) => {
      if (item.id !== productId) return item;
      const currentQty = Number(item.cartQuantity) || 1;
      const maxStock = Number(item.stock_quantity) || 1;
      const nextQty = currentQty + delta;

      if (nextQty < 1) return item;
      if (nextQty > maxStock) {
        blockedItem = item;
        return item;
      }
      return { ...item, cartQuantity: nextQty };
    });

    if (blockedItem) {
      toast.error(t('err_stock_limit', { name: blockedItem.name }));
      return;
    }

    persistCart(nextItems);
  };

  const handleRemoveItem = (productId) => {
    const nextItems = items.filter((item) => item.id !== productId);
    persistCart(nextItems);
    toast.success(t('toast_removed_cart'));
  };

  const handleProceedCheckout = () => {
    if (items.length === 0) return;
    try {
      localStorage.setItem('checkout_items', JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
    onClose();
    navigate('/checkout');
  };

  const handleViewFullCart = () => {
    onClose();
    navigate('/cart');
  };

  const handleOpenProduct = (productId) => {
    onClose();
    navigate(`/product/${productId}`);
  };

  const totalCount = items.reduce((sum, item) => sum + (Number(item.cartQuantity) || 0), 0);
  const originalSubtotal = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.cartQuantity) || 0),
    0
  );
  const netSubtotal = items.reduce((sum, item) => {
    const unitNet = getNetPrice(item.price, item.discount_percent);
    return sum + unitNet * (Number(item.cartQuantity) || 0);
  }, 0);
  const totalSavings = Math.max(0, originalSubtotal - netSubtotal);

  const drawerContent = (
    <div
      className="fixed inset-0 z-[70] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={t('quick_cart')}
    >
      {/* Frosted Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-sm animate-fadeIn cursor-pointer"
        aria-hidden="true"
      />

      {/* Slide-Over Panel */}
      <aside className="relative z-10 w-full max-w-md h-full bg-[#0b0e18]/95 backdrop-blur-2xl border-l border-white/[0.09] shadow-[-24px_0_80px_rgba(0,0,0,0.85)] flex flex-col animate-slideInRight">
        {/* Specular Top Hairline */}
        <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-rose-500/50 to-transparent flex-shrink-0" />

        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-400 flex items-center justify-center flex-shrink-0">
              <CartIcon className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-display font-bold text-white tracking-tight truncate">
                  {t('quick_cart')}
                </h2>
                <span className="text-[11px] font-extrabold tabular-nums bg-white/[0.06] border border-white/[0.1] text-slate-200 px-2 py-0.5 rounded-full">
                  {totalCount}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {t('instant_delivery')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick cart"
            className="w-9 h-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-400 mb-5">
                <CartIcon className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-display font-bold text-white mb-2">
                {t('cart_empty_title')}
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 max-w-xs mb-7 leading-relaxed">
                {t('cart_empty_desc')}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/products');
                }}
                className="bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white px-6 py-3 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-[0_12px_28px_-8px_rgba(244,63,94,0.55)] inline-flex items-center gap-2 cursor-pointer"
              >
                {t('continue_shopping')}
                <ArrowRightIcon className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {items.map((item) => {
                const discount = item.discount_percent || 0;
                const qty = Number(item.cartQuantity) || 1;
                const maxStock = Number(item.stock_quantity) || 1;
                const unitNet = getNetPrice(item.price, discount);
                const lineTotal = unitNet * qty;
                const atStockLimit = qty >= maxStock;

                return (
                  <div
                    key={item.id}
                    className="glass-card rounded-2xl p-3.5 flex gap-3.5 hover:border-white/[0.14] transition-colors group"
                  >
                    {/* Thumbnail */}
                    <div
                      onClick={() => handleOpenProduct(item.id)}
                      className="w-16 aspect-[3/4] flex-shrink-0 rounded-xl overflow-hidden bg-[#090b12] border border-white/[0.08] cursor-pointer"
                    >
                      <img
                        src={resolveImageUrl(item.image_url)}
                        alt={item.name}
                        onError={handleImageError}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>

                    {/* Item Info */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            onClick={() => handleOpenProduct(item.id)}
                            className="text-sm font-bold text-white hover:text-rose-400 transition-colors line-clamp-1 cursor-pointer"
                            title={item.name}
                          >
                            {item.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            aria-label={`Remove ${item.name}`}
                            className="w-7 h-7 rounded-lg bg-white/[0.03] hover:bg-rose-500/15 text-slate-500 hover:text-rose-400 flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <PlatformBadge platform={item.platform || 'Steam'} compact />
                          {discount > 0 && (
                            <span className="inline-flex items-center gap-0.5 bg-rose-500/15 text-rose-300 border border-rose-500/25 text-[10px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums">
                              <TagIcon className="w-2.5 h-2.5" />-{discount}%
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-end justify-between gap-2 mt-3 pt-2.5 border-t border-white/[0.06]">
                        {/* Quantity Stepper */}
                        <div className="inline-flex items-center bg-[#090b12] border border-white/[0.09] rounded-lg overflow-hidden h-8">
                          <button
                            type="button"
                            onClick={() => handleChangeQuantity(item.id, -1)}
                            disabled={qty <= 1}
                            aria-label="Decrease quantity"
                            className="w-7 h-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.07] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            <MinusIcon className="w-3 h-3" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold text-white tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleChangeQuantity(item.id, 1)}
                            aria-label="Increase quantity"
                            className={`w-7 h-full flex items-center justify-center transition-colors cursor-pointer ${
                              atStockLimit
                                ? 'text-slate-600 hover:text-slate-400'
                                : 'text-slate-400 hover:text-white hover:bg-white/[0.07]'
                            }`}
                          >
                            <PlusIcon className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Line Price */}
                        <div className="text-right">
                          {discount > 0 && (
                            <span className="block text-[11px] text-slate-500 line-through tabular-nums leading-none mb-0.5">
                              {formatCurrency((Number(item.price) || 0) * qty)}
                            </span>
                          )}
                          <span className="text-base font-display font-bold text-white tabular-nums leading-none">
                            {formatCurrency(lineTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        {items.length > 0 && (
          <div className="border-t border-white/[0.08] bg-[#080a12]/95 backdrop-blur-xl px-5 py-4 space-y-4 flex-shrink-0">
            <div className="space-y-2 text-xs sm:text-sm">
              <div className="flex items-center justify-between text-slate-400">
                <span>
                  {t('subtotal')} ({totalCount} {t('item')})
                </span>
                <span className="font-semibold text-slate-200 tabular-nums">
                  {formatCurrency(originalSubtotal)}
                </span>
              </div>

              {totalSavings > 0 && (
                <div className="flex items-center justify-between text-emerald-400">
                  <span className="font-medium">{t('you_save')}</span>
                  <span className="font-bold tabular-nums">-{formatCurrency(totalSavings)}</span>
                </div>
              )}

              <div className="pt-2.5 border-t border-white/[0.07] flex items-baseline justify-between">
                <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                  {t('estimated_total')}
                </span>
                <span className="text-2xl font-display font-bold text-white tabular-nums">
                  {formatCurrency(netSubtotal)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleProceedCheckout}
                className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-extrabold text-sm transition-all shadow-[0_14px_30px_-10px_rgba(16,185,129,0.55)] active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
              >
                <ZapIcon className="w-4 h-4" />
                {t('secure_checkout')}
                <ArrowRightIcon className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleViewFullCart}
                className="w-full py-2.5 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] hover:border-white/[0.18] text-slate-200 hover:text-white font-bold text-xs sm:text-sm transition-all cursor-pointer"
              >
                {t('view_full_cart')}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );

  if (typeof document === 'undefined') return drawerContent;
  return createPortal(drawerContent, document.body);
}
