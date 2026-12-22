import { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import { Home, Folder, Activity, MessageSquare, Bell, Mail, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { InstallAppBanner } from '../common/InstallAppBanner';

const CLIENT_NAV = [
  { to: '/portal', label: 'Home', icon: Home, end: true },
  { to: '/portal/deliverables', label: 'Content', icon: Folder },
  { to: '/portal/activity', label: 'Activity', icon: Activity },
  { to: '/portal/feedback', label: 'Feedback', icon: MessageSquare },
];

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

export function ClientLayout() {
  const { client, logout } = useAuth();
  const { connected } = useWebSocket();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F5F6FC] text-[#171923] flex flex-col pb-24 md:pb-10">
      {/* Clean Mobile SaaS Header */}
      <header className="bg-[#F5F6FC]/95 backdrop-blur-sm sticky top-0 z-20 select-none border-b border-[#E8EAF2]/70">
        <div className="max-w-lg mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/portal" className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#2457F5] text-white flex items-center justify-center font-bold text-sm shrink-0">
              J
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-[#171923] leading-tight truncate">
                  Client Portal
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    connected ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                  }`}
                  title={connected ? 'Live updates active' : 'Reconnecting...'}
                />
              </div>
              <div className="text-[11px] text-[#747B8C] truncate leading-tight">
                {client?.businessName || 'Agency Dashboard'}
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2 relative">
            <Link
              to="/portal/activity"
              className="w-9 h-9 rounded-full bg-white border border-[#E8EAF2] flex items-center justify-center text-[#171923] hover:bg-[#F8FAFC] relative"
              aria-label="Activity notifications"
            >
              <Bell className="w-4 h-4" />
              {connected && (
                <span className="w-2 h-2 rounded-full bg-[#EF4444] absolute top-1.5 right-2" />
              )}
            </Link>

            <Link
              to="/portal/feedback"
              className="w-9 h-9 rounded-full bg-white border border-[#E8EAF2] flex items-center justify-center text-[#171923] hover:bg-[#F8FAFC] relative"
              aria-label="Feedback & messages"
            >
              <Mail className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="w-9 h-9 rounded-full bg-[#2457F5] text-white text-xs font-semibold flex items-center justify-center overflow-hidden border border-[#E8EAF2] cursor-pointer"
              aria-label="Profile menu"
            >
              {client?.logo ? (
                <img
                  src={client.logo}
                  alt={client.businessName}
                  className="w-full h-full object-cover"
                />
              ) : (
                getInitials(client?.businessName || 'CP')
              )}
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 top-11 z-40 w-48 bg-white border border-[#E8EAF2] rounded-xl shadow-lg p-2 space-y-1">
                  <div className="px-2.5 py-1.5 border-b border-[#E8EAF2]">
                    <div className="text-xs font-semibold text-[#171923] truncate">
                      {client?.businessName}
                    </div>
                    <div className="text-[11px] text-[#747B8C] truncate">
                      {client?.contactPerson}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Log out</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Desktop Centered Navigation Pills */}
      <div className="hidden md:block max-w-lg w-full mx-auto px-4 pt-3">
        <nav className="flex items-center gap-1.5 bg-white border border-[#E8EAF2] p-1 rounded-full">
          {CLIENT_NAV.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex-1 text-center py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#2457F5] text-white'
                    : 'text-[#747B8C] hover:text-[#171923]'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Centered Mobile-First Content */}
      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-4 space-y-4">
        <InstallAppBanner />
        <Outlet />
      </main>

      {/* Fixed Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-x border-[#E8EAF2] rounded-t-2xl shadow-[0_-4px_16px_rgba(23,25,35,0.06)] pb-[env(safe-area-inset-bottom)] select-none">
        <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
          {CLIENT_NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[#2457F5]' : 'text-[#747B8C]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`px-3.5 py-1 rounded-full transition-colors ${
                      isActive ? 'bg-[#EEF2FF]' : ''
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className={isActive ? 'font-semibold' : ''}>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
