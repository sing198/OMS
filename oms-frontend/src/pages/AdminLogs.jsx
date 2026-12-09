import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  SearchIcon,
  ShieldCheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
} from '../components/Icons';
import { API_URL } from '../utils/media';

function escapeCsvCell(value) {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function AdminLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('all'); // 'all' | 'ban' | 'role' | 'other'
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  useEffect(() => {
    const fetchLogs = async () => {
      const token = localStorage.getItem('token');
      try {
        const response = await axios.get(`${API_URL}/admin/admin-logs`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setLogs(response.data || []);
      } catch {
        toast.error('ไม่สามารถดึงประวัติการทำงานได้');
      } finally {
        setLoading(false);
      }
    };

    fetchLogs();
  }, []);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const action = (log.action || '').toUpperCase();
      if (actionFilter === 'ban' && !action.includes('BAN')) return false;
      if (actionFilter === 'role' && !action.includes('ROLE')) return false;
      if (actionFilter === 'other' && (action.includes('BAN') || action.includes('ROLE'))) {
        return false;
      }

      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        (log.admin_name && log.admin_name.toLowerCase().includes(q)) ||
        (log.action && log.action.toLowerCase().includes(q)) ||
        (log.details && log.details.toLowerCase().includes(q))
      );
    });
  }, [logs, searchTerm, actionFilter]);

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredLogs.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage);

  const getActionBadge = (action = '') => {
    const up = action.toUpperCase();
    if (up.includes('BAN') || up.includes('DELETE') || up.includes('DEACTIVATE')) {
      return 'bg-rose-500/12 text-rose-300 border-rose-500/25';
    }
    if (up.includes('ROLE') || up.includes('UPDATE')) {
      return 'bg-amber-500/12 text-amber-300 border-amber-500/25';
    }
    return 'bg-sky-500/12 text-sky-300 border-sky-500/25';
  };

  const handleExportCsv = () => {
    if (!filteredLogs.length) {
      toast.error('No audit logs available to export');
      return;
    }

    const headers = ['Log ID', 'Timestamp', 'Admin ID', 'Admin Name', 'Action', 'Target ID', 'Details'];
    const rows = filteredLogs.map((log) => [
      log.id,
      log.created_at ? new Date(log.created_at).toISOString() : '',
      log.admin_id ?? '',
      log.admin_name || '',
      log.action || '',
      log.target_id ?? '',
      log.details || '',
    ]);

    const csvLines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dgkeys-audit-logs.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredLogs.length} audit logs to dgkeys-audit-logs.csv`);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-4 pb-5 border-b border-white/[0.07]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-rose-400 mb-1 inline-flex items-center gap-1.5">
            <ShieldCheckIcon className="w-3.5 h-3.5" />
            Super Admin Audit Trail
          </p>
          <h2 className="text-3xl font-display font-bold text-white tracking-tight flex items-center gap-3">
            System Logs
            <span className="text-xs font-bold text-slate-300 bg-white/[0.05] border border-white/[0.08] px-3 py-1 rounded-full tabular-nums">
              {filteredLogs.length}
            </span>
          </h2>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            บันทึกประวัติการทำงานของแอดมินระบบแบบเรียลไทม์
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 w-full lg:w-auto">
          <div className="flex items-center gap-1 bg-white/[0.03] p-1 rounded-xl border border-white/[0.07]">
            {[
              { id: 'all', label: 'All' },
              { id: 'ban', label: 'Bans' },
              { id: 'role', label: 'Roles' },
              { id: 'other', label: 'Other' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActionFilter(tab.id);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  actionFilter === tab.id
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 sm:w-60">
            <SearchIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search Admin, Action, Details..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full bg-[#0e111b] border border-white/[0.09] focus:border-rose-500/70 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || filteredLogs.length === 0}
            className="px-4 py-2.5 bg-white/[0.05] hover:bg-white/[0.11] text-slate-200 hover:text-white border border-white/[0.09] hover:border-white/[0.18] rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
          >
            <DownloadIcon className="w-4 h-4 text-emerald-400" />
            Export CSV
          </button>
        </div>
      </header>

      {/* Logs Table */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/[0.025] text-slate-500 text-[11px] uppercase tracking-[0.15em] border-b border-white/[0.07]">
                <th className="py-4 px-5 font-bold text-center w-16">ID</th>
                <th className="py-4 px-5 font-bold">Timestamp</th>
                <th className="py-4 px-5 font-bold">Admin</th>
                <th className="py-4 px-5 font-bold text-center">Action</th>
                <th className="py-4 px-5 font-bold text-center">Target</th>
                <th className="py-4 px-5 font-bold">Details</th>
              </tr>
            </thead>
            <tbody className="text-sm divide-y divide-white/[0.05]">
              {loading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="py-4 px-5 text-center">
                      <div className="h-4 w-8 mx-auto rounded-md skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-4 w-32 rounded-md skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-4 w-28 rounded-md skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5 text-center">
                      <div className="h-5 w-24 mx-auto rounded-md skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5 text-center">
                      <div className="h-4 w-10 mx-auto rounded-md skeleton-shimmer" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-4 w-56 max-w-full rounded-md skeleton-shimmer" />
                    </td>
                  </tr>
                ))
              ) : currentItems.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-10 text-center text-slate-500 font-semibold">
                    No records found.
                  </td>
                </tr>
              ) : (
                currentItems.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.025] transition-colors">
                    <td className="py-4 px-5 text-center text-slate-500 font-mono text-xs font-bold">
                      #{log.id}
                    </td>
                    <td className="py-4 px-5 text-slate-400 font-mono text-xs whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span className="font-bold text-white">{log.admin_name}</span>
                      <span className="text-slate-500 font-mono text-[11px] ml-1.5">
                        #{log.admin_id}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-md border text-[10px] font-mono font-bold uppercase tracking-wider ${getActionBadge(
                          log.action
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-center font-mono text-xs text-slate-300 font-bold">
                      {log.target_id || '—'}
                    </td>
                    <td className="py-4 px-5 text-slate-400 text-xs max-w-md">
                      {log.details}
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
            Showing {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, filteredLogs.length)} of{' '}
            {filteredLogs.length} entries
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
              {currentPage} / {totalPages}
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
    </div>
  );
}
