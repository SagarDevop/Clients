import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Check,
  RotateCcw,
  Trash2,
  Edit2,
  Send,
  ExternalLink,
  CheckSquare,
} from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { MONTHS, DELIVERABLE_TYPE_LABELS } from '../../utils/constants';
import { getCurrentMonthYearIST, getMonthLabel, formatDate, toInputDate } from '../../utils/formatters';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

export function AdminDeliverablesPage() {
  const [searchParams] = useSearchParams();
  const ist = getCurrentMonthYearIST();

  const [clients, setClients] = useState([]);
  const [clientId, setClientId] = useState(searchParams.get('clientId') || '');
  const [month, setMonth] = useState(Number(searchParams.get('month')) || ist.month);
  const [year, setYear] = useState(Number(searchParams.get('year')) || ist.year);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [subscription, setSubscription] = useState(null);
  const [deliverables, setDeliverables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    type: 'REEL',
    title: '',
    description: '',
    scheduledDate: '',
    internalNote: '',
  });

  const [editItem, setEditItem] = useState(null);
  const [editForm, setEditForm] = useState({});

  const [publishItem, setPublishItem] = useState(null);
  const [publishForm, setPublishForm] = useState({
    publishedDate: toInputDate(new Date()),
    publishedUrl: '',
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const toast = useToast();

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/admin/clients', { params: { limit: 100 } });
        const list = res.data.data;
        setClients(list);
        if (!clientId && list.length > 0) {
          setClientId(list[0]._id);
        }
      } catch (err) {
        toast.error(err.message);
      }
    })();
  }, [clientId, toast]);

  const loadData = useCallback(async () => {
    if (!clientId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const subRes = await api.get('/admin/subscriptions', {
        params: { clientId, month, year },
      });
      const sub = subRes.data.data[0] || null;
      setSubscription(sub);

      if (!sub) {
        setDeliverables([]);
      } else {
        const delivRes = await api.get('/admin/deliverables', {
          params: {
            subscriptionId: sub._id,
            type: typeFilter,
            status: statusFilter,
            limit: 100,
          },
        });
        setDeliverables(delivRes.data.data);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [clientId, month, year, typeFilter, statusFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!subscription) return;
    setBusyId('create');
    try {
      await api.post('/admin/deliverables', {
        clientId,
        subscriptionId: subscription._id,
        type: createForm.type,
        title: createForm.title,
        description: createForm.description,
        scheduledDate: createForm.scheduledDate || null,
        internalNote: createForm.internalNote,
      });
      toast.success('Planned deliverable created');
      setCreateOpen(false);
      setCreateForm({ type: 'REEL', title: '', description: '', scheduledDate: '', internalNote: '' });
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const openEdit = (item) => {
    setEditItem(item);
    setEditForm({
      type: item.type,
      title: item.title,
      description: item.description || '',
      scheduledDate: toInputDate(item.scheduledDate),
      publishedDate: toInputDate(item.publishedDate),
      publishedUrl: item.publishedUrl || '',
      internalNote: item.internalNote || '',
    });
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    setBusyId(editItem._id);
    try {
      await api.patch(`/admin/deliverables/${editItem._id}`, {
        ...editForm,
        scheduledDate: editForm.scheduledDate || null,
        publishedDate: editForm.publishedDate || null,
      });
      toast.success('Deliverable updated');
      setEditItem(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const openPublish = (item) => {
    setPublishItem(item);
    setPublishForm({
      publishedDate: toInputDate(item.publishedDate) || toInputDate(new Date()),
      publishedUrl: item.publishedUrl || '',
    });
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setBusyId(publishItem._id);
    try {
      await api.patch(`/admin/deliverables/${publishItem._id}/publish`, publishForm);
      toast.success('Marked as published (pending approval)');
      setPublishItem(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleApprove = async (id) => {
    setBusyId(id);
    try {
      await api.patch(`/admin/deliverables/${id}/approve`);
      toast.success('Deliverable approved');
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRevert = async (id) => {
    setBusyId(id);
    try {
      await api.patch(`/admin/deliverables/${id}/revert-approval`);
      toast.success('Approval reverted to pending');
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget._id);
    try {
      await api.delete(`/admin/deliverables/${deleteTarget._id}`);
      toast.success('Deliverable deleted');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#172B4D]">Deliverables Manager</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Track planned, published, and approved deliverables per client month.
          </p>
        </div>
        {subscription && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> Add Deliverable
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-[#64748B] mb-1">Client</label>
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md bg-white"
          >
            {clients.map((c) => (
              <option key={c._id} value={c._id}>
                {c.businessName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1">Month / Year</label>
          <div className="flex gap-1.5">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="flex-1 h-9 px-2 text-xs border border-[#E2E8F0] rounded-md bg-white"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-20 h-9 px-2 text-xs border border-[#E2E8F0] rounded-md bg-white"
            >
              {[ist.year - 1, ist.year, ist.year + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1">Type</label>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full h-9 px-2.5 text-sm border border-[#E2E8F0] rounded-md bg-white"
          >
            <option value="ALL">All Types</option>
            <option value="REEL">Reel</option>
            <option value="STATIC_POST">Static Post</option>
            <option value="CAROUSEL">Carousel</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full h-9 px-2.5 text-sm border border-[#E2E8F0] rounded-md bg-white"
          >
            <option value="ALL">All Status</option>
            <option value="PLANNED">Planned</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="APPROVED">Approved</option>
          </select>
        </div>
      </div>

      {/* Subscription Progress Strip */}
      {subscription?.progress && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg px-4 py-3 flex flex-wrap items-center gap-4 text-xs">
          <span className="font-semibold text-[#172B4D]">
            {subscription.packageSnapshot?.name} ({getMonthLabel(month)} {year}):
          </span>
          {Object.values(subscription.progress.categories).map((cat) => (
            <span key={cat.type} className="text-[#475569]">
              {cat.label}: <strong className="text-[#172B4D]">{cat.approved}</strong>/{cat.target}
              {cat.extra > 0 && <span className="text-[#16A34A]"> (+{cat.extra})</span>}
            </span>
          ))}
        </div>
      )}

      {/* Deliverables Table */}
      {loading ? (
        <TableSkeleton rows={5} />
      ) : !subscription ? (
        <EmptyState
          icon={CheckSquare}
          title={`No subscription for ${getMonthLabel(month)} ${year}`}
          description="Create a monthly subscription in Monthly Management first before adding deliverables."
        />
      ) : deliverables.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No deliverables recorded for this month."
          description="Add a planned Reel, Static Post, Carousel, or Other deliverable."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Add Deliverable
            </Button>
          }
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                <th className="py-2.5 px-4">Deliverable</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Dates</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Workflow Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {deliverables.map((d) => (
                <tr key={d._id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3 px-4 max-w-xs">
                    <div className="font-medium text-[#172B4D]">{d.title}</div>
                    {d.internalNote && (
                      <div className="text-[11px] text-[#64748B] mt-0.5 truncate">
                        Note: {d.internalNote}
                      </div>
                    )}
                    {d.publishedUrl && (
                      <a
                        href={d.publishedUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#172B4D] hover:underline mt-0.5"
                      >
                        Instagram Link <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#334155]">
                    {DELIVERABLE_TYPE_LABELS[d.type] || d.type}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#64748B]">
                    <div>Sched: {formatDate(d.scheduledDate)}</div>
                    <div>Pub: {formatDate(d.publishedDate)}</div>
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1.5 flex-wrap">
                      {d.status === 'PLANNED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openPublish(d)}
                          disabled={busyId === d._id}
                        >
                          <Send className="w-3 h-3" /> Mark Published
                        </Button>
                      )}
                      {d.status === 'PENDING_APPROVAL' && (
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => handleApprove(d._id)}
                          loading={busyId === d._id}
                        >
                          <Check className="w-3 h-3" /> Approve
                        </Button>
                      )}
                      {d.status === 'APPROVED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleRevert(d._id)}
                          loading={busyId === d._id}
                        >
                          <RotateCcw className="w-3 h-3" /> Revert
                        </Button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(d)}
                        className="p-1.5 text-[#64748B] hover:text-[#172B4D] rounded hover:bg-[#F1F5F9]"
                        title="Edit deliverable"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(d)}
                        className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded hover:bg-[#F1F5F9]"
                        title="Delete deliverable"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Deliverable Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Add Planned Deliverable">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Content Type *</label>
              <select
                value={createForm.type}
                onChange={(e) => setCreateForm((f) => ({ ...f, type: e.target.value }))}
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md bg-white"
              >
                <option value="REEL">Reel</option>
                <option value="STATIC_POST">Static Post</option>
                <option value="CAROUSEL">Carousel</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Scheduled Date</label>
              <input
                type="date"
                value={createForm.scheduledDate}
                onChange={(e) => setCreateForm((f) => ({ ...f, scheduledDate: e.target.value }))}
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Title *</label>
            <input
              type="text"
              required
              minLength={2}
              value={createForm.title}
              onChange={(e) => setCreateForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Description</label>
            <textarea
              rows={2}
              value={createForm.description}
              onChange={(e) => setCreateForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full p-2.5 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Internal Note (Admin only)
            </label>
            <input
              type="text"
              value={createForm.internalNote}
              onChange={(e) => setCreateForm((f) => ({ ...f, internalNote: e.target.value }))}
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busyId === 'create'}>
              Create Deliverable
            </Button>
          </div>
        </form>
      </Modal>

      {/* Publish Modal */}
      <Modal
        isOpen={Boolean(publishItem)}
        onClose={() => setPublishItem(null)}
        title={`Mark Published: ${publishItem?.title || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handlePublish} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Published Date *</label>
            <input
              type="date"
              required
              value={publishForm.publishedDate}
              onChange={(e) => setPublishForm((f) => ({ ...f, publishedDate: e.target.value }))}
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Instagram URL (optional)
            </label>
            <input
              type="url"
              placeholder="https://instagram.com/..."
              value={publishForm.publishedUrl}
              onChange={(e) => setPublishForm((f) => ({ ...f, publishedUrl: e.target.value }))}
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPublishItem(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={busyId === publishItem?._id}>
              Submit for Approval
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Deliverable Modal */}
      <Modal
        isOpen={Boolean(editItem)}
        onClose={() => setEditItem(null)}
        title="Edit Deliverable"
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Type</label>
              <select
                value={editForm.type || 'REEL'}
                onChange={(e) => setEditForm((f) => ({ ...f, type: e.target.value }))}
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md bg-white"
              >
                <option value="REEL">Reel</option>
                <option value="STATIC_POST">Static Post</option>
                <option value="CAROUSEL">Carousel</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Scheduled Date</label>
              <input
                type="date"
                value={editForm.scheduledDate || ''}
                onChange={(e) => setEditForm((f) => ({ ...f, scheduledDate: e.target.value }))}
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Title *</label>
            <input
              type="text"
              required
              value={editForm.title || ''}
              onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Published Date</label>
              <input
                type="date"
                value={editForm.publishedDate || ''}
                onChange={(e) => setEditForm((f) => ({ ...f, publishedDate: e.target.value }))}
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Instagram URL</label>
              <input
                type="url"
                value={editForm.publishedUrl || ''}
                onChange={(e) => setEditForm((f) => ({ ...f, publishedUrl: e.target.value }))}
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Internal Note (Admin only)
            </label>
            <input
              type="text"
              value={editForm.internalNote || ''}
              onChange={(e) => setEditForm((f) => ({ ...f, internalNote: e.target.value }))}
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditItem(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={busyId === editItem?._id}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={busyId === deleteTarget?._id}
        title="Delete Deliverable"
        confirmLabel="Delete"
        message={`Permanently delete "${deleteTarget?.title}"? This action will be recorded in Activity Logs.`}
      />
    </div>
  );
}
