import { useState, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { KeyRound, LogOut, Building2, Mail, Phone, User, Smartphone, Download } from 'lucide-react';
import { api } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';

export function ClientAccountPage() {
  const { logout } = useAuth();
  const { installPrompt, handleInstall, isStandalone } = useOutletContext() || {};
  const navigate = useNavigate();
  const toast = useToast();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/client/profile')
      .then((res) => setProfile(res.data.data))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/auth/change-password', passwords);
      toast.success('Password updated successfully');
      setPasswords({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (loading) return <TableSkeleton rows={3} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-white">My Account</h1>
        <p className="text-xs text-white/85">Your business profile and security settings.</p>
      </div>

      {/* Business Info (Read-only) */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-3">
        <div className="flex items-center gap-2.5 text-sm">
          <Building2 className="w-4 h-4 text-[#64748B]" />
          <span className="text-[#64748B] w-28">Business:</span>
          <span className="font-medium text-[#172B4D]">{profile?.businessName}</span>
        </div>
        <div className="flex items-center gap-2.5 text-sm">
          <User className="w-4 h-4 text-[#64748B]" />
          <span className="text-[#64748B] w-28">Contact:</span>
          <span className="text-[#0F172A]">{profile?.contactPerson}</span>
        </div>
        <div className="flex items-center gap-2.5 text-sm">
          <Mail className="w-4 h-4 text-[#64748B]" />
          <span className="text-[#64748B] w-28">Email:</span>
          <span className="text-[#0F172A]">{profile?.email}</span>
        </div>
        <div className="flex items-center gap-2.5 text-sm">
          <Phone className="w-4 h-4 text-[#64748B]" />
          <span className="text-[#64748B] w-28">Phone:</span>
          <span className="text-[#0F172A]">{profile?.phone || '—'}</span>
        </div>
      </div>

      {/* Change Password */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex items-center gap-2 mb-3">
          <KeyRound className="w-4 h-4 text-[#172B4D]" />
          <h2 className="text-sm font-semibold text-[#172B4D]">Change Password</h2>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-3 max-w-sm">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={passwords.currentPassword}
              onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
              className="w-full h-10 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              New Password (min 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={passwords.newPassword}
              onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
              className="w-full h-10 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <Button type="submit" loading={saving} className="w-full sm:w-auto h-10">
            Update Password
          </Button>
        </form>
      </div>

      {/* Download Lightweight App */}
      {!isStandalone && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-2.5">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#DC2626]" />
            <h2 className="text-sm font-semibold text-[#0F172A]">Install Phone App (Lightweight)</h2>
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed">
            Install Client Portal on your phone home screen for fast, app-like access (under 1 MB).
          </p>
          {installPrompt ? (
            <Button size="sm" onClick={handleInstall}>
              <Download className="w-3.5 h-3.5" /> Install App
            </Button>
          ) : (
            <p className="text-xs text-[#475569] bg-[#FEF2F2] border border-[#FECACA] rounded-md p-2.5">
              On Android Chrome: tap menu (⋮) → <strong>Add to Home screen</strong>. On iPhone Safari:
              tap Share → <strong>Add to Home Screen</strong>.
            </p>
          )}
        </div>
      )}

      {/* Logout */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex items-center justify-between">
        <span className="text-sm text-[#475569]">Sign out of your portal session</span>
        <Button variant="secondary" onClick={handleLogout}>
          <LogOut className="w-4 h-4" /> Log Out
        </Button>
      </div>
    </div>
  );
}
