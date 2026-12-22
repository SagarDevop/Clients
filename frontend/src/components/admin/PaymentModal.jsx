import { useState, useEffect } from 'react';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';

export function PaymentModal({ isOpen, onClose, subscription, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({
    monthlyFee: 0,
    amountPaid: 0,
    currency: 'INR',
    paymentNote: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (subscription) {
      setForm({
        monthlyFee: subscription.payment?.monthlyFee ?? 0,
        amountPaid: subscription.payment?.amountPaid ?? 0,
        currency: subscription.payment?.currency || 'INR',
        paymentNote: subscription.payment?.paymentNote || '',
      });
    }
  }, [subscription, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subscription) return;
    setSaving(true);
    try {
      const res = await api.patch(`/admin/subscriptions/${subscription._id}/payment`, {
        monthlyFee: Number(form.monthlyFee) || 0,
        amountPaid: Number(form.amountPaid) || 0,
        currency: form.currency,
        paymentNote: form.paymentNote,
      });
      toast.success('Monthly payment updated');
      onSaved?.(res.data.data.payment);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Update Monthly Payment" maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Currency</label>
            <select
              value={form.currency}
              onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
              className="w-full h-9 px-2.5 text-sm border border-[#E2E8F0] rounded-md bg-white"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Monthly Fee</label>
            <input
              type="number"
              min="0"
              required
              value={form.monthlyFee}
              onChange={(e) => setForm((f) => ({ ...f, monthlyFee: e.target.value }))}
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Amount Paid</label>
            <input
              type="number"
              min="0"
              required
              value={form.amountPaid}
              onChange={(e) => setForm((f) => ({ ...f, amountPaid: e.target.value }))}
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1">
            Payment Note (optional, visible to client)
          </label>
          <input
            type="text"
            placeholder="e.g. Paid via UPI / Bank Transfer"
            value={form.paymentNote}
            onChange={(e) => setForm((f) => ({ ...f, paymentNote: e.target.value }))}
            className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save Payment
          </Button>
        </div>
      </form>
    </Modal>
  );
}
