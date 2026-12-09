import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import BrandLogo from '../components/BrandLogo';
import PlatformBadge from '../components/PlatformBadge';
import {
  MailIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowRightIcon,
  GamepadIcon,
  ZapIcon,
  ShieldCheckIcon,
  KeyIcon,
} from '../components/Icons';
import { API_URL } from '../utils/media';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    localStorage.setItem('language', lng);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    const loadingToast = toast.loading(t('toast_signing_in'));

    try {
      const response = await axios.post(`${API_URL}/login`, {
        email,
        password,
      });

      const token = response.data.token;
      localStorage.setItem('token', token);
      localStorage.setItem('username', response.data.name);
      localStorage.setItem('user_email', response.data.email || email.trim());

      toast.success(t('toast_signed_in'), { id: loadingToast });

      const payload = JSON.parse(atob(token.split('.')[1]));

      if (payload.role === 'admin' || payload.role === 'superadmin') {
        navigate('/admin');
      } else {
        navigate('/products');
      }
    } catch (error) {
      toast.error(
        t('err_login_failed', { msg: error.response?.data?.error || error.message }),
        { id: loadingToast }
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07080d] text-slate-200 relative overflow-hidden flex items-center justify-center p-4 sm:p-6">
      {/* Ambient Background Layers */}
      <div className="absolute inset-0 bg-grid-pattern opacity-60 pointer-events-none" />
      <div className="absolute -top-40 -left-32 w-[620px] h-[620px] bg-rose-600/15 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute -bottom-40 -right-32 w-[580px] h-[580px] bg-violet-600/12 blur-[140px] rounded-full pointer-events-none" />

      <div className="w-full max-w-[1080px] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center relative z-10 animate-fadeInUp">
        {/* Left Brand Showcase (Desktop) */}
        <div className="hidden lg:flex lg:col-span-6 flex-col justify-between pr-4 space-y-8">
          <div className="space-y-6">
            <BrandLogo size="lg" badge="STORE" onClick={() => navigate('/products')} />

            <div className="space-y-3">
              <h2 className="text-4xl xl:text-5xl font-display font-bold text-white leading-[1.12] tracking-tight">
                Instant PC game keys,{' '}
                <span className="bg-gradient-to-r from-rose-400 via-pink-400 to-amber-300 bg-clip-text text-transparent">
                  unlocked in seconds.
                </span>
              </h2>
              <p className="text-slate-400 text-base leading-relaxed max-w-md">
                {t('store_login_subtitle')}. Copy your keys directly from your web vault with concurrency-safe stock protection.
              </p>
            </div>
          </div>

          {/* Floating Digital Key Vault Preview */}
          <div className="glass-panel card-shine rounded-2xl p-5 relative overflow-hidden border border-white/[0.1] hover:border-emerald-400/35 hover:-translate-y-1 hover:shadow-[0_24px_60px_-20px_rgba(16,185,129,0.28)] transition-all duration-300 group/vault">
            <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-emerald-400/45 to-transparent opacity-60 group-hover/vault:opacity-100 transition-opacity pointer-events-none" />
            <div className="absolute -right-12 -top-12 w-44 h-44 bg-rose-500/20 group-hover/vault:bg-emerald-500/20 blur-3xl rounded-full transition-colors duration-500 pointer-events-none" />
            <div className="absolute -left-10 -bottom-14 w-40 h-40 bg-emerald-500/12 blur-3xl rounded-full pointer-events-none" />
            <div className="relative flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                  Instant Key Vault
                </span>
              </div>
              <PlatformBadge platform="Steam" compact />
            </div>
            <div className="relative bg-[#07080d]/90 border border-emerald-500/25 group-hover/vault:border-emerald-400/45 group-hover/vault:shadow-[0_0_24px_-10px_rgba(16,185,129,0.5)] rounded-xl px-4 py-3 flex items-center justify-between transition-all duration-300">
              <div className="flex items-center gap-2.5 min-w-0">
                <KeyIcon className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <code className="font-mono text-sm font-bold text-emerald-300 tracking-wider truncate">
                  DGK-9X4A-7K2M-PL8Q-3V1N
                </code>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 flex-shrink-0">
                Verified
              </span>
            </div>
            <div className="relative grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-white/[0.06]">
              <div className="flex items-center gap-2 text-xs text-slate-400 group-hover/vault:text-slate-300 transition-colors">
                <ZapIcon className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                <span className="truncate font-semibold">Instant Delivery</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 group-hover/vault:text-slate-300 transition-colors">
                <ShieldCheckIcon className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" />
                <span className="truncate font-semibold">Web Key Vault</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 group-hover/vault:text-slate-300 transition-colors">
                <LockIcon className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
                <span className="truncate font-semibold">Stock Lock</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="glass-panel rounded-3xl p-7 sm:p-9 relative overflow-hidden border border-white/[0.09] shadow-[0_28px_70px_-24px_rgba(0,0,0,0.85)]">
            <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-rose-400/40 to-transparent pointer-events-none" />
            {/* Top Bar: Mobile Logo + Language Switcher */}
            <div className="flex items-center justify-between mb-7">
              <div className="lg:hidden">
                <BrandLogo size="sm" onClick={() => navigate('/products')} />
              </div>
              <div className="hidden lg:block">
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-rose-400">
                  Welcome Back
                </span>
              </div>
              <div className="flex items-center p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => changeLanguage('en')}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 ${
                    i18n.language === 'en' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => changeLanguage('th')}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 ${
                    i18n.language === 'th' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  TH
                </button>
              </div>
            </div>

            <div className="mb-7">
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
                {t('login')}
              </h1>
              <p className="text-slate-400 text-sm mt-1.5">
                {t('store_login_subtitle')}
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              {/* Email */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  Email
                </label>
                <div className="relative group">
                  <MailIcon className="w-4 h-4 text-slate-500 group-focus-within:text-rose-400 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="gamer@example.com"
                    className="w-full pl-10 pr-4 py-3 bg-[#090b12] focus:bg-[#0c0f19] border border-white/[0.09] hover:border-white/[0.18] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-rose-500/80 focus:ring-4 focus:ring-rose-500/15 transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  Password
                </label>
                <div className="relative group">
                  <LockIcon className="w-4 h-4 text-slate-500 group-focus-within:text-rose-400 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="w-full pl-10 pr-11 py-3 bg-[#090b12] focus:bg-[#0c0f19] border border-white/[0.09] hover:border-white/[0.18] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-rose-500/80 focus:ring-4 focus:ring-rose-500/15 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white py-3.5 px-4 rounded-xl font-bold text-sm tracking-wide transition-all shadow-[0_12px_30px_-8px_rgba(244,63,94,0.55)] hover:shadow-[0_14px_34px_-6px_rgba(244,63,94,0.7)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0f19] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : t('login')}
                <ArrowRightIcon className="w-4 h-4" />
              </button>
            </form>

            {/* Divider */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/[0.08]" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-[#101320] px-3 text-[11px] font-bold uppercase tracking-widest text-slate-500">
                  or
                </span>
              </div>
            </div>

            {/* Guest Browse */}
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="w-full py-3 px-4 bg-white/[0.03] hover:bg-white/[0.07] text-slate-200 hover:text-white border border-white/[0.09] hover:border-white/[0.18] rounded-xl font-semibold text-xs sm:text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 flex items-center justify-center gap-2 cursor-pointer"
            >
              <GamepadIcon className="w-4 h-4 text-rose-400" />
              {t('browse_guest')}
            </button>

            {/* Register Link */}
            <p className="mt-6 text-center text-sm text-slate-400">
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="text-white font-bold hover:text-rose-400 transition-colors cursor-pointer"
              >
                Create one
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
