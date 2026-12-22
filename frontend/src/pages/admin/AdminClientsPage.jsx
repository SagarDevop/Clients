import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Search, KeyRound, Edit2, UserX, UserCheck, Users, Copy } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

const createClientSchema = z.object({
  businessName: z.string().min(2, 'Business name is required'),
  contactPerson: z.string().min(2, 'Contact person is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().optional(),
  businessCategory: z.string().optional(),
  packageId: z.string().min(1, 'Please select a package'),
  status: z.enum(['active', 'inactive']).default('active'),
});

const editClientSchema = z.object({
  businessName: z.string().min(2, 'Business name is required'),
  contactPerson: z.string().min(2, 'Contact person is required'),
  phone: z.string().optional(),
  businessCategory: z.string().optional(),
  defaultPackageId: z.string().optional(),
});

export function AdminClientsPage() {
  const [clients, setClients] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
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
    defaultValues: { status: 'active', packageId: '' },
  });

  const editForm = useForm({
    resolver: zodResolver(editClientSchema),
  });

  const handleCreate = async (values) => {
    try {
      const res = await api.post('/admin/clients', values);
      setCreateOpen(false);
      createForm.reset({ status: 'active', packageId: '' });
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

  const openEdit = (client) => {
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

  const handleResetPassword = async (client) => {
    try {
      const res = await api.post(`/admin/clients/${client._id}/reset-password`, {});
      setCredentialsModal({
        title: `Password Reset: ${client.businessName}`,
        email: client.userId?.email,
        password: res.data.data.temporaryPassword,
      });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const copyText = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#172B4D]">Clients</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Manage agency client accounts, assigned packages, and portal credentials.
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

      {/* Table */}
      {loading ? (
        <TableSkeleton rows={5} />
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
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                <th className="py-2.5 px-4">Business Name</th>
                <th className="py-2.5 px-4">Contact</th>
                <th className="py-2.5 px-4">Package</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Joined</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {clients.map((c) => (
                <tr key={c._id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3 px-4">
                    <Link
                      to={`/admin/clients/${c._id}`}
                      className="font-medium text-[#172B4D] hover:underline"
                    >
                      {c.businessName}
                    </Link>
                    {c.businessCategory && (
                      <div className="text-xs text-[#64748B]">{c.businessCategory}</div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-[#0F172A]">{c.contactPerson}</div>
                    <div className="text-xs text-[#64748B]">
                      {c.userId?.email} {c.phone ? `· ${c.phone}` : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#334155]">
                    {c.defaultPackageId?.name || 'Unassigned'}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="py-3 px-4 text-xs text-[#64748B]">{formatDate(c.joinedAt)}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-1.5 text-[#64748B] hover:text-[#172B4D] rounded hover:bg-[#F1F5F9]"
                        title="Edit client"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetPassword(c)}
                        className="p-1.5 text-[#64748B] hover:text-[#172B4D] rounded hover:bg-[#F1F5F9]"
                        title="Reset password"
                      >
                        <KeyRound className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatusTarget(c)}
                        className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded hover:bg-[#F1F5F9]"
                        title={c.status === 'active' ? 'Deactivate client' : 'Activate client'}
                      >
                        {c.status === 'active' ? (
                          <UserX className="w-4 h-4" />
                        ) : (
                          <UserCheck className="w-4 h-4 text-[#16A34A]" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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

      {/* Credentials Display Modal */}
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

      {/* Activate / Deactivate Confirm Dialog */}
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
    </div>
  );
}
