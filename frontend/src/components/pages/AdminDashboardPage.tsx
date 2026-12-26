import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useRouteShield } from '../../context/RouteShieldContext';
import { HAZARD_META, HAZARD_TYPES, STATUS_META } from '../../lib/constants';
import { formatCoords, haversineMeters } from '../../lib/geo';
import { HazardReport, HazardType, ReportStatus } from '../../types/hazard';
import { HazardMap } from '../HazardMap';

const ALL_STATUSES: ReportStatus[] = ['pending', 'under_review', 'verified', 'rejected'];

export const AdminDashboardPage: React.FC = () => {
  const {
    reports,
    isLoading,
    refreshReports,
    adminUsername,
    logoutAdmin,
    updateReportStatus,
    deleteReport,
    notify,
  } = useRouteShield();

  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | HazardType>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredReports = useMemo(() => {
    const matching = reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && r.hazard_type !== categoryFilter) return false;
      return true;
    });
    const unique: HazardReport[] = [];
    for (const r of matching) {
      const isDup = unique.some(
        (u) =>
          u.hazard_type === r.hazard_type &&
          haversineMeters(u.latitude, u.longitude, r.latitude, r.longitude) <= 50
      );
      if (!isDup) unique.push(r);
    }
    return unique;
  }, [reports, statusFilter, categoryFilter]);

  const selectedReport: HazardReport | null = useMemo(() => {
    if (selectedId) {
      const found = filteredReports.find((r) => r.id === selectedId);
      if (found) return found;
    }
    return filteredReports[0] ?? null;
  }, [filteredReports, selectedId]);

  const handleStatusChange = async (id: string, status: ReportStatus) => {
    setBusyId(id);
    try {
      await updateReportStatus(id, status, status === 'verified' ? 'confirmed' : undefined);
      notify('success', `Report ${id} marked as ${STATUS_META[status].label}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(`Delete report ${id}? This cannot be undone.`)) return;
    setBusyId(id);
    try {
      await deleteReport(id);
      if (selectedId === id) setSelectedId(null);
      notify('info', `Report ${id} deleted.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to delete report.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rg-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[var(--rs-text)] flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#107A4B]" />
            Admin Dashboard — All Reports
          </h1>
          <p className="text-xs text-[var(--rs-text-secondary)] mt-0.5">
            Signed in as <span className="text-[var(--rs-text)] font-semibold">{adminUsername}</span> •{' '}
            {filteredReports.length} of {reports.length} report{reports.length === 1 ? '' : 's'} shown
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => refreshReports()}
            className="rg-btn-secondary text-xs py-2"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => logoutAdmin()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DC2626]/60 bg-[var(--rs-critical-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--rs-critical)] hover:brightness-95 transition-all"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rg-card p-3.5 flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-2 text-[var(--rs-text)] font-medium">
          <span>Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ReportStatus)}
            className="bg-[var(--rs-input-bg)] border border-[var(--rs-border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--rs-text)] focus:outline-none focus:border-[#20BFAE]"
          >
            <option value="all">All Statuses</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-[var(--rs-text)] font-medium">
          <span>Category:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | HazardType)}
            className="bg-[var(--rs-input-bg)] border border-[var(--rs-border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--rs-text)] focus:outline-none focus:border-[#20BFAE]"
          >
            <option value="all">All Categories</option>
            {HAZARD_TYPES.map((t) => (
              <option key={t} value={t}>
                {HAZARD_META[t].label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Main Split: Reports List + Selected Report Details & Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* List */}
        <div className="lg:col-span-5 space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
          {isLoading ? (
            <div className="rg-card p-6 text-center text-xs text-slate-400">Loading reports…</div>
          ) : filteredReports.length === 0 ? (
            <div className="rg-card p-6 text-center text-xs text-slate-400">
              No reports match the current filters.
            </div>
          ) : (
            filteredReports.map((r) => {
              const meta = HAZARD_META[r.hazard_type];
              const st = STATUS_META[r.status];
              const isSelected = selectedReport?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full text-left rounded-2xl border p-3.5 transition-colors space-y-2 ${
                    isSelected
                      ? 'border-[#107A4B] bg-[var(--rs-surface-muted)] ring-2 ring-[#107A4B]/25'
                      : 'border-[var(--rs-border)] bg-[var(--rs-surface)] hover:border-[#107A4B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-sm font-semibold ${meta.textClass} flex items-center gap-2`}>
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: meta.color }}
                      />
                      {meta.label}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium ${st.bgClass} ${st.textClass} ${st.borderClass}`}
                    >
                      {st.label}
                    </span>
                  </div>

                  {r.description && (
                    <p className="text-xs text-[var(--rs-text-secondary)] line-clamp-2">{r.description}</p>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-[var(--rs-text-muted)] font-mono">
                    <span>{r.id}</span>
                    <span>{new Date(r.timestamp).toLocaleString()}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Details + Photo + Map + Status Actions */}
        <div className="lg:col-span-7 space-y-4">
          {selectedReport ? (
            <div className="rg-card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-[var(--rs-text)]">
                      {HAZARD_META[selectedReport.hazard_type].label}
                    </h2>
                    <span className="text-xs font-mono text-[var(--rs-text-muted)]">{selectedReport.id}</span>
                  </div>
                  <p className="text-xs text-[var(--rs-text-secondary)] mt-1">
                    Submitted {new Date(selectedReport.timestamp).toLocaleString()}
                  </p>
                </div>

                <span
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${STATUS_META[selectedReport.status].bgClass} ${STATUS_META[selectedReport.status].textClass} ${STATUS_META[selectedReport.status].borderClass}`}
                >
                  {STATUS_META[selectedReport.status].label}
                </span>
              </div>

              {/* Photo */}
              {selectedReport.image_url ? (
                <div className="rounded-xl overflow-hidden border border-[#21324B] bg-[#080D18]">
                  <img
                    src={selectedReport.image_url}
                    alt={HAZARD_META[selectedReport.hazard_type].label}
                    className="max-h-64 w-full object-contain"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#21324B] bg-[#0D1626] p-4 text-center text-xs text-slate-400">
                  No photograph uploaded with this report.
                </div>
              )}

              {/* Description & GPS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[var(--rs-border)] bg-[var(--rs-surface-muted)] p-3 space-y-1">
                  <div className="text-[var(--rs-text-secondary)] font-medium">Description</div>
                  <div className="text-[var(--rs-text)]">
                    {selectedReport.description || 'No description provided.'}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--rs-border)] bg-[var(--rs-surface-muted)] p-3 space-y-1">
                  <div className="text-[var(--rs-text-secondary)] font-medium flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#107A4B]" />
                    GPS Coordinates
                  </div>
                  <div className="font-mono font-semibold rs-accent-text">
                    {formatCoords(selectedReport.latitude, selectedReport.longitude)}
                  </div>
                </div>
              </div>

              {/* Map */}
              <HazardMap
                reports={[selectedReport]}
                focusHazardId={selectedReport.id}
                heightClass="h-[260px]"
              />

              {/* Update Status Actions */}
              <div className="space-y-2 border-t border-[var(--rs-border)] pt-4">
                <div className="text-xs font-semibold text-[var(--rs-text)]">Update Report Status</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === selectedReport.id || selectedReport.status === 'pending'}
                    onClick={() => handleStatusChange(selectedReport.id, 'pending')}
                    className="rg-btn-secondary text-xs py-2"
                  >
                    <Clock className="h-3.5 w-3.5 text-amber-300" />
                    Pending
                  </button>
                  <button
                    type="button"
                    disabled={
                      busyId === selectedReport.id || selectedReport.status === 'under_review'
                    }
                    onClick={() => handleStatusChange(selectedReport.id, 'under_review')}
                    className="rg-btn-secondary text-xs py-2"
                  >
                    <Eye className="h-3.5 w-3.5 text-cyan-300" />
                    Under Review
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selectedReport.id || selectedReport.status === 'verified'}
                    onClick={() => handleStatusChange(selectedReport.id, 'verified')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verify
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selectedReport.id || selectedReport.status === 'rejected'}
                    onClick={() => handleStatusChange(selectedReport.id, 'rejected')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-500/25 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>

                  <button
                    type="button"
                    disabled={busyId === selectedReport.id}
                    onClick={() => handleDelete(selectedReport.id)}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-[#21324B] bg-[#0D1626] px-3 py-2 text-xs font-medium text-slate-400 hover:text-red-300 hover:border-red-500/40 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rg-card p-10 text-center text-sm text-slate-400">
              Select a report from the list to view its photograph, GPS location, and update status.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
