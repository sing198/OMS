import { useState, useEffect, useMemo, useRef } from 'react';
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
  SearchIcon,
  XIcon,
  AlertTriangleIcon,
  ShieldCheckIcon,
} from '../components/Icons';
import { API_URL, resolveImageUrl, handleImageError, formatCurrency } from '../utils/media';

const RESERVATION_WINDOW_MS = 30 * 60 * 1000;

function maskGameKey(key) {
  const parts = key.split('-');
  if (parts.length >= 3) {
    return `${parts[0]}-••••-••••-${parts[parts.length - 1]}`;
  }
  return '••••-••••-••••';
}

function getReservationCountdown(createdAt, nowMs) {
  if (!createdAt) return null;
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return null;

  const remainingMs = createdMs + RESERVATION_WINDOW_MS - nowMs;
  if (remainingMs <= 0) {
    return { expired: true, urgent: true, timeStr: '0m 00s' };
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return {
    expired: false,
    urgent: totalSeconds <= 300,
    timeStr: `${minutes}m ${String(seconds).padStart(2, '0')}s`,
  };
}

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingOrderId, setProcessingOrderId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [copiedKey, setCopiedKey] = useState(null);
  const [copyHud, setCopyHud] = useState(null);
  const [revealedKeys, setRevealedKeys] = useState({});
  const [cancelTargetId, setCancelTargetId] = useState(null);
  const hudTimerRef = useRef(null);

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

  useEffect(() => {
    return () => {
      if (hudTimerRef.current) clearTimeout(hudTimerRef.current);
    };
  }, []);

  const flashCopyHud = (label) => {
    setCopyHud(label);
    if (hudTimerRef.current) clearTimeout(hudTimerRef.current);
    hudTimerRef.current = setTimeout(() => {
      setCopyHud(null);
    }, 1000);
  };

  const copyKey = (key) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    flashCopyHud(t('copied'));
    setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1200);
  };

  const copyAllKeys = (keys) => {
    navigator.clipboard.writeText(keys.join('\n'));
    flashCopyHud(t('toast_copied_all', { count: keys.length }));
  };

  const toggleMask = (keyId) => {
    setRevealedKeys((prev) => ({ ...prev, [keyId]: !prev[keyId] }));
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

  const hasPendingOrders = useMemo(
    () => orders.some((o) => o.status?.toLowerCase() === 'pending'),
    [orders]
  );

  useEffect(() => {
    if (!hasPendingOrders) return;
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [hasPendingOrders]);

  const vaultStats = useMemo(() => {
    let totalSpent = 0;
    let unlockedKeys = 0;
    let pendingCount = 0;
    let completedCount = 0;

    orders.forEach((order) => {
      const status = order.status?.toLowerCase();
      if (status !== 'cancelled') {
        totalSpent += Number(order.total_price) || 0;
      }
      if (status === 'pending') {
        pendingCount += 1;
      }
      if (['paid', 'shipped', 'delivered'].includes(status)) {
        completedCount += 1;
        const items = order.items || order.Items || [];
        items.forEach((item) => {
          if (item.game_keys) {
            unlockedKeys += item.game_keys.split(',').filter(Boolean).length;
          }
        });
      }
    });

    return {
      totalSpent,
      unlockedKeys,
      pendingCount,
      completedCount,
      allCount: orders.length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const normalizedId = query.replace(/^#/, '');

    return orders.filter((order) => {
      const status = order.status?.toLowerCase();
      if (statusFilter === 'completed') {
        if (!['paid', 'shipped', 'delivered'].includes(status)) return false;
      } else if (statusFilter !== 'all' && status !== statusFilter) {
        return false;
      }

      if (!query) return true;

      const idText = String(order.id).toLowerCase();
      if (idText.includes(normalizedId) || `order #${idText}`.includes(query)) {
        return true;
      }

      const items = order.items || order.Items || [];
      return items.some((item) =>
        (item.product?.name || `Product #${item.product_id}`).toLowerCase().includes(query)
      );
    });
  }, [orders, statusFilter, searchQuery]);

  const isFilteredEmpty = orders.length > 0 && filteredOrders.length === 0;

  return (
    <div className="min-h-screen bg-[#07080d] text-slate-200 flex flex-col">
      <Navbar />

      <main className="max-w-[1040px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 flex-1 animate-fadeInUp">
        {/* Header */}
        <div className="mb-6 pb-5 border-b border-white/[0.07]">
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight">
            {t('my_orders')}
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Access your unlocked digital game keys or complete pending reservations.
          </p>
        </div>

        {/* Order Vault KPI Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-7">
          {loading ? (
            [1, 2, 3].map((n) => (
              <div key={n} className="glass-card rounded-2xl h-[78px] skeleton-shimmer" />
            ))
          ) : (
            <>
              <div className="glass-card card-shine rounded-2xl px-4 py-3.5 flex items-center gap-3.5 border border-white/[0.08] hover:border-white/[0.15] transition-all">
                <div className="w-10 h-10 rounded-xl bg-rose-500/12 border border-rose-500/25 flex items-center justify-center text-rose-400 flex-shrink-0">
                  <BagIcon className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 block">
                    {t('total_spent')}
                  </span>
                  <span className="text-xl sm:text-2xl font-display font-bold text-white tabular-nums leading-tight block truncate">
                    {formatCurrency(vaultStats.totalSpent)}
                  </span>
                </div>
              </div>

              <div className="glass-card card-shine rounded-2xl px-4 py-3.5 flex items-center gap-3.5 border border-emerald-500/20 hover:border-emerald-500/35 shadow-[inset_0_1px_0_0_rgba(52,211,153,0.12)] transition-all">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 flex-shrink-0">
                  <KeyIcon className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300/80 block">
                    {t('unlocked_keys_stat')}
                  </span>
                  <span className="text-xl sm:text-2xl font-display font-bold text-white tabular-nums leading-tight block">
                    {vaultStats.unlockedKeys}
                  </span>
                </div>
              </div>

              <div className="glass-card card-shine rounded-2xl px-4 py-3.5 flex items-center gap-3.5 border border-white/[0.08] hover:border-amber-500/30 transition-all">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                    vaultStats.pendingCount > 0
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                      : 'bg-white/[0.04] border-white/[0.08] text-slate-400'
                  }`}
                >
                  <ClockIcon className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 flex items-center gap-1.5">
                    {t('pending_orders_stat')}
                    {vaultStats.pendingCount > 0 && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    )}
                  </span>
                  <span className="text-xl sm:text-2xl font-display font-bold text-white tabular-nums leading-tight block">
                    {vaultStats.pendingCount}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Status Filter Pills + Instant Order Search */}
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3.5 mb-7">
          <div className="flex flex-wrap gap-1.5 bg-white/[0.03] p-1 rounded-xl border border-white/[0.07]">
            {[
              { id: 'all', label: t('all_status'), count: vaultStats.allCount },
              { id: 'completed', label: t('status_paid'), count: vaultStats.completedCount },
              { id: 'pending', label: t('status_pending'), count: vaultStats.pendingCount },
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

          <div className="relative w-full md:w-72 lg:w-80 group">
            <SearchIcon className="w-4 h-4 text-slate-500 group-focus-within:text-rose-400 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('search_orders_placeholder')}
              className="w-full pl-10 pr-9 py-2.5 bg-[#0b0e17] border border-white/[0.08] hover:border-white/[0.15] rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-rose-500/65 focus:ring-4 focus:ring-rose-500/10 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-500 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                aria-label="Clear search"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            )}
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
                {isFilteredEmpty ? <SearchIcon className="w-7 h-7" /> : <BagIcon className="w-8 h-8" />}
              </div>
              <h2 className="text-xl font-display font-bold text-white mb-2">
                {isFilteredEmpty ? t('no_games_title') : t('no_orders_title')}
              </h2>
              <p className="text-slate-400 text-sm mb-7 max-w-sm">
                {isFilteredEmpty
                  ? 'No orders match your current search or status filter on this page.'
                  : t('no_orders_desc')}
              </p>
              {isFilteredEmpty ? (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setSearchQuery('');
                  }}
                  className="px-6 py-3 bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.12] rounded-xl font-bold text-sm text-white transition-all cursor-pointer"
                >
                  {t('reset_filters')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/products')}
                  className="px-6 py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 rounded-xl font-bold text-sm text-white transition-all shadow-lg shadow-rose-600/25 inline-flex items-center gap-2 cursor-pointer"
                >
                  {t('start_shopping')}
                  <ArrowRightIcon className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            filteredOrders.map((order) => {
              const isPending = order.status?.toLowerCase() === 'pending';
              const isPaidOrDelivered = ['paid', 'shipped', 'delivered'].includes(
                order.status?.toLowerCase()
              );
              const statusMeta = getStatusMeta(order.status);
              const countdown = isPending
                ? getReservationCountdown(order.created_at, now)
                : null;

              return (
                <article
                  key={order.id}
                  className={`glass-panel rounded-3xl overflow-hidden transition-all ${
                    isPaidOrDelivered
                      ? 'hover:border-emerald-500/20'
                      : isPending
                      ? 'border-amber-500/20'
                      : ''
                  }`}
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
                        {countdown && (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border tabular-nums ${
                              countdown.expired
                                ? 'bg-rose-500/12 border-rose-500/30 text-rose-300'
                                : countdown.urgent
                                ? 'bg-rose-500/15 border-rose-500/35 text-rose-200'
                                : 'bg-amber-500/12 border-amber-500/30 text-amber-200'
                            }`}
                          >
                            {countdown.expired ? (
                              <>
                                <AlertTriangleIcon className="w-3 h-3 flex-shrink-0" />
                                {t('reservation_expired')}
                              </>
                            ) : (
                              <>
                                <ClockIcon className="w-3 h-3 flex-shrink-0 animate-pulse" />
                                {t('reservation_expires_in', { time: countdown.timeStr })}
                              </>
                            )}
                          </span>
                        )}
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

                          {/* Elevated Digital Key Vault */}
                          {isPaidOrDelivered && keys.length > 0 && (
                            <div className="relative rounded-2xl bg-gradient-to-b from-emerald-500/[0.07] via-[#0a101b]/95 to-[#070a12] border border-emerald-500/25 p-4 shadow-[inset_0_1px_0_0_rgba(52,211,153,0.2),0_14px_34px_-18px_rgba(16,185,129,0.35)] overflow-hidden">
                              <div className="absolute -top-12 -right-12 w-36 h-36 bg-emerald-400/12 blur-3xl rounded-full pointer-events-none" />
                              <div className="relative flex flex-wrap items-center justify-between gap-2 mb-3.5 pb-2.5 border-b border-emerald-500/15">
                                <div className="flex items-center gap-2">
                                  <span className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                                    <KeyIcon className="w-3.5 h-3.5" />
                                  </span>
                                  <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-emerald-300">
                                    {t('activation_keys')}
                                  </span>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200 border border-emerald-500/25 tabular-nums">
                                    {keys.length}
                                  </span>
                                  <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400/80 ml-1">
                                    <ShieldCheckIcon className="w-3 h-3" />
                                    Vault Unlocked
                                  </span>
                                </div>
                                {keys.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => copyAllKeys(keys)}
                                    className="text-[11px] font-bold text-emerald-200 hover:text-slate-950 bg-emerald-500/15 hover:bg-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-lg transition-all inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <CopyIcon className="w-3 h-3" />
                                    {t('copy_all')}
                                  </button>
                                )}
                              </div>

                              <div className="relative grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                {keys.map((k, kIdx) => {
                                  const keyId = `${order.id}-${idx}-${kIdx}`;
                                  const isMasked = !revealedKeys[keyId];
                                  const isCopied = copiedKey === k;

                                  return (
                                    <div
                                      key={kIdx}
                                      className="flex items-center justify-between gap-2.5 bg-[#060911]/95 border border-emerald-500/25 hover:border-emerald-400/50 hover:shadow-[0_0_22px_-8px_rgba(16,185,129,0.45)] rounded-xl px-3.5 py-2.5 transition-all"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        {keys.length > 1 && (
                                          <span className="text-[10px] font-mono font-bold text-emerald-400/70 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded flex-shrink-0 tabular-nums">
                                            #{kIdx + 1}
                                          </span>
                                        )}
                                        <code
                                          className={`text-xs sm:text-[13px] font-mono font-bold text-emerald-300 tracking-[0.08em] truncate ${
                                            isMasked ? 'select-none' : 'select-all'
                                          }`}
                                        >
                                          {isMasked ? maskGameKey(k) : k}
                                        </code>
                                      </div>
                                      <div className="flex items-center gap-1.5 flex-shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => toggleMask(keyId)}
                                          className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-400 hover:text-white transition-colors cursor-pointer"
                                          title={isMasked ? t('reveal_key') : t('hide_key')}
                                          aria-label={isMasked ? t('reveal_key') : t('hide_key')}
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
                                              ? 'bg-emerald-400 text-slate-950 shadow-[0_0_16px_-2px_rgba(52,211,153,0.65)]'
                                              : 'bg-emerald-500/12 hover:bg-emerald-400 text-emerald-300 hover:text-slate-950 border border-emerald-500/25'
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

      {/* Center-screen 1s HUD feedback for key copy (no key leakage) */}
      {copyHud && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[110] pointer-events-none flex items-center justify-center px-4"
        >
          <div className="glass-panel rounded-2xl px-5 py-3.5 border border-emerald-500/35 shadow-[0_24px_60px_-15px_rgba(16,185,129,0.45)] flex items-center gap-3 animate-scaleIn">
            <span className="w-7 h-7 rounded-xl bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center text-emerald-300 flex-shrink-0">
              <CheckIcon className="w-4 h-4" />
            </span>
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-bold text-white">{copyHud}</span>
              <span className="text-[11px] font-mono font-bold tracking-wider px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300">
                key-testing
              </span>
            </div>
          </div>
        </div>
      )}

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
