import { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import ConfirmModal from '../components/ConfirmModal';
import {
  SearchIcon,
  RefreshIcon,
  CurrencyIcon,
  BagIcon,
  ClockIcon,
  EyeIcon,
  KeyIcon,
  CopyIcon,
  CheckIcon,
  XIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  TicketIcon,
  DownloadIcon,
} from '../components/Icons';
import { API_URL, formatCurrency } from '../utils/media';

const STATUS_FILTERS = ['all', 'pending', 'paid', 'shipped', 'delivered', 'cancelled'];

function escapeCsvCell(value) {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [expireModalOpen, setExpireModalOpen] = useState(false);
  const [expiring, setExpiring] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);
  const itemsPerPage = 10;

  useEffect(() => {
    let active = true;
    const load = async () => {
      const token = localStorage.getItem('token');
      try {
        let url = `${API_URL}/orders?page=${currentPage}&limit=${itemsPerPage}`;
        if (statusFilter && statusFilter !== 'all') {
          url += `&status=${encodeURIComponent(statusFilter)}`;
        }
        if (searchTerm && searchTerm.trim() !== '') {
          url += `&search=${encodeURIComponent(searchTerm.trim())}`;
        }

        const response = await axios.get(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!active) return;
        setOrders(response.data.data || []);
        setTotalPages(response.data.meta?.total_pages || 1);
        setTotalItems(response.data.meta?.total || 0);
        setTotalRevenue(response.data.meta?.total_revenue ?? 0);
        setPendingCount(response.data.meta?.pending_count ?? 0);
      } catch {
        if (active) toast.error('ไม่สามารถดึงข้อมูลคำสั่งซื้อได้');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [currentPage, statusFilter, searchTerm, reloadTick]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  const handleStatusChange = async (id, newStatus) => {
    const toastId = toast.loading('กำลังอัปเดตสถานะ...');
    try {
      const res = await axios.patch(
        `${API_URL}/admin/orders/${id}/status`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
      );
      toast.success('อัปเดตสถานะสำเร็จ', { id: toastId });
      if (selectedOrder && selectedOrder.id === id && res.data?.order) {
        setSelectedOrder(res.data.order);
      }
      setReloadTick((n) => n + 1);
    } catch (error) {
      toast.error('อัปเดตไม่สำเร็จ: ' + (error.response?.data?.error || error.message), {
        id: toastId,
      });
    }
  };

  const handleExpireAbandonedOrders = async () => {
    setExpiring(true);
    const toastId = toast.loading('กำลังตรวจสอบออเดอร์ที่หมดเวลาและคืนสต็อก...');
    try {
      const res = await axios.post(
        `${API_URL}/admin/orders/expire-pending`,
        { max_age_minutes: 30 },
        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
      );
      toast.success(`สำเร็จ! ยกเลิกและคืนสต็อก ${res.data.released_count || 0} รายการ`, {
        id: toastId,
      });
      setExpireModalOpen(false);
      setReloadTick((n) => n + 1);
    } catch (error) {
      toast.error('ดำเนินการไม่สำเร็จ: ' + (error.response?.data?.error || error.message), {
        id: toastId,
      });
    } finally {
      setExpiring(false);
    }
  };

  const copyKey = (k) => {
    navigator.clipboard.writeText(k);
    setCopiedKey(k);
    toast.success(`Copied ${k}`);
    setTimeout(() => setCopiedKey((c) => (c === k ? null : c)), 1600);
  };

  const handleExportCsv = () => {
    if (!orders.length) {
      toast.error('No orders available to export');
      return;
    }

    const headers = [
      'Order ID',
      'User ID',
      'Delivery Email',
      'Status',
      'Total Price (THB)',
      'Coupon Used',
      'Items Count',
      'Created At',
    ];

    const rows = orders.map((order) => {
      const itemsList = order.items || order.Items || [];
      return [
        order.id,
        order.user_id,
        order.delivery_email || '',
        order.status || '',
        order.total_price ?? 0,
        order.coupon_used || '',
        itemsList.length,
        order.created_at ? new Date(order.created_at).toISOString() : '',
      ];
    });

    const csvLines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dgkeys-orders.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${orders.length} orders to dgkeys-orders.csv`);
  };

  const getStatusSelectClass = (status) => {
    if (status === 'paid' || status === 'delivered') {
      return 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25';
    }
    if (status === 'pending') {
      return 'bg-amber-500/12 text-amber-300 border-amber-500/25';
    }
    if (status === 'cancelled') {
      return 'bg-rose-500/12 text-rose-400 border-rose-500/25';
    }
    return 'bg-sky-500/12 text-sky-300 border-sky-500/25';
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row justify-between sm:items-end gap-4 pb-5 border-b border-white/[0.07]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-rose-400 mb-1">
            Sales &amp; Fulfillment
          </p>
          <h2 className="text-3xl font-display font-bold text-white tracking-tight">
            Order Management
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || orders.length === 0}
            className="px-4 py-2.5 bg-white/[0.05] hover:bg-white/[0.11] text-slate-200 hover:text-white border border-white/[0.09] hover:border-white/[0.18] rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all inline-flex items-center gap-2 w-max cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
          >
            <DownloadIcon className="w-4 h-4 text-emerald-400" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => setExpireModalOpen(true)}
            className="px-4 py-2.5 bg-amber-500/12 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/30 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all inline-flex items-center gap-2 w-max cursor-pointer"
          >
            <RefreshIcon className="w-4 h-4" />
            Expire Abandoned (&gt;30m)
          </button>
        </div>
      </header>

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-card rounded-2xl p-6 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Total Confirmed Revenue
            </p>
            <h3 className="text-2xl sm:text-3xl font-display font-bold text-emerald-400 tabular-nums">
              {formatCurrency(totalRevenue)}
            </h3>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <CurrencyIcon className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-6 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Matching Orders
            </p>
            <h3 className="text-2xl sm:text-3xl font-display font-bold text-white tabular-nums">
              {totalItems}
            </h3>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-sky-500/12 border border-sky-500/20 flex items-center justify-center text-sky-400">
            <BagIcon className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-6 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Pending Orders
            </p>
            <h3 className="text-2xl sm:text-3xl font-display font-bold text-amber-400 tabular-nums">
              {pendingCount}
            </h3>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-500/12 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <ClockIcon className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3.5">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setCurrentPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
                statusFilter === st
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-white/[0.04] text-slate-400 hover:text-white border border-white/[0.06]'
              }`}
            >
              {st === 'all' ? 'All Status' : st}
            </button>
          ))}
        </div>

        <div className="relative flex-1 lg:max-w-sm">
          <SearchIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            placeholder="Search Order ID, User ID, or Email..."
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full bg-[#0e111b] border border-white/[0.09] focus:border-rose-500/70 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/[0.025] text-slate-500 text-[11px] uppercase tracking-[0.15em] border-b border-white/[0.07]">
                <th className="py-4 px-5 font-bold">Order ID</th>
                <th className="py-4 px-5 font-bold">Customer / Delivery</th>
                <th className="py-4 px-5 font-bold text-right">Total</th>
                <th className="py-4 px-5 font-bold text-center">Status</th>
                <th className="py-4 px-5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm divide-y divide-white/[0.05]">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="py-4 px-5">
                      <div className="h-6 w-14 rounded-lg skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="space-y-2 max-w-[220px]">
                        <div className="h-4 w-24 rounded-md skeleton-shimmer" />
                        <div className="h-3.5 w-44 rounded-md skeleton-shimmer" />
                      </div>
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="h-5 w-20 ml-auto rounded-md skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5 text-center">
                      <div className="h-7 w-28 mx-auto rounded-lg skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="h-7 w-28 ml-auto rounded-lg skeleton-shimmer" />
                    </td>
                  </tr>
                ))
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-10 text-center text-slate-500 font-semibold">
                    No orders found.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-white/[0.025] transition-colors">
                    <td className="py-4 px-5">
                      <span className="font-mono font-bold text-white bg-white/[0.05] border border-white/[0.08] px-2.5 py-1 rounded-lg text-xs">
                        #{order.id}
                      </span>
                    </td>
                    <td className="py-4 px-5">
                      <div className="font-bold text-white">User #{order.user_id}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {order.delivery_email || '—'}
                      </div>
                    </td>
                    <td className="py-4 px-5 text-right font-display font-bold text-white tabular-nums">
                      {formatCurrency(order.total_price)}
                    </td>
                    <td className="py-4 px-5 text-center">
                      <select
                        value={order.status}
                        onChange={(e) => handleStatusChange(order.id, e.target.value)}
                        className={`border rounded-lg px-2.5 py-1.5 text-xs font-bold uppercase cursor-pointer focus:outline-none ${getStatusSelectClass(
                          order.status
                        )}`}
                      >
                        <option value="pending" className="bg-[#0a0d16] text-slate-200">
                          Pending
                        </option>
                        <option value="paid" className="bg-[#0a0d16] text-slate-200">
                          Paid (Auto-Key)
                        </option>
                        <option value="shipped" className="bg-[#0a0d16] text-slate-200">
                          Shipped
                        </option>
                        <option value="delivered" className="bg-[#0a0d16] text-slate-200">
                          Delivered
                        </option>
                        <option value="cancelled" className="bg-[#0a0d16] text-slate-200">
                          Cancelled (Restore Stock)
                        </option>
                      </select>
                    </td>
                    <td className="py-4 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrder(order);
                          setIsModalOpen(true);
                        }}
                        className="px-3.5 py-1.5 bg-white/[0.05] hover:bg-white/[0.12] text-slate-200 hover:text-white border border-white/[0.08] rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <EyeIcon className="w-3.5 h-3.5 text-emerald-400" />
                        Inspect &amp; Keys
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 glass-card p-4 rounded-2xl">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider tabular-nums">
            Total {totalItems} Orders
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="px-3.5 py-1.5 bg-white/[0.04] border border-white/[0.08] text-xs font-bold rounded-lg text-slate-300 hover:text-white disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeftIcon className="w-3.5 h-3.5" />
              Prev
            </button>
            <div className="px-3 text-xs font-bold text-slate-300 tabular-nums">
              Page <span className="text-white">{currentPage}</span> of {totalPages}
            </div>
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="px-3.5 py-1.5 bg-white/[0.04] border border-white/[0.08] text-xs font-bold rounded-lg text-slate-300 hover:text-white disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
            >
              Next
              <ChevronRightIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Order & Key Inspector Modal */}
      {isModalOpen && selectedOrder && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fadeIn"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="glass-panel rounded-3xl w-full max-w-2xl flex flex-col max-h-[85vh] animate-scaleIn overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-white/[0.07] flex justify-between items-start gap-4 bg-white/[0.02]">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-xl font-display font-bold text-white">
                    Order #{selectedOrder.id}
                  </h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${getStatusSelectClass(
                      selectedOrder.status
                    )}`}
                  >
                    {selectedOrder.status}
                  </span>
                </div>
                <p className="text-slate-400 text-xs mt-1.5">
                  User #{selectedOrder.user_id} • {selectedOrder.delivery_email || 'No delivery email'}
                </p>
              </div>
              <div className="flex items-start gap-4">
                <div className="text-right">
                  <p className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                    Total Amount
                  </p>
                  <p className="text-emerald-400 font-display font-bold text-2xl tabular-nums">
                    {formatCurrency(selectedOrder.total_price)}
                  </p>
                  {selectedOrder.coupon_used && (
                    <span className="inline-flex items-center gap-1 text-rose-300 text-[10px] font-mono font-bold mt-1">
                      <TicketIcon className="w-3 h-3" />
                      {selectedOrder.coupon_used}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3.5 custom-scrollbar">
              {(selectedOrder.items || selectedOrder.Items)?.length > 0 ? (
                (selectedOrder.items || selectedOrder.Items).map((item, index) => {
                  const keys = item.game_keys ? item.game_keys.split(',').filter(Boolean) : [];
                  return (
                    <div
                      key={index}
                      className="bg-[#090b12] p-4 rounded-2xl border border-white/[0.07] space-y-3"
                    >
                      <div className="flex justify-between items-center gap-4">
                        <div>
                          <h4 className="text-white font-bold text-base">
                            {item.product?.name || `Product ID: ${item.product_id}`}
                          </h4>
                          <p className="text-slate-500 text-xs mt-0.5 tabular-nums">
                            {formatCurrency(item.price_at_time_of_purchase)} × {item.quantity || 1}
                          </p>
                        </div>
                        <p className="text-white font-display font-bold text-lg tabular-nums">
                          {formatCurrency(
                            (item.price_at_time_of_purchase || 0) * (item.quantity || 1)
                          )}
                        </p>
                      </div>

                      {keys.length > 0 && (
                        <div className="pt-3 border-t border-white/[0.06]">
                          <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider inline-flex items-center gap-1.5 mb-2">
                            <KeyIcon className="w-3.5 h-3.5" />
                            Delivered Keys ({keys.length})
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {keys.map((k, kIdx) => (
                              <button
                                key={kIdx}
                                type="button"
                                onClick={() => copyKey(k)}
                                className="inline-flex items-center gap-2 text-xs font-mono bg-[#111523] hover:bg-emerald-500/15 text-emerald-300 px-3 py-1.5 rounded-lg border border-emerald-500/25 transition-colors cursor-pointer"
                              >
                                {k}
                                {copiedKey === k ? (
                                  <CheckIcon className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <CopyIcon className="w-3.5 h-3.5 text-slate-400" />
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-10 bg-[#090b12] rounded-2xl border border-white/[0.07] border-dashed">
                  <p className="text-slate-500 font-semibold text-sm">
                    ไม่พบรายการสินค้าในออเดอร์นี้
                  </p>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-white/[0.07] bg-white/[0.02] flex justify-end">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-6 py-2.5 bg-white/[0.07] hover:bg-white/[0.14] text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={expireModalOpen}
        title="Expire Abandoned Orders (>30m)?"
        description="This will automatically cancel all pending orders older than 30 minutes and restore their reserved keys back to inventory."
        confirmLabel="Expire & Restore Stock"
        tone="warning"
        loading={expiring}
        onConfirm={handleExpireAbandonedOrders}
        onCancel={() => setExpireModalOpen(false)}
      />
    </div>
  );
}
