import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import PlatformBadge from '../components/PlatformBadge';
import ConfirmModal from '../components/ConfirmModal';
import {
  PlusIcon,
  EditIcon,
  UploadIcon,
  SearchIcon,
  BoxIcon,
  CheckIcon,
  AlertTriangleIcon,
  TagIcon,
  XIcon,
  ArrowUpDownIcon,
} from '../components/Icons';
import { API_URL, resolveImageUrl, handleImageError, formatCurrency, getNetPrice } from '../utils/media';

const EMPTY_FORM = {
  id: null,
  name: '',
  description: '',
  price: '',
  discount_percent: '',
  stock_quantity: '',
  image_url: '',
  platform: 'Steam',
};

export default function AdminDashboard() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Table Filters & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  // Confirm Modal State
  const [statusModal, setStatusModal] = useState(null); // { id, name, action: 'activate' | 'deactivate' }
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(`${API_URL}/admin/products/all`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (active) setProducts(response.data || []);
      } catch {
        if (active) toast.error('ไม่สามารถดึงข้อมูลสินค้าได้');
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
    const total = products.length;
    const active = products.filter((p) => p.is_active).length;
    const lowStock = products.filter((p) => p.stock_quantity <= 5).length;
    const onSale = products.filter((p) => (p.discount_percent || 0) > 0).length;
    return { total, active, lowStock, onSale };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const filtered = products.filter((p) => {
      if (searchQuery.trim() && !p.name.toLowerCase().includes(searchQuery.trim().toLowerCase())) {
        return false;
      }
      if (platformFilter !== 'all' && (p.platform || 'Steam') !== platformFilter) {
        return false;
      }
      if (statusFilter === 'active' && !p.is_active) return false;
      if (statusFilter === 'inactive' && p.is_active) return false;
      return true;
    });

    if (!sortConfig.key) return filtered;

    const dir = sortConfig.direction === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortConfig.key === 'id') {
        return ((Number(a.id) || 0) - (Number(b.id) || 0)) * dir;
      }
      if (sortConfig.key === 'price') {
        const netA = getNetPrice(a.price, a.discount_percent || 0);
        const netB = getNetPrice(b.price, b.discount_percent || 0);
        return (netA - netB) * dir;
      }
      if (sortConfig.key === 'stock') {
        return ((Number(a.stock_quantity) || 0) - (Number(b.stock_quantity) || 0)) * dir;
      }
      return 0;
    });
  }, [products, searchQuery, platformFilter, statusFilter, sortConfig]);

  const handleSort = (key) => {
    setSortConfig((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: key === 'id' ? 'asc' : 'desc' }
    );
  };

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleEditClick = (product) => {
    setIsEditing(true);
    setShowForm(true);
    setFormData({
      id: product.id,
      name: product.name,
      description: product.description || '',
      price: product.price,
      discount_percent: product.discount_percent || 0,
      stock_quantity: product.stock_quantity,
      image_url: product.image_url || '',
      platform: product.platform || 'Steam',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setShowForm(false);
    setFormData(EMPTY_FORM);
  };

  const handleOpenNew = () => {
    if (showForm && !isEditing) {
      setShowForm(false);
      return;
    }
    setIsEditing(false);
    setFormData(EMPTY_FORM);
    setShowForm(true);
  };

  const uploadImageFile = async (file) => {
    if (!file || uploadingImage) return;
    if (!file.type?.startsWith('image/')) {
      toast.error('กรุณาอัปโหลดไฟล์รูปภาพเท่านั้น');
      return;
    }

    const formDataUpload = new FormData();
    formDataUpload.append('image', file);

    const token = localStorage.getItem('token');
    const toastId = toast.loading('กำลังอัปโหลดรูปภาพ...');
    setUploadingImage(true);

    try {
      const response = await axios.post(`${API_URL}/admin/upload`, formDataUpload, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${token}`,
        },
      });
      setFormData((prev) => ({ ...prev, image_url: response.data.url }));
      toast.success('อัปโหลดรูปภาพสำเร็จ', { id: toastId });
    } catch {
      toast.error('อัปโหลดรูปภาพไม่สำเร็จ', { id: toastId });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      await uploadImageFile(file);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      await uploadImageFile(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const token = localStorage.getItem('token');

    const payload = {
      ...formData,
      price: parseFloat(formData.price),
      discount_percent: parseInt(formData.discount_percent, 10) || 0,
      stock_quantity: parseInt(formData.stock_quantity, 10) || 0,
    };

    const loadingToast = toast.loading(isEditing ? 'กำลังอัปเดตข้อมูล...' : 'กำลังเพิ่มสินค้า...');

    try {
      if (isEditing) {
        await axios.put(`${API_URL}/admin/products/${formData.id}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast.success('อัปเดตสินค้าสำเร็จ', { id: loadingToast });
      } else {
        await axios.post(`${API_URL}/admin/products`, [payload], {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast.success('เพิ่มสินค้าสำเร็จ', { id: loadingToast });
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

  const confirmStatusToggle = async () => {
    if (!statusModal) return;
    setStatusUpdating(true);
    const { id, action } = statusModal;
    const token = localStorage.getItem('token');
    const isDeactivate = action === 'deactivate';
    const loadingToast = toast.loading(isDeactivate ? 'กำลังปิดการขาย...' : 'กำลังเปิดการขาย...');

    try {
      await axios.patch(
        `${API_URL}/admin/products/${id}/${isDeactivate ? 'deactivate' : 'activate'}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(isDeactivate ? 'ปิดการขายสำเร็จ' : 'เปิดการขายสำเร็จ', { id: loadingToast });
      setStatusModal(null);
      setReloadTick((n) => n + 1);
    } catch (error) {
      toast.error('ไม่สำเร็จ: ' + (error.response?.data?.error || error.message), {
        id: loadingToast,
      });
    } finally {
      setStatusUpdating(false);
    }
  };

  const previewNet = getNetPrice(formData.price || 0, formData.discount_percent || 0);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row justify-between sm:items-end gap-4 pb-5 border-b border-white/[0.07]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-rose-400 mb-1">
            Catalog Inventory
          </p>
          <h2 className="text-3xl font-display font-bold text-white tracking-tight">
            Product Management
          </h2>
        </div>

        <button
          type="button"
          onClick={handleOpenNew}
          className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs sm:text-sm rounded-xl shadow-[0_10px_24px_-8px_rgba(16,185,129,0.55)] transition-all inline-flex items-center gap-2 w-max cursor-pointer active:scale-[0.98]"
        >
          {showForm && !isEditing ? <XIcon className="w-4 h-4" /> : <PlusIcon className="w-4 h-4" />}
          {showForm && !isEditing ? 'Close Editor' : 'Add New Game'}
        </button>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Games',
            value: stats.total,
            icon: <BoxIcon className="w-5 h-5 text-sky-400" />,
            tint: 'bg-sky-500/12 border-sky-500/20',
            text: 'text-white',
          },
          {
            label: 'Active Listings',
            value: stats.active,
            icon: <CheckIcon className="w-5 h-5 text-emerald-400" />,
            tint: 'bg-emerald-500/12 border-emerald-500/20',
            text: 'text-emerald-400',
          },
          {
            label: 'Low / Empty Stock',
            value: stats.lowStock,
            icon: <AlertTriangleIcon className="w-5 h-5 text-amber-400" />,
            tint: 'bg-amber-500/12 border-amber-500/20',
            text: 'text-amber-400',
          },
          {
            label: 'Active Discounts',
            value: stats.onSale,
            icon: <TagIcon className="w-5 h-5 text-rose-400" />,
            tint: 'bg-rose-500/12 border-rose-500/20',
            text: 'text-rose-400',
          },
        ].map((kpi, idx) => (
          <div key={idx} className="glass-card rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                {kpi.label}
              </p>
              <p className={`text-2xl sm:text-3xl font-display font-bold tabular-nums ${kpi.text}`}>
                {kpi.value}
              </p>
            </div>
            <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${kpi.tint}`}>
              {kpi.icon}
            </div>
          </div>
        ))}
      </div>

      {/* Expandable Add / Edit Product Panel with Live Storefront Card Preview */}
      {showForm && (
        <section className="glass-panel rounded-3xl p-6 sm:p-8 animate-scaleIn">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/[0.07]">
            <h3 className="text-lg font-display font-bold text-white flex items-center gap-2.5">
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
                  isEditing
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                }`}
              >
                {isEditing ? <EditIcon className="w-4 h-4" /> : <PlusIcon className="w-4 h-4" />}
              </span>
              {isEditing ? `Edit Product #${formData.id}` : 'Add New Product'}
            </h3>
            <button
              type="button"
              onClick={handleCancelEdit}
              className="w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
            {/* Form */}
            <form onSubmit={handleSubmit} className="xl:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  Game Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Cyberpunk 2077"
                  className="w-full px-4 py-3 bg-[#090b12] border border-white/[0.09] focus:border-rose-500/70 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  Platform
                </label>
                <select
                  name="platform"
                  value={formData.platform}
                  onChange={handleChange}
                  className="w-full px-4 py-3 bg-[#090b12] border border-white/[0.09] focus:border-rose-500/70 rounded-xl text-sm text-white focus:outline-none cursor-pointer"
                >
                  <option value="Steam">Steam</option>
                  <option value="Epic">Epic Games</option>
                  <option value="Origin">EA App (Origin)</option>
                  <option value="Ubisoft">Ubisoft Connect</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows="3"
                  placeholder="Write an engaging summary of the game..."
                  className="w-full px-4 py-3 bg-[#090b12] border border-white/[0.09] focus:border-rose-500/70 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none transition-all"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  Cover Image URL or Upload
                </label>
                <div
                  onDragEnter={handleDragOver}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`rounded-2xl border-2 border-dashed p-3.5 transition-all space-y-2.5 ${
                    isDragOver
                      ? 'border-rose-500 bg-rose-500/10 shadow-[0_0_24px_-6px_rgba(244,63,94,0.45)]'
                      : 'border-white/[0.1] bg-[#090b12]/70 hover:border-white/[0.18]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      name="image_url"
                      value={formData.image_url}
                      onChange={handleChange}
                      placeholder="https://... or drop an image file here"
                      className="flex-1 px-4 py-2.5 bg-[#090b12] border border-white/[0.09] focus:border-rose-500/70 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none"
                    />
                    <label className="px-4 py-2.5 bg-white/[0.06] hover:bg-white/[0.12] text-white text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer transition-colors border border-white/[0.1] inline-flex items-center justify-center gap-2 whitespace-nowrap">
                      <UploadIcon className="w-4 h-4 text-rose-400" />
                      {uploadingImage ? 'Uploading...' : 'Browse Image'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                      />
                    </label>
                  </div>
                  <p
                    className={`text-[11px] font-medium flex items-center gap-1.5 transition-colors ${
                      isDragOver ? 'text-rose-300' : 'text-slate-500'
                    }`}
                  >
                    <UploadIcon className="w-3.5 h-3.5 flex-shrink-0" />
                    {uploadingImage
                      ? 'Uploading cover image to server...'
                      : isDragOver
                      ? 'Release to upload cover image'
                      : 'Drag & drop a cover image anywhere in this box, browse from device, or paste a URL'}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  Price (฿)
                </label>
                <input
                  type="number"
                  name="price"
                  value={formData.price}
                  onChange={handleChange}
                  required
                  min="0"
                  step="0.01"
                  placeholder="1290"
                  className="w-full px-4 py-3 bg-[#090b12] border border-white/[0.09] focus:border-rose-500/70 rounded-xl text-sm text-white tabular-nums focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  Discount (%)
                </label>
                <input
                  type="number"
                  name="discount_percent"
                  value={formData.discount_percent}
                  onChange={handleChange}
                  min="0"
                  max="100"
                  placeholder="0"
                  className="w-full px-4 py-3 bg-[#090b12] border border-white/[0.09] focus:border-rose-500/70 rounded-xl text-sm text-white tabular-nums focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                  Stock Quantity
                </label>
                <input
                  type="number"
                  name="stock_quantity"
                  value={formData.stock_quantity}
                  onChange={handleChange}
                  required
                  min="0"
                  placeholder="10"
                  className="w-full px-4 py-3 bg-[#090b12] border border-white/[0.09] focus:border-rose-500/70 rounded-xl text-sm text-white tabular-nums focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3 flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className={`flex-1 py-3.5 rounded-xl font-extrabold text-sm tracking-wide transition-all shadow-lg active:scale-[0.99] cursor-pointer disabled:opacity-50 ${
                    isEditing
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950'
                  }`}
                >
                  {submitting
                    ? 'Saving...'
                    : isEditing
                    ? 'Save Changes'
                    : 'Publish Product'}
                </button>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-6 py-3.5 rounded-xl font-bold text-sm text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-all cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>

            {/* Live Storefront Card Preview */}
            <div className="xl:col-span-4 hidden sm:block">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500 mb-3">
                Live Storefront Preview
              </p>
              <div className="glass-card rounded-2xl overflow-hidden max-w-[240px]">
                <div className="aspect-[3/4] relative bg-[#090b12] overflow-hidden">
                  <img
                    src={resolveImageUrl(formData.image_url)}
                    alt="Preview"
                    onError={handleImageError}
                    className="w-full h-full object-cover"
                  />
                  {Number(formData.discount_percent) > 0 && (
                    <div className="absolute top-3 left-3 bg-gradient-to-r from-rose-600 to-pink-600 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-lg">
                      -{formData.discount_percent}%
                    </div>
                  )}
                </div>
                <div className="p-3.5 bg-[#101422]">
                  <PlatformBadge platform={formData.platform || 'Steam'} compact />
                  <h4 className="text-sm font-bold text-white truncate mt-2">
                    {formData.name || 'Untitled Game'}
                  </h4>
                  <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex justify-between items-baseline">
                    <div>
                      {Number(formData.discount_percent) > 0 && (
                        <span className="text-[10px] text-slate-500 line-through block tabular-nums">
                          {formatCurrency(formData.price || 0)}
                        </span>
                      )}
                      <span className="text-base font-display font-bold text-white tabular-nums">
                        {formatCurrency(previewNet)}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-400">
                      {formData.stock_quantity || 0} in stock
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['all', 'Steam', 'Epic', 'Origin', 'Ubisoft'].map((plat) => (
            <button
              key={plat}
              type="button"
              onClick={() => setPlatformFilter(plat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                platformFilter === plat
                  ? 'bg-rose-600 text-white'
                  : 'bg-white/[0.04] text-slate-400 hover:text-white border border-white/[0.06]'
              }`}
            >
              {plat === 'all' ? 'All Platforms' : plat}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div
            role="group"
            aria-label="Filter by product status"
            className="flex items-center gap-1 bg-white/[0.03] p-1 rounded-xl border border-white/[0.07]"
          >
            {[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active', dot: 'bg-emerald-400' },
              { id: 'inactive', label: 'Paused', dot: 'bg-slate-400' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                  statusFilter === tab.id
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.dot && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      statusFilter === tab.id ? 'bg-white' : tab.dot
                    }`}
                  />
                )}
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <SearchIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter products..."
              className="w-full bg-[#0e111b] border border-white/[0.09] focus:border-rose-500/70 rounded-xl py-2 pl-10 pr-4 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Products Data Table */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/[0.025] text-slate-500 text-[11px] uppercase tracking-[0.15em] border-b border-white/[0.07]">
                <th
                  aria-sort={
                    sortConfig.key === 'id'
                      ? sortConfig.direction === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="py-4 px-5 font-bold w-20 text-center"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('id')}
                    className={`inline-flex items-center justify-center gap-1 uppercase tracking-[0.15em] transition-colors cursor-pointer ${
                      sortConfig.key === 'id' ? 'text-rose-400' : 'hover:text-white'
                    }`}
                  >
                    ID
                    <ArrowUpDownIcon className="w-3.5 h-3.5" />
                    {sortConfig.key === 'id' && (
                      <span className="text-[10px] leading-none">
                        {sortConfig.direction === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </button>
                </th>
                <th className="py-4 px-5 font-bold">Product</th>
                <th
                  aria-sort={
                    sortConfig.key === 'price'
                      ? sortConfig.direction === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="py-4 px-5 font-bold text-right"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('price')}
                    className={`inline-flex items-center justify-end gap-1 uppercase tracking-[0.15em] transition-colors cursor-pointer ${
                      sortConfig.key === 'price' ? 'text-rose-400' : 'hover:text-white'
                    }`}
                  >
                    Price
                    <ArrowUpDownIcon className="w-3.5 h-3.5" />
                    {sortConfig.key === 'price' && (
                      <span className="text-[10px] leading-none">
                        {sortConfig.direction === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </button>
                </th>
                <th
                  aria-sort={
                    sortConfig.key === 'stock'
                      ? sortConfig.direction === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="py-4 px-5 font-bold text-center"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('stock')}
                    className={`inline-flex items-center justify-center gap-1 uppercase tracking-[0.15em] transition-colors cursor-pointer ${
                      sortConfig.key === 'stock' ? 'text-rose-400' : 'hover:text-white'
                    }`}
                  >
                    Stock
                    <ArrowUpDownIcon className="w-3.5 h-3.5" />
                    {sortConfig.key === 'stock' && (
                      <span className="text-[10px] leading-none">
                        {sortConfig.direction === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </button>
                </th>
                <th className="py-4 px-5 font-bold text-center">Status</th>
                <th className="py-4 px-5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm divide-y divide-white/[0.05]">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="py-4 px-5 text-center">
                      <div className="h-4 w-8 mx-auto rounded-md skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-14 rounded-lg skeleton-shimmer flex-shrink-0" />
                        <div className="space-y-2 flex-1 max-w-[220px]">
                          <div className="h-4 w-3/4 rounded-md skeleton-shimmer" />
                          <div className="h-4 w-16 rounded-md skeleton-shimmer" />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="h-5 w-20 ml-auto rounded-md skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5 text-center">
                      <div className="h-6 w-11 mx-auto rounded-lg skeleton-shimmer" />
                      <div className="h-1.5 w-14 mx-auto mt-1.5 rounded-full skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5 text-center">
                      <div className="h-6 w-16 mx-auto rounded-full skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex justify-end items-center gap-2">
                        <div className="h-7 w-14 rounded-lg skeleton-shimmer" />
                        <div className="h-7 w-16 rounded-lg skeleton-shimmer" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-10 text-center text-slate-500 font-semibold">
                    No matching products found.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const discount = product.discount_percent || 0;
                  const netPrice = getNetPrice(product.price, discount);

                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-4 px-5 text-center text-slate-500 font-mono text-xs font-bold">
                        #{product.id}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3.5">
                          <img
                            src={resolveImageUrl(product.image_url)}
                            alt={product.name}
                            onError={handleImageError}
                            className="w-10 h-14 object-cover rounded-lg border border-white/[0.08] flex-shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-white line-clamp-1 mb-1">
                              {product.name}
                            </div>
                            <PlatformBadge platform={product.platform || 'Steam'} compact />
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        {discount > 0 && (
                          <div className="flex items-center justify-end gap-1.5 mb-0.5">
                            <span className="text-[10px] font-extrabold text-rose-400 bg-rose-500/12 border border-rose-500/25 px-1.5 py-0.2 rounded">
                              -{discount}%
                            </span>
                            <span className="text-xs text-slate-500 line-through tabular-nums">
                              {formatCurrency(product.price, 0)}
                            </span>
                          </div>
                        )}
                        <span className="font-display font-bold text-white tabular-nums">
                          {formatCurrency(netPrice)}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span
                            className={`inline-flex items-center justify-center min-w-[40px] px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums border ${
                              product.stock_quantity > 5
                                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                                : product.stock_quantity > 0
                                ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                                : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                            }`}
                          >
                            {product.stock_quantity}
                          </span>
                          <div
                            className={`w-14 h-1.5 mt-1.5 rounded-full overflow-hidden ${
                              product.stock_quantity > 0 ? 'bg-white/[0.07]' : 'bg-rose-500/20'
                            }`}
                            title={
                              product.stock_quantity > 5
                                ? 'Healthy stock'
                                : product.stock_quantity > 0
                                ? 'Low stock'
                                : 'Out of stock'
                            }
                          >
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                product.stock_quantity > 5
                                  ? 'bg-emerald-400'
                                  : product.stock_quantity > 0
                                  ? 'bg-amber-400'
                                  : 'bg-rose-500'
                              }`}
                              style={{
                                width: `${
                                  product.stock_quantity > 0
                                    ? Math.min(
                                        100,
                                        Math.max(14, Math.round((product.stock_quantity / 25) * 100))
                                      )
                                    : 0
                                }%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-5 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            product.is_active
                              ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
                              : 'bg-slate-500/15 text-slate-400 border-slate-500/25'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              product.is_active ? 'bg-emerald-400' : 'bg-slate-500'
                            }`}
                          />
                          {product.is_active ? 'Active' : 'Paused'}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex justify-end items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditClick(product)}
                            className="px-3 py-1.5 bg-white/[0.05] hover:bg-amber-500/20 text-slate-300 hover:text-amber-300 border border-white/[0.08] hover:border-amber-500/30 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <EditIcon className="w-3.5 h-3.5" />
                            Edit
                          </button>

                          {product.is_active ? (
                            <button
                              type="button"
                              onClick={() =>
                                setStatusModal({
                                  id: product.id,
                                  name: product.name,
                                  action: 'deactivate',
                                })
                              }
                              className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/25 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            >
                              Pause
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setStatusModal({
                                  id: product.id,
                                  name: product.name,
                                  action: 'activate',
                                })
                              }
                              className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-slate-950 border border-emerald-500/25 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            >
                              Activate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(statusModal)}
        title={
          statusModal?.action === 'deactivate'
            ? `ปิดการขาย "${statusModal?.name}"?`
            : `เปิดขาย "${statusModal?.name}" อีกครั้ง?`
        }
        description={
          statusModal?.action === 'deactivate'
            ? 'สินค้านี้จะถูกซ่อนจากหน้าร้านค้าและลูกค้าจะไม่สามารถสั่งซื้อได้ชั่วคราว'
            : 'สินค้านี้จะกลับมาแสดงในแคตตาล็อกหน้าร้านค้าทันที'
        }
        confirmLabel={statusModal?.action === 'deactivate' ? 'ปิดการขาย' : 'เปิดขายใหม่'}
        tone={statusModal?.action === 'deactivate' ? 'danger' : 'emerald'}
        loading={statusUpdating}
        onConfirm={confirmStatusToggle}
        onCancel={() => setStatusModal(null)}
      />
    </div>
  );
}
