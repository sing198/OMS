import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { jwtDecode } from 'jwt-decode';
import { useTranslation } from 'react-i18next';
import BrandLogo from '../components/BrandLogo';
import MiniCartDrawer from '../components/MiniCartDrawer';
import {
  SearchIcon,
  CartIcon,
  BagIcon,
  ShieldCheckIcon,
  LogOutIcon,
  XIcon,
  HeartIcon,
} from '../components/Icons';
import { getWishlistIds } from '../utils/wishlist';

function readCartCount() {
  try {
    const cart = JSON.parse(localStorage.getItem('cart')) || [];
    return cart.reduce((acc, item) => acc + (item.cartQuantity || 0), 0);
  } catch {
    return 0;
  }
}

function readAuthState() {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('username');
  if (!token) return { username: null, role: null };
  try {
    const decoded = jwtDecode(token);
    if (decoded.exp && decoded.exp * 1000 < Date.now()) {
      localStorage.removeItem('token');
      localStorage.removeItem('username');
      return { username: null, role: null };
    }
    return {
      role: decoded.role?.toLowerCase() || null,
      username: user || 'Gamer',
    };
  } catch {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    return { username: null, role: null };
  }
}

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const searchInputRef = useRef(null);

  const [cartCount, setCartCount] = useState(readCartCount);
  const [wishlistCount, setWishlistCount] = useState(() => getWishlistIds().length);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [auth, setAuth] = useState(readAuthState);
  const urlSearch = searchParams.get('search') || '';
  const [navSearch, setNavSearch] = useState(urlSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [prevPathname, setPrevPathname] = useState(location.pathname);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setNavSearch(urlSearch);
  }

  if (location.pathname !== prevPathname) {
    setPrevPathname(location.pathname);
    if (cartDrawerOpen) setCartDrawerOpen(false);
  }

  const handleCloseCartDrawer = useCallback(() => {
    setCartDrawerOpen(false);
  }, []);

  const username = auth.username;
  const role = auth.role;

  const { t, i18n } = useTranslation();

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    localStorage.setItem('language', lng);
  };

  useEffect(() => {
    const handleCartUpdated = () => setCartCount(readCartCount());
    const handleWishlistUpdated = () => setWishlistCount(getWishlistIds().length);
    const handleStorage = () => {
      setCartCount(readCartCount());
      setWishlistCount(getWishlistIds().length);
    };

    window.addEventListener('cartUpdated', handleCartUpdated);
    window.addEventListener('wishlistUpdated', handleWishlistUpdated);
    window.addEventListener('storage', handleStorage);

    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('cartUpdated', handleCartUpdated);
      window.removeEventListener('wishlistUpdated', handleWishlistUpdated);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('user_email');
    setAuth({ username: null, role: null });
    toast.success(t('toast_logged_out'));
    navigate('/');
  };

  const handleNavSearch = (e) => {
    e.preventDefault();
    const q = navSearch.trim();
    setMobileSearchOpen(false);
    if (q) {
      navigate(`/products?search=${encodeURIComponent(q)}`);
    } else {
      navigate('/products');
    }
  };

  const isCartPage = location.pathname === '/cart';
  const isOrdersPage = location.pathname === '/my-orders';
  const isWishlistActive = location.pathname === '/products' && searchParams.get('wishlist') === '1';

  const handleCartButtonClick = () => {
    if (isCartPage) return;
    setCartDrawerOpen((prev) => !prev);
  };

  return (
    <>
      <header className="sticky top-0 z-50 bg-[#090b12]/80 backdrop-blur-xl border-b border-white/[0.06]">
      {/* Top hairline glow */}
      <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-rose-500/40 to-transparent" />

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
        {/* Logo */}
        <BrandLogo onClick={() => navigate('/products')} size="md" />

        {/* Desktop Command Search Bar */}
        <form onSubmit={handleNavSearch} className="flex-1 max-w-lg relative hidden md:block">
          <div className="relative group">
            <button
              type="submit"
              aria-label="Search"
              className="text-slate-500 group-focus-within:text-rose-400 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <SearchIcon className="w-4 h-4" />
            </button>
            <input
              ref={searchInputRef}
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder={t('search_placeholder')}
              className="w-full bg-white/[0.04] hover:bg-white/[0.06] focus:bg-[#0d1019] border border-white/[0.08] focus:border-rose-500/60 focus:ring-4 focus:ring-rose-500/10 text-white placeholder-slate-500 rounded-xl py-2.5 pl-10 pr-16 text-sm font-medium focus:outline-none transition-all"
            />
            {navSearch ? (
              <button
                type="button"
                onClick={() => {
                  setNavSearch('');
                  if (location.pathname === '/products' && searchParams.get('search')) {
                    navigate('/products');
                  }
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md bg-white/[0.07] hover:bg-white/[0.15] text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Clear search"
              >
                <XIcon className="w-3 h-3" />
              </button>
            ) : (
              <kbd className="hidden lg:inline-flex items-center gap-0.5 absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-500 bg-white/[0.04] border border-white/[0.08] rounded-md pointer-events-none">
                ⌘K
              </kbd>
            )}
          </div>
        </form>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            className="md:hidden w-9 h-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Toggle search"
          >
            {mobileSearchOpen ? <XIcon className="w-4 h-4" /> : <SearchIcon className="w-4 h-4" />}
          </button>

          {/* Language Switcher Pill */}
          <div className="hidden sm:flex items-center p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.07] text-[11px] font-bold">
            <button
              type="button"
              onClick={() => changeLanguage('en')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                i18n.language === 'en'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => changeLanguage('th')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                i18n.language === 'th'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              TH
            </button>
          </div>

          <div className="hidden sm:block h-6 w-px bg-white/[0.08] mx-0.5" />

          {/* Wishlist Button */}
          <button
            type="button"
            onClick={() => navigate('/products?wishlist=1')}
            className={`relative w-10 h-10 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
              isWishlistActive
                ? 'bg-rose-500/15 border-rose-500/45 text-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.22)]'
                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.07] text-slate-300 hover:text-rose-300'
            }`}
            title={t('wishlist')}
            aria-label={t('wishlist')}
          >
            <HeartIcon className="w-[19px] h-[19px]" filled={isWishlistActive} />
            {wishlistCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-gradient-to-r from-rose-500 to-pink-600 text-white text-[10px] font-extrabold tabular-nums min-w-[20px] h-5 px-1.5 flex items-center justify-center rounded-full shadow-[0_0_12px_rgba(244,63,94,0.65)] ring-2 ring-[#090b12]">
                {wishlistCount}
              </span>
            )}
          </button>

          {/* Cart Button */}
          <button
            type="button"
            onClick={handleCartButtonClick}
            className={`relative w-10 h-10 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
              isCartPage || cartDrawerOpen
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.07] text-slate-300 hover:text-white'
            }`}
            title={t('my_cart')}
            aria-label={t('my_cart')}
            aria-expanded={!isCartPage ? cartDrawerOpen : undefined}
          >
            <CartIcon className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-gradient-to-r from-rose-500 to-pink-600 text-white text-[10px] font-extrabold tabular-nums min-w-[20px] h-5 px-1.5 flex items-center justify-center rounded-full shadow-[0_0_12px_rgba(244,63,94,0.65)] ring-2 ring-[#090b12]">
                {cartCount}
              </span>
            )}
          </button>

          {/* My Orders Button */}
          {username && (
            <button
              type="button"
              onClick={() => navigate('/my-orders')}
              className={`h-10 px-3 rounded-xl border flex items-center gap-2 transition-all cursor-pointer text-xs font-bold ${
                isOrdersPage
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.07] text-slate-300 hover:text-white'
              }`}
              title={t('my_orders')}
            >
              <BagIcon className="w-4.5 h-4.5" />
              <span className="hidden xl:inline">{t('my_orders')}</span>
            </button>
          )}

          {/* Admin Portal Pill */}
          {(role === 'admin' || role === 'superadmin') && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="h-10 px-3 rounded-xl text-xs font-bold text-rose-300 hover:text-white bg-rose-500/10 hover:bg-rose-600 border border-rose-500/30 hover:border-rose-500 transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheckIcon className="w-4 h-4" />
              <span className="hidden sm:inline">Admin</span>
            </button>
          )}

          {/* User Profile & Auth CTA */}
          {username ? (
            <div className="flex items-center gap-2 pl-1">
              <div className="hidden lg:flex items-center gap-2.5 bg-white/[0.03] border border-white/[0.07] rounded-xl pl-1.5 pr-3 py-1">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-rose-500 to-violet-600 flex items-center justify-center text-xs font-extrabold text-white shadow-inner">
                  {username.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-bold text-slate-200 max-w-[100px] truncate">
                  {username}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title={t('logout')}
                className="h-10 px-3 rounded-xl bg-white/[0.03] hover:bg-rose-500/15 border border-white/[0.07] hover:border-rose-500/30 text-slate-400 hover:text-rose-400 flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer"
              >
                <LogOutIcon className="w-4 h-4" />
                <span className="hidden md:inline">{t('logout')}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/')}
              className="h-10 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white shadow-[0_8px_20px_-6px_rgba(244,63,94,0.6)] transition-all active:scale-[0.98] cursor-pointer"
            >
              {t('login')}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Mobile Search + Language Drawer */}
      {mobileSearchOpen && (
        <div className="md:hidden border-t border-white/[0.06] bg-[#0b0e17] px-4 py-3 space-y-3 animate-fadeIn">
          <form onSubmit={handleNavSearch} className="relative">
            <SearchIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder={t('search_placeholder')}
              className="w-full bg-white/[0.05] border border-white/[0.1] focus:border-rose-500 text-white placeholder-slate-500 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none"
            />
          </form>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold">Language</span>
            <div className="flex items-center p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08] font-bold">
              <button
                type="button"
                onClick={() => changeLanguage('en')}
                className={`px-3 py-1 rounded-md ${i18n.language === 'en' ? 'bg-rose-600 text-white' : 'text-slate-400'}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => changeLanguage('th')}
                className={`px-3 py-1 rounded-md ${i18n.language === 'th' ? 'bg-rose-600 text-white' : 'text-slate-400'}`}
              >
                TH
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
      <MiniCartDrawer open={cartDrawerOpen && !isCartPage} onClose={handleCloseCartDrawer} />
    </>
  );
}
