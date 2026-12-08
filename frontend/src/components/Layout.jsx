import { NavLink, Outlet } from 'react-router-dom';
import {
  Cloud,
  Server,
  PlusCircle,
  Wallet,
  ShieldAlert,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatVND } from '../lib/api';

export default function Layout() {
  const { profile, firebaseUser, refreshProfile, logout } = useAuth();

  const navItems = [
    { to: '/', label: 'Máy chủ (VPS)', icon: Server, end: true },
    { to: '/deploy', label: 'Khởi tạo VPS', icon: PlusCircle },
    { to: '/wallet', label: 'Ví & Hóa đơn', icon: Wallet },
    ...(profile?.role === 'admin'
      ? [{ to: '/admin', label: 'Admin Monitor', icon: ShieldAlert }]
      : []),
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col">
        <div className="p-5 border-b border-slate-200 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-600 shadow-sm shadow-sky-600/20 flex items-center justify-center text-white">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm tracking-tight text-slate-900">MiniCloud VPS</div>
            <div className="text-xs text-slate-500">Proxmox Hybrid IaaS</div>
          </div>
        </div>

        <nav className="p-3 flex-1 flex md:flex-col gap-1 overflow-x-auto">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-sky-50 text-sky-700 border border-sky-200/80 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3 hidden md:block bg-slate-50/60">
          <div className="text-xs text-slate-500 truncate font-medium">
            {profile?.email || firebaseUser?.email}
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 shadow-sm transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Đăng xuất
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 md:px-8 border-b border-slate-200 bg-white/90 backdrop-blur flex items-center justify-between gap-4 sticky top-0 z-10">
          <div className="text-xs text-slate-500 hidden sm:flex items-center gap-2">
            <span>Node:</span>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono font-medium">
              minipc1 (PVE 9.2)
            </span>
            <span>·</span>
            <span>SDN:</span>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono font-medium">
              10.10.10.0/24
            </span>
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
              <Wallet className="w-4 h-4 text-emerald-600" />
              <span className="font-semibold">
                {profile ? formatVND(profile.balance) : '...'}
              </span>
              <button
                onClick={refreshProfile}
                title="Làm mới số dư"
                className="ml-1 text-emerald-600 hover:text-emerald-800 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              onClick={logout}
              className="md:hidden p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
