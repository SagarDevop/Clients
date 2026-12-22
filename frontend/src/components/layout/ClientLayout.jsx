import { useState, useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { LayoutGrid, CheckCircle2, Clock, User, Download } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const CLIENT_NAV = [
  { to: '/portal', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/portal/deliverables', label: 'Deliverables', icon: CheckCircle2 },
  { to: '/portal/activity', label: 'Activity', icon: Clock },
  { to: '/portal/account', label: 'My Account', icon: User },
];

export function ClientLayout() {
  const { client } = useAuth();
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    setIsStandalone(standalone);

    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const result = await installPrompt.userChoice;
    if (result.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#DC2626] flex flex-col pb-20 md:pb-8">
      {/* Top Header */}
      <header className="bg-white border-b border-[#FECACA] sticky top-0 z-20">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#DC2626] truncate">
              {client?.businessName || 'Client Portal'}
            </div>
            <div className="text-[11px] text-[#64748B] truncate">
              Delivery & Progress Portal
            </div>
          </div>

          <div className="flex items-center gap-2">
            {installPrompt && !isStandalone && (
              <button
                type="button"
                onClick={handleInstall}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#DC2626] text-white text-xs font-medium hover:bg-[#B91C1C] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install App</span>
              </button>
            )}

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {CLIENT_NAV.map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#DC2626] text-white'
                        : 'text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2]'
                    }`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Centered Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-5">
        <Outlet context={{ installPrompt, handleInstall, isStandalone }} />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#FECACA] grid grid-cols-4 h-16">
        {CLIENT_NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-[#DC2626]' : 'text-[#64748B]'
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
