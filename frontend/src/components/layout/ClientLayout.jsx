import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Home, Clapperboard, Heart, MessageCircle, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { InstallAppBanner } from '../common/InstallAppBanner';

const CLIENT_NAV = [
  { to: '/portal', label: 'Home', icon: Home, end: true },
  { to: '/portal/deliverables', label: 'Content', icon: Clapperboard },
  { to: '/portal/activity', label: 'Activity', icon: Heart },
  { to: '/portal/feedback', label: 'Feedback', icon: MessageCircle },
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
    <div className="min-h-screen bg-[#FAFAFA] text-[#262626] flex flex-col pb-20 md:pb-10">
      {/* Instagram-style Top App Bar */}
      <header className="bg-white border-b border-[#DBDBDB] sticky top-0 z-20 select-none">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] flex items-center justify-center text-white text-xs font-bold shrink-0">
              J
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-bold tracking-tight text-[#262626]">
                  Jugarr
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    connected ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                  }`}
                  title={connected ? 'Live updates active' : 'Reconnecting...'}
                />
              </div>
              <div className="text-[11px] text-[#737373] truncate leading-none">
                {client?.businessName || 'Client Portal'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Desktop Nav */}
            <nav className="hidden md:flex items-center gap-1">
              {CLIENT_NAV.map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#262626] text-white'
                        : 'text-[#737373] hover:text-[#262626] hover:bg-[#F5F5F5]'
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
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#737373] hover:text-[#ED4956] hover:bg-[#FFF5F5] cursor-pointer"
              title="Log out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Centered Mobile-First Feed Container */}
      <main className="flex-1 max-w-xl w-full mx-auto px-3 sm:px-4 py-4 space-y-4">
        <InstallAppBanner />
        <Outlet />
      </main>

      {/* Instagram-style Fixed Mobile Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#DBDBDB] grid grid-cols-4 h-16 select-none">
        {CLIENT_NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                isActive ? 'text-[#262626]' : 'text-[#8E8E8E]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.75]'}`} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
