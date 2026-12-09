import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import ConfirmModal from '../components/ConfirmModal';
import {
  SearchIcon,
  EyeIcon,
  ShieldCheckIcon,
  XIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '../components/Icons';
import { API_URL, formatCurrency } from '../utils/media';

const AVATAR_GRADIENTS = [
  'from-rose-500/80 to-pink-600/80 border-rose-400/25',
  'from-sky-500/80 to-indigo-600/80 border-sky-400/25',
  'from-emerald-500/80 to-teal-600/80 border-emerald-400/25',
  'from-amber-500/80 to-orange-600/80 border-amber-400/25',
  'from-violet-500/80 to-fuchsia-600/80 border-violet-400/25',
];

function getInitialTokenInfo() {
  const token = localStorage.getItem('token');
  if (!token) return { id: null, role: null };
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return {
      id: Number(payload.user_id || payload.id),
      role: payload.role?.toLowerCase() || null,
    };
  } catch {
    return { id: null, role: null };
  }
}

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const itemsPerPage = 10;

  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedUserOrders, setSelectedUserOrders] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);

  const [confirmState, setConfirmState] = useState(null); // { type: 'role' | 'ban', user }
  const [actionLoading, setActionLoading] = useState(false);

  const [tokenInfo] = useState(getInitialTokenInfo);
  const currentAdminId = tokenInfo.id;
  const userRole = tokenInfo.role;

  const pageStats = useMemo(() => {
    const banned = users.filter((u) => u.status === 'Banned').length;
    return { active: users.length - banned, banned };
  }, [users]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const token = localStorage.getItem('token');
      try {
        let url = `${API_URL}/admin/users?page=${currentPage}&limit=${itemsPerPage}&search=${encodeURIComponent(
          appliedSearch || ''
        )}`;
        if (roleFilter && roleFilter !== 'all') {
          url += `&role=${encodeURIComponent(roleFilter)}`;
        }

        const response = await axios.get(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!active) return;

        const dataWithStatus = (response.data.data || []).map((user) => ({
          ...user,
          status: user.status || 'Active',
        }));

        setUsers(dataWithStatus);
        setTotalPages(response.data.meta?.total_pages || 1);
        setTotalItems(response.data.meta?.total || 0);
      } catch {
        if (active) toast.error('ไม่สามารถดึงข้อมูลผู้ใช้ได้');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [currentPage, appliedSearch, roleFilter]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  const executeConfirmAction = async () => {
    if (!confirmState) return;
    setActionLoading(true);
    const token = localStorage.getItem('token');
    const { type, user } = confirmState;

    if (type === 'role') {
      const nextRole = user.role === 'admin' ? 'customer' : 'admin';
      const loadingToast = toast.loading('กำลังอัปเดตสิทธิ์...');
      try {
        await axios.put(
          `${API_URL}/admin/users/${user.id}/role`,
          { role: nextRole },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.success('เปลี่ยนสิทธิ์ผู้ใช้เรียบร้อย', { id: loadingToast });
        setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, role: nextRole } : u)));
        setConfirmState(null);
      } catch (error) {
        toast.error('ทำรายการไม่สำเร็จ: ' + (error.response?.data?.error || error.message), {
          id: loadingToast,
        });
      } finally {
        setActionLoading(false);
      }
      return;
    }

    if (type === 'ban') {
      const nextStatus = user.status === 'Banned' ? 'Active' : 'Banned';
      const loadingToast = toast.loading(
        nextStatus === 'Banned' ? 'กำลังดำเนินการแบน...' : 'กำลังปลดแบน...'
      );
      try {
        await axios.put(
          `${API_URL}/admin/users/${user.id}/status`,
          { status: nextStatus },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.success(
          nextStatus === 'Banned' ? 'ระงับการใช้งานเรียบร้อยแล้ว' : 'ปลดแบนเรียบร้อยแล้ว',
          { id: loadingToast }
        );
        setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, status: nextStatus } : u)));
        setConfirmState(null);
      } catch (error) {
        toast.error('ทำรายการไม่สำเร็จ: ' + (error.response?.data?.error || error.message), {
          id: loadingToast,
        });
      } finally {
        setActionLoading(false);
      }
    }
  };

  const handleViewOrderHistory = async (user) => {
    setSelectedUser(user);
    setModalLoading(true);
    setIsModalOpen(true);
    const token = localStorage.getItem('token');

    try {
      const response = await axios.get(`${API_URL}/orders?limit=100&user_id=${user.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSelectedUserOrders(response.data.data || []);
    } catch {
      toast.error('ไม่สามารถเรียกดูประวัติคำสั่งซื้อได้');
      setIsModalOpen(false);
    } finally {
      setModalLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    setAppliedSearch(searchTerm);
  };

  const getOrderStatusClass = (status) => {
    const s = status?.toLowerCase();
    if (['paid', 'delivered', 'shipped'].includes(s)) {
      return 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25';
    }
    if (s === 'pending') return 'bg-amber-500/12 text-amber-300 border-amber-500/25';
    if (s === 'cancelled') return 'bg-rose-500/12 text-rose-400 border-rose-500/25';
    return 'bg-sky-500/12 text-sky-300 border-sky-500/25';
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-4 pb-5 border-b border-white/[0.07]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-rose-400 mb-1">
            Accounts &amp; Permissions
          </p>
          <h2 className="text-3xl font-display font-bold text-white tracking-tight flex flex-wrap items-center gap-3">
            User Management
            <span className="text-xs font-bold text-slate-300 bg-white/[0.05] border border-white/[0.08] px-3 py-1 rounded-full tabular-nums">
              {totalItems}
            </span>
          </h2>
          <div className="flex flex-wrap items-center gap-2 mt-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Active: {pageStats.active}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-300 border border-rose-500/20 tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              Banned: {pageStats.banned}
            </span>
            <span className="text-[11px] text-slate-500 font-medium">on this page</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
          <div className="flex items-center gap-1 bg-white/[0.03] p-1 rounded-xl border border-white/[0.07]">
            {[
              { id: 'all', label: 'All' },
              { id: 'admin', label: 'Admin' },
              { id: 'customer', label: 'Customer' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setRoleFilter(tab.id);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  roleFilter === tab.id
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64">
            <button
              type="submit"
              aria-label="Search users"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
            >
              <SearchIcon className="w-4 h-4" />
            </button>
            <input
              type="text"
              placeholder="Search name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#0e111b] border border-white/[0.09] focus:border-rose-500/70 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none"
            />
          </form>
        </div>
      </header>

      {/* Table */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/[0.025] text-slate-500 text-[11px] uppercase tracking-[0.15em] border-b border-white/[0.07]">
                <th className="py-4 px-5 font-bold w-16 text-center">ID</th>
                <th className="py-4 px-5 font-bold">User</th>
                <th className="py-4 px-5 font-bold text-center">Role</th>
                <th className="py-4 px-5 font-bold text-center">Status</th>
                <th className="py-4 px-5 font-bold text-right">Joined</th>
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
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl skeleton-shimmer flex-shrink-0" />
                        <div className="space-y-2 flex-1 max-w-[200px]">
                          <div className="h-4 w-28 rounded-md skeleton-shimmer" />
                          <div className="h-3.5 w-40 rounded-md skeleton-shimmer" />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-5 text-center">
                      <div className="h-5 w-16 mx-auto rounded-full skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5 text-center">
                      <div className="h-5 w-16 mx-auto rounded-full skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="h-4 w-20 ml-auto rounded-md skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex justify-end gap-2">
                        <div className="h-7 w-16 rounded-lg skeleton-shimmer" />
                        <div className="h-7 w-12 rounded-lg skeleton-shimmer" />
                        <div className="h-7 w-12 rounded-lg skeleton-shimmer" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-10 text-center text-slate-500 font-semibold">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const isSelf = Number(user.id) === currentAdminId;
                  const canEditRole = !isSelf && userRole === 'superadmin';
                  const canToggleBan =
                    !isSelf &&
                    !(userRole !== 'superadmin' && user.role?.toLowerCase() === 'superadmin');

                  return (
                    <tr key={user.id} className="hover:bg-white/[0.025] transition-colors">
                      <td className="py-4 px-5 text-center text-slate-500 font-mono text-xs font-bold">
                        #{user.id}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl bg-gradient-to-br border flex items-center justify-center text-xs font-extrabold text-white flex-shrink-0 shadow-inner ${
                              AVATAR_GRADIENTS[Math.abs(Number(user.id) || 0) % 5]
                            }`}
                          >
                            {(user.name || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate flex items-center gap-2">
                              {user.name}
                              {isSelf && (
                                <span className="text-[10px] font-bold text-sky-300 bg-sky-500/12 border border-sky-500/25 px-1.5 py-0.2 rounded">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400 truncate">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                            user.role === 'superadmin'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                              : user.role === 'admin'
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              : 'bg-white/[0.05] text-slate-300 border-white/[0.08]'
                          }`}
                        >
                          {user.role === 'superadmin' && <ShieldCheckIcon className="w-3 h-3" />}
                          {user.role}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            user.status === 'Banned'
                              ? 'bg-rose-500/12 text-rose-400 border-rose-500/25'
                              : 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              user.status === 'Banned' ? 'bg-rose-500' : 'bg-emerald-400'
                            }`}
                          />
                          {user.status === 'Banned' ? 'Banned' : 'Active'}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right text-slate-400 text-xs font-medium tabular-nums">
                        {user.created_at || user.CreatedAt
                          ? new Date(user.created_at || user.CreatedAt).toLocaleDateString()
                          : 'N/A'}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleViewOrderHistory(user)}
                            className="px-2.5 py-1.5 bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 hover:text-white rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1 cursor-pointer"
                            title="View Orders"
                          >
                            <EyeIcon className="w-3.5 h-3.5 text-sky-400" />
                            Orders
                          </button>

                          <button
                            type="button"
                            onClick={() => setConfirmState({ type: 'role', user })}
                            disabled={!canEditRole}
                            className={`px-2.5 py-1.5 border rounded-lg text-xs font-bold transition-all ${
                              !canEditRole
                                ? 'bg-white/[0.02] border-white/[0.05] text-slate-600 cursor-not-allowed'
                                : 'bg-white/[0.04] border-white/[0.08] hover:bg-amber-500/15 hover:border-amber-500/30 hover:text-amber-300 text-slate-300 cursor-pointer'
                            }`}
                          >
                            Role
                          </button>

                          <button
                            type="button"
                            onClick={() => setConfirmState({ type: 'ban', user })}
                            disabled={!canToggleBan}
                            className={`px-2.5 py-1.5 border rounded-lg text-xs font-bold transition-all ${
                              !canToggleBan
                                ? 'bg-white/[0.02] border-white/[0.05] text-slate-600 cursor-not-allowed'
                                : user.status === 'Banned'
                                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 cursor-pointer'
                                : 'bg-rose-500/10 border-rose-500/25 text-rose-400 hover:bg-rose-600 hover:text-white cursor-pointer'
                            }`}
                          >
                            {user.status === 'Banned' ? 'Unban' : 'Ban'}
                          </button>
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

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 glass-card p-4 rounded-2xl">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider tabular-nums">
            Total {totalItems} Users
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

      {/* User Order History Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="glass-panel rounded-3xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh] animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-white/[0.07] flex justify-between items-center bg-white/[0.02]">
              <div>
                <h3 className="text-xl font-display font-bold text-white">Order History</h3>
                {selectedUser && (
                  <p className="text-xs text-slate-400 mt-0.5">
                    {selectedUser.name} ({selectedUser.email})
                  </p>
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

            <div className="p-6 overflow-y-auto flex-1 space-y-3 custom-scrollbar">
              {modalLoading ? (
                <p className="text-center text-slate-500 py-10 font-semibold">Loading orders...</p>
              ) : !selectedUserOrders || selectedUserOrders.length === 0 ? (
                <p className="text-center text-slate-500 py-10 font-semibold">
                  ผู้ใช้นี้ยังไม่มีประวัติการสั่งซื้อเกม
                </p>
              ) : (
                selectedUserOrders.map((order) => (
                  <div
                    key={order.id}
                    className="bg-[#090b12] border border-white/[0.07] rounded-2xl p-4 flex flex-col sm:flex-row justify-between sm:items-center gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white text-sm">
                          Order #{order.id}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase ${getOrderStatusClass(
                            order.status
                          )}`}
                        >
                          {order.status}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500 block mt-1">
                        {new Date(order.created_at).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-left sm:text-right">
                      <span className="font-display font-bold text-white text-lg tabular-nums">
                        {formatCurrency(order.total_price)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-white/[0.07] bg-white/[0.02] flex justify-end">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-6 py-2.5 bg-white/[0.07] hover:bg-white/[0.14] text-white font-bold rounded-xl text-xs uppercase tracking-wider transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={
          confirmState?.type === 'role'
            ? `Change Role for ${confirmState.user.name}?`
            : confirmState?.user?.status === 'Banned'
            ? `Unban ${confirmState?.user?.name}?`
            : `Suspend ${confirmState?.user?.name}?`
        }
        description={
          confirmState?.type === 'role'
            ? `Switch this user's role from "${confirmState.user.role}" to "${
                confirmState.user.role === 'admin' ? 'customer' : 'admin'
              }". Changes take effect immediately.`
            : confirmState?.user?.status === 'Banned'
            ? 'This account will regain full access to sign in and place orders.'
            : 'Suspended users are immediately blocked from authenticated API requests.'
        }
        confirmLabel={
          confirmState?.type === 'role'
            ? 'Update Role'
            : confirmState?.user?.status === 'Banned'
            ? 'Unban User'
            : 'Ban User'
        }
        tone={
          confirmState?.type === 'role'
            ? 'warning'
            : confirmState?.user?.status === 'Banned'
            ? 'emerald'
            : 'danger'
        }
        loading={actionLoading}
        onConfirm={executeConfirmAction}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
