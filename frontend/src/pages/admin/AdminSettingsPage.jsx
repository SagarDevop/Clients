import { useState } from 'react';
import { RefreshCw, KeyRound } from 'lucide-react';
import { api } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';

export function AdminSettingsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [savingPassword, setSavingPassword] = useState(false);
  const [reconciling, setReconciling] = useState(false);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await api.patch('/auth/change-password', passwords);
      toast.success('Admin password updated');
      setPasswords({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleReconcile = async () => {
    setReconciling(true);
    try {
      const res = await api.post('/admin/subscriptions/reconcile');
      const { createdCount, month, year } = res.data.data;
      toast.success(
        `Reconciled ${month}/${year}: ${createdCount} new monthly subscription(s) generated.`
      );
    } catch (err) {
      toast.error(err.message);
    } finally {
      setReconciling(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold text-[#172B4D]">Settings</h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Manage your agency admin security and monthly subscription automation.
        </p>
      </div>

      {/* Password Change */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex items-center gap-2 mb-3">
          <KeyRound className="w-4 h-4 text-[#172B4D]" />
          <h2 className="text-sm font-semibold text-[#172B4D]">Change Admin Password</h2>
        </div>
        <p className="text-xs text-[#64748B] mb-4">Signed in as {user?.email}</p>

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
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              New Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={passwords.newPassword}
              onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <Button type="submit" loading={savingPassword}>
            Update Password
          </Button>
        </form>
      </div>

      {/* Monthly Reconciliation */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex items-center gap-2 mb-2">
          <RefreshCw className="w-4 h-4 text-[#172B4D]" />
          <h2 className="text-sm font-semibold text-[#172B4D]">
            Monthly Subscription Reconciliation
          </h2>
        </div>
        <p className="text-xs text-[#64748B] mb-4 leading-relaxed">
          The system automatically generates monthly subscriptions on the 1st of every calendar
          month (Asia/Kolkata). You can also trigger an idempotent reconciliation check manually.
        </p>
        <Button variant="secondary" onClick={handleReconcile} loading={reconciling}>
          <RefreshCw className="w-3.5 h-3.5" /> Reconcile Current Month
        </Button>
      </div>
    </div>
  );
}
