import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import Navbar from './Navbar';
import PlatformBadge from '../components/PlatformBadge';
import ConfirmModal from '../components/ConfirmModal';
import {
  CartIcon,
  TrashIcon,
  PlusIcon,
  MinusIcon,
  ArrowRightIcon,
  ShieldCheckIcon,
  ZapIcon,
  LockIcon,
  XIcon,
  TagIcon,
  AlertTriangleIcon,
  SparklesIcon,
} from '../components/Icons';
import { API_URL, resolveImageUrl, handleImageError, formatCurrency, getNetPrice } from '../utils/media';

export default function Cart() {
  const [cartItems, setCartItems] = useState([]);
  const [verifying, setVerifying] = useState(true);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [recommendedState, setRecommendedState] = useState({ loaded: false, games: [] });
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    const fetchAndVerifyCart = async () => {
      try {
        const localCart = JSON.parse(localStorage.getItem('cart')) || [];
        if (localCart.length === 0) {
          setCartItems([]);
          setVerifying(false);
          return;
        }

        const validCart = [];

        await Promise.all(
          localCart.map(async (item) => {
            try {
              const res = await axios.get(`${API_URL}/products/${item.id}`);
              const productInDb = res.data;

              if (productInDb && productInDb.is_active && productInDb.stock_quantity > 0) {
                validCart.push({
                  ...item,
                  cartQuantity: Math.min(item.cartQuantity || 1, productInDb.stock_quantity),
                  price: productInDb.price,
                  stock_quantity: productInDb.stock_quantity,
                  discount_percent: productInDb.discount_percent,
                  image_url: productInDb.image_url,
                  name: productInDb.name,
                  platform: productInDb.platform,
                });
              } else if (productInDb.stock_quantity <= 0 || !productInDb.is_active) {
                toast.error(`เกม ${item.name} หมดสต็อกหรือเลิกขายแล้ว ระบบนำออกจากตะกร้าอัตโนมัติ`);
              }
            } catch {
              console.error(`ไม่พบข้อมูลเกม ID ${item.id}`);
            }
          })
        );

        localStorage.setItem('cart', JSON.stringify(validCart));
        setCartItems(validCart);
        window.dispatchEvent(new Event('cartUpdated'));
      } catch (error) {
        console.error('Error fetching cart data:', error);
      } finally {
        setVerifying(false);
      }
    };

    fetchAndVerifyCart();
  }, []);

  useEffect(() => {
    if (verifying || cartItems.length > 0 || recommendedState.loaded) return;

    let active = true;
    const loadRecommended = async () => {
      try {
        const res = await axios.get(`${API_URL}/products?limit=4`);
        if (!active) return;
        const list = Array.isArray(res.data?.data)
          ? res.data.data
          : Array.isArray(res.data)
          ? res.data
          : [];
        const available = list
          .filter((p) => p && p.is_active !== false && (Number(p.stock_quantity) || 0) > 0)
          .slice(0, 4);
        setRecommendedState({ loaded: true, games: available });
      } catch {
        if (active) setRecommendedState({ loaded: true, games: [] });
      }
    };

    loadRecommended();
    return () => {
      active = false;
    };
  }, [verifying, cartItems.length, recommendedState.loaded]);

  const updateCart = (newCart) => {
    setCartItems(newCart);
    localStorage.setItem('cart', JSON.stringify(newCart));
    window.dispatchEvent(new Event('cartUpdated'));
  };

  const quickAddGame = (game) => {
    const existingIndex = cartItems.findIndex((item) => item.id === game.id);
    let newCart;
    if (existingIndex !== -1) {
      if (cartItems[existingIndex].cartQuantity >= game.stock_quantity) {
        toast.error(t('err_stock_limit', { name: game.name }));
        return;
      }
      newCart = cartItems.map((item, idx) =>
        idx === existingIndex ? { ...item, cartQuantity: item.cartQuantity + 1 } : item
      );
    } else {
      newCart = [...cartItems, { ...game, cartQuantity: 1 }];
    }
    updateCart(newCart);
    toast.success(t('toast_added_cart', { name: game.name }));
  };

  const removeFromCart = (productId) => {
    const newCart = cartItems.filter((item) => item.id !== productId);
    updateCart(newCart);
    toast.success(t('toast_removed_cart'));
  };

  const changeQuantity = (productId, delta) => {
    const newCart = cartItems.map((item) => {
      if (item.id === productId) {
        const newQuantity = item.cartQuantity + delta;
        if (newQuantity >= 1 && newQuantity <= item.stock_quantity) {
          return { ...item, cartQuantity: newQuantity };
        } else if (newQuantity > item.stock_quantity) {
          toast.error(`เกมนี้เหลือสต็อกแค่ ${item.stock_quantity} คีย์`);
        }
      }
      return item;
    });
    updateCart(newCart);
  };

  const clearCart = () => {
    localStorage.removeItem('cart');
    localStorage.removeItem('checkout_items');
    setCartItems([]);
    window.dispatchEvent(new Event('cartUpdated'));
    setClearModalOpen(false);
    toast.success(t('toast_cart_cleared'));
  };

  const handleCheckout = () => {
    localStorage.setItem('checkout_items', JSON.stringify(cartItems));
    navigate('/checkout');
  };

  const totalItems = cartItems.reduce((sum, item) => sum + item.cartQuantity, 0);

  const originalSubtotal = cartItems.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * item.cartQuantity,
    0
  );

  const totalPrice = cartItems.reduce((sum, item) => {
    const currentPrice = getNetPrice(item.price, item.discount_percent);
    return sum + currentPrice * item.cartQuantity;
  }, 0);

  const totalSavings = Math.max(0, originalSubtotal - totalPrice);

  return (
    <div className="min-h-screen bg-[#07080d] text-slate-200 flex flex-col">
      <Navbar />

      <main className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 flex-1 flex flex-col animate-fadeInUp">
        {/* Header */}
        <div className="flex flex-wrap justify-between items-end gap-4 mb-8 pb-5 border-b border-white/[0.07]">
          <div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight flex items-center gap-3">
              {t('my_cart')}
              <span className="text-xs sm:text-sm font-bold text-slate-300 bg-white/[0.05] border border-white/[0.08] px-3 py-1 rounded-full tabular-nums">
                {totalItems} {t('item')}
              </span>
            </h1>
          </div>

          {cartItems.length > 0 && (
            <button
              type="button"
              onClick={() => setClearModalOpen(true)}
              className="text-xs font-bold text-slate-400 hover:text-rose-400 bg-white/[0.03] hover:bg-rose-500/10 border border-white/[0.07] hover:border-rose-500/25 px-3.5 py-2 rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              <TrashIcon className="w-3.5 h-3.5" />
              {t('clear_cart')}
            </button>
          )}
        </div>

        {verifying ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-4">
              {[1, 2].map((n) => (
                <div key={n} className="glass-card rounded-2xl p-4 h-36 skeleton-shimmer" />
              ))}
            </div>
            <div className="lg:col-span-4">
              <div className="glass-card rounded-3xl p-6 h-72 skeleton-shimmer" />
            </div>
          </div>
        ) : cartItems.length === 0 ? (
          <div className="space-y-8">
            <div className="glass-panel rounded-3xl flex flex-col items-center justify-center text-center py-16 sm:py-20 px-6">
              <div className="w-20 h-20 rounded-3xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-400 mb-6">
                <CartIcon className="w-9 h-9" />
              </div>
              <h2 className="text-2xl font-display font-bold text-white mb-2">
                {t('cart_empty_title')}
              </h2>
              <p className="text-slate-400 text-sm max-w-md mb-8">
                {t('cart_empty_desc')}
              </p>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white px-7 py-3.5 rounded-xl font-bold text-sm transition-all shadow-[0_12px_30px_-8px_rgba(244,63,94,0.55)] inline-flex items-center gap-2 cursor-pointer"
              >
                {t('continue_shopping')}
                <ArrowRightIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Compact Quick-Add Strip */}
            {(!recommendedState.loaded || recommendedState.games.length > 0) && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-rose-500/15 border border-rose-500/25 flex items-center justify-center text-rose-400">
                      <SparklesIcon className="w-3.5 h-3.5" />
                    </span>
                    <h3 className="text-base sm:text-lg font-display font-bold text-white tracking-tight">
                      {t('related_games')}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/products')}
                    className="text-xs font-bold text-slate-400 hover:text-white transition-colors inline-flex items-center gap-1 cursor-pointer"
                  >
                    {t('shop_now')}
                    <ArrowRightIcon className="w-3.5 h-3.5" />
                  </button>
                </div>

                {!recommendedState.loaded ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="glass-card rounded-2xl h-64 skeleton-shimmer" />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {recommendedState.games.map((game) => {
                      const discount = game.discount_percent || 0;
                      const netPrice = getNetPrice(game.price, discount);

                      return (
                        <div
                          key={game.id}
                          className="glass-card card-shine rounded-2xl overflow-hidden flex flex-col border border-white/[0.08] hover:border-white/[0.16] hover:-translate-y-0.5 transition-all group"
                        >
                          <div
                            onClick={() => navigate(`/product/${game.id}`)}
                            className="relative aspect-[16/10] bg-[#0a0c14] overflow-hidden cursor-pointer border-b border-white/[0.06]"
                          >
                            <img
                              src={resolveImageUrl(game.image_url)}
                              alt={game.name}
                              onError={handleImageError}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#090b12]/80 via-transparent to-transparent" />
                            {discount > 0 && (
                              <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 bg-rose-600/95 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-sm">
                                -{discount}%
                              </span>
                            )}
                            <div className="absolute bottom-2.5 left-2.5">
                              <PlatformBadge platform={game.platform || 'Steam'} compact />
                            </div>
                          </div>

                          <div className="p-3.5 flex flex-col flex-1 justify-between gap-3">
                            <h4
                              onClick={() => navigate(`/product/${game.id}`)}
                              className="font-bold text-sm text-white group-hover:text-rose-300 transition-colors line-clamp-1 cursor-pointer"
                            >
                              {game.name}
                            </h4>

                            <div className="flex items-end justify-between gap-2">
                              <div>
                                {discount > 0 && (
                                  <span className="text-[11px] text-slate-500 line-through block tabular-nums leading-tight">
                                    {formatCurrency(game.price)}
                                  </span>
                                )}
                                <span className="text-base font-display font-bold text-white tabular-nums leading-none">
                                  {formatCurrency(netPrice)}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => quickAddGame(game)}
                                className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/30 font-bold text-xs transition-all inline-flex items-center gap-1 cursor-pointer active:scale-[0.97]"
                              >
                                <PlusIcon className="w-3.5 h-3.5" />
                                {t('add_to_cart')}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Cart Items List */}
            <div className="lg:col-span-8 space-y-4">
              {cartItems.map((item) => {
                const discount = item.discount_percent || 0;
                const unitNet = getNetPrice(item.price, discount);
                const lineTotal = unitNet * item.cartQuantity;
                const isLowStock = Number(item.stock_quantity) > 0 && Number(item.stock_quantity) <= 5;

                return (
                  <div
                    key={item.id}
                    className="glass-card card-shine rounded-2xl p-4 sm:p-5 flex gap-4 sm:gap-5 hover:border-white/[0.16] transition-all group"
                  >
                    {/* Cover */}
                    <div
                      onClick={() => navigate(`/product/${item.id}`)}
                      className="w-20 sm:w-24 aspect-[3/4] flex-shrink-0 bg-[#0a0c14] rounded-xl overflow-hidden cursor-pointer border border-white/[0.08]"
                    >
                      <img
                        src={resolveImageUrl(item.image_url)}
                        alt={item.name}
                        onError={handleImageError}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>

                    {/* Details */}
                    <div className="flex flex-col flex-1 min-w-0 justify-between">
                      <div>
                        <div className="flex justify-between items-start gap-3">
                          <h3
                            onClick={() => navigate(`/product/${item.id}`)}
                            className="font-bold text-base sm:text-lg text-white cursor-pointer hover:text-rose-400 transition-colors line-clamp-1"
                          >
                            {item.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            className="w-8 h-8 rounded-lg bg-white/[0.03] hover:bg-rose-500/15 text-slate-500 hover:text-rose-400 flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer"
                            title="Remove"
                          >
                            <XIcon className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <PlatformBadge platform={item.platform || 'Steam'} compact />
                          {discount > 0 && (
                            <span className="inline-flex items-center gap-1 bg-rose-500/15 text-rose-300 border border-rose-500/25 text-[10px] font-extrabold px-2 py-0.5 rounded-md">
                              <TagIcon className="w-2.5 h-2.5" />-{discount}%
                            </span>
                          )}
                          {isLowStock && (
                            <span className="inline-flex items-center gap-1 bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-extrabold px-2 py-0.5 rounded-md tabular-nums">
                              <AlertTriangleIcon className="w-2.5 h-2.5 flex-shrink-0" />
                              Only {item.stock_quantity} left
                            </span>
                          )}
                          {item.cartQuantity > 1 && (
                            <span className="bg-sky-500/12 border border-sky-500/25 text-sky-300 text-[10px] font-bold px-2 py-0.5 rounded-md">
                              {t('multiple_items_selected')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-between items-end gap-3 mt-4 pt-3 border-t border-white/[0.06]">
                        {/* Quantity Control */}
                        <div className="flex items-center gap-3">
                          <div className="inline-flex items-center bg-[#090b12] border border-white/[0.09] rounded-xl overflow-hidden h-9">
                            <button
                              type="button"
                              onClick={() => changeQuantity(item.id, -1)}
                              className="w-9 h-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer"
                              aria-label="Decrease"
                            >
                              <MinusIcon className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-9 text-center text-sm font-bold text-white tabular-nums">
                              {item.cartQuantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeQuantity(item.id, 1)}
                              className="w-9 h-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer"
                              aria-label="Increase"
                            >
                              <PlusIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-[11px] text-slate-500 font-medium hidden sm:inline tabular-nums">
                            {formatCurrency(unitNet)} / key
                          </span>
                        </div>

                        {/* Line Total */}
                        <div className="text-right">
                          {discount > 0 && (
                            <span className="text-slate-500 text-xs line-through block tabular-nums">
                              {formatCurrency(item.price * item.cartQuantity)}
                            </span>
                          )}
                          <span className="text-xl sm:text-2xl font-display font-bold text-white tabular-nums leading-none">
                            {formatCurrency(lineTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Sticky Order Summary Sidebar */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24">
              <div className="glass-panel rounded-3xl p-6 sm:p-7">
                <h2 className="text-sm font-bold uppercase tracking-[0.16em] text-slate-400 pb-4 mb-5 border-b border-white/[0.07]">
                  {t('order_summary')}
                </h2>

                <div className="space-y-3 text-sm mb-5">
                  <div className="flex justify-between text-slate-400">
                    <span>
                      {t('subtotal')} ({totalItems} {t('item')})
                    </span>
                    <span className="font-semibold text-slate-200 tabular-nums">
                      {formatCurrency(originalSubtotal)}
                    </span>
                  </div>

                  {totalSavings > 0 && (
                    <div className="flex justify-between text-emerald-400">
                      <span className="font-medium">Store Discounts</span>
                      <span className="font-bold tabular-nums">-{formatCurrency(totalSavings)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-slate-400">
                    <span>{t('delivery')}</span>
                    <span className="text-emerald-400 font-bold text-xs uppercase tracking-wider">
                      Instant &amp; Free
                    </span>
                  </div>
                </div>

                <div className="border-t border-white/[0.08] pt-5 mb-5 space-y-3">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                      {t('estimated_total')}
                    </span>
                    <span className="text-3xl font-display font-bold text-white tabular-nums">
                      {formatCurrency(totalPrice)}
                    </span>
                  </div>

                  {totalSavings > 0 && (
                    <div className="flex items-center justify-between gap-2 bg-emerald-500/12 border border-emerald-500/30 text-emerald-300 rounded-xl px-3.5 py-2 text-xs font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        <SparklesIcon className="w-3.5 h-3.5 text-emerald-400" />
                        {t('you_save')}
                      </span>
                      <span className="tabular-nums text-emerald-200">
                        {formatCurrency(totalSavings)}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCheckout}
                  className="w-full bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 py-4 px-6 rounded-xl font-extrabold text-sm sm:text-base transition-all shadow-[0_14px_30px_-10px_rgba(16,185,129,0.55)] active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
                >
                  {t('secure_checkout')}
                  <ArrowRightIcon className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/products')}
                  className="w-full mt-3 py-3 text-xs font-bold text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  {t('continue_shopping')}
                </button>

                <div className="mt-5 pt-5 border-t border-white/[0.06] space-y-2.5 text-xs text-slate-400">
                  <div className="flex items-center gap-2">
                    <ZapIcon className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    <span>Digital keys unlock directly in your web vault</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheckIcon className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" />
                    <span>Keys for Steam, Epic, EA &amp; Ubisoft catalog</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <LockIcon className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
                    <span>Concurrency-safe stock lock on checkout</span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      <ConfirmModal
        open={clearModalOpen}
        title={t('clear_cart')}
        description="Remove all game keys from your shopping cart? You can always add them back from the catalog."
        confirmLabel={t('clear_cart')}
        cancelLabel="Cancel"
        tone="danger"
        onConfirm={clearCart}
        onCancel={() => setClearModalOpen(false)}
      />
    </div>
  );
}
