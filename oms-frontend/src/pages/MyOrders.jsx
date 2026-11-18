import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Navbar from './Navbar';
import { useTranslation } from 'react-i18next';
import useSandboxPayment from '../useSandboxPayment';

const itemsPerPage = 10;
const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080';

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const actionInFlight = useRef(false);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const paymentAvailability = useSandboxPayment();
  const sandboxEnabled = paymentAvailability === 'enabled';
  
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const fetchMyOrders = useCallback((token, page, signal) => {
    return axios.get(`${baseUrl}/orders?page=${page}&limit=${itemsPerPage}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    }).then(({ data }) => {
      if (signal?.aborted) return;
      setOrders(data.data || []);
      setTotalPages(data.meta?.total_pages || 1);
    }).catch(() => {
      if (!signal?.aborted) toast.error(t('orders_load_failed'));
    }).finally(() => {
      if (!signal?.aborted) setLoading(false);
    });
  }, [t]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      toast.error(t('sign_in_to_view_orders'));
      navigate('/');
      return;
    }
    const controller = new AbortController();
    fetchMyOrders(token, currentPage, controller.signal);
    return () => controller.abort();
  }, [currentPage, navigate, fetchMyOrders, t]);

  const handlePayNow = async (orderId) => {
    if (!sandboxEnabled || actionInFlight.current) return;
    actionInFlight.current = true;
    const token = localStorage.getItem('token');
    setProcessing(true);
    const toastId = toast.loading(t('confirming_sandbox_payment'));
    try {
      const { data } = await axios.post(`${baseUrl}/orders/${orderId}/pay`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (['fulfilled', 'already_paid'].includes(data.outcome)) {
        toast.success(t('sandbox_payment_confirmed'), { id: toastId });
      } else {
        toast.error(t('sandbox_payment_unconfirmed'), { id: toastId });
      }
    } catch (error) {
      const outcome = error.response?.data?.outcome;
      const message = outcome === 'expired' || outcome === 'cancelled'
        ? t(`sandbox_payment_${outcome}`)
        : t('sandbox_payment_unconfirmed');
      toast.error(message, { id: toastId });
    } finally {
      await fetchMyOrders(token, currentPage);
      actionInFlight.current = false;
      setProcessing(false);
    }
  };

  const handleCancelOrder = async (orderId) => {
    if (actionInFlight.current || !window.confirm(t('cancel_order_confirmation', { id: orderId }))) return;
    actionInFlight.current = true;
    const token = localStorage.getItem('token');
    setProcessing(true);
    const toastId = toast.loading(t('cancelling_order'));
    try {
      await axios.post(`${baseUrl}/orders/${orderId}/cancel`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(t('order_cancelled'), { id: toastId });
    } catch {
      toast.error(t('order_cancellation_failed'), { id: toastId });
    } finally {
      await fetchMyOrders(token, currentPage);
      actionInFlight.current = false;
      setProcessing(false);
    }
  };

  const copyKey = async (key) => {
    try {
      await navigator.clipboard.writeText(key);
      toast.success(t('copied'));
    } catch {
      toast.error(t('key_copy_failed'));
    }
  };

  const getStatusColor = (status) => {
    switch(status?.toLowerCase()) {
      case 'paid':
      case 'delivered':
      case 'shipped':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'pending': return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'expired':
      case 'cancelled': return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
      default: return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0c10] font-sans text-gray-200">
      <Navbar />

      <div className="max-w-[1000px] mx-auto px-6 py-12">
        <h2 className="text-3xl font-black text-white uppercase tracking-tight mb-8">{t('my_orders')}</h2>

        <div className="space-y-6">
          {loading ? (
            <div className="text-center py-20 text-gray-500 font-bold">Loading your orders...</div>
          ) : orders.length === 0 ? (
            <div className="text-center py-20 bg-[#161821] rounded-2xl border border-gray-800">
              <p className="text-gray-500 font-bold mb-4">You have no order history yet.</p>
              <button onClick={() => navigate('/products')} className="px-6 py-2 bg-rose-600 hover:bg-rose-500 rounded-full font-bold text-white transition-colors">Start Shopping</button>
            </div>
          ) : (
            orders.map(order => {
              const status = order.expired_at ? 'expired' : order.status?.toLowerCase();
              const isPending = status === 'pending';
              const isPaidOrDelivered = ['paid', 'shipped', 'delivered'].includes(status);
              const deadline = order.expires_at
                ? new Date(order.expires_at).toLocaleString(i18n.resolvedLanguage)
                : null;

              return (
                <div key={order.id} className="bg-[#161821] rounded-2xl border border-gray-800 overflow-hidden shadow-lg transition-all">
                  
                  <div className="bg-[#12141c] p-4 sm:px-6 sm:py-4 border-b border-gray-800 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-gray-500 font-bold uppercase tracking-wider">{t('order_label')}</span>
                        <h3 className="font-black text-white text-lg">#{order.id}</h3>
                        <span className={`inline-block px-3 py-0.5 rounded-full text-[10px] font-black border uppercase ${getStatusColor(status)}`}>
                          {t(`order_status_${status}`, { defaultValue: status })}
                        </span>
                      </div>
                      <span className="text-xs text-gray-500 font-bold block mt-1">
                        {new Date(order.created_at).toLocaleString(i18n.resolvedLanguage)} {order.delivery_email ? `• ${order.delivery_email}` : ''}
                      </span>
                      {isPending && deadline && (
                        <p className="text-xs text-amber-400 mt-2">{t('reservation_deadline', { time: deadline })}</p>
                      )}
                      {status === 'expired' && (
                        <p className="text-xs text-gray-400 mt-2">{t('sandbox_payment_expired')}</p>
                      )}
                    </div>
                    <div className="flex flex-col sm:items-end gap-2">
                      <div>
                        <span className="text-xs text-gray-500 font-bold uppercase tracking-wider mr-2">{t('total')}</span>
                        <span className="font-black text-cyan-400 text-xl">฿{(order.total_price || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                      </div>

                      {isPending && (
                        <div className="flex flex-wrap gap-2 mt-1">
                          <button
                            onClick={() => handlePayNow(order.id)}
                            disabled={!sandboxEnabled || processing}
                            className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black rounded-lg transition-colors disabled:opacity-50"
                          >
                            {t('pay_now')}
                          </button>
                          <button
                            onClick={() => handleCancelOrder(order.id)}
                            disabled={processing}
                            className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/20 text-xs font-bold rounded-lg transition-colors disabled:opacity-50"
                          >
                            {t('cancel_order')}
                          </button>
                        </div>
                      )}
                      {isPending && !sandboxEnabled && (
                        <p className="text-xs text-gray-400">{t(`sandbox_availability_${paymentAvailability}`)}</p>
                      )}
                    </div>
                  </div>

                  <div className="p-4 sm:p-6 space-y-4">
                    {(order.items || order.Items)?.map((item, idx) => {
                      const imgUrl = item.product?.image_url
                        ? (item.product.image_url.startsWith('/') ? `${baseUrl}${item.product.image_url}` : item.product.image_url)
                        : 'https://via.placeholder.com/60';
                      const keys = item.game_keys ? item.game_keys.split(',').filter(Boolean) : [];

                      return (
                        <div key={idx} className="bg-[#0b0c10] p-4 rounded-xl border border-gray-800/70 space-y-3">
                          <div className="flex gap-4 items-center">
                            <img src={imgUrl} alt="Game cover" className="w-12 h-16 object-cover rounded shadow-md border border-gray-800" />
                            <div className="flex-1">
                              <h4 className="text-white font-bold text-sm sm:text-base line-clamp-1">{item.product?.name || `Product #${item.product_id}`}</h4>
                              <p className="text-gray-500 text-xs mt-1">Platform: <span className="text-gray-300 font-bold">{item.product?.platform || 'Steam'}</span></p>
                            </div>
                            <div className="text-right">
                              <p className="text-gray-400 text-xs font-bold mb-1">Qty: {item.quantity}</p>
                              <p className="text-white font-bold">฿{(item.price_at_time_of_purchase * item.quantity).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                            </div>
                          </div>

                          {/* Game Keys Box */}
                          {isPaidOrDelivered && keys.length > 0 && (
                            <div className="pt-3 border-t border-gray-800/80">
                              <p className="text-[11px] font-black uppercase tracking-wider text-emerald-400 mb-2 flex items-center gap-1.5">
                                <span>🔑</span> {t('activation_keys')}
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {keys.map((k, kIdx) => (
                                  <div key={kIdx} className="flex items-center justify-between bg-[#161821] border border-emerald-500/30 rounded-lg px-3 py-2">
                                    <code className="text-xs sm:text-sm font-mono font-bold text-emerald-300 tracking-wider select-all">{k}</code>
                                    <button
                                      type="button"
                                      onClick={() => copyKey(k)}
                                      className="text-[11px] font-bold bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-black px-2.5 py-1 rounded transition-colors ml-2"
                                    >
                                      {t('copy_key')}
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                        </div>
                      );
                    })}
                  </div>

                </div>
              );
            })
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex justify-between items-center mt-10">
            <button onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1 || processing} className="px-5 py-2.5 bg-[#161821] border border-gray-800 text-sm font-bold rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 disabled:opacity-40 transition-all">
              Previous
            </button>
            <div className="text-sm font-black text-gray-400">
              Page <span className="text-white">{currentPage}</span> of {totalPages}
            </div>
            <button onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages || processing} className="px-5 py-2.5 bg-[#161821] border border-gray-800 text-sm font-bold rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 disabled:opacity-40 transition-all">
              Next
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
