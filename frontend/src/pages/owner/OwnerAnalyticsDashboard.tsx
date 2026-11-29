import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  ShieldCheck,
  Clock,
  CalendarCheck,
  Users,
  Building2,
  Star,
} from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import { analyticsApi, BiDashboardData } from '../../api/analyticsApi';
import { branchApi, BranchDTO } from '../../api/branchApi';
import { useAuth } from '../../context/AuthContext';

export const OwnerAnalyticsDashboard: React.FC = () => {
  const { user } = useAuth();
  const isOwner = user?.role === 'OWNER';

  const [range, setRange] = useState<'7d' | '30d' | '90d' | '12m'>('30d');
  const [branchId, setBranchId] = useState<string>('all');
  const [branches, setBranches] = useState<BranchDTO[]>([]);
  const [data, setData] = useState<BiDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoveredBucket, setHoveredBucket] = useState<number | null>(null);

  useEffect(() => {
    if (isOwner) {
      branchApi
        .listBranches()
        .then((list) => setBranches((list || []).filter((b) => b.isActive !== false)))
        .catch(() => {});
    }
  }, [isOwner]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const res = await analyticsApi.getBiDashboard({ range, branchId });
        if (active) setData(res);
      } catch (err: any) {
        if (active) setError(err.message || 'Failed to load BI analytics');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [range, branchId]);

  const maxTrendValue = data
    ? Math.max(1, ...data.trend.map((t) => Math.max(t.revenue, t.deposits)))
    : 1;

  const renderDelta = (delta: number) => {
    const positive = delta >= 0;
    return (
      <span
        className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${
          positive ? 'text-emerald-400' : 'text-red-400'
        }`}
      >
        {positive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
        {positive ? '+' : ''}
        {delta}%
      </span>
    );
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header & Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37] block">
              Executive Intelligence / የባለቤት ገቢ እና ትንተና
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#FAF7F2]">
              Business Intelligence & Revenue
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isOwner && branches.length > 0 && (
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#181412] border border-[#2C2724] text-xs font-semibold text-[#FAF7F2] focus:border-[#D4AF37] outline-none cursor-pointer"
              >
                <option value="all">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}

            <div className="inline-flex p-1 rounded-xl bg-[#181412] border border-[#2C2724]">
              {(
                [
                  { id: '7d', label: '7D' },
                  { id: '30d', label: '30D' },
                  { id: '90d', label: '90D' },
                  { id: '12m', label: '1Y' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    range === opt.id
                      ? 'bg-[#D4AF37] text-[#0E0B09]'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-24 text-center flex flex-col items-center gap-3 text-stone-400">
            <div className="w-8 h-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
            <span className="text-xs uppercase tracking-wider">Aggregating live telemetry...</span>
          </div>
        ) : error || !data ? (
          <div className="p-8 rounded-2xl bg-[#181412] border border-red-900/50 text-red-400 text-xs">
            {error || 'No analytics data available.'}
          </div>
        ) : (
          <>
            {/* 1. KPI Summary Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              <div className="bg-[#181412] rounded-2xl p-5 border border-[#2C2724] space-y-2">
                <div className="flex items-center justify-between text-stone-400 text-xs">
                  <span>Total Gross Revenue</span>
                  <DollarSign className="w-4 h-4 text-[#D4AF37]" />
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-serif font-bold text-[#FAF7F2]">
                    {data.kpis.totalRevenue.toLocaleString()} ETB
                  </span>
                  {renderDelta(data.kpis.revenueDeltaPct)}
                </div>
              </div>

              <div className="bg-[#181412] rounded-2xl p-5 border border-[#2C2724] space-y-2">
                <div className="flex items-center justify-between text-stone-400 text-xs">
                  <span>Verified Deposits Collected</span>
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-serif font-bold text-emerald-400">
                    {data.kpis.verifiedDeposits.toLocaleString()} ETB
                  </span>
                  {renderDelta(data.kpis.depositsDeltaPct)}
                </div>
              </div>

              <div className="bg-[#181412] rounded-2xl p-5 border border-[#2C2724] space-y-2">
                <div className="flex items-center justify-between text-stone-400 text-xs">
                  <span>Pending Deposit Value</span>
                  <Clock className="w-4 h-4 text-amber-400" />
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-serif font-bold text-[#D4AF37]">
                    {data.kpis.pendingDepositValue.toLocaleString()} ETB
                  </span>
                  <span className="text-[11px] text-stone-400">Awaiting verification</span>
                </div>
              </div>

              <div className="bg-[#181412] rounded-2xl p-5 border border-[#2C2724] space-y-2">
                <div className="flex items-center justify-between text-stone-400 text-xs">
                  <span>Completed Appointments</span>
                  <CalendarCheck className="w-4 h-4 text-[#D4AF37]" />
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-serif font-bold text-[#FAF7F2]">
                    {data.kpis.completedAppointments}
                  </span>
                  {renderDelta(data.kpis.completedDeltaPct)}
                </div>
              </div>

              <div className="bg-[#181412] rounded-2xl p-5 border border-[#2C2724] space-y-2">
                <div className="flex items-center justify-between text-stone-400 text-xs">
                  <span>Cancellation / No-Show Rate</span>
                  <TrendingDown className="w-4 h-4 text-stone-400" />
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-serif font-bold text-[#FAF7F2]">
                    {data.kpis.cancellationRate}%
                  </span>
                  <span className="text-[11px] text-stone-400">
                    of {data.kpis.totalBookings} bookings
                  </span>
                </div>
              </div>

              <div className="bg-[#181412] rounded-2xl p-5 border border-[#2C2724] space-y-2">
                <div className="flex items-center justify-between text-stone-400 text-xs">
                  <span>Average Ticket Value</span>
                  <DollarSign className="w-4 h-4 text-[#D4AF37]" />
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-serif font-bold text-[#FAF7F2]">
                    {data.kpis.avgTicketValue.toLocaleString()} ETB
                  </span>
                  <span className="text-[11px] text-stone-400">Per reservation</span>
                </div>
              </div>
            </section>

            {/* 2. Revenue vs Verified Deposits Chart */}
            <section className="bg-[#181412] rounded-2xl p-6 border border-[#2C2724] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#FAF7F2]">
                    Revenue & Deposit Collection Trend
                  </h2>
                  <p className="text-xs text-stone-400">
                    Gross service revenue vs. verified CBE / Telebirr / Awash deposits
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="flex items-center gap-1.5 text-stone-300">
                    <span className="w-3 h-3 rounded bg-[#D4AF37]" /> Gross Revenue
                  </span>
                  <span className="flex items-center gap-1.5 text-stone-300">
                    <span className="w-3 h-3 rounded bg-emerald-500" /> Verified Deposits
                  </span>
                </div>
              </div>

              {data.trend.length === 0 ? (
                <p className="text-xs text-stone-500 py-8 text-center">
                  No booking revenue recorded in this period.
                </p>
              ) : (
                <div className="overflow-x-auto pb-2">
                  <div className="min-w-[520px] h-56 flex items-end gap-2 pt-8 px-2 border-b border-[#2C2724]">
                    {data.trend.map((pt, idx) => {
                      const revHeight = Math.max(4, Math.round((pt.revenue / maxTrendValue) * 100));
                      const depHeight = Math.max(
                        pt.deposits > 0 ? 4 : 0,
                        Math.round((pt.deposits / maxTrendValue) * 100)
                      );
                      return (
                        <div
                          key={pt.date}
                          onMouseEnter={() => setHoveredBucket(idx)}
                          onMouseLeave={() => setHoveredBucket(null)}
                          className="flex-1 flex flex-col items-center gap-1.5 relative group h-full justify-end"
                        >
                          {hoveredBucket === idx && (
                            <div className="absolute -top-2 z-20 px-2.5 py-1.5 rounded-lg bg-[#0E0B09] border border-[#D4AF37]/40 text-[10px] whitespace-nowrap shadow-xl pointer-events-none">
                              <p className="font-bold text-[#FAF7F2]">{pt.label}</p>
                              <p className="text-[#D4AF37]">Rev: {pt.revenue.toLocaleString()} ETB</p>
                              <p className="text-emerald-400">Dep: {pt.deposits.toLocaleString()} ETB</p>
                            </div>
                          )}
                          <div className="w-full flex items-end justify-center gap-1 h-44">
                            <div
                              style={{ height: `${revHeight}%` }}
                              className="w-3 sm:w-4 rounded-t bg-[#D4AF37]/90 group-hover:bg-[#D4AF37] transition-all"
                            />
                            <div
                              style={{ height: `${depHeight}%` }}
                              className="w-3 sm:w-4 rounded-t bg-emerald-500/85 group-hover:bg-emerald-400 transition-all"
                            />
                          </div>
                          <span className="text-[10px] text-stone-400 truncate max-w-full">
                            {pt.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* 3. Specialist Utilization & Leaderboard + Retention Cohorts */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Specialist Leaderboard */}
              <section className="xl:col-span-8 bg-[#181412] rounded-2xl p-6 border border-[#2C2724] space-y-4">
                <h2 className="font-serif text-lg font-bold text-[#FAF7F2]">
                  Specialist Utilization & Leaderboard
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#2C2724] text-stone-400 uppercase text-[10px]">
                        <th className="py-2.5 pr-4">Specialist</th>
                        <th className="py-2.5 pr-4">Branch</th>
                        <th className="py-2.5 pr-4">Completed</th>
                        <th className="py-2.5 pr-4">Revenue</th>
                        <th className="py-2.5 pr-4">Rating</th>
                        <th className="py-2.5">Utilization</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2C2724]/60">
                      {data.specialistLeaderboard.map((sp) => (
                        <tr key={sp.id} className="hover:bg-[#0E0B09]/50">
                          <td className="py-3 pr-4 font-bold text-[#FAF7F2]">{sp.name}</td>
                          <td className="py-3 pr-4 text-stone-400">{sp.branchName}</td>
                          <td className="py-3 pr-4 text-stone-200">{sp.completedBookings}</td>
                          <td className="py-3 pr-4 font-mono font-bold text-[#D4AF37]">
                            {sp.revenueGenerated.toLocaleString()} ETB
                          </td>
                          <td className="py-3 pr-4">
                            {sp.avgRating ? (
                              <span className="inline-flex items-center gap-1 text-[#D4AF37] font-semibold">
                                <Star className="w-3.5 h-3.5 fill-current" />
                                {sp.avgRating} ({sp.reviewCount})
                              </span>
                            ) : (
                              <span className="text-stone-500">—</span>
                            )}
                          </td>
                          <td className="py-3 w-36">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 rounded-full bg-[#0E0B09] overflow-hidden">
                                <div
                                  style={{ width: `${sp.utilizationPct}%` }}
                                  className="h-full bg-[#D4AF37] rounded-full"
                                />
                              </div>
                              <span className="font-mono text-[11px] text-stone-300 w-9 text-right">
                                {sp.utilizationPct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Repeat-Customer Retention */}
              <section className="xl:col-span-4 bg-[#181412] rounded-2xl p-6 border border-[#2C2724] space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-lg font-bold text-[#FAF7F2]">
                    Customer Retention
                  </h2>
                  <Users className="w-4 h-4 text-[#D4AF37]" />
                </div>

                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-[#0E0B09] border border-[#2C2724]">
                    <span className="text-[10px] uppercase text-stone-400 block">New Clients</span>
                    <span className="text-xl font-serif font-bold text-[#FAF7F2]">
                      {data.retention.newCustomers}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0E0B09] border border-[#2C2724]">
                    <span className="text-[10px] uppercase text-stone-400 block">Returning</span>
                    <span className="text-xl font-serif font-bold text-[#D4AF37]">
                      {data.retention.returningCustomers}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 text-xs pt-1">
                  {[
                    { label: 'Overall Repeat Rate', val: data.retention.retentionRatePct },
                    { label: '30-Day Cohort', val: data.retention.retention30dPct },
                    { label: '60-Day Cohort', val: data.retention.retention60dPct },
                    { label: '90-Day Cohort', val: data.retention.retention90dPct },
                  ].map((c) => (
                    <div key={c.label} className="space-y-1">
                      <div className="flex justify-between text-stone-300">
                        <span>{c.label}</span>
                        <span className="font-mono font-bold text-[#D4AF37]">{c.val}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#0E0B09] overflow-hidden">
                        <div style={{ width: `${c.val}%` }} className="h-full bg-emerald-500 rounded-full" />
                      </div>
                    </div>
                  ))}
                </div>

                {data.retention.topRepeatClients.length > 0 && (
                  <div className="pt-3 border-t border-[#2C2724] space-y-2">
                    <span className="text-[10px] uppercase tracking-wider text-stone-400 font-bold block">
                      Top Repeat Guests
                    </span>
                    {data.retention.topRepeatClients.map((cl) => (
                      <div key={cl.id} className="flex items-center justify-between text-xs">
                        <span className="text-[#FAF7F2] font-medium truncate mr-2">{cl.name}</span>
                        <span className="text-stone-400 font-mono shrink-0">
                          {cl.visits}x · {cl.totalSpent.toLocaleString()} ETB
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* 4. Peak-Hour Ethiopian Time Heatmap */}
            <section className="bg-[#181412] rounded-2xl p-6 border border-[#2C2724] space-y-4">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#FAF7F2]">
                  Peak-Hour & Day-of-Week Heatmap (Ethiopian Time)
                </h2>
                <p className="text-xs text-stone-400">
                  Appointment density across operating hours in Addis Ababa (UTC+3)
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[10px] border-separate border-spacing-1">
                  <thead>
                    <tr>
                      <th className="text-left text-stone-400 py-1 pr-2">Day</th>
                      {data.heatmap.hours.map((h) => (
                        <th key={h.hour24} className="text-stone-400 font-normal px-1 text-center whitespace-nowrap">
                          {h.label.split(' ')[0]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.heatmap.days.map((day, dIdx) => (
                      <tr key={day}>
                        <td className="font-bold text-stone-300 pr-2">{day}</td>
                        {data.heatmap.cells[dIdx].map((count, hIdx) => {
                          const intensity =
                            data.heatmap.maxCount > 0 ? count / data.heatmap.maxCount : 0;
                          const bg =
                            count === 0
                              ? 'bg-[#0E0B09]'
                              : intensity > 0.7
                              ? 'bg-[#D4AF37] text-[#0E0B09] font-bold'
                              : intensity > 0.35
                              ? 'bg-[#D4AF37]/50 text-[#FAF7F2]'
                              : 'bg-[#D4AF37]/20 text-stone-300';
                          return (
                            <td
                              key={hIdx}
                              title={`${day} ${data.heatmap.hours[hIdx].label}: ${count} bookings`}
                              className={`h-7 min-w-[32px] rounded text-center ${bg}`}
                            >
                              {count > 0 ? count : ''}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 5. Branch Comparison */}
            <section className="space-y-3">
              <h2 className="font-serif text-lg font-bold text-[#FAF7F2] flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#D4AF37]" />
                <span>Branch Performance Comparison</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.branchComparison.map((br) => (
                  <div
                    key={br.id}
                    className="bg-[#181412] rounded-2xl p-5 border border-[#2C2724] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif text-base font-bold text-[#FAF7F2]">{br.name}</h3>
                      <span className="text-xs font-bold text-emerald-400">
                        {br.depositCollectionRate}% Deposit Rate
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-stone-400 block">Revenue</span>
                        <span className="font-mono font-bold text-[#D4AF37]">
                          {br.revenue.toLocaleString()} ETB
                        </span>
                      </div>
                      <div>
                        <span className="text-stone-400 block">Bookings</span>
                        <span className="font-bold text-[#FAF7F2]">
                          {br.bookingCount} ({br.completedCount} done)
                        </span>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-[#2C2724] text-xs flex justify-between">
                      <span className="text-stone-400">Top Service</span>
                      <span className="font-semibold text-stone-200 truncate max-w-[60%]">
                        {br.topService}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
};

export default OwnerAnalyticsDashboard;

