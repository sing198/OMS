import { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import Navbar from './Navbar';
import BrandLogo from '../components/BrandLogo';
import PlatformBadge from '../components/PlatformBadge';
import {
  SearchIcon,
  ZapIcon,
  ShieldCheckIcon,
  LockIcon,
  PlusIcon,
  CheckIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  SparklesIcon,
  SlidersIcon,
  GamepadIcon,
  XIcon,
  TagIcon,
  HeartIcon,
} from '../components/Icons';
import { API_URL, resolveImageUrl, handleImageError, formatCurrency, getNetPrice } from '../utils/media';
import { getWishlistIds, toggleWishlistId } from '../utils/wishlist';

const PLATFORM_TABS = [
  { labelKey: 'all_games', fallback: 'All Games', value: '' },
  { label: 'Steam', value: 'Steam' },
  { label: 'Epic Games', value: 'Epic' },
  { label: 'EA / Origin', value: 'Origin' },
  { label: 'Ubisoft', value: 'Ubisoft' },
];

export default function Products() {
  const [products, setProducts] = useState([]);
  const [spotlightPool, setSpotlightPool] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('default');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [slideIndex, setSlideIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [wishlistIds, setWishlistIds] = useState(getWishlistIds);
  const [justAddedMap, setJustAddedMap] = useState({});

  const catalogRef = useRef(null);
  const sortMenuRef = useRef(null);
  const addedTimersRef = useRef({});
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation();

  // Pagination & Filter State derived from URL
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const activeSearch = searchParams.get('search') || '';
  const platform = searchParams.get('platform') || '';
  const wishlistOnly = searchParams.get('wishlist') === '1';

  const [searchDraft, setSearchDraft] = useState(activeSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(activeSearch);

  if (activeSearch !== prevUrlSearch) {
    setPrevUrlSearch(activeSearch);
    setSearchDraft(activeSearch);
  }

  const itemsPerPage = 10;

  useEffect(() => {
    const syncWishlist = () => setWishlistIds(getWishlistIds());
    window.addEventListener('wishlistUpdated', syncWishlist);
    window.addEventListener('storage', syncWishlist);
    return () => {
      window.removeEventListener('wishlistUpdated', syncWishlist);
      window.removeEventListener('storage', syncWishlist);
    };
  }, []);

  useEffect(() => {
    const timers = addedTimersRef.current;
    return () => {
      Object.values(timers).forEach((id) => clearTimeout(id));
    };
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const limit = wishlistOnly ? 100 : itemsPerPage;
        const page = wishlistOnly ? 1 : currentPage;
        let url = `${API_URL}/products?page=${page}&limit=${limit}`;
        if (activeSearch) url += `&search=${encodeURIComponent(activeSearch)}`;
        if (platform && !wishlistOnly) url += `&platform=${encodeURIComponent(platform)}`;

        const response = await axios.get(url);
        if (!active) return;
        const fetched = response.data.data || [];
        setProducts(fetched);
        setTotalPages(wishlistOnly ? 1 : response.data.meta?.total_pages || 1);
        setTotalItems(response.data.meta?.total || 0);

        if (!activeSearch && !platform && !wishlistOnly && currentPage === 1 && fetched.length > 0) {
          setSpotlightPool(fetched);
        }
      } catch {
        if (active) toast.error(t('err_fetch_products'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [currentPage, activeSearch, platform, wishlistOnly, t]);

  // Ensure hero spotlight stays populated if user lands directly on a filtered/wishlist URL
  useEffect(() => {
    if (spotlightPool.length > 0) return;
    if (!activeSearch && !platform && !wishlistOnly && currentPage === 1) return;
    let active = true;
    axios
      .get(`${API_URL}/products?page=1&limit=12`)
      .then((res) => {
        if (active) {
          const list = res.data?.data || [];
          if (list.length > 0) setSpotlightPool(list);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [spotlightPool.length, activeSearch, platform, wishlistOnly, currentPage]);

  const featuredSlides = useMemo(() => {
    const source = spotlightPool.length > 0 ? spotlightPool : products;
    if (!source || source.length === 0) return [];
    const active = source.filter((p) => p && p.is_active !== false);
    const inStock = active.filter((p) => (p.stock_quantity || 0) > 0);
    const pool = inStock.length > 0 ? inStock : active;
    return [...pool]
      .sort((a, b) => {
        const aInStock = (a.stock_quantity || 0) > 0 ? 1 : 0;
        const bInStock = (b.stock_quantity || 0) > 0 ? 1 : 0;
        if (bInStock !== aInStock) return bInStock - aInStock;
        const discountDiff = (b.discount_percent || 0) - (a.discount_percent || 0);
        if (discountDiff !== 0) return discountDiff;
        return (Number(b.price) || 0) - (Number(a.price) || 0);
      })
      .slice(0, 4);
  }, [spotlightPool, products]);

  const safeSlideIndex = featuredSlides.length > 0 ? slideIndex % featuredSlides.length : 0;
  const activeSlide = featuredSlides[safeSlideIndex] || null;

  useEffect(() => {
    if (featuredSlides.length <= 1 || heroPaused) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % featuredSlides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [featuredSlides.length, heroPaused]);

  useEffect(() => {
    if (!sortMenuOpen) return;
    const handleClickOutside = (e) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) {
        setSortMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setSortMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [sortMenuOpen]);

  const SORT_OPTIONS = [
    { value: 'default', label: t('sort_featured') },
    { value: 'price_asc', label: t('sort_price_asc') },
    { value: 'price_desc', label: t('sort_price_desc') },
    { value: 'discount_desc', label: t('sort_discount_desc') },
  ];

  const activeSortLabel = SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label || t('sort_featured');

  const wishlistSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  const sortedProducts = useMemo(() => {
    const base = wishlistOnly
      ? products.filter((p) => wishlistSet.has(Number(p.id)))
      : products;
    const list = [...base];
    if (sortBy === 'price_asc') {
      list.sort((a, b) => getNetPrice(a.price, a.discount_percent) - getNetPrice(b.price, b.discount_percent));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => getNetPrice(b.price, b.discount_percent) - getNetPrice(a.price, a.discount_percent));
    } else if (sortBy === 'discount_desc') {
      list.sort((a, b) => (b.discount_percent || 0) - (a.discount_percent || 0));
    }
    return list;
  }, [products, wishlistOnly, wishlistSet, sortBy]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    const params = {};
    if (searchDraft.trim()) params.search = searchDraft.trim();
    if (wishlistOnly) {
      params.wishlist = '1';
    } else if (platform) {
      params.platform = platform;
    }
    setSearchParams(params);
  };

  const handleClearFilters = () => {
    setSearchDraft('');
    setSortBy('default');
    setCurrentPage(1);
    setSearchParams({});
  };

  const handlePlatformChange = (p) => {
    setCurrentPage(1);
    const params = {};
    if (searchDraft.trim()) params.search = searchDraft.trim();
    if (p) params.platform = p;
    setSearchParams(params);
  };

  const handleWishlistTab = () => {
    setCurrentPage(1);
    const params = { wishlist: '1' };
    if (searchDraft.trim()) params.search = searchDraft.trim();
    setSearchParams(params);
  };

  const handleToggleWishlist = (e, product) => {
    e.stopPropagation();
    const { wishlisted } = toggleWishlistId(product.id);
    if (wishlisted) {
      toast.success(t('wishlist_added', { name: product.name }));
    } else {
      toast(t('wishlist_removed', { name: product.name }));
    }
  };

  const addToCart = (product, isBuyNow = false) => {
    let cart = JSON.parse(localStorage.getItem('cart')) || [];
    const existingItemIndex = cart.findIndex((item) => item.id === product.id);

    if (existingItemIndex !== -1) {
      if (cart[existingItemIndex].cartQuantity >= product.stock_quantity) {
        toast.error(t('err_stock_limit', { name: product.name }));
        return;
      }
      cart[existingItemIndex].cartQuantity += 1;
      if (!isBuyNow) {
        toast.success(t('toast_added_qty', { name: product.name, count: cart[existingItemIndex].cartQuantity }));
      }
    } else {
      if ((product.stock_quantity || 0) <= 0) {
        toast.error(t('err_stock_limit', { name: product.name }));
        return;
      }
      cart.push({ ...product, cartQuantity: 1 });
      if (!isBuyNow) {
        toast.success(t('toast_added_cart', { name: product.name }));
      }
    }

    localStorage.setItem('cart', JSON.stringify(cart));
    window.dispatchEvent(new Event('cartUpdated'));

    if (!isBuyNow) {
      if (addedTimersRef.current[product.id]) {
        clearTimeout(addedTimersRef.current[product.id]);
      }
      setJustAddedMap((prev) => ({ ...prev, [product.id]: true }));
      addedTimersRef.current[product.id] = setTimeout(() => {
        setJustAddedMap((prev) => {
          const next = { ...prev };
          delete next[product.id];
          return next;
        });
        delete addedTimersRef.current[product.id];
      }, 900);
    }

    if (isBuyNow) {
      const updatedItem = cart.find((item) => item.id === product.id);
      if (updatedItem) {
        localStorage.setItem('checkout_items', JSON.stringify([updatedItem]));
      }
      navigate('/checkout');
    }
  };

  const handlePrevSlide = () => {
    if (featuredSlides.length <= 1) return;
    setSlideIndex((prev) => (prev - 1 + featuredSlides.length) % featuredSlides.length);
  };

  const handleNextSlide = () => {
    if (featuredSlides.length <= 1) return;
    setSlideIndex((prev) => (prev + 1) % featuredSlides.length);
  };

  const hasActiveFilters = Boolean(activeSearch || platform || wishlistOnly || sortBy !== 'default');
  const displayCount = wishlistOnly ? sortedProducts.length : totalItems || products.length;
  const slideDiscount = activeSlide?.discount_percent || 0;
  const slideNetPrice = activeSlide ? getNetPrice(activeSlide.price, slideDiscount) : 0;
  const slideOutOfStock = activeSlide ? (activeSlide.stock_quantity || 0) <= 0 : true;
  const slideCoverUrl = activeSlide ? resolveImageUrl(activeSlide.image_url) : '';

  return (
    <div className="min-h-screen bg-[#07080d] text-slate-200 flex flex-col relative overflow-x-clip">
      {/* Subtle Ambient Top Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[960px] h-[420px] bg-rose-600/[0.07] blur-[140px] rounded-full pointer-events-none" />

      <Navbar />

      <main className="max-w-[1400px] w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16 flex-1 relative z-10">
        {/* CINEMATIC INTERACTIVE SPOTLIGHT HERO CAROUSEL */}
        {activeSlide ? (
          <section
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
            className="relative w-full min-h-[310px] sm:min-h-[360px] lg:min-h-[410px] rounded-3xl overflow-hidden mb-8 border border-white/[0.09] shadow-[0_30px_80px_-24px_rgba(0,0,0,0.88)] bg-[#0e111b]"
          >
                {/* Blurred Cover Atmospheric Backdrop */}
                <img
                  key={`hero-bg-${activeSlide.id}`}
                  src={slideCoverUrl}
                  alt=""
                  onError={handleImageError}
                  className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-45 scale-110 transition-opacity duration-700"
                />

                {/* Cinematic Vignettes */}
                <div className="absolute inset-0 bg-gradient-to-r from-[#07080d] via-[#07080d]/85 to-[#07080d]/35" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07080d] via-transparent to-[#07080d]/30 opacity-90" />

                {/* Hero Inner Grid */}
                <div className="relative z-10 flex flex-col justify-between min-h-[310px] sm:min-h-[360px] lg:min-h-[410px] p-6 sm:p-10 lg:px-14 lg:py-11">
                  <div className="flex items-center justify-between gap-8 lg:gap-12 my-auto">
                    {/* Left Copy & CTAs */}
                    <div key={`hero-copy-${activeSlide.id}`} className="flex-1 min-w-0 max-w-2xl animate-fadeIn">
                      {/* Top Meta Pills */}
                      <div className="flex flex-wrap items-center gap-2 mb-4">
                        <span className="inline-flex items-center gap-2 bg-rose-500/15 backdrop-blur-md border border-rose-500/30 text-rose-300 font-bold tracking-[0.15em] text-[11px] px-3 py-1 rounded-full uppercase">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                          {t('hot_deal')}
                        </span>

                        <PlatformBadge platform={activeSlide.platform || 'Steam'} />

                        {slideDiscount > 0 && (
                          <span className="inline-flex items-center gap-1 bg-gradient-to-r from-rose-600 to-pink-600 text-white text-[11px] font-extrabold tabular-nums px-2.5 py-1 rounded-full shadow-lg ring-1 ring-white/20">
                            <TagIcon className="w-3 h-3" />-{slideDiscount}% OFF
                          </span>
                        )}

                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border backdrop-blur-md ${
                            !slideOutOfStock
                              ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
                              : 'bg-rose-500/12 text-rose-400 border-rose-500/25'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              !slideOutOfStock ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'
                            }`}
                          />
                          {!slideOutOfStock
                            ? t('in_stock', { count: activeSlide.stock_quantity })
                            : t('out_of_stock')}
                        </span>
                      </div>

                      {/* Title */}
                      <h1 className="text-2xl sm:text-4xl lg:text-5xl font-display font-bold text-white leading-[1.08] tracking-tight mb-3 line-clamp-2">
                        {activeSlide.name}
                      </h1>

                      {/* Description */}
                      <p className="text-slate-300/90 text-sm sm:text-[15px] max-w-xl mb-5 leading-relaxed line-clamp-2">
                        {activeSlide.description || t('hot_deal_detail')}
                      </p>

                      {/* Live Price Row */}
                      <div className="flex flex-wrap items-baseline gap-3 mb-6">
                        <span className="text-3xl sm:text-4xl font-display font-bold text-white tabular-nums leading-none">
                          {formatCurrency(slideNetPrice)}
                        </span>
                        {slideDiscount > 0 && (
                          <span className="text-slate-400 text-sm sm:text-base line-through font-semibold tabular-nums">
                            {formatCurrency(activeSlide.price)}
                          </span>
                        )}
                        <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-lg backdrop-blur-md">
                          <ZapIcon className="w-3 h-3" />
                          {t('instant_delivery')}
                        </span>
                      </div>

                      {/* Interactive Hero CTAs */}
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => addToCart(activeSlide, true)}
                          disabled={slideOutOfStock}
                          className="bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 px-6 sm:px-7 py-3 rounded-xl font-extrabold text-sm transition-all shadow-[0_12px_30px_-8px_rgba(16,185,129,0.55)] active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-2 cursor-pointer"
                        >
                          <ZapIcon className="w-4 h-4" />
                          {t('buy_now')}
                          <ArrowRightIcon className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => navigate(`/product/${activeSlide.id}`)}
                          className="bg-white/[0.08] hover:bg-white/[0.15] backdrop-blur-md text-white border border-white/[0.14] hover:border-white/[0.24] px-5 sm:px-6 py-3 rounded-xl font-bold text-sm transition-all active:scale-[0.98] inline-flex items-center gap-2 cursor-pointer"
                        >
                          {t('view_details')}
                        </button>
                      </div>
                    </div>

                    {/* Right Framed Portrait Game Cover */}
                    <div className="hidden md:block flex-shrink-0 relative">
                      <div className="absolute -inset-4 bg-rose-500/20 blur-3xl rounded-full pointer-events-none" />
                      <div
                        onClick={() => navigate(`/product/${activeSlide.id}`)}
                        className="relative w-[185px] lg:w-[225px] aspect-[3/4] rounded-2xl overflow-hidden bg-[#101320] border border-white/[0.16] shadow-[0_28px_60px_-14px_rgba(0,0,0,0.92)] cursor-pointer group/cover"
                      >
                        <img
                          key={`hero-cover-${activeSlide.id}`}
                          src={slideCoverUrl}
                          alt={activeSlide.name}
                          onError={handleImageError}
                          className="w-full h-full object-cover group-hover/cover:scale-105 transition-transform duration-500"
                        />
                        {slideDiscount > 0 && (
                          <div className="absolute top-3 left-3 bg-gradient-to-r from-rose-600 to-pink-600 text-white text-[11px] font-extrabold tabular-nums px-2.5 py-1 rounded-lg shadow-lg ring-1 ring-white/20">
                            -{slideDiscount}%
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Carousel Navigation Bar */}
                  {featuredSlides.length > 1 && (
                    <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between gap-4">
                      {/* Progress Indicator Pills */}
                      <div className="flex items-center gap-2">
                        {featuredSlides.map((slide, idx) => {
                          const isActive = idx === safeSlideIndex;
                          return (
                            <button
                              key={slide.id}
                              type="button"
                              onClick={() => setSlideIndex(idx)}
                              aria-label={`Spotlight slide ${idx + 1}: ${slide.name}`}
                              aria-current={isActive ? 'true' : undefined}
                              className={`h-1.5 rounded-full overflow-hidden transition-all cursor-pointer ${
                                isActive
                                  ? 'w-12 bg-white/15'
                                  : 'w-4 hover:w-6 bg-white/25 hover:bg-white/50'
                              }`}
                            >
                              {isActive && (
                                <span
                                  key={`progress-${activeSlide.id}-${safeSlideIndex}`}
                                  className="block h-full w-full rounded-full bg-gradient-to-r from-rose-500 to-pink-400 animate-progressFill"
                                  style={{ animationPlayState: heroPaused ? 'paused' : 'running' }}
                                />
                              )}
                            </button>
                          );
                        })}
                        <span className="ml-2 text-[11px] font-mono font-bold text-slate-400 tabular-nums">
                          {String(safeSlideIndex + 1).padStart(2, '0')} / {String(featuredSlides.length).padStart(2, '0')}
                        </span>
                      </div>

                      {/* Prev / Next Arrows */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handlePrevSlide}
                          aria-label="Previous featured game"
                          className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.15] border border-white/[0.12] hover:border-white/[0.25] text-slate-200 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-95"
                        >
                          <ChevronLeftIcon className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={handleNextSlide}
                          aria-label="Next featured game"
                          className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.15] border border-white/[0.12] hover:border-white/[0.25] text-slate-200 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-95"
                        >
                          <ChevronRightIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
        ) : (
          /* Fallback Atmospheric Spotlight (while loading or if catalog is empty) */
          <section className="relative w-full min-h-[280px] sm:min-h-[340px] lg:min-h-[390px] rounded-3xl overflow-hidden mb-8 border border-white/[0.08] shadow-[0_30px_80px_-24px_rgba(0,0,0,0.85)] group bg-[#0e111b]">
            {!heroImgFailed ? (
              <img
                src="https://preview.redd.it/attacking-the-braithwaite-mission-wallpaper-with-ai-v0-ni5zilybc6ie1.jpeg?width=1080&crop=smart&auto=webp&s=c86f054bfb2947a2e6686e63d0a0c36d9887e1c9"
                alt="Featured Game Banner"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:opacity-65 group-hover:scale-[1.03] transition-all duration-1000"
              />
            ) : (
              <div className="absolute inset-0 bg-grid-pattern opacity-60">
                <div className="absolute right-0 top-0 w-[480px] h-[480px] bg-rose-600/25 blur-[120px] rounded-full" />
                <div className="absolute left-1/3 bottom-0 w-[420px] h-[320px] bg-amber-500/15 blur-[110px] rounded-full" />
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-r from-[#07080d] via-[#07080d]/82 to-[#07080d]/20" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#07080d] via-transparent to-transparent opacity-80" />

            <div className="relative z-10 h-full flex flex-col justify-center p-6 sm:p-10 lg:p-14 max-w-2xl">
              <div className="inline-flex items-center gap-2 bg-rose-500/15 backdrop-blur-md border border-rose-500/30 text-rose-300 font-bold tracking-[0.16em] text-[11px] px-3.5 py-1.5 rounded-full w-max mb-4 uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                {t('hot_deal')}
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-display font-bold text-white leading-[1.05] tracking-tight mb-4">
                RED DEAD{' '}
                <span className="block bg-gradient-to-r from-white via-slate-100 to-rose-200 bg-clip-text text-transparent">
                  REDEMPTION 2
                </span>
              </h1>

              <p className="text-slate-300/90 text-sm sm:text-base max-w-lg mb-7 leading-relaxed line-clamp-2">
                {t('hot_deal_detail')}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => catalogRef.current?.scrollIntoView({ behavior: 'smooth' })}
                  className="bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white px-6 sm:px-7 py-3 rounded-xl font-bold text-sm transition-all shadow-[0_12px_30px_-8px_rgba(244,63,94,0.6)] active:scale-[0.98] inline-flex items-center gap-2 cursor-pointer"
                >
                  {t('shop_now')}
                  <ArrowRightIcon className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSortBy('discount_desc');
                    catalogRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="bg-white/[0.06] hover:bg-white/[0.12] backdrop-blur-md text-white border border-white/[0.12] px-5 py-3 rounded-xl font-bold text-sm transition-all inline-flex items-center gap-2 cursor-pointer"
                >
                  <SparklesIcon className="w-4 h-4 text-amber-400" />
                  {t('browse_deals')}
                </button>

                <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2 rounded-xl backdrop-blur-md">
                  <ZapIcon className="w-3.5 h-3.5" />
                  {t('instant_delivery')}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* TRUST HIGHLIGHTS BENTO STRIP */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
          {[
            {
              icon: <ZapIcon className="w-5 h-5 text-emerald-400" />,
              iconBg: 'bg-emerald-500/10 border-emerald-500/20',
              title: t('trust_instant_title'),
              desc: t('trust_instant_desc'),
            },
            {
              icon: <ShieldCheckIcon className="w-5 h-5 text-sky-400" />,
              iconBg: 'bg-sky-500/10 border-sky-500/20',
              title: t('trust_verified_title'),
              desc: t('trust_verified_desc'),
            },
            {
              icon: <LockIcon className="w-5 h-5 text-rose-400" />,
              iconBg: 'bg-rose-500/10 border-rose-500/20',
              title: t('trust_stock_title'),
              desc: t('trust_stock_desc'),
            },
          ].map((item, idx) => (
            <div
              key={idx}
              className="glass-card rounded-2xl p-4 sm:p-5 flex items-center gap-4 hover:border-white/[0.14] transition-colors"
            >
              <div className={`w-11 h-11 rounded-xl border flex items-center justify-center flex-shrink-0 ${item.iconBg}`}>
                {item.icon}
              </div>
              <div className="min-w-0">
                <h3 className="text-white font-bold text-sm leading-snug">{item.title}</h3>
                <p className="text-slate-400 text-xs mt-0.5 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </section>

        {/* FILTER, PLATFORM, WISHLIST & SORT CONTROL BAR */}
        <section
          ref={catalogRef}
          className="glass-panel rounded-2xl p-3.5 sm:p-4 mb-8 flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3.5 scroll-mt-24"
        >
          {/* Platform Tabs + Wishlist Pill */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 custom-scrollbar">
            {PLATFORM_TABS.map((tab) => {
              const isSelected = !wishlistOnly && platform === tab.value;
              return (
                <button
                  key={tab.value || 'all'}
                  type="button"
                  onClick={() => handlePlatformChange(tab.value)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-[0_8px_20px_-6px_rgba(244,63,94,0.6)]'
                      : 'bg-white/[0.03] text-slate-400 hover:text-white hover:bg-white/[0.07] border border-white/[0.06]'
                  }`}
                >
                  {tab.labelKey ? t(tab.labelKey) : tab.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleWishlistTab}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                wishlistOnly
                  ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-[0_8px_20px_-6px_rgba(244,63,94,0.6)]'
                  : 'bg-white/[0.03] text-slate-400 hover:text-rose-300 hover:bg-white/[0.07] border border-white/[0.06]'
              }`}
            >
              <HeartIcon className="w-3.5 h-3.5" filled={wishlistOnly} />
              <span>{t('wishlist')}</span>
              {wishlistIds.length > 0 && (
                <span
                  className={`text-[10px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-full leading-none ${
                    wishlistOnly ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {wishlistIds.length}
                </span>
              )}
            </button>
          </div>

          {/* Sort + Search Controls */}
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            {/* Custom Glassmorphic Sort Dropdown */}
            <div ref={sortMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setSortMenuOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={sortMenuOpen}
                className={`w-full sm:w-auto inline-flex items-center justify-between gap-2.5 bg-[#090b12] border rounded-xl py-2.5 px-3.5 text-xs sm:text-sm font-semibold text-slate-200 transition-all cursor-pointer ${
                  sortMenuOpen
                    ? 'border-rose-500/70 ring-4 ring-rose-500/10'
                    : 'border-white/[0.09] hover:border-white/[0.18]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersIcon className="w-4 h-4 text-slate-400" />
                  <span>{activeSortLabel}</span>
                </span>
                <ChevronDownIcon
                  className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                    sortMenuOpen ? 'rotate-180 text-rose-400' : ''
                  }`}
                />
              </button>

              {sortMenuOpen && (
                <div
                  role="listbox"
                  className="absolute right-0 mt-2 w-full sm:w-52 glass-panel rounded-2xl p-1.5 z-40 animate-scaleIn border border-white/[0.1]"
                >
                  {SORT_OPTIONS.map((opt) => {
                    const selected = opt.value === sortBy;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setSortBy(opt.value);
                          setSortMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between cursor-pointer ${
                          selected
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64">
              <button
                type="submit"
                aria-label="Search catalog"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
              >
                <SearchIcon className="w-4 h-4" />
              </button>
              <input
                type="text"
                placeholder={t('search_placeholder')}
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                className="w-full bg-[#090b12] border border-white/[0.09] hover:border-white/[0.18] focus:border-rose-500/70 focus:ring-4 focus:ring-rose-500/10 rounded-xl py-2.5 pl-10 pr-8 text-sm text-white placeholder-slate-500 focus:outline-none transition-all"
              />
              {searchDraft && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchDraft('');
                    setCurrentPage(1);
                    const params = {};
                    if (wishlistOnly) params.wishlist = '1';
                    else if (platform) params.platform = platform;
                    setSearchParams(params);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md bg-white/[0.07] hover:bg-white/[0.15] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                  aria-label="Clear search"
                >
                  <XIcon className="w-3 h-3" />
                </button>
              )}
            </form>
          </div>
        </section>

        {/* SECTION HEADER & ACTIVE FILTERS */}
        <div className="flex flex-wrap justify-between items-center mb-6 gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight flex items-center gap-2.5">
              {wishlistOnly && <HeartIcon className="w-6 h-6 text-rose-400" filled />}
              <span>
                {wishlistOnly
                  ? t('wishlist')
                  : platform
                    ? `${platform} Games`
                    : t('best_seller')}
              </span>
            </h2>
            <span className="text-xs bg-white/[0.05] border border-white/[0.09] text-slate-300 px-3 py-1 rounded-full font-bold tabular-nums">
              {displayCount} {t('item')}
            </span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-xs font-bold text-slate-400 hover:text-rose-400 bg-white/[0.04] hover:bg-rose-500/10 border border-white/[0.07] hover:border-rose-500/25 px-3.5 py-1.5 rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
              {t('reset_filters')}
            </button>
          )}
        </div>

        {/* PRODUCT GRID */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="glass-card rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="w-full aspect-[3/4] skeleton-shimmer" />
                <div className="p-4 space-y-3">
                  <div className="h-4 w-16 rounded-md skeleton-shimmer" />
                  <div className="h-4 w-4/5 rounded-md skeleton-shimmer" />
                  <div className="pt-3 border-t border-white/[0.06] flex justify-between items-center">
                    <div className="h-6 w-20 rounded-md skeleton-shimmer" />
                    <div className="h-8 w-16 rounded-xl skeleton-shimmer" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : sortedProducts.length === 0 ? (
          wishlistOnly ? (
            <div className="glass-panel rounded-3xl py-20 px-6 text-center flex flex-col items-center justify-center animate-fadeIn">
              <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-400 mb-5">
                <HeartIcon className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-display font-bold text-white mb-2">
                {t('wishlist_empty_title')}
              </h3>
              <p className="text-slate-400 text-sm max-w-md mb-7">
                {t('wishlist_empty_desc')}
              </p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="px-6 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-all shadow-lg shadow-rose-600/25 cursor-pointer"
              >
                {t('show_all_games')}
              </button>
            </div>
          ) : (
            <div className="glass-panel rounded-3xl py-20 px-6 text-center flex flex-col items-center justify-center animate-fadeIn">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-400 mb-5">
                <GamepadIcon className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-display font-bold text-white mb-2">
                {t('no_games_title')}
              </h3>
              <p className="text-slate-400 text-sm max-w-md mb-7">
                {t('no_games_desc')}
              </p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="px-6 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-all shadow-lg shadow-rose-600/25 cursor-pointer"
              >
                {t('show_all_games')}
              </button>
            </div>
          )
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
            {sortedProducts.map((product) => {
              const plat = product.platform || 'Steam';
              const discount = product.discount_percent || 0;
              const netPrice = getNetPrice(product.price, discount);
              const outOfStock = product.stock_quantity <= 0;
              const lowStock = product.stock_quantity > 0 && product.stock_quantity <= 5;
              const wishlisted = wishlistSet.has(Number(product.id));
              const isJustAdded = Boolean(justAddedMap[product.id]);

              return (
                <article
                  key={product.id}
                  className="glass-card card-shine rounded-2xl group flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1.5 hover:border-rose-500/35 hover:shadow-[0_22px_50px_-18px_rgba(244,63,94,0.32)]"
                >
                  {/* Game Cover */}
                  <div
                    onClick={() => navigate(`/product/${product.id}`)}
                    className="w-full aspect-[3/4] relative overflow-hidden bg-[#0a0c14] cursor-pointer"
                  >
                    <img
                      src={resolveImageUrl(product.image_url)}
                      alt={product.name}
                      loading="lazy"
                      onError={handleImageError}
                      className={`w-full h-full object-cover transition-transform duration-500 ${
                        outOfStock ? 'grayscale opacity-60' : 'group-hover:scale-105'
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0e111b] via-transparent to-black/20 pointer-events-none" />

                    {/* Top-Left Stacked Badges (Discount + Low Stock never collide with Heart) */}
                    {(discount > 0 || lowStock) && (
                      <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5 z-10 pointer-events-none">
                        {discount > 0 && (
                          <div className="bg-gradient-to-r from-rose-600 to-pink-600 text-white text-[11px] font-extrabold tabular-nums px-2.5 py-1 rounded-lg shadow-lg ring-1 ring-white/20 inline-flex items-center gap-1">
                            <TagIcon className="w-3 h-3" />-{discount}%
                          </div>
                        )}
                        {lowStock && (
                          <div className="bg-amber-400/95 backdrop-blur-sm text-slate-950 text-[10px] font-extrabold tabular-nums px-2 py-0.5 rounded-md shadow">
                            {product.stock_quantity} LEFT
                          </div>
                        )}
                      </div>
                    )}

                    {/* Floating Glassmorphic Wishlist Heart Toggle */}
                    <button
                      type="button"
                      onClick={(e) => handleToggleWishlist(e, product)}
                      aria-label={
                        wishlisted
                          ? `Remove ${product.name} from ${t('wishlist')}`
                          : `Add ${product.name} to ${t('wishlist')}`
                      }
                      aria-pressed={wishlisted}
                      className={`absolute top-3 right-3 z-30 w-8 h-8 rounded-full backdrop-blur-md border flex items-center justify-center transition-all cursor-pointer active:scale-90 ${
                        wishlisted
                          ? 'bg-rose-500/90 border-rose-300/50 text-white shadow-[0_6px_18px_rgba(244,63,94,0.55)]'
                          : 'bg-black/55 hover:bg-black/80 border-white/15 hover:border-rose-400/50 text-slate-200 hover:text-rose-300'
                      }`}
                    >
                      <HeartIcon className="w-4 h-4" filled={wishlisted} />
                    </button>

                    {/* Out of Stock Overlay */}
                    {outOfStock ? (
                      <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px] flex items-center justify-center z-20">
                        <span className="bg-[#090b12]/95 text-rose-400 text-[11px] font-extrabold px-4 py-1.5 rounded-full border border-rose-500/35 tracking-wider uppercase shadow-2xl">
                          {t('out_of_stock')}
                        </span>
                      </div>
                    ) : (
                      <div className="absolute inset-x-3 bottom-3 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 z-10 pointer-events-none">
                        <div className="bg-black/70 backdrop-blur-md border border-white/15 rounded-xl py-1.5 text-center text-[11px] font-bold text-white tracking-wide">
                          {t('view_details')}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Info */}
                  <div className="p-3.5 sm:p-4 flex flex-col flex-grow bg-gradient-to-b from-[#111523]/95 to-[#0d101b]">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <PlatformBadge platform={plat} compact />
                      {product.category?.name && (
                        <span className="text-[10px] text-slate-500 font-semibold truncate">
                          {product.category.name}
                        </span>
                      )}
                    </div>

                    <h3
                      onClick={() => navigate(`/product/${product.id}`)}
                      className="text-sm sm:text-[15px] font-bold text-white line-clamp-1 group-hover:text-rose-400 transition-colors cursor-pointer mb-3"
                      title={product.name}
                    >
                      {product.name}
                    </h3>

                    <div className="mt-auto pt-3 border-t border-white/[0.06] flex justify-between items-end gap-2">
                      <div className="flex flex-col min-w-0">
                        {discount > 0 ? (
                          <span className="text-slate-500 text-[11px] line-through leading-none mb-1 tabular-nums">
                            {formatCurrency(product.price)}
                          </span>
                        ) : (
                          <div className="h-3.5" />
                        )}
                        <span className="text-base sm:text-lg font-display font-bold text-white leading-none tabular-nums">
                          {formatCurrency(netPrice)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => addToCart(product, false)}
                          disabled={outOfStock}
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95 ${
                            isJustAdded
                              ? 'bg-emerald-500 border-emerald-400 text-slate-950 scale-105 shadow-[0_0_16px_rgba(16,185,129,0.55)]'
                              : 'bg-white/[0.06] hover:bg-rose-600 border-white/[0.08] hover:border-rose-500 text-slate-300 hover:text-white'
                          }`}
                          title={t('add_to_cart')}
                        >
                          {isJustAdded ? <CheckIcon className="w-4 h-4" /> : <PlusIcon className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => addToCart(product, true)}
                          disabled={outOfStock}
                          className="bg-white hover:bg-emerald-400 text-slate-950 text-xs font-extrabold px-3 h-8 rounded-xl transition-all disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95 shadow-sm"
                        >
                          {t('buy')}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* PAGINATION */}
        {!wishlistOnly && totalPages > 1 && (
          <div className="flex justify-center items-center mt-12 gap-3">
            <button
              type="button"
              onClick={() => {
                setCurrentPage((prev) => Math.max(prev - 1, 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              disabled={currentPage === 1}
              className="px-4 sm:px-5 py-2.5 glass-card hover:border-white/20 text-xs sm:text-sm font-bold rounded-xl text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ChevronLeftIcon className="w-4 h-4" />
              Previous
            </button>

            <div className="text-xs sm:text-sm font-bold text-slate-400 glass-card px-5 py-2.5 rounded-xl tabular-nums">
              Page <span className="text-white">{currentPage}</span> of {totalPages}
            </div>

            <button
              type="button"
              onClick={() => {
                setCurrentPage((prev) => Math.min(prev + 1, totalPages));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              disabled={currentPage === totalPages}
              className="px-4 sm:px-5 py-2.5 glass-card hover:border-white/20 text-xs sm:text-sm font-bold rounded-xl text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              Next
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>
        )}
      </main>

      {/* STOREFRONT FOOTER */}
      <footer className="border-t border-white/[0.06] bg-[#05060a] mt-auto">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-2">
            <BrandLogo size="sm" onClick={() => navigate('/products')} />
            <p className="text-xs text-slate-500 max-w-sm">
              © {new Date().getFullYear()} DGKeys Digital Storefront. Instant web key vault with safe stock reservation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-bold text-slate-400">
            <button type="button" onClick={() => handlePlatformChange('')} className="hover:text-white transition-colors cursor-pointer">
              All Games
            </button>
            <button type="button" onClick={() => handlePlatformChange('Steam')} className="hover:text-white transition-colors cursor-pointer">
              Steam
            </button>
            <button type="button" onClick={() => handlePlatformChange('Epic')} className="hover:text-white transition-colors cursor-pointer">
              Epic Games
            </button>
            <button type="button" onClick={() => navigate('/cart')} className="hover:text-white transition-colors cursor-pointer">
              {t('my_cart')}
            </button>
            <button type="button" onClick={() => navigate('/my-orders')} className="hover:text-white transition-colors cursor-pointer">
              {t('my_orders')}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
