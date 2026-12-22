import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Plus,
  Search,
  KeyRound,
  Edit2,
  UserX,
  UserCheck,
  Users,
  Copy,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/Badge';
import { ProgressBar } from '../../components/common/ProgressBar';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { PasswordInput } from '../../components/common/PasswordInput';

const createClientSchema = z.object({
  businessName: z.string().min(2, 'Business name is required'),
  contactPerson: z.string().min(2, 'Contact person is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().optional(),
  businessCategory: z.string().optional(),
  packageId: z.string().min(1, 'Please select a package'),
  monthlyFee: z.coerce.number().min(0, 'Price cannot be negative').optional().default(0),
  currency: z.enum(['INR', 'USD', 'EUR']).optional().default('INR'),
  status: z.enum(['active', 'inactive']).default('active'),
  initialPassword: z
    .string()
    .refine((v) => !v || v.length >= 8, 'Password must be at least 8 characters')
    .optional(),
});

const editClientSchema = z.object({
  businessName: z.string().min(2, 'Business name is required'),
  contactPerson: z.string().min(2, 'Contact person is required'),
  phone: z.string().optional(),
  businessCategory: z.string().optional(),
  defaultPackageId: z.string().optional(),
});

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

export function AdminClientsPage() {
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [customResetPassword, setCustomResetPassword] = useState('');
  const [credentialsModal, setCredentialsModal] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const toast = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [clientsRes, pkgRes] = await Promise.all([
        api.get('/admin/clients', { params: { search, status: statusFilter, limit: 100 } }),
        api.get('/admin/packages', { params: { active: 'true' } }),
      ]);
      setClients(clientsRes.data.data);
      setPackages(pkgRes.data.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const createForm = useForm({
    resolver: zodResolver(createClientSchema),
    defaultValues: { status: 'active', packageId: '', monthlyFee: 0, currency: 'INR' },
  });

  const editForm = useForm({
    resolver: zodResolver(editClientSchema),
  });

  const handleCreate = async (values) => {
    try {
      const payload = { ...values };
      if (!payload.initialPassword?.trim()) {
        delete payload.initialPassword;
      }
      const res = await api.post('/admin/clients', payload);
      setCreateOpen(false);
      createForm.reset({ status: 'active', packageId: '', monthlyFee: 0, currency: 'INR', initialPassword: '' });
      setCredentialsModal({
        title: 'Client Created Successfully',
        email: res.data.data.user.email,
        password: res.data.data.initialPassword,
      });
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openEdit = (e, client) => {
    e.stopPropagation();
    setEditingClient(client);
    editForm.reset({
      businessName: client.businessName,
      contactPerson: client.contactPerson,
      phone: client.phone || '',
      businessCategory: client.businessCategory || '',
      defaultPackageId: client.defaultPackageId?._id || '',
    });
  };

  const handleEdit = async (values) => {
    try {
      await api.patch(`/admin/clients/${editingClient._id}`, values);
      toast.success('Client updated');
      setEditingClient(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    setSubmitting(true);
    const nextStatus = statusTarget.status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/admin/clients/${statusTarget._id}/status`, { status: nextStatus });
      toast.success(`Client ${nextStatus === 'active' ? 'activated' : 'deactivated'}`);
      setStatusTarget(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openResetPasswordModal = (e, client) => {
    e.stopPropagation();
    setCustomResetPassword('');
    setResetTarget(client);
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSubmitting(true);
    try {
      const payload = customResetPassword.trim()
        ? { newPassword: customResetPassword.trim() }
        : {};
      const res = await api.post(`/admin/clients/${resetTarget._id}/reset-password`, payload);
      const targetEmail = resetTarget.userId?.email;
      const targetName = resetTarget.businessName;
      setResetTarget(null);
      setCustomResetPassword('');
      setCredentialsModal({
        title: `Password Reset: ${targetName}`,
        email: targetEmail,
        password: res.data.data.temporaryPassword,
      });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const copyText = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  const handleDeleteClient = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.delete(`/admin/clients/${deleteTarget._id}`);
      setClients((prev) => prev.filter((c) => c._id !== deleteTarget._id));
      toast.success(`Deleted "${deleteTarget.businessName}" permanently`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#172B4D]">Clients</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Select a client to open their monthly grid tracker.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" /> Add Client
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search business, contact, category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#172B4D]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-md text-[#172B4D]"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Client Cards Grid */}
      {loading ? (
        <CardSkeleton count={6} />
      ) : clients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No clients yet"
          description="Create your first client to generate their portal login and current monthly subscription."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Add Client
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {clients.map((c) => {
            const summary = c.currentMonthSummary;
            const percent = summary?.overallProgressPercent ?? 0;
            const completed = summary?.overallCompleted ?? 0;
            const target = summary?.overallTarget ?? 0;
            const packageName =
              summary?.packageName || c.defaultPackageId?.name || 'Unassigned';

            return (
              <div
                key={c._id}
                onClick={() => navigate(`/admin/clients/${c._id}`)}
                className="bg-white border border-[#E2E8F0] hover:border-[#172B4D] rounded-lg p-4 flex flex-col justify-between gap-3 cursor-pointer transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {c.logo ? (
                      <img
                        src={c.logo}
                        alt={c.businessName}
                        className="w-10 h-10 rounded-md object-cover border border-[#E2E8F0] shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-md bg-[#172B4D] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                        {getInitials(c.businessName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#172B4D] truncate">
                        {c.businessName}
                      </h3>
                      <p className="text-xs text-[#64748B] truncate">{packageName}</p>
                    </div>
                  </div>
                  <StatusBadge status={c.status} />
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B]">Monthly Progress</span>
                    <span className="font-semibold text-[#172B4D]">
                      {completed} / {target} ({percent}%)
                    </span>
                  </div>
                  <ProgressBar
                    percent={percent}
                    height="h-1.5"
                    color={percent >= 100 && target > 0 ? 'bg-[#16A34A]' : 'bg-[#172B4D]'}
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => openEdit(e, c)}
                      className="p-1.5 text-[#64748B] hover:text-[#172B4D] rounded hover:bg-[#F1F5F9]"
                      title="Edit client"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => openResetPasswordModal(e, c)}
                      className="p-1.5 text-[#64748B] hover:text-[#172B4D] rounded hover:bg-[#F1F5F9]"
                      title="Set or reset password"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setStatusTarget(c);
                      }}
                      className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded hover:bg-[#F1F5F9]"
                      title={c.status === 'active' ? 'Deactivate client' : 'Activate client'}
                    >
                      {c.status === 'active' ? (
                        <UserX className="w-3.5 h-3.5" />
                      ) : (
                        <UserCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(c);
                      }}
                      className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded hover:bg-[#FEE2E2]/50"
                      title="Delete client permanently"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#172B4D]">
                    Open Tracker <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Client Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Add New Client">
        <form onSubmit={createForm.handleSubmit(handleCreate)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Business Name *
            </label>
            <input
              type="text"
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
              {...createForm.register('businessName')}
            />
            {createForm.formState.errors.businessName && (
              <p className="text-xs text-[#DC2626] mt-1">
                {createForm.formState.errors.businessName.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                Contact Person *
              </label>
              <input
                type="text"
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                {...createForm.register('contactPerson')}
              />
              {createForm.formState.errors.contactPerson && (
                <p className="text-xs text-[#DC2626] mt-1">
                  {createForm.formState.errors.contactPerson.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Email *</label>
              <input
                type="email"
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                {...createForm.register('email')}
              />
              {createForm.formState.errors.email && (
                <p className="text-xs text-[#DC2626] mt-1">
                  {createForm.formState.errors.email.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Phone</label>
              <input
                type="text"
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                {...createForm.register('phone')}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Category</label>
              <input
                type="text"
                placeholder="e.g. Wellness, Fashion"
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                {...createForm.register('businessCategory')}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Assign Monthly Package *
            </label>
            <select
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md bg-white"
              {...createForm.register('packageId')}
            >
              <option value="">Select a package...</option>
              {packages.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.deliverables.reels}R / {p.deliverables.staticPosts}P /{' '}
                  {p.deliverables.carousels}C / {p.deliverables.stories}S)
                </option>
              ))}
            </select>
            {createForm.formState.errors.packageId && (
              <p className="text-xs text-[#DC2626] mt-1">
                {createForm.formState.errors.packageId.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Currency</label>
              <select
                className="w-full h-9 px-2.5 text-sm border border-[#E2E8F0] rounded-md bg-white"
                {...createForm.register('currency')}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-[#334155] mb-1">
                Monthly Package Price (visible to client)
              </label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 15000"
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                {...createForm.register('monthlyFee')}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Initial Password (optional — leave blank to auto-generate)
            </label>
            <PasswordInput
              placeholder="Min 8 characters or leave blank"
              className="h-9 text-sm"
              {...createForm.register('initialPassword')}
            />
            {createForm.formState.errors.initialPassword && (
              <p className="text-xs text-[#DC2626] mt-1">
                {createForm.formState.errors.initialPassword.message}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createForm.formState.isSubmitting}>
              Create Client
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Client Modal */}
      <Modal
        isOpen={Boolean(editingClient)}
        onClose={() => setEditingClient(null)}
        title="Edit Client"
      >
        <form onSubmit={editForm.handleSubmit(handleEdit)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Business Name</label>
            <input
              type="text"
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
              {...editForm.register('businessName')}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Contact Person</label>
            <input
              type="text"
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
              {...editForm.register('contactPerson')}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Phone</label>
              <input
                type="text"
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                {...editForm.register('phone')}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Category</label>
              <input
                type="text"
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                {...editForm.register('businessCategory')}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Default Package (for future months)
            </label>
            <select
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md bg-white"
              {...editForm.register('defaultPackageId')}
            >
              <option value="">Unassigned</option>
              {packages.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditingClient(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={editForm.formState.isSubmitting}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Credentials Modal */}
      <Modal
        isOpen={Boolean(credentialsModal)}
        onClose={() => setCredentialsModal(null)}
        title={credentialsModal?.title || 'Client Credentials'}
        maxWidth="max-w-md"
      >
        <p className="text-xs text-[#64748B] mb-3">
          Share these login credentials securely with the client. The password is only shown once.
        </p>
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-3 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#64748B]">Email:</span>
            <span className="font-mono text-xs text-[#0F172A]">{credentialsModal?.email}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#64748B]">Password:</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#172B4D]">
                {credentialsModal?.password}
              </span>
              <button
                type="button"
                onClick={() => copyText(credentialsModal?.password)}
                className="p-1 text-[#64748B] hover:text-[#172B4D]"
                title="Copy password"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
        <div className="flex justify-end mt-4">
          <Button onClick={() => setCredentialsModal(null)}>Done</Button>
        </div>
      </Modal>

      {/* Status Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleToggleStatus}
        loading={submitting}
        title={statusTarget?.status === 'active' ? 'Deactivate Client' : 'Activate Client'}
        variant={statusTarget?.status === 'active' ? 'danger' : 'success'}
        confirmLabel={statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'}
        message={
          statusTarget?.status === 'active'
            ? `Deactivating "${statusTarget?.businessName}" will immediately prevent them from logging into the Client Portal.`
            : `Reactivating "${statusTarget?.businessName}" will restore their Client Portal login access.`
        }
      />

      {/* Set / Reset Client Password Modal */}
      <Modal
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Set Password: ${resetTarget?.businessName || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5">
          <p className="text-xs text-[#64748B]">
            Enter a custom password for <strong>{resetTarget?.userId?.email}</strong>, or leave blank to auto-generate one.
          </p>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              New Password (optional, min 8 chars)
            </label>
            <PasswordInput
              minLength={8}
              placeholder="Leave blank to auto-generate"
              value={customResetPassword}
              onChange={(e) => setCustomResetPassword(e.target.value)}
              className="h-9 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setResetTarget(null)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {customResetPassword.trim() ? 'Set Password' : 'Auto-Generate Password'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Permanent Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteClient}
        loading={submitting}
        title="Delete Client Permanently"
        variant="danger"
        confirmLabel="Yes, Delete Forever"
        message={`Are you sure you want to permanently delete "${deleteTarget?.businessName}"? This will remove their login account, all monthly subscriptions, and all deliverables. This action cannot be undone.`}
      />
    </div>
  );
}
