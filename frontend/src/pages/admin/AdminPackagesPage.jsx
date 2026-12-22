import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Edit2, PowerOff, Package as PackageIcon, Trash2 } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

const packageSchema = z.object({
  name: z.string().min(2, 'Package name is required'),
  description: z.string().optional(),
  reels: z.coerce.number().int().min(0),
  staticPosts: z.coerce.number().int().min(0),
  stories: z.coerce.number().int().min(0),
  other: z.coerce.number().int().min(0),
});

export function AdminPackagesPage() {
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [customServices, setCustomServices] = useState([]);
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [processing, setProcessing] = useState(false);
  const toast = useToast();

  const loadPackages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/packages');
      setPackages(res.data.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  const form = useForm({
    resolver: zodResolver(packageSchema),
    defaultValues: {
      name: '',
      description: '',
      reels: 12,
      staticPosts: 10,
      stories: 30,
      other: 0,
    },
  });

  const openCreate = () => {
    setEditing(null);
    setCustomServices([]);
    form.reset({
      name: '',
      description: '',
      reels: 12,
      staticPosts: 10,
      stories: 30,
      other: 0,
    });
    setModalOpen(true);
  };

  const openEdit = (pkg) => {
    setEditing(pkg);
    setCustomServices(
      Array.isArray(pkg.deliverables?.customServices)
        ? pkg.deliverables.customServices.map((c) => ({ name: c.name, count: c.count }))
        : []
    );
    form.reset({
      name: pkg.name,
      description: pkg.description || '',
      reels: pkg.deliverables.reels,
      staticPosts: pkg.deliverables.staticPosts,
      stories: pkg.deliverables.stories,
      other: pkg.deliverables.other,
    });
    setModalOpen(true);
  };

  const addCustomField = () => {
    setCustomServices((prev) => [...prev, { name: '', count: 1 }]);
  };

  const updateCustomField = (idx, key, value) => {
    setCustomServices((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [key]: value } : item))
    );
  };

  const removeCustomField = (idx) => {
    setCustomServices((prev) => prev.filter((_, i) => i !== idx));
  };

  const onSubmit = async (values) => {
    const validCustom = customServices
      .map((c) => ({ name: c.name.trim(), count: Math.max(0, Number(c.count) || 0) }))
      .filter((c) => c.name.length > 0);

    const payload = {
      name: values.name,
      description: values.description || '',
      deliverables: {
        reels: values.reels,
        staticPosts: values.staticPosts,
        carousels: 0,
        stories: values.stories,
        other: values.other,
        customServices: validCustom,
      },
    };
    try {
      if (editing) {
        await api.patch(`/admin/packages/${editing._id}`, payload);
        toast.success('Package template updated (existing monthly snapshots preserved)');
      } else {
        await api.post('/admin/packages', payload);
        toast.success('Package template created');
      }
      setModalOpen(false);
      loadPackages();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    setProcessing(true);
    try {
      await api.delete(`/admin/packages/${deactivateTarget._id}`);
      toast.success('Package deactivated');
      setDeactivateTarget(null);
      loadPackages();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#172B4D]">Packages</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Reusable monthly service templates. Editing a template does not overwrite existing client snapshots.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" /> Create Package
        </Button>
      </div>

      {loading ? (
        <CardSkeleton count={3} />
      ) : packages.length === 0 ? (
        <EmptyState
          icon={PackageIcon}
          title="No package templates"
          description="Create a monthly package template (e.g. Growth Package) before onboarding clients."
          action={
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" /> Create Package
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {packages.map((pkg) => (
            <div
              key={pkg._id}
              className="bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#172B4D]">{pkg.name}</h3>
                  <StatusBadge status={pkg.isActive ? 'active' : 'inactive'} />
                </div>
                {pkg.description && (
                  <p className="text-xs text-[#64748B] mt-1">{pkg.description}</p>
                )}

                <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-[#E2E8F0] text-xs">
                  <div className="flex justify-between py-1 px-2 bg-[#F8FAFC] rounded">
                    <span className="text-[#64748B]">Stories</span>
                    <span className="font-semibold text-[#172B4D]">{pkg.deliverables.stories}</span>
                  </div>
                  <div className="flex justify-between py-1 px-2 bg-[#F8FAFC] rounded">
                    <span className="text-[#64748B]">Reels</span>
                    <span className="font-semibold text-[#172B4D]">{pkg.deliverables.reels}</span>
                  </div>
                  <div className="flex justify-between py-1 px-2 bg-[#F8FAFC] rounded">
                    <span className="text-[#64748B]">Static Posts</span>
                    <span className="font-semibold text-[#172B4D]">
                      {pkg.deliverables.staticPosts}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 px-2 bg-[#F8FAFC] rounded">
                    <span className="text-[#64748B]">Other</span>
                    <span className="font-semibold text-[#172B4D]">{pkg.deliverables.other}</span>
                  </div>
                  {(pkg.deliverables.customServices || []).map((cs, i) => (
                    <div
                      key={`${cs.name}-${i}`}
                      className="flex justify-between py-1 px-2 bg-[#F8FAFC] rounded col-span-2"
                    >
                      <span className="text-[#64748B] truncate">{cs.name}</span>
                      <span className="font-semibold text-[#172B4D]">{cs.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" size="sm" onClick={() => openEdit(pkg)}>
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </Button>
                {pkg.isActive && (
                  <Button variant="ghost" size="sm" onClick={() => setDeactivateTarget(pkg)}>
                    <PowerOff className="w-3.5 h-3.5 text-[#DC2626]" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Package Template' : 'Create Package Template'}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Package Name *</label>
            <input
              type="text"
              placeholder="e.g. Social Media Growth Package"
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
              {...form.register('name')}
            />
            {form.formState.errors.name && (
              <p className="text-xs text-[#DC2626] mt-1">{form.formState.errors.name.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Description</label>
            <textarea
              rows={2}
              className="w-full p-2.5 text-sm border border-[#E2E8F0] rounded-md"
              {...form.register('description')}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { name: 'stories', label: 'Stories' },
              { name: 'reels', label: 'Reels' },
              { name: 'staticPosts', label: 'Static Posts' },
              { name: 'other', label: 'Other Services' },
            ].map((field) => (
              <div key={field.name}>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  {field.label}
                </label>
                <input
                  type="number"
                  min="0"
                  className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                  {...form.register(field.name)}
                />
              </div>
            ))}
          </div>

          {/* Dynamic Custom Monthly Fields */}
          <div className="pt-2 border-t border-[#E2E8F0] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#172B4D]">
                Custom Monthly Fields (Optional)
              </span>
              <Button type="button" variant="secondary" size="sm" onClick={addCustomField}>
                <Plus className="w-3.5 h-3.5" /> Add Field
              </Button>
            </div>

            {customServices.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                Add manual deliverables like YouTube Shorts, LinkedIn Posts, Blogs, etc.
              </p>
            ) : (
              <div className="space-y-2">
                {customServices.map((cs, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Field name (e.g. YouTube Shorts)"
                      value={cs.name}
                      onChange={(e) => updateCustomField(idx, 'name', e.target.value)}
                      className="flex-1 h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Count"
                      value={cs.count}
                      onChange={(e) => updateCustomField(idx, 'count', e.target.value)}
                      className="w-24 h-9 px-2.5 text-sm border border-[#E2E8F0] rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() => removeCustomField(idx)}
                      className="p-2 text-[#64748B] hover:text-[#DC2626] rounded hover:bg-[#F1F5F9]"
                      title="Remove field"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              {editing ? 'Save Template' : 'Create Package'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={handleDeactivate}
        loading={processing}
        title="Deactivate Package"
        confirmLabel="Deactivate"
        message={`Deactivate "${deactivateTarget?.name}"? Existing monthly subscriptions using this package will remain intact.`}
      />
    </div>
  );
}
