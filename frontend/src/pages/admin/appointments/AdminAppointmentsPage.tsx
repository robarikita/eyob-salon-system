import React, { useState, useEffect } from 'react';
import { AdminLayout } from '../../../components/admin/AdminLayout';
import { bookingApi, BookingDTO } from '../../../api/bookingApi';
import { useAuth } from '../../../context/AuthContext';

export const AdminAppointmentsPage: React.FC = () => {
  const { user } = useAuth();
  const [selectedBranch, setSelectedBranch] = useState(
    user?.role === 'BRANCH_ADMIN' && user.branchId ? user.branchId : 'all'
  );
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [appointments, setAppointments] = useState<BookingDTO[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    confirmed: 0,
    inProgress: 0,
    completed: 0,
    cancelled: 0,
    rejected: 0,
  });
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [showInspector, setShowInspector] = useState(true);

  // Inspector dock selected appointment
  const [inspectTarget, setInspectTarget] = useState<BookingDTO | null>(null);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const branchToQuery = user?.role === 'BRANCH_ADMIN' && user.branchId
        ? user.branchId
        : selectedBranch !== 'all' ? selectedBranch : undefined;

      const res = await bookingApi.getAdminAppointments({
        branchId: branchToQuery,
        date: selectedDate || undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        search: searchQuery || undefined,
      });
      setAppointments(res.appointments);
      setCounts(res.counts);
      if (res.appointments.length > 0) {
        setInspectTarget((prev) => {
          if (!prev) return res.appointments[0];
          const found = res.appointments.find((a) => a.id === prev.id);
          return found || res.appointments[0];
        });
      }
    } catch (err) {
      console.error('Error fetching admin appointments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, [selectedBranch, selectedDate, statusFilter]);

  const handleLiveSync = async () => {
    setSyncing(true);
    await fetchAppointments();
    setTimeout(() => setSyncing(false), 500);
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      await bookingApi.updateAdminAppointmentStatus(id, { status });
      await fetchAppointments();
    } catch (err: any) {
      alert(err.message || 'Status update failed');
    }
  };

  return (
    <AdminLayout
      selectedBranch={selectedBranch}
      onBranchChange={setSelectedBranch}
      activePath="/admin/appointments"
    >
      <div className="space-y-6 text-[#FAF7F2]">
        {/* Top Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#2A221D]">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-bold block mb-0.5">
              {user?.role === 'BRANCH_ADMIN' ? 'Branch Appointments' : 'Global Operations'}
            </span>
            <h1 className="text-2xl font-serif font-bold text-[#FAF7F2]">
              Appointments
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleLiveSync}
              className="px-3 py-1.5 rounded-lg bg-[#181412] hover:border-[#D4AF37]/50 text-[#FAF7F2] border border-[#2A221D] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
            >
              <span className={`material-symbols-outlined text-sm text-[#D4AF37] ${syncing ? 'animate-spin' : ''}`}>
                sync
              </span>
              Refresh
            </button>
            <button
              onClick={() => setShowInspector(!showInspector)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                showInspector
                  ? 'bg-[#D4AF37] text-[#0E0B09] border-[#D4AF37]'
                  : 'bg-[#181412] text-[#FAF7F2] border-[#2A221D] hover:border-[#D4AF37]/50'
              }`}
            >
              <span className="material-symbols-outlined text-sm">dock_to_left</span>
              Inspector
            </button>
          </div>
        </div>

        {/* Metrics Overview Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-[#181412] rounded-lg p-3 border border-[#2A221D]">
            <span className="text-[10px] uppercase tracking-wider text-[#A39B90] font-bold block">Total</span>
            <span className="text-xl font-serif font-bold text-[#FAF7F2]">{counts.total}</span>
          </div>
          <div className="bg-[#181412] rounded-lg p-3 border border-[#2A221D]">
            <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold block">Confirmed</span>
            <span className="text-xl font-serif font-bold text-emerald-300">{counts.confirmed}</span>
          </div>
          <div className="bg-[#181412] rounded-lg p-3 border border-[#2A221D]">
            <span className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-bold block">In Progress</span>
            <span className="text-xl font-serif font-bold text-[#D4AF37]">{counts.inProgress}</span>
          </div>
          <div className="bg-[#181412] rounded-lg p-3 border border-[#2A221D]">
            <span className="text-[10px] uppercase tracking-wider text-sky-400 font-bold block">Completed</span>
            <span className="text-xl font-serif font-bold text-sky-300">{counts.completed}</span>
          </div>
          <div className="bg-[#181412] rounded-lg p-3 border border-[#2A221D]">
            <span className="text-[10px] uppercase tracking-wider text-rose-400 font-bold block">Rejected</span>
            <span className="text-xl font-serif font-bold text-rose-300">{counts.rejected}</span>
          </div>
          <div className="bg-[#181412] rounded-lg p-3 border border-[#2A221D]">
            <span className="text-[10px] uppercase tracking-wider text-[#A39B90] font-bold block">Cancelled</span>
            <span className="text-xl font-serif font-bold text-[#A39B90]">{counts.cancelled}</span>
          </div>
        </div>

        {/* Filters Toolbar */}
        <div className="bg-[#181412] rounded-xl p-3 border border-[#2A221D] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Status Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 md:pb-0">
            {['ALL', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#D4AF37] text-[#0E0B09]'
                    : 'bg-[#0E0B09] text-[#A39B90] border border-[#2A221D] hover:text-[#FAF7F2]'
                }`}
              >
                {st === 'ALL' ? 'All' : st.replace('_', ' ')}
              </button>
            ))}
          </div>

          {/* Search & Date Controls */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <span className="material-symbols-outlined text-xs absolute left-2.5 top-2.5 text-[#A39B90]">search</span>
              <input
                type="text"
                placeholder="Search ref or patron..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchAppointments()}
                className="text-xs pl-8 pr-3 py-1.5 rounded-lg bg-[#0E0B09] border border-[#2A221D] text-[#FAF7F2] placeholder-[#A39B90]/60 outline-none focus:border-[#D4AF37] w-44"
              />
            </div>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="text-xs p-1.5 rounded-lg bg-[#0E0B09] border border-[#2A221D] text-[#FAF7F2] outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        {/* Master Schedule Grid + Optional Inspector Dock */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Table */}
          <div className={`${showInspector ? 'lg:col-span-8' : 'lg:col-span-12'} bg-[#181412] rounded-xl border border-[#2A221D] shadow-lg overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0E0B09] text-[#A39B90] font-bold border-b border-[#2A221D] uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Booking Ref</th>
                    <th className="py-3 px-4">Patron Details</th>
                    <th className="py-3 px-4">Service Ritual</th>
                    <th className="py-3 px-4">Specialist</th>
                    <th className="py-3 px-4">Tariff</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A221D]">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[#A39B90]">Loading master records...</td>
                    </tr>
                  ) : appointments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[#A39B90]">No appointments found matching filter criteria.</td>
                    </tr>
                  ) : (
                    appointments.map((apt) => {
                      const item = apt.items[0];
                      const isInspected = inspectTarget?.id === apt.id;
                      const timeStr = item
                        ? new Date(item.startTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
                        : '10:00 AM';

                      return (
                        <tr
                          key={apt.id}
                          onClick={() => setInspectTarget(apt)}
                          className={`cursor-pointer transition ${
                            isInspected ? 'bg-[#0E0B09] ring-1 ring-[#D4AF37]/40' : 'hover:bg-[#0E0B09]/50'
                          }`}
                        >
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-[#D4AF37]">#{apt.bookingNumber}</span>
                            <span className="block text-[11px] text-[#A39B90]">{timeStr}</span>
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-bold text-[#FAF7F2] block">
                              {apt.customer ? `${apt.customer.firstName} ${apt.customer.lastName}` : 'Patron'}
                            </span>
                            <span className="text-[#A39B90] text-[11px]">{apt.customer?.phone || '—'}</span>
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-medium text-[#FAF7F2] block">{item?.serviceTitleSnapshot}</span>
                            <span className="text-[#A39B90] text-[11px]">{item?.durationSnapshot || 60}m Active</span>
                          </td>

                          <td className="py-3 px-4 font-medium text-[#FAF7F2]/80">
                            {item?.employee ? `${item.employee.firstName} ${item.employee.lastName}` : 'Unassigned'}
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-bold text-[#FAF7F2] block">{Number(apt.totalAmount).toLocaleString()} ETB</span>
                            <span className="text-emerald-400 text-[10px] font-semibold">{Number(apt.depositPaid).toLocaleString()} ETB Paid</span>
                          </td>

                          <td className="py-3 px-4">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              apt.status === 'CONFIRMED'
                                ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-800/60'
                                : apt.status === 'IN_PROGRESS'
                                ? 'bg-amber-950/70 text-[#D4AF37] border border-[#D4AF37]/40 animate-pulse'
                                : apt.status === 'COMPLETED'
                                ? 'bg-sky-950/70 text-sky-300 border border-sky-800/60'
                                : 'bg-[#0E0B09] text-[#A39B90] border border-[#2A221D]'
                            }`}>
                              {apt.status.replace('_', ' ')}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-right">
                            {apt.status === 'CONFIRMED' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleUpdateStatus(apt.id, 'IN_PROGRESS');
                                }}
                                className="px-2.5 py-1 rounded bg-[#D4AF37] hover:bg-[#C59A3F] text-[#0E0B09] text-[11px] font-bold cursor-pointer"
                              >
                                Start
                              </button>
                            )}
                            {apt.status === 'IN_PROGRESS' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleUpdateStatus(apt.id, 'COMPLETED');
                                }}
                                className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Complete
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Record Inspector Dock (4 cols) */}
          {showInspector && (
            <div className="lg:col-span-4">
            {inspectTarget ? (
              <div className="bg-[#181412] text-[#FAF7F2] rounded-xl p-6 border border-[#2C2724] shadow-xl sticky top-24 space-y-6">
                <div className="flex items-center justify-between pb-3 border-b border-[#2C2724]">
                  <div>
                    <span className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-bold block mb-0.5">
                      Inspector Live Focus
                    </span>
                    <span className="font-mono text-lg font-bold text-[#FAF7F2]">#{inspectTarget.bookingNumber}</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    inspectTarget.status === 'CONFIRMED'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-500'
                      : inspectTarget.status === 'IN_PROGRESS'
                      ? 'bg-amber-950 text-amber-300 border border-amber-500'
                      : 'bg-stone-800 text-stone-300'
                  }`}>
                    {inspectTarget.status.replace('_', ' ')}
                  </span>
                </div>

                {/* Patron Box */}
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#2C2724] text-[#D4AF37] flex items-center justify-center font-bold text-xs border border-[#D4AF37]/40">
                    {inspectTarget.customer ? `${inspectTarget.customer.firstName[0]}${inspectTarget.customer.lastName[0]}` : 'PT'}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-[#FAF7F2]">
                      {inspectTarget.customer ? `${inspectTarget.customer.firstName} ${inspectTarget.customer.lastName}` : 'Patron'}
                    </h4>
                    <p className="text-xs text-stone-400">{inspectTarget.customer?.phone || '+251 91 123 4567'}</p>
                  </div>
                </div>

                {/* Ritual & Specialist Details */}
                <div className="space-y-3 text-xs">
                  <div>
                    <span className="text-stone-400 block mb-0.5 font-bold uppercase text-[10px]">Selected Ritual</span>
                    <p className="font-serif font-bold text-sm text-[#FAF7F2]">
                      {inspectTarget.items[0]?.serviceTitleSnapshot}
                    </p>
                    <p className="text-stone-400">{inspectTarget.items[0]?.durationSnapshot} Mins Active Session</p>
                  </div>

                  <div>
                    <span className="text-stone-400 block mb-0.5 font-bold uppercase text-[10px]">Lead Specialist</span>
                    <p className="font-bold text-[#FAF7F2]">
                      {inspectTarget.items[0]?.employee
                        ? `${inspectTarget.items[0].employee.firstName} ${inspectTarget.items[0].employee.lastName}`
                        : 'Unassigned'}
                    </p>
                  </div>

                  <div>
                    <span className="text-stone-400 block mb-0.5 font-bold uppercase text-[10px]">Sanctuary Suite</span>
                    <p className="font-bold text-[#D4AF37]">{inspectTarget.branch?.name}</p>
                    <p className="text-stone-400">{inspectTarget.items[0]?.employee?.workstation || 'Private Suite #01'}</p>
                  </div>

                  {inspectTarget.notes && (
                    <div>
                      <span className="text-stone-400 block mb-0.5 font-bold uppercase text-[10px]">Patron Notes</span>
                      <p className="text-stone-300 italic bg-[#2C2724] p-2 rounded text-[11px]">
                        "{inspectTarget.notes}"
                      </p>
                    </div>
                  )}
                </div>

                {/* Financial Summary */}
                <div className="pt-4 border-t border-[#2C2724] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-stone-300">
                    <span>Total Tariff</span>
                    <span>{Number(inspectTarget.totalAmount).toLocaleString()} ETB</span>
                  </div>
                  <div className="flex items-center justify-between text-stone-300">
                    <span>Deposit Paid</span>
                    <span className="text-[#D4AF37] font-bold">- {Number(inspectTarget.depositPaid).toLocaleString()} ETB</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#2C2724] text-sm font-bold text-[#FAF7F2]">
                    <span>Remaining Balance</span>
                    <span className="text-[#D4AF37]">{Number(inspectTarget.balanceDue).toLocaleString()} ETB</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-2">
                  {inspectTarget.status === 'CONFIRMED' && (
                    <button
                      onClick={() => handleUpdateStatus(inspectTarget.id, 'IN_PROGRESS')}
                      className="w-full py-2.5 rounded bg-[#D4AF37] hover:bg-[#C59A3F] text-[#0E0B09] font-bold text-xs uppercase tracking-wider transition"
                    >
                      Start Session
                    </button>
                  )}
                  {inspectTarget.status === 'IN_PROGRESS' && (
                    <button
                      onClick={() => handleUpdateStatus(inspectTarget.id, 'COMPLETED')}
                      className="w-full py-2.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider transition"
                    >
                      Mark Session Complete
                    </button>
                  )}
                  <button
                    onClick={() => window.print()}
                    className="w-full py-2 rounded bg-[#2C2724] hover:bg-[#3E342F] text-stone-300 text-xs font-bold transition flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-xs">print</span>
                    Print Thermal Slip
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-[#181412] text-stone-400 rounded-xl p-8 border border-[#2C2724] text-center text-xs">
                Select an appointment from the master grid to open the live record inspector.
              </div>
            )}
          </div>
        )}
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminAppointmentsPage;

