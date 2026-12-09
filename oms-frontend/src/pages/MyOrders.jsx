import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import Navbar from './Navbar';
import PlatformBadge from '../components/PlatformBadge';
import ConfirmModal from '../components/ConfirmModal';
import {
  KeyIcon,
  CopyIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  ZapIcon,
  ClockIcon,
  BagIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MailIcon,
  TicketIcon,
} from '../components/Icons';
import { API_URL, resolveImageUrl, handleImageError, formatCurrency } from '../utils/media';

function maskGameKey(key) {
  const parts = key.split('-');
  if (parts.length >= 3) {
    return `${parts[0]}-••••-••••-${parts[parts.length - 1]}`;
  }
  return '••••-••••-••••';
}

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingOrderId, setProcessingOrderId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [copiedKey, setCopiedKey] = useState(null);
  const [maskedKeys, setMaskedKeys] = useState({});
  const [cancelTargetId, setCancelTargetId] = useState(null);

  const navigate = useNavigate();
  const { t } = useTranslation();

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);
  const itemsPerPage = 10;

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      toast.error(t('err_login_required'));
      navigate('/');
      return;
    }

    let active = true;
    const load = async () => {
      try {
        const response = await axios.get(`${API_URL}/orders?page=${currentPage}&limit=${itemsPerPage}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!active) return;
        setOrders(response.data.data || []);
        setTotalPages(response.data.meta?.total_pages || 1);
      } catch {
        if (active) toast.error('ไม่สามารถดึงข้อมูลประวัติการสั่งซื้อได้');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [currentPage, reloadTick, navigate, t]);

  const handlePayNow = async (orderId) => {
    const token = localStorage.getItem('token');
    setProcessingOrderId(orderId);
    const toastId = toast.loading(t('toast_paying_order'));
    try {
      await axios.post(
        `${API_URL}/orders/${orderId}/pay`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(t('toast_order_paid_keys'), { id: toastId });
      setReloadTick((n) => n + 1);
    } catch (error) {
      const isMissingRoute =
        error.response?.status === 404 && !error.response?.data?.error;
      toast.error(
        isMissingRoute
          ? t('err_endpoint_upgrade_required')
          : 'ชำระเงินไม่สำเร็จ: ' + (error.response?.data?.error || error.message),
        { id: toastId, duration: isMissingRoute ? 6000 : 4000 }
      );
    } finally {
      setProcessingOrderId(null);
    }
  };

  const confirmCancelOrder = async () => {
    if (!cancelTargetId) return;
    const orderId = cancelTargetId;
    const token = localStorage.getItem('token');
    setProcessingOrderId(orderId);
    const toastId = toast.loading(t('toast_cancelling_order'));
    try {
      await axios.post(
        `${API_URL}/orders/${orderId}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(t('toast_order_cancelled'), { id: toastId });
      setCancelTargetId(null);
      setReloadTick((n) => n + 1);
    } catch (error) {
      const isMissingRoute =
        error.response?.status === 404 && !error.response?.data?.error;
      toast.error(
        isMissingRoute
          ? t('err_endpoint_upgrade_required')
          : 'ยกเลิกไม่สำเร็จ: ' + (error.response?.data?.error || error.message),
        { id: toastId, duration: isMissingRoute ? 6000 : 4000 }
      );
    } finally {
      setProcessingOrderId(null);
    }
  };

  const copyKey = (key) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    toast.success(`${t('copied')} (${key})`);
    setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1800);
  };

  const copyAllKeys = (keys) => {
    navigator.clipboard.writeText(keys.join('\n'));
    toast.success(t('toast_copied_all', { count: keys.length }));
  };

  const toggleMask = (keyId) => {
    setMaskedKeys((prev) => ({ ...prev, [keyId]: !prev[keyId] }));
  };

  const getStatusMeta = (status) => {
    switch (status?.toLowerCase()) {
      case 'paid':
      case 'delivered':
      case 'shipped':
        return {
          badge: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25',
          dot: 'bg-emerald-400',
        };
      case 'pending':
        return {
          badge: 'bg-amber-500/12 text-amber-300 border-amber-500/25',
          dot: 'bg-amber-400 animate-pulse',
        };
      case 'cancelled':
        return {
          badge: 'bg-rose-500/12 text-rose-400 border-rose-500/25',
          dot: 'bg-rose-500',
        };
      default:
        return {
          badge: 'bg-sky-500/12 text-sky-300 border-sky-500/25',
          dot: 'bg-sky-400',
        };
    }
  };

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return orders;
    if (statusFilter === 'completed') {
      return orders.filter((o) =>
        ['paid', 'shipped', 'delivered'].includes(o.status?.toLowerCase())
      );
    }
    return orders.filter((o) => o.status?.toLowerCase() === statusFilter);
  }, [orders, statusFilter]);

  const counts = useMemo(() => {
    let completed = 0;
    let pending = 0;
    orders.forEach((o) => {
      const s = o.status?.toLowerCase();
      if (['paid', 'shipped', 'delivered'].includes(s)) completed += 1;
      else if (s === 'pending') pending += 1;
    });
    return { all: orders.length, completed, pending };
  }, [orders]);

  return (
    <div className="min-h-screen bg-[#07080d] text-slate-200 flex flex-col">
      <Navbar />

      <main className="max-w-[1040px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 flex-1 animate-fadeInUp">
        {/* Header & Filter Pills */}
        <div className="flex flex-col md:flex-row justify-between md:items-end gap-5 mb-8 pb-5 border-b border-white/[0.07]">
          <div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight">
              {t('my_orders')}
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Access your unlocked digital game keys or complete pending reservations.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 bg-white/[0.03] p-1 rounded-xl border border-white/[0.07]">
            {[
              { id: 'all', label: t('all_status'), count: counts.all },
              { id: 'completed', label: t('status_paid'), count: counts.completed },
              { id: 'pending', label: t('status_pending'), count: counts.pending },
              { id: 'cancelled', label: t('status_cancelled') },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
                {typeof tab.count === 'number' && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full tabular-nums ${
                      statusFilter === tab.id ? 'bg-black/25 text-white' : 'bg-white/[0.06] text-slate-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Orders List */}
        <div className="space-y-6">
          {loading ? (
            <div className="space-y-5">
              {[1, 2, 3].map((n) => (
                <div key={n} className="glass-card rounded-3xl p-6 h-48 skeleton-shimmer" />
              ))}
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="glass-panel rounded-3xl py-20 px-6 text-center flex flex-col items-center">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-400 mb-5">
                <BagIcon className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-display font-bold text-white mb-2">
                {t('no_orders_title')}
              </h2>
              <p className="text-slate-400 text-sm mb-7 max-w-sm">
                {t('no_orders_desc')}
              </p>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="px-6 py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 rounded-xl font-bold text-sm text-white transition-all shadow-lg shadow-rose-600/25 inline-flex items-center gap-2 cursor-pointer"
              >
                {t('start_shopping')}
                <ArrowRightIcon className="w-4 h-4" />
              </button>
            </div>
          ) : (
            filteredOrders.map((order) => {
              const isPending = order.status?.toLowerCase() === 'pending';
              const isPaidOrDelivered = ['paid', 'shipped', 'delivered'].includes(
                order.status?.toLowerCase()
              );
              const statusMeta = getStatusMeta(order.status);

              return (
                <article
                  key={order.id}
                  className="glass-panel rounded-3xl overflow-hidden transition-all"
                >
                  {/* Order Top Header */}
                  <div className="bg-white/[0.025] px-5 sm:px-6 py-4 border-b border-white/[0.07] flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-white bg-white/[0.06] border border-white/[0.09] px-2.5 py-0.5 rounded-lg">
                          Order #{order.id}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border uppercase tracking-wider ${statusMeta.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                          {order.status}
                        </span>
                        {order.coupon_used && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/12 border border-rose-500/25 text-rose-300 text-[10px] font-mono font-bold">
                            <TicketIcon className="w-3 h-3" />
                            {order.coupon_used}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span>{new Date(order.created_at).toLocaleString()}</span>
                        {order.delivery_email && order.delivery_email !== 'vault@dgkeys.demo' && (
                          <span className="inline-flex items-center gap-1 text-slate-300">
                            <MailIcon className="w-3.5 h-3.5 text-slate-500" />
                            {order.delivery_email}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between gap-2.5">
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                          {t('total')}
                        </span>
                        <span className="font-display font-bold text-white text-2xl tabular-nums leading-none">
                          {formatCurrency(order.total_price)}
                        </span>
                      </div>

                      {isPending && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handlePayNow(order.id)}
                            disabled={processingOrderId === order.id}
                            className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 text-xs font-extrabold rounded-xl transition-all disabled:opacity-50 inline-flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 cursor-pointer"
                          >
                            <ZapIcon className="w-3.5 h-3.5" />
                            {t('pay_now')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancelTargetId(order.id)}
                            disabled={processingOrderId === order.id}
                            className="px-3.5 py-2 bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/25 text-xs font-bold rounded-xl transition-all disabled:opacity-50 cursor-pointer"
                          >
                            {t('cancel_order')}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Order Items & Digital Key Vault */}
                  <div className="p-5 sm:p-6 space-y-4">
                    {(order.items || order.Items)?.map((item, idx) => {
                      const imgUrl = resolveImageUrl(item.product?.image_url);
                      const keys = item.game_keys
                        ? item.game_keys.split(',').filter(Boolean)
                        : [];

                      return (
                        <div
                          key={idx}
                          className="bg-[#090b12]/90 p-4 sm:p-5 rounded-2xl border border-white/[0.06] space-y-4"
                        >
                          <div className="flex gap-4 items-center">
                            <img
                              src={imgUrl}
                              alt={item.product?.name || 'Game cover'}
                              onError={handleImageError}
                              className="w-12 h-16 object-cover rounded-lg border border-white/[0.08] flex-shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <h4 className="text-white font-bold text-sm sm:text-base truncate">
                                {item.product?.name || `Product #${item.product_id}`}
                              </h4>
                              <div className="flex items-center gap-2 mt-1.5">
                                <PlatformBadge platform={item.product?.platform || 'Steam'} compact />
                                <span className="text-slate-400 text-xs font-semibold tabular-nums">
                                  Qty: {item.quantity}
                                </span>
                              </div>
                            </div>
                            <div className="text-right flex-shrink-0">
                              <p className="text-white font-display font-bold text-base sm:text-lg tabular-nums">
                                {formatCurrency(item.price_at_time_of_purchase * item.quantity)}
                              </p>
                              {item.quantity > 1 && (
                                <p className="text-[11px] text-slate-500 tabular-nums">
                                  {formatCurrency(item.price_at_time_of_purchase)} ea
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Digital Key Vault */}
                          {isPaidOrDelivered && keys.length > 0 && (
                            <div className="pt-4 border-t border-white/[0.06]">
                              <div className="flex items-center justify-between gap-2 mb-3">
                                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-400 inline-flex items-center gap-1.5">
                                  <KeyIcon className="w-3.5 h-3.5" />
                                  {t('activation_keys')} ({keys.length})
                                </span>
                                {keys.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => copyAllKeys(keys)}
                                    className="text-[11px] font-bold text-emerald-300 hover:text-white bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 px-2.5 py-1 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <CopyIcon className="w-3 h-3" />
                                    {t('copy_all')}
                                  </button>
                                )}
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                {keys.map((k, kIdx) => {
                                  const keyId = `${order.id}-${idx}-${kIdx}`;
                                  const isMasked = Boolean(maskedKeys[keyId]);
                                  const isCopied = copiedKey === k;

                                  return (
                                    <div
                                      key={kIdx}
                                      className="flex items-center justify-between gap-2 bg-[#111523] border border-emerald-500/25 hover:border-emerald-500/45 rounded-xl px-3.5 py-2.5 transition-colors"
                                    >
                                      <code className="text-xs sm:text-[13px] font-mono font-bold text-emerald-300 tracking-wider select-all truncate">
                                        {isMasked ? maskGameKey(k) : k}
                                      </code>
                                      <div className="flex items-center gap-1.5 flex-shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => toggleMask(keyId)}
                                          className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-400 hover:text-white transition-colors cursor-pointer"
                                          title={isMasked ? t('reveal_key') : t('hide_key')}
                                        >
                                          {isMasked ? (
                                            <EyeIcon className="w-3.5 h-3.5" />
                                          ) : (
                                            <EyeOffIcon className="w-3.5 h-3.5" />
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => copyKey(k)}
                                          className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg transition-all inline-flex items-center gap-1 cursor-pointer ${
                                            isCopied
                                              ? 'bg-emerald-500 text-slate-950'
                                              : 'bg-emerald-500/12 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/25'
                                          }`}
                                        >
                                          {isCopied ? (
                                            <>
                                              <CheckIcon className="w-3 h-3" />
                                              {t('copied')}
                                            </>
                                          ) : (
                                            <>
                                              <CopyIcon className="w-3 h-3" />
                                              {t('copy_key')}
                                            </>
                                          )}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {isPending && (
                            <div className="pt-3 border-t border-white/[0.06] text-xs text-amber-300/90 flex items-center gap-2">
                              <ClockIcon className="w-4 h-4 text-amber-400 flex-shrink-0" />
                              <span>{t('awaiting_payment_keys')}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center items-center mt-10 gap-3">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="px-4 py-2.5 glass-card text-xs sm:text-sm font-bold rounded-xl text-slate-300 hover:text-white disabled:opacity-35 transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ChevronLeftIcon className="w-4 h-4" />
              Previous
            </button>
            <div className="text-xs sm:text-sm font-bold text-slate-400 glass-card px-4 py-2.5 rounded-xl tabular-nums">
              Page <span className="text-white">{currentPage}</span> of {totalPages}
            </div>
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="px-4 py-2.5 glass-card text-xs sm:text-sm font-bold rounded-xl text-slate-300 hover:text-white disabled:opacity-35 transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              Next
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>
        )}
      </main>

      <ConfirmModal
        open={Boolean(cancelTargetId)}
        title={`Cancel Order #${cancelTargetId}?`}
        description="This will cancel your reservation and return the reserved digital keys back to store inventory."
        confirmLabel={t('cancel_order')}
        cancelLabel="Keep Order"
        tone="danger"
        loading={processingOrderId === cancelTargetId}
        onConfirm={confirmCancelOrder}
        onCancel={() => setCancelTargetId(null)}
      />
    </div>
  );
}
