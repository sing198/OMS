import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import Navbar from './Navbar';
import {
  ArrowLeftIcon,
  KeyIcon,
  TicketIcon,
  ZapIcon,
  ClockIcon,
  CheckIcon,
  LockIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  XIcon,
  SparklesIcon,
  TagIcon,
} from '../components/Icons';
import { API_URL, resolveImageUrl, handleImageError, formatCurrency, getNetPrice } from '../utils/media';

const VAULT_STAGES = [
  {
    step: 1,
    title: '1. Locking Stock (Row Lock)',
    desc: 'Reserving inventory with atomic database row lock',
  },
  {
    step: 2,
    title: '2. Confirming Payment',
    desc: 'Verifying simulated PromptPay transaction',
  },
  {
    step: 3,
    title: '3. Unlocking Web Key Vault',
    desc: 'Issuing digital activation keys into My Orders & Keys',
  },
];

export default function Checkout() {
  const [cartItems] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('checkout_items'));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [submitting, setSubmitting] = useState(false);
  const [processingStage, setProcessingStage] = useState(0);
  const [paymentMode, setPaymentMode] = useState('instant'); // 'instant' | 'later'
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const accountEmail = localStorage.getItem('user_email') || '';

  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    if (cartItems.length === 0) {
      toast.error('ไม่มีสินค้าที่เลือกชำระเงิน');
      navigate('/cart');
    }
  }, [navigate, cartItems]);

  const originalSubtotal = cartItems.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * item.cartQuantity,
    0
  );

  const totalPrice = cartItems.reduce((sum, item) => {
    const net = getNetPrice(item.price, item.discount_percent);
    return sum + net * item.cartQuantity;
  }, 0);

  const storeSavings = Math.max(0, originalSubtotal - totalPrice);

  const applyCoupon = async () => {
    if (!couponCode.trim() || applyingCoupon) return;
    setApplyingCoupon(true);
    try {
      const res = await axios.post(`${API_URL}/validate-coupon`, {
        code: couponCode.trim(),
      });
      setDiscountPercent(res.data.discount);
      setAppliedCoupon(couponCode.trim());
      toast.success(t('toast_coupon_applied', { discount: res.data.discount }));
    } catch {
      setDiscountPercent(0);
      setAppliedCoupon('');
      toast.error(t('err_coupon_invalid'));
    } finally {
      setApplyingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setCouponCode('');
    setAppliedCoupon('');
    setDiscountPercent(0);
  };

  const couponSavings = totalPrice * (discountPercent / 100);
  const finalTotal = Math.max(0, totalPrice - couponSavings);
  const totalSavings = storeSavings + couponSavings;

  const confirmPayment = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const token = localStorage.getItem('token');
    if (!token) {
      toast.error(t('err_login_required'));
      navigate('/');
      return;
    }

    setSubmitting(true);
    setProcessingStage(1);
    const loadingToast = toast.loading(t('creating_order'));

    try {
      const orderItems = cartItems.map((item) => ({
        product_id: item.id,
        quantity: item.cartQuantity,
      }));

      const payload = {
        items: orderItems,
        coupon_code: appliedCoupon,
        delivery_email: accountEmail || 'vault@dgkeys.demo',
      };

      const orderRes = await axios.post(`${API_URL}/orders`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const createdOrderId = orderRes.data.order_id;

      // Order is created and stock is reserved — clear purchased items immediately to prevent duplicate orders
      const currentCart = JSON.parse(localStorage.getItem('cart')) || [];
      const updatedCart = currentCart.filter(
        (cartItem) => !cartItems.some((checkoutItem) => checkoutItem.id === cartItem.id)
      );

      localStorage.setItem('cart', JSON.stringify(updatedCart));
      localStorage.removeItem('checkout_items');
      window.dispatchEvent(new Event('cartUpdated'));

      if (paymentMode === 'instant' && createdOrderId) {
        setProcessingStage(2);
        try {
          await axios.post(
            `${API_URL}/orders/${createdOrderId}/pay`,
            {},
            { headers: { Authorization: `Bearer ${token}` } }
          );
          setProcessingStage(3);
          await new Promise((resolve) => setTimeout(resolve, 360));
          toast.success(t('toast_order_paid_keys'), {
            id: loadingToast,
            duration: 5000,
          });
        } catch (payError) {
          const isMissingRoute =
            payError.response?.status === 404 && !payError.response?.data?.error;
          if (isMissingRoute) {
            toast.error(
              t('toast_order_created_pay_unavailable', { id: createdOrderId }),
              { id: loadingToast, duration: 7000 }
            );
          } else {
            toast.error(
              t('toast_order_created_pay_failed', {
                id: createdOrderId,
                msg: payError.response?.data?.error || payError.message,
              }),
              { id: loadingToast, duration: 6000 }
            );
          }
        }
      } else {
        setProcessingStage(3);
        await new Promise((resolve) => setTimeout(resolve, 260));
        toast.success(t('order_pending_confirmation'), { id: loadingToast, duration: 5000 });
      }
      navigate('/my-orders');
    } catch (error) {
      toast.error(
        t('err_create_order_failed', {
          msg: error.response?.data?.error || error.message,
        }),
        { id: loadingToast }
      );
    } finally {
      setSubmitting(false);
      setProcessingStage(0);
    }
  };

  return (
    <div className="min-h-screen bg-[#07080d] text-slate-200 flex flex-col">
      <Navbar />

      <main className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-10 flex-1 animate-fadeInUp">
        {/* Top Row: Title + Progress Stepper */}
        <div className="flex flex-col md:flex-row justify-between md:items-center gap-5 mb-8 pb-6 border-b border-white/[0.07]">
          <div>
            <button
              type="button"
              onClick={() => navigate('/cart')}
              className="text-xs font-bold text-slate-400 hover:text-white transition-colors inline-flex items-center gap-1.5 mb-3 cursor-pointer"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              {t('back_to_cart')}
            </button>
            <h1 className="text-3xl font-display font-bold text-white tracking-tight flex items-center gap-2.5">
              <LockIcon className="w-6 h-6 text-emerald-400" />
              {t('secure_checkout')}
            </h1>
          </div>

          {/* 3-Step Visual Progress */}
          <div className="flex items-center gap-2 sm:gap-3 text-xs font-bold">
            <div className="flex items-center gap-2 text-emerald-400">
              <span className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
                <CheckIcon className="w-3.5 h-3.5" />
              </span>
              <span className="hidden sm:inline">{t('step_cart')}</span>
            </div>
            <div className="w-6 sm:w-10 h-px bg-emerald-500/40" />
            <div className="flex items-center gap-2 text-white">
              <span className="w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-[0_0_12px_rgba(244,63,94,0.6)]">
                2
              </span>
              <span>{t('step_checkout')}</span>
            </div>
            <div className="w-6 sm:w-10 h-px bg-white/[0.1]" />
            <div className="flex items-center gap-2 text-slate-500">
              <span className="w-6 h-6 rounded-full bg-white/[0.05] border border-white/[0.1] flex items-center justify-center">
                3
              </span>
              <span className="hidden sm:inline">{t('step_keys')}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Checkout Form */}
          <div className="lg:col-span-7">
            <form onSubmit={confirmPayment} className="glass-panel rounded-3xl p-6 sm:p-8 space-y-7">
              <div>
                <h2 className="text-lg font-display font-bold text-white mb-1">
                  {t('payment_details')}
                </h2>
                <p className="text-xs text-slate-400">
                  {t('delivery_email_notice')}
                </p>
              </div>

              {/* Explicit Mock-up / Demo Sandbox Disclaimer */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500/[0.11] via-amber-500/[0.06] to-transparent border border-amber-500/35 p-4 flex items-start gap-3.5 shadow-[inset_0_1px_0_0_rgba(251,191,36,0.18)]">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/35 flex items-center justify-center text-amber-300 flex-shrink-0">
                  <AlertTriangleIcon className="w-4.5 h-4.5" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-amber-200">
                    {t('demo_checkout_title')}
                  </div>
                  <p className="text-xs text-amber-100/80 mt-1 leading-relaxed">
                    {t('demo_checkout_desc')}
                  </p>
                </div>
              </div>

              {/* On-Site Key Vault Delivery (No email input needed) */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500/[0.09] via-emerald-500/[0.04] to-transparent border border-emerald-500/30 p-4 flex items-start gap-3.5 shadow-[inset_0_1px_0_0_rgba(52,211,153,0.16)]">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-300 flex-shrink-0">
                  <KeyIcon className="w-4.5 h-4.5" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-emerald-200">
                    {t('vault_delivery_title')}
                  </div>
                  <p className="text-xs text-slate-300/85 mt-1 leading-relaxed">
                    {t('vault_delivery_desc')}
                  </p>
                </div>
              </div>

              {/* Coupon Code */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  {t('discount_code')}
                </label>
                <div className="flex gap-2.5">
                  <div className="relative flex-1 group">
                    <TicketIcon className="w-4 h-4 text-slate-500 group-focus-within:text-rose-400 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={couponCode}
                      onChange={(e) => {
                        setCouponCode(e.target.value.toUpperCase());
                        if (appliedCoupon) {
                          setAppliedCoupon('');
                          setDiscountPercent(0);
                        }
                      }}
                      placeholder="e.g. GAME10"
                      className="w-full pl-10 pr-4 py-3 bg-[#090b12] border border-white/[0.09] hover:border-white/[0.16] rounded-xl text-sm font-mono uppercase tracking-wider text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500/70 transition-all"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={applyCoupon}
                    disabled={!couponCode.trim() || applyingCoupon}
                    className="px-5 py-3 bg-white/[0.07] hover:bg-white/[0.13] text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all border border-white/[0.1] disabled:opacity-40 cursor-pointer"
                  >
                    {applyingCoupon ? '...' : t('apply')}
                  </button>
                </div>

                {discountPercent > 0 && (
                  <div className="mt-2.5 inline-flex items-center gap-2 bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 text-xs font-bold px-3 py-1.5 rounded-lg">
                    <CheckIcon className="w-3.5 h-3.5" />
                    <span>
                      Code <code className="font-mono">{appliedCoupon}</code> applied ({discountPercent}% off)
                    </span>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="ml-1 text-emerald-400 hover:text-white cursor-pointer"
                      aria-label="Remove coupon"
                    >
                      <XIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Payment Method Cards */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-3 uppercase tracking-wider">
                  {t('payment_method')}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMode('instant')}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative ${
                      paymentMode === 'instant'
                        ? 'bg-emerald-500/[0.09] border-emerald-500/70 shadow-[0_0_30px_-10px_rgba(16,185,129,0.45)]'
                        : 'bg-[#090b12] border-white/[0.08] hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                        <ZapIcon className="w-4.5 h-4.5" />
                      </div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500 text-slate-950">
                        Instant Key
                      </span>
                    </div>
                    <div className="font-bold text-sm text-white">Instant Pay (PromptPay)</div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Receive digital activation keys immediately upon confirmation
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMode('later')}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative ${
                      paymentMode === 'later'
                        ? 'bg-amber-500/[0.09] border-amber-500/70 shadow-[0_0_30px_-10px_rgba(245,158,11,0.4)]'
                        : 'bg-[#090b12] border-white/[0.08] hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400">
                        <ClockIcon className="w-4.5 h-4.5" />
                      </div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        30m Hold
                      </span>
                    </div>
                    <div className="font-bold text-sm text-white">Reserve &amp; Pay Later</div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Lock stock for 30 minutes and complete payment from My Orders
                    </p>
                  </button>
                </div>

                {/* Contextual Payment Preview */}
                {paymentMode === 'instant' ? (
                  <div className="mt-4 bg-[#090b12] border border-emerald-500/20 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
                    {/* Stylized Simulated PromptPay Badge */}
                    <div className="w-20 h-20 rounded-xl bg-white p-2 flex-shrink-0 shadow-lg flex items-center justify-center">
                      <svg viewBox="0 0 36 36" className="w-full h-full text-slate-900" fill="currentColor">
                        <rect x="2" y="2" width="10" height="10" rx="1.5" />
                        <rect x="4.5" y="4.5" width="5" height="5" fill="#fff" />
                        <rect x="6" y="6" width="2" height="2" />
                        <rect x="24" y="2" width="10" height="10" rx="1.5" />
                        <rect x="26.5" y="4.5" width="5" height="5" fill="#fff" />
                        <rect x="28" y="6" width="2" height="2" />
                        <rect x="2" y="24" width="10" height="10" rx="1.5" />
                        <rect x="4.5" y="26.5" width="5" height="5" fill="#fff" />
                        <rect x="6" y="28" width="2" height="2" />
                        <rect x="15" y="4" width="3" height="3" />
                        <rect x="19" y="8" width="3" height="3" />
                        <rect x="15" y="14" width="6" height="6" rx="1" fill="#10b981" />
                        <rect x="4" y="16" width="4" height="3" />
                        <rect x="10" y="15" width="3" height="5" />
                        <rect x="24" y="16" width="4" height="4" />
                        <rect x="30" y="15" width="4" height="3" />
                        <rect x="15" y="24" width="3" height="4" />
                        <rect x="20" y="26" width="4" height="3" />
                        <rect x="26" y="24" width="3" height="5" />
                        <rect x="31" y="28" width="3" height="6" />
                        <rect x="16" y="31" width="6" height="3" />
                      </svg>
                    </div>
                    <div className="text-center sm:text-left">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 mb-1">
                        {t('scan_to_pay')} — Instant Simulation
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {t('instant_payment_desc')}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 bg-amber-500/[0.06] border border-amber-500/20 rounded-2xl p-4 flex items-start gap-3">
                    <ClockIcon className="w-4.5 h-4.5 text-amber-400 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-200/80 leading-relaxed">
                      {t('manual_payment_notice')}
                    </p>
                  </div>
                )}
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={submitting || cartItems.length === 0}
                className={`w-full py-4 px-6 rounded-xl font-extrabold text-sm sm:text-base transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                  paymentMode === 'instant'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 shadow-[0_14px_30px_-10px_rgba(16,185,129,0.55)]'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-[0_14px_30px_-10px_rgba(245,158,11,0.5)]'
                }`}
              >
                {submitting
                  ? t('creating_order')
                  : paymentMode === 'instant'
                  ? `${t('pay_now_instant')} • ${formatCurrency(finalTotal)}`
                  : t('place_order')}
                <CheckIcon className="w-4.5 h-4.5" />
              </button>
            </form>
          </div>

          {/* Right Column: Sticky Order Summary */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="glass-panel rounded-3xl p-6 sm:p-7">
              <h3 className="text-xs font-bold text-slate-400 mb-5 pb-4 border-b border-white/[0.07] uppercase tracking-[0.16em]">
                {t('order_summary')}
              </h3>

              <ul className="space-y-4 mb-6 max-h-[340px] overflow-y-auto pr-1 custom-scrollbar">
                {cartItems.map((item) => {
                  const discount = item.discount_percent || 0;
                  const unitNet = getNetPrice(item.price, discount);
                  const lineOriginal = (Number(item.price) || 0) * item.cartQuantity;
                  const lineNet = unitNet * item.cartQuantity;

                  return (
                    <li key={item.id} className="flex gap-3.5 items-center">
                      <div className="w-12 h-16 bg-[#0a0c14] rounded-lg overflow-hidden flex-shrink-0 border border-white/[0.08]">
                        <img
                          src={resolveImageUrl(item.image_url)}
                          alt={item.name}
                          onError={handleImageError}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex flex-col flex-1 min-w-0">
                        <span className="text-white font-bold text-sm truncate">{item.name}</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-slate-500 text-xs tabular-nums">
                            {item.cartQuantity} × {formatCurrency(unitNet)}
                          </span>
                          {discount > 0 && (
                            <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-300 border border-rose-500/25">
                              -{discount}%
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        {discount > 0 && (
                          <span className="text-[11px] text-slate-500 line-through block tabular-nums">
                            {formatCurrency(lineOriginal)}
                          </span>
                        )}
                        <span className="text-white font-bold text-sm whitespace-nowrap tabular-nums">
                          {formatCurrency(lineNet)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="border-t border-white/[0.07] pt-4 space-y-2.5 text-sm mb-4">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">{t('subtotal')}</span>
                  <span className="text-slate-200 font-bold tabular-nums">
                    {formatCurrency(originalSubtotal)}
                  </span>
                </div>

                {storeSavings > 0 && (
                  <div className="flex justify-between items-center text-emerald-400">
                    <span className="font-semibold inline-flex items-center gap-1.5">
                      <TagIcon className="w-3.5 h-3.5" />
                      Store Discounts
                    </span>
                    <span className="font-bold tabular-nums">
                      -{formatCurrency(storeSavings)}
                    </span>
                  </div>
                )}

                {discountPercent > 0 && (
                  <div className="flex justify-between items-center text-emerald-400">
                    <span className="font-semibold inline-flex items-center gap-1.5">
                      <TicketIcon className="w-3.5 h-3.5" />
                      Promo ({appliedCoupon} • -{discountPercent}%)
                    </span>
                    <span className="font-bold tabular-nums">
                      -{formatCurrency(couponSavings)}
                    </span>
                  </div>
                )}
              </div>

              <div className="border-t border-white/[0.08] pt-5 space-y-3">
                <div className="flex justify-between items-baseline">
                  <span className="text-slate-400 font-bold uppercase tracking-widest text-xs">
                    {t('total')}
                  </span>
                  <span className="text-3xl font-display font-bold text-white tabular-nums">
                    {formatCurrency(finalTotal)}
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

              <div className="mt-6 pt-5 border-t border-white/[0.06] flex items-center gap-2.5 text-xs text-slate-400">
                <ShieldCheckIcon className="w-4.5 h-4.5 text-emerald-400 flex-shrink-0" />
                <span>Atomic row-locked transaction guarantees zero overselling.</span>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Interactive Vault Processing Overlay */}
      {submitting && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('processing_vault')}
          className="fixed inset-0 z-50 bg-[#05060b]/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
        >
          <div className="glass-panel animate-scaleIn rounded-3xl p-7 sm:p-8 max-w-md w-full border border-emerald-500/25 relative overflow-hidden shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9),0_0_50px_-20px_rgba(16,185,129,0.35)]">
            <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-40 bg-emerald-500/20 blur-3xl rounded-full pointer-events-none" />
            <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent" />

            <div className="relative text-center mb-6">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-300 shadow-[0_0_30px_-6px_rgba(16,185,129,0.6)] relative">
                <span className="absolute inset-0 rounded-2xl border border-emerald-400/50 animate-ping opacity-30" />
                <KeyIcon className="w-6 h-6" />
              </div>
              <h2 className="text-lg sm:text-xl font-display font-bold text-white tracking-tight">
                {t('processing_vault')}
              </h2>
              <p className="text-xs text-slate-400 mt-1.5">
                Please keep this window open while we complete your transaction.
              </p>
            </div>

            <div className="relative space-y-3 mb-6">
              {VAULT_STAGES.map((stage) => {
                const isDone = processingStage > stage.step;
                const isActive = processingStage === stage.step;

                return (
                  <div
                    key={stage.step}
                    className={`rounded-2xl px-4 py-3 border transition-all flex items-center gap-3.5 ${
                      isDone
                        ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                        : isActive
                        ? 'bg-white/[0.06] border-emerald-400/55 text-white shadow-[0_0_24px_-10px_rgba(16,185,129,0.5)]'
                        : 'bg-white/[0.02] border-white/[0.06] text-slate-500'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 text-xs font-extrabold border transition-all ${
                        isDone
                          ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                          : isActive
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : 'bg-white/[0.04] border-white/[0.08] text-slate-500'
                      }`}
                    >
                      {isDone ? (
                        <CheckIcon className="w-3.5 h-3.5" />
                      ) : isActive ? (
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                      ) : (
                        stage.step
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-bold leading-tight">
                        {stage.title}
                      </div>
                      <div
                        className={`text-[11px] mt-0.5 truncate ${
                          isDone
                            ? 'text-emerald-300/80'
                            : isActive
                            ? 'text-slate-300'
                            : 'text-slate-600'
                        }`}
                      >
                        {stage.desc}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-300 transition-all duration-500 ease-out"
                style={{
                  width: `${Math.min(100, Math.max(20, (processingStage / 3) * 100))}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
