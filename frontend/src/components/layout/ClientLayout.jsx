import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutGrid, CheckCircle2, Clock, MessageSquare, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { InstallAppBanner } from '../common/InstallAppBanner';

const CLIENT_NAV = [
  { to: '/portal', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/portal/deliverables', label: 'Deliverables', icon: CheckCircle2 },
  { to: '/portal/activity', label: 'Activity', icon: Clock },
  { to: '/portal/feedback', label: 'Feedback', icon: MessageSquare },
];

export function ClientLayout() {
  const { client, logout } = useAuth();
  const { connected } = useWebSocket();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col pb-20 md:pb-8">
      <header className="bg-white border-b border-[#E2E8F0] sticky top-0 z-20 select-none">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#172B4D] truncate">
                {client?.businessName || 'Client Portal'}
              </span>
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  connected ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                }`}
                title={connected ? 'Live updates active' : 'Reconnecting...'}
              />
            </div>
            <div className="text-[11px] text-[#64748B] truncate">
              Delivery & Progress Portal
            </div>
          </div>

          <div className="flex items-center gap-2">
            <nav className="hidden md:flex items-center gap-1">
              {CLIENT_NAV.map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#172B4D] text-white'
                        : 'text-[#64748B] hover:text-[#172B4D] hover:bg-[#F1F5F9]'
                    }`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
              title="Log out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-4 space-y-4">
        <InstallAppBanner />
        <Outlet />
      </main>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2E8F0] grid grid-cols-4 h-16 select-none">
        {CLIENT_NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-[#172B4D]' : 'text-[#64748B]'
              }`
            }
          >
            <Icon className="w-5 h-5" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
