import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import ConfirmModal from '../components/ConfirmModal';
import {
  TicketIcon,
  PlusIcon,
  EditIcon,
  TrashIcon,
  CopyIcon,
  CheckIcon,
  SparklesIcon,
} from '../components/Icons';
import { API_URL } from '../utils/media';

export default function AdminCoupons() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState(null);

  const [isEditing, setIsEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    id: null,
    code: '',
    discount: '',
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(`${API_URL}/admin/coupons`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (active) setCoupons(response.data || []);
      } catch {
        if (active) toast.error('ไม่สามารถดึงข้อมูลคูปองได้');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const stats = useMemo(() => {
    if (coupons.length === 0) return { count: 0, max: 0, avg: 0 };
    const max = Math.max(...coupons.map((c) => Number(c.discount) || 0));
    const avg =
      coupons.reduce((acc, c) => acc + (Number(c.discount) || 0), 0) / coupons.length;
    return { count: coupons.length, max, avg: Math.round(avg * 10) / 10 };
  }, [coupons]);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleGenerateCode = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const year = String(new Date().getFullYear()).slice(-2);
    let suffix = '';
    for (let i = 0; i < 4; i += 1) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    const generated = `DGK${year}-${suffix}`;
    setFormData((prev) => ({ ...prev, code: generated }));
  };

  const handleEditClick = (coupon) => {
    setIsEditing(true);
    setFormData({
      id: coupon.id,
      code: coupon.code,
      discount: coupon.discount,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setFormData({ id: null, code: '', discount: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    const token = localStorage.getItem('token');
    const payload = {
      code: formData.code.toUpperCase().trim(),
      discount: parseFloat(formData.discount),
    };

    const loadingToast = toast.loading(isEditing ? 'กำลังอัปเดตคูปอง...' : 'กำลังสร้างคูปอง...');

    try {
      if (isEditing) {
        await axios.put(`${API_URL}/admin/coupons/${formData.id}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast.success('อัปเดตคูปองสำเร็จ', { id: loadingToast });
      } else {
        await axios.post(`${API_URL}/admin/coupons`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast.success('สร้างคูปองสำเร็จ', { id: loadingToast });
      }

      setReloadTick((n) => n + 1);
      handleCancelEdit();
    } catch (error) {
      toast.error('เกิดข้อผิดพลาด: ' + (error.response?.data?.error || error.message), {
        id: loadingToast,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const token = localStorage.getItem('token');
    const loadingToast = toast.loading('กำลังลบคูปอง...');

    try {
      await axios.delete(`${API_URL}/admin/coupons/${deleteTarget.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success('ลบคูปองสำเร็จ', { id: loadingToast });
      setDeleteTarget(null);
      setReloadTick((n) => n + 1);
    } catch (error) {
      toast.error('ไม่สำเร็จ: ' + (error.response?.data?.error || error.message), {
        id: loadingToast,
      });
    } finally {
      setDeleting(false);
    }
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success(`Copied ${code}`);
    setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 1600);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row justify-between sm:items-end gap-4 pb-5 border-b border-white/[0.07]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-rose-400 mb-1">
            Promotions
          </p>
          <h2 className="text-3xl font-display font-bold text-white tracking-tight">
            Coupon Management
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="glass-card px-4 py-2 rounded-xl text-xs">
            <span className="text-slate-500 font-bold uppercase mr-2">Active</span>
            <span className="text-white font-display font-bold text-sm tabular-nums">
              {stats.count}
            </span>
          </div>
          <div className="glass-card px-4 py-2 rounded-xl text-xs">
            <span className="text-slate-500 font-bold uppercase mr-2">Max Off</span>
            <span className="text-rose-400 font-display font-bold text-sm tabular-nums">
              {stats.max}%
            </span>
          </div>
          <div className="glass-card px-4 py-2 rounded-xl text-xs hidden sm:block">
            <span className="text-slate-500 font-bold uppercase mr-2">Avg</span>
            <span className="text-emerald-400 font-display font-bold text-sm tabular-nums">
              {stats.avg}%
            </span>
          </div>
        </div>
      </header>

      {/* Form + Live Ticket Preview */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <h3 className="text-lg font-display font-bold text-white mb-5 flex items-center gap-2.5">
              <span
                className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                  isEditing
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                }`}
              >
                {isEditing ? <EditIcon className="w-4 h-4" /> : <PlusIcon className="w-4 h-4" />}
              </span>
              {isEditing ? `Edit Coupon #${formData.id}` : 'Create Promo Coupon'}
            </h3>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-5">
              <div className="sm:col-span-8">
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  Coupon Code
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    name="code"
                    value={formData.code}
                    onChange={handleChange}
                    required
                    placeholder="e.g. DGK26-X7K9"
                    className="flex-1 min-w-0 px-4 py-3 bg-[#090b12] border border-white/[0.09] focus:border-rose-500/70 rounded-xl text-sm font-mono uppercase tracking-wider text-white placeholder-slate-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateCode}
                    title="Generate promo code"
                    className="px-3.5 py-3 bg-rose-500/12 hover:bg-rose-500/22 text-rose-300 hover:text-white border border-rose-500/25 hover:border-rose-500/45 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-[0.98]"
                  >
                    <SparklesIcon className="w-3.5 h-3.5" />
                    Generate
                  </button>
                </div>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  Discount (%)
                </label>
                <input
                  type="number"
                  name="discount"
                  value={formData.discount}
                  onChange={handleChange}
                  required
                  min="0"
                  max="100"
                  step="0.1"
                  placeholder="15"
                  className="w-full px-4 py-3 bg-[#090b12] border border-white/[0.09] focus:border-rose-500/70 rounded-xl text-sm text-white tabular-nums placeholder-slate-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-12 flex gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className={`flex-1 py-3.5 rounded-xl font-extrabold text-sm transition-all shadow-lg active:scale-[0.99] cursor-pointer disabled:opacity-50 ${
                    isEditing
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950'
                  }`}
                >
                  {submitting ? 'Saving...' : isEditing ? 'Update Coupon' : 'Create Coupon'}
                </button>
                {isEditing && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="px-6 py-3.5 rounded-xl font-bold text-sm text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Live Perforated Digital Coupon Preview */}
          <div className="lg:col-span-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500 mb-3">
              Live Ticket Preview
            </p>
            <div className="relative rounded-2xl bg-gradient-to-br from-rose-600/20 via-[#131727] to-[#0a0d16] border border-rose-500/30 p-5 overflow-hidden">
              <div className="absolute -right-8 -top-8 w-32 h-32 bg-rose-500/20 blur-2xl rounded-full pointer-events-none" />
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-rose-300">
                  <SparklesIcon className="w-3.5 h-3.5" />
                  DGKeys Promo Voucher
                </span>
                <TicketIcon className="w-5 h-5 text-rose-400" />
              </div>

              <div className="flex items-end justify-between gap-4 pt-3 border-t border-dashed border-white/[0.14]">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
                    Promo Code
                  </span>
                  <code className="font-mono text-xl font-bold tracking-[0.15em] text-white">
                    {(formData.code || 'GAME20').toUpperCase()}
                  </code>
                </div>
                <div className="text-right">
                  <span className="text-3xl font-display font-bold text-rose-400 tabular-nums leading-none">
                    {formData.discount || 0}%
                  </span>
                  <span className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mt-1">
                    OFF TOTAL
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Coupons Table */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/[0.025] text-slate-500 text-[11px] uppercase tracking-[0.15em] border-b border-white/[0.07]">
                <th className="py-4 px-5 font-bold w-16 text-center">ID</th>
                <th className="py-4 px-5 font-bold">Coupon Code</th>
                <th className="py-4 px-5 font-bold text-center">Discount</th>
                <th className="py-4 px-5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm divide-y divide-white/[0.05]">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="py-4 px-5 text-center">
                      <div className="h-4 w-8 mx-auto rounded-md skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-7 w-36 rounded-lg skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5 text-center">
                      <div className="h-6 w-20 mx-auto rounded-full skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex justify-end gap-2">
                        <div className="h-7 w-14 rounded-lg skeleton-shimmer" />
                        <div className="h-7 w-16 rounded-lg skeleton-shimmer" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan="4" className="p-10 text-center text-slate-500 font-semibold">
                    No coupons created yet.
                  </td>
                </tr>
              ) : (
                coupons.map((coupon) => (
                  <tr key={coupon.id} className="hover:bg-white/[0.025] transition-colors">
                    <td className="py-4 px-5 text-center text-slate-500 font-mono text-xs font-bold">
                      #{coupon.id}
                    </td>
                    <td className="py-4 px-5">
                      <button
                        type="button"
                        onClick={() => copyCode(coupon.code)}
                        className="inline-flex items-center gap-2 font-mono font-bold text-white tracking-widest bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
                        title="Click to copy"
                      >
                        <TicketIcon className="w-3.5 h-3.5 text-rose-400" />
                        {coupon.code}
                        {copiedCode === coupon.code ? (
                          <CheckIcon className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <CopyIcon className="w-3.5 h-3.5 text-slate-500" />
                        )}
                      </button>
                    </td>
                    <td className="py-4 px-5 text-center">
                      <span className="inline-flex items-center px-3 py-1 rounded-full bg-rose-500/12 border border-rose-500/25 font-display font-bold text-rose-300 text-xs tabular-nums">
                        -{coupon.discount}% OFF
                      </span>
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditClick(coupon)}
                          className="px-3 py-1.5 bg-white/[0.05] hover:bg-amber-500/20 text-slate-300 hover:text-amber-300 border border-white/[0.08] hover:border-amber-500/30 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <EditIcon className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(coupon)}
                          className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/25 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete Coupon "${deleteTarget?.code}"?`}
        description="Customers will no longer be able to apply this discount code at checkout."
        confirmLabel="Delete Coupon"
        tone="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
