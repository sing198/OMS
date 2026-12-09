import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import Navbar from './Navbar';
import PlatformBadge from '../components/PlatformBadge';
import {
  CartIcon,
  ZapIcon,
  ShieldCheckIcon,
  GlobeIcon,
  LockIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  PlusIcon,
  MinusIcon,
  CheckIcon,
  KeyIcon,
  TagIcon,
  HeartIcon,
  ShareIcon,
} from '../components/Icons';
import { API_URL, resolveImageUrl, handleImageError, formatCurrency, getNetPrice } from '../utils/media';
import { getWishlistIds, toggleWishlistId } from '../utils/wishlist';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [game, setGame] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [prevId, setPrevId] = useState(id);
  const [wishlistIds, setWishlistIds] = useState(getWishlistIds);
  const [relatedGames, setRelatedGames] = useState([]);
  const [linkCopied, setLinkCopied] = useState(false);
  const copyTimerRef = useRef(null);
  const { t } = useTranslation();

  if (id !== prevId) {
    setPrevId(id);
    setQuantity(1);
    setGame(null);
  }

  useEffect(() => {
    const syncWishlist = () => setWishlistIds(getWishlistIds());
    window.addEventListener('wishlistUpdated', syncWishlist);
    window.addEventListener('storage', syncWishlist);
    return () => {
      window.removeEventListener('wishlistUpdated', syncWishlist);
      window.removeEventListener('storage', syncWishlist);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const fetchGame = async () => {
      try {
        const response = await axios.get(`${API_URL}/products/${id}`);
        if (active) setGame(response.data);
      } catch {
        if (active) {
          toast.error(t('err_game_not_found'));
          navigate('/products');
        }
      }
    };

    fetchGame();
    return () => {
      active = false;
    };
  }, [id, navigate, t]);

  useEffect(() => {
    let active = true;
    const fetchRelated = async () => {
      try {
        const response = await axios.get(`${API_URL}/products?limit=6`);
        if (!active) return;
        const list = Array.isArray(response.data?.data) ? response.data.data : [];
        setRelatedGames(list);
      } catch {
        if (active) setRelatedGames([]);
      }
    };

    fetchRelated();
    return () => {
      active = false;
    };
  }, [id]);

  const handleToggleWishlist = (targetGame, e) => {
    if (e) e.stopPropagation();
    if (!targetGame) return;
    const { wishlisted } = toggleWishlistId(targetGame.id);
    if (wishlisted) {
      toast.success(t('wishlist_added', { name: targetGame.name }));
    } else {
      toast(t('wishlist_removed', { name: targetGame.name }));
    }
  };

  const handleShareLink = async () => {
    const url = window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      toast.success(t('link_copied'));
      setLinkCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      toast.error('Failed to copy link');
    }
  };

  const addQuantityToCart = (qty, silent = false) => {
    let cart = JSON.parse(localStorage.getItem('cart')) || [];
    const existingItemIndex = cart.findIndex((item) => item.id === game.id);

    if (existingItemIndex !== -1) {
      const nextQty = cart[existingItemIndex].cartQuantity + qty;
      if (nextQty > game.stock_quantity) {
        toast.error(`เกม ${game.name} เหลือสต็อกทั้งหมด ${game.stock_quantity} คีย์ (ในตะกร้ามีอยู่แล้ว ${cart[existingItemIndex].cartQuantity} คีย์)`);
        return false;
      }
      cart[existingItemIndex].cartQuantity = nextQty;
    } else {
      if (qty > game.stock_quantity) {
        toast.error(`เกม ${game.name} มีสต็อกไม่พอให้เพิ่มแล้ว!`);
        return false;
      }
      cart.push({ ...game, cartQuantity: qty });
    }

    localStorage.setItem('cart', JSON.stringify(cart));
    window.dispatchEvent(new Event('cartUpdated'));
    if (!silent) toast.success(t('toast_added_qty_detail', { name: game.name, count: qty }));
    return true;
  };

  const handleAddToCart = () => {
    addQuantityToCart(quantity, false);
  };

  const handleBuyNow = () => {
    if (game.stock_quantity <= 0) return;
    const ok = addQuantityToCart(quantity, true);
    if (!ok) return;

    const updatedCart = JSON.parse(localStorage.getItem('cart')) || [];
    const thisItem = updatedCart.find((item) => item.id === game.id);
    if (thisItem) {
      localStorage.setItem('checkout_items', JSON.stringify([{ ...thisItem, cartQuantity: quantity }]));
    }
    navigate('/checkout');
  };

  if (!game) {
    return (
      <div className="min-h-screen bg-[#07080d] text-slate-200">
        <Navbar />
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
          <div className="h-5 w-48 rounded-lg skeleton-shimmer mb-8" />
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-4 aspect-[3/4] rounded-3xl skeleton-shimmer" />
            <div className="md:col-span-8 space-y-5">
              <div className="h-10 w-2/3 rounded-xl skeleton-shimmer" />
              <div className="h-14 w-1/3 rounded-xl skeleton-shimmer" />
              <div className="h-32 w-full rounded-2xl skeleton-shimmer" />
              <div className="h-14 w-full rounded-2xl skeleton-shimmer" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const discount = game.discount_percent || 0;
  const currentPrice = getNetPrice(game.price, discount);
  const savings = (Number(game.price) || 0) - currentPrice;
  const coverUrl = resolveImageUrl(game.image_url);
  const outOfStock = game.stock_quantity <= 0;
  const isGameWishlisted = wishlistIds.includes(Number(game.id));
  const visibleRelated = relatedGames
    .filter((item) => Number(item.id) !== Number(game.id))
    .slice(0, 4);

  return (
    <div className="min-h-screen bg-[#07080d] text-slate-200 pb-20 relative overflow-x-clip">
      <Navbar />

      {/* Atmospheric Blurred Cover Hero Backdrop */}
      <main className="relative">
        <div className="absolute inset-x-0 top-0 h-[440px] overflow-hidden pointer-events-none">
          <img
            src={coverUrl}
            alt=""
            onError={handleImageError}
            className="w-full h-full object-cover blur-3xl opacity-22 scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07080d]/50 via-[#07080d]/85 to-[#07080d]" />
        </div>

        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 relative z-10 animate-fadeInUp">
          {/* Breadcrumb & Back */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-3.5 py-2 rounded-xl transition-all cursor-pointer"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              Back to Store
            </button>

            <nav className="text-xs text-slate-500 font-medium flex items-center gap-2 truncate">
              <span
                className="cursor-pointer hover:text-white transition-colors"
                onClick={() => navigate('/products')}
              >
                Store
              </span>
              <span>/</span>
              <span
                className="cursor-pointer hover:text-white transition-colors"
                onClick={() => navigate(`/products?platform=${encodeURIComponent(game.platform || 'Steam')}`)}
              >
                {game.platform || 'Steam'}
              </span>
              <span>/</span>
              <span className="text-slate-300 font-semibold truncate max-w-[200px]">
                {game.name}
              </span>
            </nav>
          </div>

          {/* TOP SECTION: Cover & Buy Box */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 mb-14 items-start">
            {/* Left: Framed Portrait Cover */}
            <div className="md:col-span-5 lg:col-span-4">
              <div className="relative w-full aspect-[3/4] rounded-3xl overflow-hidden bg-[#101320] border border-white/[0.1] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.85)]">
                <img
                  src={coverUrl}
                  alt={game.name}
                  onError={handleImageError}
                  className="w-full h-full object-cover"
                />
                {discount > 0 && (
                  <div className="absolute top-4 left-4 bg-gradient-to-r from-rose-600 to-pink-600 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl shadow-lg ring-1 ring-white/20 inline-flex items-center gap-1">
                    <TagIcon className="w-3.5 h-3.5" />-{discount}% OFF
                  </div>
                )}
              </div>
            </div>

            {/* Right: Glassmorphic Buy Box */}
            <div className="md:col-span-7 lg:col-span-8">
              <div className="glass-panel rounded-3xl p-6 sm:p-8 lg:p-9">
                {/* Buy Box Header: Badges + Wishlist & Share Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <PlatformBadge platform={game.platform || 'Steam'} />
                    {game.category?.name && (
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-white/[0.05] text-slate-300 border border-white/[0.08]">
                        {game.category.name}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                        !outOfStock
                          ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
                          : 'bg-rose-500/12 text-rose-400 border-rose-500/25'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          !outOfStock ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'
                        }`}
                      />
                      {!outOfStock ? t('in_stock', { count: game.stock_quantity }) : t('out_of_stock')}
                    </span>
                  </div>

                  {/* Quick Wishlist & Share Controls */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleToggleWishlist(game, e)}
                      aria-pressed={isGameWishlisted}
                      aria-label={t('wishlist')}
                      title={t('wishlist')}
                      className={`h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                        isGameWishlisted
                          ? 'bg-rose-500/15 border-rose-500/45 text-rose-300 hover:bg-rose-500/25 shadow-[0_0_16px_rgba(244,63,94,0.2)]'
                          : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.09] hover:border-rose-500/35 text-slate-300 hover:text-rose-300'
                      }`}
                    >
                      <HeartIcon className="w-4 h-4" filled={isGameWishlisted} />
                      <span className="hidden sm:inline">{t('wishlist')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShareLink}
                      aria-label={t('share_link')}
                      title={t('share_link')}
                      className={`h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                        linkCopied
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.09] hover:border-white/[0.2] text-slate-300 hover:text-white'
                      }`}
                    >
                      {linkCopied ? (
                        <CheckIcon className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <ShareIcon className="w-4 h-4" />
                      )}
                      <span className="hidden sm:inline">
                        {linkCopied ? t('copied') : t('share_link')}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Title */}
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-white leading-[1.1] tracking-tight mb-6">
                  {game.name}
                </h1>

                {/* Price Panel */}
                <div className="bg-[#090b12]/80 border border-white/[0.07] rounded-2xl p-5 mb-6 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    {discount > 0 && (
                      <div className="flex items-center gap-2.5 mb-1.5">
                        <span className="text-slate-500 line-through text-sm font-semibold tabular-nums">
                          {formatCurrency(game.price)}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 rounded-md tabular-nums">
                          {t('you_save')} {formatCurrency(savings)}
                        </span>
                      </div>
                    )}
                    <div className="flex items-baseline gap-3">
                      <span className="text-4xl sm:text-5xl font-display font-bold text-white tabular-nums leading-none">
                        {formatCurrency(currentPrice)}
                      </span>
                    </div>
                  </div>

                  {/* Quantity Selector */}
                  {!outOfStock && (
                    <div className="flex flex-col items-end gap-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Quantity
                      </span>
                      <div className="inline-flex items-center bg-[#121624] border border-white/[0.1] rounded-xl overflow-hidden h-10">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          className="w-10 h-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <MinusIcon className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-10 text-center text-sm font-bold text-white tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.min(game.stock_quantity, q + 1))}
                          className="w-10 h-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <PlusIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Action CTAs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-7">
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    disabled={outOfStock}
                    className="py-4 px-6 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 rounded-xl font-extrabold text-sm sm:text-base transition-all shadow-[0_14px_30px_-10px_rgba(16,185,129,0.55)] active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ZapIcon className="w-4 h-4" />
                    {t('buy_now')}
                    <ArrowRightIcon className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={outOfStock}
                    className="py-4 px-6 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] hover:border-white/[0.22] text-white rounded-xl font-bold text-sm sm:text-base transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CartIcon className="w-4.5 h-4.5" />
                    {t('add_to_cart')}
                  </button>
                </div>

                {/* 2x2 Key Specs Bento */}
                <div className="grid grid-cols-2 gap-3 pt-6 border-t border-white/[0.07]">
                  <div className="bg-white/[0.025] border border-white/[0.06] rounded-xl p-3.5 flex items-center gap-3">
                    <ShieldCheckIcon className="w-5 h-5 text-sky-400 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('platform')}</p>
                      <p className="text-xs sm:text-sm font-bold text-white truncate">{game.platform || 'Steam'}</p>
                    </div>
                  </div>
                  <div className="bg-white/[0.025] border border-white/[0.06] rounded-xl p-3.5 flex items-center gap-3">
                    <ZapIcon className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('delivery')}</p>
                      <p className="text-xs sm:text-sm font-bold text-white truncate">{t('instant_delivery')}</p>
                    </div>
                  </div>
                  <div className="bg-white/[0.025] border border-white/[0.06] rounded-xl p-3.5 flex items-center gap-3">
                    <GlobeIcon className="w-5 h-5 text-violet-400 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('activation_region')}</p>
                      <p className="text-xs sm:text-sm font-bold text-white truncate">{t('region_global')}</p>
                    </div>
                  </div>
                  <div className="bg-white/[0.025] border border-white/[0.06] rounded-xl p-3.5 flex items-center gap-3">
                    <LockIcon className="w-5 h-5 text-rose-400 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('stock_protection')}</p>
                      <p className="text-xs sm:text-sm font-bold text-white truncate">30-Min Safe Hold</p>
                    </div>
                  </div>
                </div>

                {/* Tags if available */}
                {game.tags && game.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-5 pt-5 border-t border-white/[0.06]">
                    {game.tags.map((tag) => (
                      <span
                        key={tag.id || tag.name}
                        className="text-[11px] font-semibold text-slate-400 bg-white/[0.04] border border-white/[0.07] px-2.5 py-1 rounded-lg"
                      >
                        #{tag.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ABOUT & HOW IT WORKS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 glass-panel rounded-3xl p-6 sm:p-8">
              <h2 className="text-xl sm:text-2xl font-display font-bold text-white tracking-tight mb-5 flex items-center gap-2.5">
                <span className="w-1.5 h-6 rounded-full bg-rose-500" />
                {t('about_game')}
              </h2>
              <div className="text-slate-300/90 text-sm sm:text-[15px] leading-relaxed whitespace-pre-line">
                {game.description || 'ไม่มีคำอธิบายสำหรับเกมนี้'}
              </div>
            </div>

            <div className="lg:col-span-4 glass-panel rounded-3xl p-6 sm:p-7 h-fit">
              <h3 className="text-base font-display font-bold text-white mb-5 flex items-center gap-2">
                <KeyIcon className="w-4.5 h-4.5 text-emerald-400" />
                {t('how_it_works')}
              </h3>
              <ol className="space-y-4">
                {[
                  {
                    step: '01',
                    title: 'Instant Checkout',
                    desc: 'Pay immediately or reserve stock for 30 minutes.',
                  },
                  {
                    step: '02',
                    title: 'Key Unlocked',
                    desc: 'Your key appears directly inside My Orders & Keys on this website.',
                  },
                  {
                    step: '03',
                    title: 'Copy Directly on Site',
                    desc: `Copy your ${game.platform || 'Steam'} key with one click — no email waiting.`,
                  },
                ].map((s) => (
                  <li key={s.step} className="flex gap-3.5 items-start">
                    <span className="w-7 h-7 rounded-lg bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 font-mono text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                      {s.step}
                    </span>
                    <div>
                      <div className="text-sm font-bold text-white flex items-center gap-1.5">
                        {s.title}
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400" />
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{s.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* MORE GAMES TO EXPLORE SHELF */}
          {visibleRelated.length > 0 && (
            <section className="mt-14 pt-10 border-t border-white/[0.07]">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <h2 className="text-xl sm:text-2xl font-display font-bold text-white tracking-tight flex items-center gap-2.5">
                  <span className="w-1.5 h-6 rounded-full bg-rose-500" />
                  {t('related_games')}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/products')}
                  className="text-xs font-bold text-slate-400 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-3.5 py-2 rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {t('shop_now')}
                  <ArrowRightIcon className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
                {visibleRelated.map((item) => {
                  const itemDiscount = item.discount_percent || 0;
                  const itemNet = getNetPrice(item.price, itemDiscount);
                  const itemOutOfStock = (item.stock_quantity || 0) <= 0;
                  const itemWishlisted = wishlistIds.includes(Number(item.id));

                  return (
                    <article
                      key={item.id}
                      onClick={() => navigate(`/product/${item.id}`)}
                      className="glass-card card-shine rounded-2xl group flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1.5 hover:border-rose-500/35 hover:shadow-[0_20px_45px_-16px_rgba(244,63,94,0.3)] cursor-pointer"
                    >
                      <div className="w-full aspect-[3/4] relative overflow-hidden bg-[#0a0c14]">
                        <img
                          src={resolveImageUrl(item.image_url)}
                          alt={item.name}
                          loading="lazy"
                          onError={handleImageError}
                          className={`w-full h-full object-cover transition-transform duration-500 ${
                            itemOutOfStock ? 'grayscale opacity-60' : 'group-hover:scale-105'
                          }`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0e111b] via-transparent to-black/20 pointer-events-none" />

                        {itemDiscount > 0 && (
                          <div className="absolute top-3 left-3 bg-gradient-to-r from-rose-600 to-pink-600 text-white text-[11px] font-extrabold tabular-nums px-2.5 py-1 rounded-lg shadow-lg ring-1 ring-white/20 z-10 inline-flex items-center gap-1">
                            <TagIcon className="w-3 h-3" />-{itemDiscount}%
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={(e) => handleToggleWishlist(item, e)}
                          aria-pressed={itemWishlisted}
                          aria-label={t('wishlist')}
                          className={`absolute top-3 right-3 z-30 w-8 h-8 rounded-full backdrop-blur-md border flex items-center justify-center transition-all cursor-pointer active:scale-90 ${
                            itemWishlisted
                              ? 'bg-rose-500/90 border-rose-300/50 text-white shadow-[0_6px_18px_rgba(244,63,94,0.55)]'
                              : 'bg-black/55 hover:bg-black/80 border-white/15 hover:border-rose-400/50 text-slate-200 hover:text-rose-300'
                          }`}
                        >
                          <HeartIcon className="w-4 h-4" filled={itemWishlisted} />
                        </button>

                        {itemOutOfStock && (
                          <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px] flex items-center justify-center z-20">
                            <span className="bg-[#090b12]/95 text-rose-400 text-[10px] font-extrabold px-3 py-1 rounded-full border border-rose-500/35 tracking-wider uppercase">
                              {t('out_of_stock')}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 sm:p-4 flex flex-col flex-grow bg-gradient-to-b from-[#111523]/95 to-[#0d101b]">
                        <div className="mb-2">
                          <PlatformBadge platform={item.platform || 'Steam'} compact />
                        </div>

                        <h3
                          className="text-sm font-bold text-white line-clamp-1 group-hover:text-rose-400 transition-colors mb-3"
                          title={item.name}
                        >
                          {item.name}
                        </h3>

                        <div className="mt-auto pt-2.5 border-t border-white/[0.06] flex items-end justify-between gap-2">
                          <div className="flex flex-col min-w-0">
                            {itemDiscount > 0 ? (
                              <span className="text-slate-500 text-[11px] line-through leading-none mb-1 tabular-nums">
                                {formatCurrency(item.price)}
                              </span>
                            ) : (
                              <div className="h-3.5" />
                            )}
                            <span className="text-base font-display font-bold text-white leading-none tabular-nums">
                              {formatCurrency(itemNet)}
                            </span>
                          </div>

                          <span className="w-7 h-7 rounded-lg bg-white/[0.05] group-hover:bg-rose-600 border border-white/[0.08] group-hover:border-rose-500 text-slate-400 group-hover:text-white flex items-center justify-center transition-all flex-shrink-0">
                            <ArrowRightIcon className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
