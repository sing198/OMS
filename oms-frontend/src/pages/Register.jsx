import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import BrandLogo from '../components/BrandLogo';
import {
  UserIcon,
  MailIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowRightIcon,
  CheckIcon,
  ShieldCheckIcon,
  ZapIcon,
  GamepadIcon,
} from '../components/Icons';
import { API_URL } from '../utils/media';

export default function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    localStorage.setItem('language', lng);
  };

  const passwordStrength = (() => {
    if (!password) return { score: 0, label: '', color: 'bg-slate-800' };
    let score = 1;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password) && password.length >= 10) score += 1;
    const map = {
      1: { label: 'Weak', color: 'bg-rose-500' },
      2: { label: 'Fair', color: 'bg-amber-500' },
      3: { label: 'Strong', color: 'bg-emerald-500' },
      4: { label: 'Very Strong', color: 'bg-cyan-400' },
    };
    return { score, ...map[score] };
  })();

  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const handleRegister = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (password !== confirmPassword) {
      toast.error(t('err_password_mismatch'));
      return;
    }

    setSubmitting(true);
    const loadingToast = toast.loading(t('toast_registering'));

    try {
      await axios.post(`${API_URL}/register`, {
        name: username,
        email,
        password,
      });

      toast.success(t('toast_registered'), { id: loadingToast });
      navigate('/');
    } catch (error) {
      toast.error(
        t('err_register_failed', { msg: error.response?.data?.error || error.message }),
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
      <div className="absolute -top-40 -left-32 w-[620px] h-[620px] bg-emerald-500/12 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute -bottom-40 -right-32 w-[580px] h-[580px] bg-rose-600/12 blur-[140px] rounded-full pointer-events-none" />

      <div className="w-full max-w-[1080px] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center relative z-10 animate-fadeInUp">
        {/* Left Showcase */}
        <div className="hidden lg:flex lg:col-span-6 flex-col pr-4 space-y-8">
          <BrandLogo size="lg" badge="JOIN" onClick={() => navigate('/products')} />

          <div className="space-y-3">
            <h2 className="text-4xl xl:text-5xl font-display font-bold text-white leading-[1.12] tracking-tight">
              Build your library with{' '}
              <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 bg-clip-text text-transparent">
                zero wait time.
              </span>
            </h2>
            <p className="text-slate-400 text-base leading-relaxed max-w-md">
              {t('register_subtitle')}. Track orders, apply promo coupons, and copy your keys right from your account vault.
            </p>
          </div>

          <div className="space-y-3">
            {[
              {
                icon: <ZapIcon className="w-4 h-4 text-emerald-400" />,
                iconBox: 'bg-emerald-500/12 border-emerald-500/25',
                hoverAccent: 'hover:border-emerald-400/35 hover:shadow-[0_18px_40px_-18px_rgba(16,185,129,0.3)]',
                topLine: 'via-emerald-400/45',
                title: t('trust_instant_title'),
                desc: t('trust_instant_desc'),
              },
              {
                icon: <ShieldCheckIcon className="w-4 h-4 text-sky-400" />,
                iconBox: 'bg-sky-500/12 border-sky-500/25',
                hoverAccent: 'hover:border-sky-400/35 hover:shadow-[0_18px_40px_-18px_rgba(56,189,248,0.28)]',
                topLine: 'via-sky-400/45',
                title: t('trust_verified_title'),
                desc: t('trust_verified_desc'),
              },
              {
                icon: <GamepadIcon className="w-4 h-4 text-rose-400" />,
                iconBox: 'bg-rose-500/12 border-rose-500/25',
                hoverAccent: 'hover:border-rose-400/35 hover:shadow-[0_18px_40px_-18px_rgba(244,63,94,0.28)]',
                topLine: 'via-rose-400/45',
                title: t('trust_stock_title'),
                desc: t('trust_stock_desc'),
              },
            ].map((item, idx) => (
              <div
                key={idx}
                className={`glass-card card-shine rounded-2xl p-4 flex items-center gap-3.5 relative border border-white/[0.08] hover:-translate-y-0.5 transition-all duration-300 group/feat ${item.hoverAccent}`}
              >
                <div
                  className={`absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent ${item.topLine} to-transparent opacity-0 group-hover/feat:opacity-100 transition-opacity pointer-events-none`}
                />
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 group-hover/feat:scale-105 transition-transform duration-300 ${item.iconBox}`}
                >
                  {item.icon}
                </div>
                <div>
                  <div className="text-sm font-bold text-white">{item.title}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Register Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="glass-panel rounded-3xl p-7 sm:p-9 relative overflow-hidden border border-white/[0.09] shadow-[0_28px_70px_-24px_rgba(0,0,0,0.85)]">
            <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-emerald-400/45 to-transparent pointer-events-none" />
            <div className="flex items-center justify-between mb-6">
              <div className="lg:hidden">
                <BrandLogo size="sm" onClick={() => navigate('/products')} />
              </div>
              <div className="hidden lg:block">
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-400">
                  New Member
                </span>
              </div>
              <div className="flex items-center p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => changeLanguage('en')}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
                    i18n.language === 'en' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => changeLanguage('th')}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
                    i18n.language === 'th' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  TH
                </button>
              </div>
            </div>

            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
                Create Account
              </h1>
              <p className="text-slate-400 text-sm mt-1">
                {t('register_subtitle')}
              </p>
            </div>

            <form onSubmit={handleRegister} className="space-y-4">
              {/* Username */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Username
                </label>
                <div className="relative group">
                  <UserIcon className="w-4 h-4 text-slate-500 group-focus-within:text-emerald-400 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    placeholder="e.g. ProGamer99"
                    className="w-full pl-10 pr-4 py-3 bg-[#090b12] focus:bg-[#0c0f19] border border-white/[0.09] hover:border-white/[0.18] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500/80 focus:ring-4 focus:ring-emerald-500/15 transition-all"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Email
                </label>
                <div className="relative group">
                  <MailIcon className="w-4 h-4 text-slate-500 group-focus-within:text-emerald-400 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="gamer@example.com"
                    className="w-full pl-10 pr-4 py-3 bg-[#090b12] focus:bg-[#0c0f19] border border-white/[0.09] hover:border-white/[0.18] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500/80 focus:ring-4 focus:ring-emerald-500/15 transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Password
                </label>
                <div className="relative group">
                  <LockIcon className="w-4 h-4 text-slate-500 group-focus-within:text-emerald-400 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="w-full pl-10 pr-11 py-3 bg-[#090b12] focus:bg-[#0c0f19] border border-white/[0.09] hover:border-white/[0.18] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500/80 focus:ring-4 focus:ring-emerald-500/15 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                  </button>
                </div>
                {password && (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex-1 grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1 rounded-full transition-all ${
                            passwordStrength.score >= lvl ? passwordStrength.color : 'bg-white/[0.08]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {passwordStrength.label}
                    </span>
                  </div>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Confirm Password
                </label>
                <div className="relative group">
                  <LockIcon className="w-4 h-4 text-slate-500 group-focus-within:text-emerald-400 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className={`w-full pl-10 pr-10 py-3 bg-[#090b12] focus:bg-[#0c0f19] border rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:ring-4 transition-all ${
                      passwordsMismatch
                        ? 'border-rose-500/75 focus:border-rose-500 focus:ring-rose-500/15'
                        : passwordsMatch
                        ? 'border-emerald-500/65 focus:border-emerald-500 focus:ring-emerald-500/15'
                        : 'border-white/[0.09] hover:border-white/[0.18] focus:border-emerald-500/80 focus:ring-emerald-500/15'
                    }`}
                  />
                  {passwordsMatch && (
                    <CheckIcon className="w-4 h-4 text-emerald-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  )}
                </div>
                {passwordsMismatch && (
                  <p className="text-xs text-rose-400 font-medium mt-1.5">
                    Passwords do not match
                  </p>
                )}
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-3 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 py-3.5 px-4 rounded-xl font-extrabold text-sm tracking-wide transition-all shadow-[0_12px_30px_-8px_rgba(16,185,129,0.5)] hover:shadow-[0_14px_34px_-6px_rgba(16,185,129,0.65)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0f19] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Creating Account...' : 'Create Account'}
                <ArrowRightIcon className="w-4 h-4" />
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-400">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => navigate('/')}
                className="text-white font-bold hover:text-emerald-400 transition-colors cursor-pointer"
              >
                Sign in
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
