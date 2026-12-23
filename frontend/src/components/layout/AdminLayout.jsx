import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Package,
  CalendarRange,
  History,
  Settings,
  Sparkles,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWebSocket } from '../../context/WebSocketContext';

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/daily-planner', label: 'Daily Planner', icon: Sparkles },
  { to: '/admin/clients', label: 'Clients', icon: Users },
  { to: '/admin/packages', label: 'Packages', icon: Package },
  { to: '/admin/monthly', label: 'Monthly Management', icon: CalendarRange },
  { to: '/admin/activity-logs', label: 'Activity Logs', icon: History },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const { connected } = useWebSocket();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F5F6FC] text-[#171923] flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#171923]/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 bg-white border-r border-[#E8EAF2] flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-[#E8EAF2]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#DC2626] text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#171923] leading-none">Client Portal</div>
              <div className="text-[11px] text-[#747B8C] mt-0.5">Agency Admin</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-[#747B8C] hover:text-[#171923] p-1"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#FEF2F2] text-[#DC2626] font-semibold'
                    : 'text-[#747B8C] hover:bg-[#F5F6FC] hover:text-[#171923]'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-[#E8EAF2]">
          <div className="px-3 py-2 text-xs text-[#747B8C] truncate">{user?.email}</div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-[#747B8C] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="h-14 bg-white/95 backdrop-blur-sm border-b border-[#E8EAF2] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-[#E8EAF2] text-[#171923] hover:bg-[#F5F6FC]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-medium text-[#747B8C]">Agency Operations</span>
          </div>
          <div className="flex items-center gap-3">
            <span
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#747B8C]"
              title={connected ? 'Real-time updates connected' : 'Reconnecting...'}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                }`}
              />
              {connected ? 'Live' : 'Syncing'}
            </span>
            <span className="hidden sm:inline-block text-xs text-[#747B8C]">{user?.email}</span>
            <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-[#FEF2F2] text-[#DC2626]">
              Admin
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
