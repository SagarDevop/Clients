import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, CalendarRange, Mail, Phone, Building2 } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { formatDate, getMonthLabel, getCurrentMonthYearIST } from '../../utils/formatters';
import { MONTHS } from '../../utils/constants';
import { StatusBadge } from '../../components/common/Badge';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { DeliverableBoxGrid } from '../../components/admin/DeliverableBoxGrid';

export function AdminClientDetailPage() {
  const { id } = useParams();
  const ist = getCurrentMonthYearIST();
  const [month, setMonth] = useState(ist.month);
  const [year, setYear] = useState(ist.year);

  const [data, setData] = useState(null);
  const [activeSub, setActiveSub] = useState(null);
  const [deliverables, setDeliverables] = useState([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  const loadClientAndDeliverables = useCallback(async () => {
    setLoading(true);
    try {
      const [clientRes, subRes] = await Promise.all([
        api.get(`/admin/clients/${id}`),
        api.get('/admin/subscriptions', { params: { clientId: id, month, year } }),
      ]);
      setData(clientRes.data.data);

      const sub = subRes.data.data[0] || null;
      setActiveSub(sub);

      if (sub) {
        const delivRes = await api.get('/admin/deliverables', {
          params: { subscriptionId: sub._id, limit: 200 },
        });
        setDeliverables(delivRes.data.data);
      } else {
        setDeliverables([]);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, month, year, toast]);

  useEffect(() => {
    loadClientAndDeliverables();
  }, [loadClientAndDeliverables]);

  if (loading && !data) return <TableSkeleton rows={5} />;
  if (!data) return null;

  const { client, subscriptions } = data;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <Link
          to="/admin/clients"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#DC2626] mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Clients
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-[#0F172A]">{client.businessName}</h1>
            <StatusBadge status={client.status} />
          </div>
          <Link
            to={`/admin/deliverables?clientId=${client._id}&month=${month}&year=${year}`}
            className="text-xs font-medium px-3 py-1.5 rounded-md bg-[#DC2626] text-white hover:bg-[#B91C1C]"
          >
            Full Deliverables Table
          </Link>
        </div>
      </div>

      {/* Quick Delivery Box Tracker */}
      <div className="space-y-3">
        <div className="bg-white border border-[#E2E8F0] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Quick Delivery Tracker — {getMonthLabel(month)} {year}
            </h2>
            <p className="text-xs text-[#64748B]">
              Green boxes are delivered. Click any empty box to mark as delivered.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="h-8 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md"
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
              className="h-8 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md"
            >
              {[ist.year - 1, ist.year, ist.year + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeSub ? (
          <DeliverableBoxGrid
            subscription={activeSub}
            deliverables={deliverables}
            onUpdated={loadClientAndDeliverables}
          />
        ) : (
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 text-center text-xs text-[#64748B]">
            No subscription found for {getMonthLabel(month)} {year}.{' '}
            <Link to="/admin/monthly" className="text-[#DC2626] font-medium hover:underline">
              Create one in Monthly Management
            </Link>
            .
          </div>
        )}
      </div>

      {/* Profile Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-2">
          <div className="text-xs font-semibold text-[#64748B] uppercase">Contact Details</div>
          <div className="text-sm font-medium text-[#0F172A]">{client.contactPerson}</div>
          <div className="flex items-center gap-2 text-xs text-[#475569]">
            <Mail className="w-3.5 h-3.5 text-[#94A3B8]" /> {client.userId?.email}
          </div>
          {client.phone && (
            <div className="flex items-center gap-2 text-xs text-[#475569]">
              <Phone className="w-3.5 h-3.5 text-[#94A3B8]" /> {client.phone}
            </div>
          )}
          {client.businessCategory && (
            <div className="flex items-center gap-2 text-xs text-[#475569]">
              <Building2 className="w-3.5 h-3.5 text-[#94A3B8]" /> {client.businessCategory}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-2">
          <div className="text-xs font-semibold text-[#64748B] uppercase">Default Package</div>
          <div className="text-sm font-medium text-[#0F172A]">
            {client.defaultPackageId?.name || 'Unassigned'}
          </div>
          {client.defaultPackageId?.deliverables && (
            <div className="text-xs text-[#64748B]">
              {client.defaultPackageId.deliverables.reels} Reels ·{' '}
              {client.defaultPackageId.deliverables.staticPosts} Static ·{' '}
              {client.defaultPackageId.deliverables.carousels} Carousels ·{' '}
              {client.defaultPackageId.deliverables.stories} Stories
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-2">
          <div className="text-xs font-semibold text-[#64748B] uppercase">Account Timeline</div>
          <div className="text-xs text-[#475569]">Joined: {formatDate(client.joinedAt)}</div>
          <div className="text-xs text-[#475569]">
            Last Login: {client.userId?.lastLoginAt ? formatDate(client.userId.lastLoginAt) : 'Never'}
          </div>
        </div>
      </div>

      {/* Subscriptions History */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center gap-2">
          <CalendarRange className="w-4 h-4 text-[#DC2626]" />
          <h2 className="text-sm font-semibold text-[#0F172A]">Monthly Subscriptions History</h2>
        </div>
        {subscriptions.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748B]">
            No monthly subscriptions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold text-[#64748B] uppercase">
                  <th className="py-2.5 px-4">Period</th>
                  <th className="py-2.5 px-4">Package Snapshot</th>
                  <th className="py-2.5 px-4">Targets (R / P / C / S / O)</th>
                  <th className="py-2.5 px-4">Stories (App / Sub)</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {subscriptions.map((s) => (
                  <tr key={s._id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-medium text-[#0F172A]">
                      {getMonthLabel(s.month)} {s.year}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#334155]">{s.packageSnapshot?.name}</td>
                    <td className="py-3 px-4 text-xs text-[#475569]">
                      {s.packageSnapshot?.reels} / {s.packageSnapshot?.staticPosts} /{' '}
                      {s.packageSnapshot?.carousels} / {s.packageSnapshot?.stories} /{' '}
                      {s.packageSnapshot?.other}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#475569]">
                      {s.storyApprovedCount} / {s.storySubmittedCount}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={s.subscriptionStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
