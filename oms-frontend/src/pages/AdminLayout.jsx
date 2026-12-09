import { useState, useEffect } from 'react';
import { useNavigate, Outlet, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import BrandLogo from '../components/BrandLogo';
import AdminCommandPalette from '../components/AdminCommandPalette';
import {
  BoxIcon,
  BagIcon,
  UsersIcon,
  TicketIcon,
  ShieldCheckIcon,
  LogOutIcon,
  StoreIcon,
  CommandIcon,
  ChevronRightIcon,
} from '../components/Icons';

const SECTION_BREADCRUMBS = {
  '/admin': 'Product Management',
  '/admin/orders': 'Order Management',
  '/admin/coupons': 'Coupon Management',
  '/admin/users': 'User Management',
  '/admin/logs': 'System Logs',
};

function getInitialAdminMeta() {
  const token = localStorage.getItem('token');
  const name = localStorage.getItem('username') || 'Admin';
  if (!token) return { role: null, name };
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return { role: payload.role?.toLowerCase() || null, name };
  } catch {
    return { role: null, name };
  }
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [adminMeta] = useState(getInitialAdminMeta);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const userRole = adminMeta.role;
  const adminName = adminMeta.name;
  const currentSection = SECTION_BREADCRUMBS[location.pathname] || 'Dashboard';

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      toast.error('กรุณาเข้าสู่ระบบก่อน');
      navigate('/');
      return;
    }
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const role = payload.role?.toLowerCase();
      if (role !== 'admin' && role !== 'superadmin') {
        toast.error('คุณไม่มีสิทธิ์เข้าถึงหน้าผู้ดูแลระบบ!');
        navigate('/products');
      }
    } catch {
      navigate('/');
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('user_email');
    toast.success('ออกจากระบบแอดมิน');
    navigate('/');
  };

  const isActive = (path) => location.pathname === path;

  const catalogNav = [
    { label: 'Products', path: '/admin', icon: <BoxIcon className="w-5 h-5" /> },
    { label: 'Orders', path: '/admin/orders', icon: <BagIcon className="w-5 h-5" /> },
    { label: 'Coupons', path: '/admin/coupons', icon: <TicketIcon className="w-5 h-5" /> },
  ];

  const securityNav = [
    { label: 'Users', path: '/admin/users', icon: <UsersIcon className="w-5 h-5" /> },
    ...(userRole === 'superadmin'
      ? [{ label: 'System Logs', path: '/admin/logs', icon: <ShieldCheckIcon className="w-5 h-5" /> }]
      : []),
  ];

  const allNav = [...catalogNav, ...securityNav];

  return (
    <div className="min-h-screen bg-[#07080d] text-slate-200 flex relative">
      {/* Desktop Command Sidebar */}
      <aside className="w-[272px] bg-[#0a0d16] border-r border-white/[0.06] hidden md:flex flex-col sticky top-0 h-screen flex-shrink-0 relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-64 h-64 bg-rose-600/12 blur-[90px] rounded-full pointer-events-none" />

        {/* Brand Header */}
        <div className="px-6 py-6 border-b border-white/[0.06] relative z-10">
          <BrandLogo
            size="sm"
            badge={userRole === 'superadmin' ? 'SUPER' : 'ADMIN'}
            onClick={() => navigate('/products')}
          />
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 px-4 py-6 space-y-6 overflow-y-auto custom-scrollbar relative z-10">
          <div>
            <p className="px-3 mb-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
              Catalog &amp; Sales
            </p>
            <div className="space-y-1">
              {catalogNav.map((item) => {
                const active = isActive(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => navigate(item.path)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer relative ${
                      active
                        ? 'bg-rose-500/12 text-white border border-rose-500/25 shadow-[0_8px_24px_-12px_rgba(244,63,94,0.6)]'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    {active && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-rose-500" />
                    )}
                    <span className={active ? 'text-rose-400' : 'text-slate-500'}>
                      {item.icon}
                    </span>
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="px-3 mb-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
              Access &amp; Audit
            </p>
            <div className="space-y-1">
              {securityNav.map((item) => {
                const active = isActive(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => navigate(item.path)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer relative ${
                      active
                        ? 'bg-rose-500/12 text-white border border-rose-500/25 shadow-[0_8px_24px_-12px_rgba(244,63,94,0.6)]'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    {active && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-rose-500" />
                    )}
                    <span className={active ? 'text-rose-400' : 'text-slate-500'}>
                      {item.icon}
                    </span>
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Bottom Profile & Actions */}
        <div className="p-4 border-t border-white/[0.06] space-y-2.5 relative z-10 bg-[#080a12]">
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-bold text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] rounded-xl transition-all cursor-pointer"
          >
            <StoreIcon className="w-4 h-4 text-emerald-400" />
            Back to Storefront
          </button>

          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.025] border border-white/[0.06]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-500 to-violet-600 flex items-center justify-center text-xs font-extrabold text-white flex-shrink-0">
                {adminName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{adminName}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 truncate">
                  {userRole || 'admin'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <LogOutIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        {/* Mobile Header & Pill Navigation */}
        <div className="md:hidden sticky top-0 z-40 bg-[#0a0d16]/95 backdrop-blur-xl border-b border-white/[0.07] px-4 py-3 space-y-3">
          <div className="flex justify-between items-center">
            <BrandLogo size="sm" badge="ADMIN" onClick={() => navigate('/products')} />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="p-2 rounded-lg bg-white/[0.05] text-slate-300 hover:text-white border border-white/[0.08]"
                title="Quick Jump (⌘K)"
              >
                <CommandIcon className="w-4 h-4 text-rose-400" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="p-2 rounded-lg bg-white/[0.05] text-emerald-400 border border-white/[0.08]"
                title="Storefront"
              >
                <StoreIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/25 px-3 py-1.5 rounded-lg"
              >
                Logout
              </button>
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 custom-scrollbar text-xs font-bold">
            {allNav.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                  isActive(item.path)
                    ? 'bg-rose-600 text-white'
                    : 'bg-white/[0.04] text-slate-400 border border-white/[0.06]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Desktop Slim Admin Top Bar */}
        <header className="hidden md:flex sticky top-0 z-30 h-14 px-8 lg:px-10 bg-[#07080d]/85 backdrop-blur-xl border-b border-white/[0.06] items-center justify-between gap-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs min-w-0">
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="text-slate-500 hover:text-slate-200 font-semibold transition-colors cursor-pointer"
            >
              Admin
            </button>
            <ChevronRightIcon className="w-3.5 h-3.5 text-slate-600 flex-shrink-0" />
            <span className="text-white font-bold truncate">{currentSection}</span>
          </nav>

          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="group flex items-center gap-2.5 pl-3 pr-2 py-1.5 rounded-xl bg-white/[0.035] hover:bg-white/[0.07] border border-white/[0.08] hover:border-rose-500/35 text-xs text-slate-400 hover:text-white transition-all cursor-pointer"
            >
              <CommandIcon className="w-3.5 h-3.5 text-rose-400 group-hover:scale-105 transition-transform" />
              <span className="font-semibold">Quick Jump</span>
              <kbd className="ml-1 px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.1] font-mono text-[10px] font-bold text-slate-300 group-hover:text-white">
                ⌘K
              </kbd>
            </button>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                userRole === 'superadmin'
                  ? 'bg-amber-500/12 text-amber-300 border-amber-500/25'
                  : 'bg-rose-500/12 text-rose-300 border-rose-500/25'
              }`}
            >
              {userRole === 'superadmin' ? (
                <ShieldCheckIcon className="w-3 h-3" />
              ) : (
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
              )}
              {userRole === 'superadmin' ? 'Super Admin' : 'Admin'}
            </span>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 lg:p-10 max-w-[1440px] w-full mx-auto animate-fadeIn">
          <Outlet />
        </main>
      </div>

      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        userRole={userRole}
        currentPath={location.pathname}
      />
    </div>
  );
}
