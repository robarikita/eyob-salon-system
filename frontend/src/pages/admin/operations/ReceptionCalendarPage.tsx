import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminLayout } from '../../../components/admin/AdminLayout';
import { bookingApi, BookingDTO, BookingItemDTO } from '../../../api/bookingApi';
import { employeeApi, Employee } from '../../../api/employeeApi';
import { useAuth } from '../../../context/AuthContext';
import { useLanguage } from '../../../context/LanguageContext';

export const ReceptionCalendarPage: React.FC = () => {
  const { user } = useAuth();
  const { language } = useLanguage();
  const isAm = language === 'am';
  const [searchParams, setSearchParams] = useSearchParams();

  // Branch filter
  const [selectedBranch, setSelectedBranch] = useState(
    user?.role === 'BRANCH_ADMIN' && user.branchId ? user.branchId : 'all'
  );

  // Date selection (defaults to query param ?date= or today's YYYY-MM-DD)
  const queryDate = searchParams.get('date');
  const [selectedDate, setSelectedDate] = useState<string>(
    queryDate || new Date().toISOString().split('T')[0]
  );

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedSpecialistId, setSelectedSpecialistId] = useState<string>('ALL');

  const [appointments, setAppointments] = useState<BookingDTO[]>([]);
  const [specialists, setSpecialists] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Reassignment Modal State
  const [reassignTarget, setReassignTarget] = useState<{
    booking: BookingDTO;
    item: BookingItemDTO;
  } | null>(null);
  const [newSpecialistId, setNewSpecialistId] = useState<string>('');
  const [reassignSubmitting, setReassignSubmitting] = useState(false);
  const [reassignError, setReassignError] = useState<string | null>(null);

  // Emergency Cancellation Modal State
  const [cancelTarget, setCancelTarget] = useState<BookingDTO | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [refundDetermination, setRefundDetermination] = useState<string>('FULL_REFUND');
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const effectiveBranchId =
    user?.role === 'BRANCH_ADMIN' && user.branchId
      ? user.branchId
      : selectedBranch !== 'all'
      ? selectedBranch
      : undefined;

  // Load specialists for active branch
  const fetchSpecialists = async () => {
    try {
      const data = await employeeApi.getAllEmployees({
        branchId: effectiveBranchId,
        status: 'ACTIVE',
      });
      setSpecialists(data || []);
    } catch (err) {
      console.error('Failed to load specialists:', err);
    }
  };

  // Load appointments for selected date and branch
  const fetchAppointments = async () => {
    try {
      setLoading(true);
      setErrorNotice(null);
      const res = await bookingApi.getAdminAppointments({
        branchId: effectiveBranchId,
        date: selectedDate,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        limit: 100,
      });
      setAppointments(res.appointments || []);
    } catch (err: any) {
      console.error('Failed to load appointments:', err);
      setErrorNotice(err.message || (isAm ? 'ቀጠሮ መጫን አልተሳካም' : 'Failed to load bookings'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSpecialists();
  }, [effectiveBranchId]);

  useEffect(() => {
    fetchAppointments();
  }, [effectiveBranchId, selectedDate, statusFilter]);

  // Date Navigation handlers
  const handleDateChange = (newDate: string) => {
    setSelectedDate(newDate);
    setSearchParams({ date: newDate });
  };

  const handleShiftDate = (days: number) => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + days);
    handleDateChange(current.toISOString().split('T')[0]);
  };

  const handleSetToday = () => {
    handleDateChange(new Date().toISOString().split('T')[0]);
  };

  // Check-In handler
  const handleCheckIn = async (booking: BookingDTO) => {
    try {
      setActionLoading(true);
      setErrorNotice(null);
      await bookingApi.checkIn(booking.id);
      setSuccessNotice(isAm ? 'ቀጠሮ ተረጋግጧል' : 'Check-in recorded');
      setTimeout(() => setSuccessNotice(null), 3000);
      await fetchAppointments();
    } catch (err: any) {
      setErrorNotice(err.message || (isAm ? 'ግባ አልተሳካም' : 'Check-in failed'));
    } finally {
      setActionLoading(false);
    }
  };

  // Complete handler
  const handleComplete = async (booking: BookingDTO) => {
    try {
      setActionLoading(true);
      setErrorNotice(null);
      await bookingApi.transitionBookingStatus(booking.id, 'COMPLETED');
      setSuccessNotice(isAm ? 'ቀጠሮ ተጠናቋል' : 'Service completed');
      setTimeout(() => setSuccessNotice(null), 3000);
      await fetchAppointments();
    } catch (err: any) {
      setErrorNotice(err.message || (isAm ? 'ጨርስ አልተሳካም' : 'Complete failed'));
    } finally {
      setActionLoading(false);
    }
  };

  // No-Show handler
  const handleNoShow = async (booking: BookingDTO) => {
    const confirmed = window.confirm(
      isAm ? `ደንበኛ #${booking.bookingNumber} አልመጡም ብለው መመዝገብ ይፈልጋሉ?` : `Mark #${booking.bookingNumber} as No-Show?`
    );
    if (!confirmed) return;

    try {
      setActionLoading(true);
      setErrorNotice(null);
      await bookingApi.noShow(booking.id, 'Client did not arrive');
      setSuccessNotice(isAm ? 'አልመጡም ተመዝግቧል' : 'Marked as No-Show');
      setTimeout(() => setSuccessNotice(null), 3000);
      await fetchAppointments();
    } catch (err: any) {
      setErrorNotice(err.message || (isAm ? 'አልመጡም አልተሳካም' : 'No-Show failed'));
    } finally {
      setActionLoading(false);
    }
  };

  // Submit Specialist Reassignment
  const handleExecuteReassign = async () => {
    if (!reassignTarget || !newSpecialistId) return;
    try {
      setReassignSubmitting(true);
      setReassignError(null);
      await bookingApi.reassignSpecialist(reassignTarget.booking.id, {
        bookingItemId: reassignTarget.item.id,
        newEmployeeId: newSpecialistId,
      });
      setReassignTarget(null);
      setNewSpecialistId('');
      setSuccessNotice(isAm ? 'ባለሙያ ተቀይሯል' : 'Specialist reassigned');
      setTimeout(() => setSuccessNotice(null), 3000);
      await fetchAppointments();
    } catch (err: any) {
      setReassignError(err.message || (isAm ? 'መቀየር አልተሳካም' : 'Reassignment failed'));
    } finally {
      setReassignSubmitting(false);
    }
  };

  // Submit Emergency Cancellation
  const handleExecuteCancel = async () => {
    if (!cancelTarget) return;
    if (!cancelReason || cancelReason.trim().length < 3) {
      setCancelError(isAm ? 'ምክንያት ቢያንስ 3 ፊደል' : 'Reason required');
      return;
    }
    try {
      setCancelSubmitting(true);
      setCancelError(null);
      await bookingApi.cancelBooking(cancelTarget.id, {
        reason: cancelReason.trim(),
        refundDetermination,
        refundAmount: refundDetermination === 'PARTIAL_REFUND' ? refundAmount : undefined,
      });
      setCancelTarget(null);
      setCancelReason('');
      setSuccessNotice(isAm ? 'ቀጠሮ ተሰርዟል' : 'Appointment cancelled');
      setTimeout(() => setSuccessNotice(null), 3000);
      await fetchAppointments();
    } catch (err: any) {
      setCancelError(err.message || (isAm ? 'ስረዛ አልተሳካም' : 'Cancellation failed'));
    } finally {
      setCancelSubmitting(false);
    }
  };

  // Filtered appointments by specialist if chosen
  const displayedAppointments = appointments.filter((b) => {
    if (selectedSpecialistId === 'ALL') return true;
    return b.items.some(
      (it) => it.employeeId === selectedSpecialistId || it.employee?.id === selectedSpecialistId
    );
  });

  // KPI Calculations
  const kpiTotal = displayedAppointments.length;
  const kpiInProgress = displayedAppointments.filter((b) => b.status === 'IN_PROGRESS').length;
  const kpiCompleted = displayedAppointments.filter((b) => b.status === 'COMPLETED').length;
  const kpiNoShow = displayedAppointments.filter((b) => b.status === 'NO_SHOW').length;

  const isToday = selectedDate === new Date().toISOString().split('T')[0];

  return (
    <AdminLayout
      selectedBranch={selectedBranch}
      onBranchChange={setSelectedBranch}
      activePath="/admin/operations"
    >
      <div className="space-y-6 text-[#FAF7F2]">
        {/* Top Operational Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#2C2724]">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-bold block mb-1">
              {isAm ? 'የቀን መቆጣጠሪያ' : 'Salon Operations'}
            </span>
            <h1 className="text-2xl font-serif font-bold text-[#FAF7F2]">
              {isAm ? 'መቀበያ' : 'Front Desk'}
            </h1>
          </div>

          {/* Date Navigator */}
          <div className="flex items-center gap-2 bg-[#181412] p-1.5 rounded-xl border border-[#2C2724]">
            <button
              type="button"
              onClick={() => handleShiftDate(-1)}
              className="px-2.5 py-1.5 rounded-lg text-stone-400 hover:text-[#FAF7F2] hover:bg-[#2C2724] transition cursor-pointer text-xs font-bold"
              title={isAm ? 'ቀዳሚ ቀን' : 'Previous Day'}
            >
              ◀
            </button>

            <button
              type="button"
              onClick={handleSetToday}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                isToday
                  ? 'bg-[#D4AF37] text-[#0E0B09]'
                  : 'bg-[#2C2724] text-stone-300 hover:text-white'
              }`}
            >
              {isAm ? 'ዛሬ' : 'Today'}
            </button>

            <input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="bg-[#0E0B09] border border-[#2C2724] text-[#FAF7F2] text-xs font-bold px-3 py-1.5 rounded-lg focus:outline-none focus:border-[#D4AF37] cursor-pointer"
            />

            <button
              type="button"
              onClick={() => handleShiftDate(1)}
              className="px-2.5 py-1.5 rounded-lg text-stone-400 hover:text-[#FAF7F2] hover:bg-[#2C2724] transition cursor-pointer text-xs font-bold"
              title={isAm ? 'ቀጣይ ቀን' : 'Next Day'}
            >
              ▶
            </button>
          </div>
        </div>

        {/* Global Notifications */}
        {successNotice && (
          <div className="p-3 bg-emerald-950/80 border border-emerald-700/60 rounded-xl text-emerald-300 text-xs font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-sm">check_circle</span>
            <span>{successNotice}</span>
          </div>
        )}
        {errorNotice && (
          <div className="p-3 bg-rose-950/80 border border-rose-700/60 rounded-xl text-rose-300 text-xs font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-sm">error</span>
            <span>{errorNotice}</span>
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-[#181412] p-4 rounded-xl border border-[#2C2724]">
            <span className="text-[10px] uppercase font-bold text-stone-400 block mb-1">
              {isAm ? 'ጠቅላላ ቀጠሮዎች' : 'Total Visits'}
            </span>
            <div className="flex items-center justify-between">
              <span className="text-2xl font-serif font-bold text-[#FAF7F2]">{kpiTotal}</span>
              <span className="material-symbols-outlined text-[#D4AF37] text-2xl">event_available</span>
            </div>
          </div>

          <div className="bg-[#181412] p-4 rounded-xl border border-[#2C2724]">
            <span className="text-[10px] uppercase font-bold text-amber-400 block mb-1">
              {isAm ? 'በሂደት ላይ' : 'In Service'}
            </span>
            <div className="flex items-center justify-between">
              <span className="text-2xl font-serif font-bold text-amber-300">{kpiInProgress}</span>
              <span className="material-symbols-outlined text-amber-400 text-2xl">pending_actions</span>
            </div>
          </div>

          <div className="bg-[#181412] p-4 rounded-xl border border-[#2C2724]">
            <span className="text-[10px] uppercase font-bold text-emerald-400 block mb-1">
              {isAm ? 'የተጠናቀቁ' : 'Completed'}
            </span>
            <div className="flex items-center justify-between">
              <span className="text-2xl font-serif font-bold text-emerald-300">{kpiCompleted}</span>
              <span className="material-symbols-outlined text-emerald-400 text-2xl">task_alt</span>
            </div>
          </div>

          <div className="bg-[#181412] p-4 rounded-xl border border-[#2C2724]">
            <span className="text-[10px] uppercase font-bold text-rose-400 block mb-1">
              {isAm ? 'ያልመጡ' : 'No Show'}
            </span>
            <div className="flex items-center justify-between">
              <span className="text-2xl font-serif font-bold text-rose-300">{kpiNoShow}</span>
              <span className="material-symbols-outlined text-rose-400 text-2xl">person_off</span>
            </div>
          </div>
        </div>

        {/* Specialists On-Duty Strip */}
        <div className="bg-[#181412] p-4 rounded-xl border border-[#2C2724] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#D4AF37]">
              {isAm ? 'የስራ ባለሙያዎች' : 'Specialists on Duty'}
            </span>
            <span className="text-[10px] font-bold text-stone-400">
              {specialists.length} {isAm ? 'ባለሙያዎች' : 'Specialists'}
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedSpecialistId('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer ${
                selectedSpecialistId === 'ALL'
                  ? 'bg-[#D4AF37] text-[#0E0B09]'
                  : 'bg-[#0E0B09] text-stone-300 hover:text-white border border-[#2C2724]'
              }`}
            >
              {isAm ? 'ሁሉም ባለሙያዎች' : 'All Specialists'}
            </button>

            {specialists.map((sp) => {
              const isSelected = selectedSpecialistId === sp.id;
              const name = isAm && sp.amharicName ? sp.amharicName : `${sp.firstName} ${sp.lastName}`;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSelectedSpecialistId(isSelected ? 'ALL' : sp.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#D4AF37] text-[#0E0B09]'
                      : 'bg-[#0E0B09] text-stone-300 hover:text-white border border-[#2C2724]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      sp.isActive ? 'bg-emerald-400' : 'bg-stone-500'
                    }`}
                  />
                  <span>{name}</span>
                  {sp.workstation && (
                    <span className="text-[10px] opacity-75 font-mono">({sp.workstation})</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'ALL', label: isAm ? 'ሁሉም' : 'All' },
            { id: 'CONFIRMED', label: isAm ? 'የጸደቁ' : 'Confirmed' },
            { id: 'IN_PROGRESS', label: isAm ? 'በሂደት' : 'In Service' },
            { id: 'COMPLETED', label: isAm ? 'የተጠናቀቁ' : 'Completed' },
            { id: 'NO_SHOW', label: isAm ? 'አልመጡም' : 'No Show' },
            { id: 'CANCELLED', label: isAm ? 'የተሰረዙ' : 'Cancelled' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#D4AF37] text-[#0E0B09]'
                  : 'bg-[#181412] text-stone-400 hover:text-white border border-[#2C2724]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Chronological Appointments Feed */}
        {loading ? (
          <div className="py-16 text-center text-stone-500 text-xs font-bold">
            {isAm ? 'በመጫን ላይ...' : 'Loading Bookings...'}
          </div>
        ) : displayedAppointments.length === 0 ? (
          <div className="bg-[#181412] p-12 rounded-xl border border-[#2C2724] text-center space-y-2">
            <span className="material-symbols-outlined text-4xl text-stone-600 block">
              event_busy
            </span>
            <p className="text-sm font-bold text-stone-300">
              {isAm ? 'ምንም ቀጠሮ አልተገኘም' : 'No Bookings'}
            </p>
            <p className="text-xs text-stone-500">
              {isAm ? 'ለተመረጠው ቀን ቀጠሮ የለም' : 'No appointments scheduled for this date.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {displayedAppointments.map((booking) => {
              const firstItem = booking.items[0];
              const startTimeStr = firstItem
                ? new Date(firstItem.startTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '--:--';
              const endTimeStr = firstItem
                ? new Date(firstItem.endTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '--:--';

              return (
                <div
                  key={booking.id}
                  className="bg-[#181412] p-4 sm:p-5 rounded-xl border border-[#2C2724] hover:border-[#D4AF37]/40 transition space-y-4"
                >
                  {/* Top Header of Card */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#2C2724]">
                    <div className="flex items-center gap-3">
                      <div className="px-3 py-1.5 rounded-lg bg-[#0E0B09] border border-[#2C2724] font-mono text-xs font-bold text-[#D4AF37]">
                        {startTimeStr} - {endTimeStr}
                      </div>
                      <span className="px-2.5 py-1 rounded bg-[#2C2724] font-mono text-[11px] font-bold text-[#FAF7F2]">
                        {booking.bookingNumber}
                      </span>
                    </div>

                    {/* Status Badge */}
                    <div>
                      {booking.status === 'CONFIRMED' && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-emerald-950/80 text-emerald-400 border border-emerald-800">
                          {isAm ? 'የጸደቀ' : 'Confirmed'}
                        </span>
                      )}
                      {booking.status === 'IN_PROGRESS' && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-amber-950/80 text-amber-300 border border-amber-600 animate-pulse">
                          {isAm ? 'በሂደት' : 'In Service'}
                        </span>
                      )}
                      {booking.status === 'COMPLETED' && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-blue-950/80 text-blue-300 border border-blue-800">
                          {isAm ? 'የተጠናቀቀ' : 'Completed'}
                        </span>
                      )}
                      {booking.status === 'NO_SHOW' && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-rose-950/80 text-rose-400 border border-rose-800">
                          {isAm ? 'አልመጡም' : 'No Show'}
                        </span>
                      )}
                      {booking.status === 'CANCELLED' && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-stone-900 text-stone-400 border border-stone-700">
                          {isAm ? 'የተሰረዘ' : 'Cancelled'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Patron Details & Service Rituals */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Patron info */}
                    <div className="space-y-1">
                      <span className="text-[10px] uppercase font-bold text-stone-400">
                        {isAm ? 'ደንበኛ' : 'Client'}
                      </span>
                      <div className="text-sm font-bold text-[#FAF7F2]">
                        {booking.customer
                          ? `${booking.customer.firstName} ${booking.customer.lastName}`
                          : 'Walk-in Guest'}
                      </div>
                      {booking.customer?.phone && (
                        <div className="text-xs font-mono text-stone-400">
                          {booking.customer.phone}
                        </div>
                      )}
                      {booking.notes && (
                        <div className="text-[11px] text-stone-400 italic mt-1 bg-[#0E0B09] p-2 rounded border border-[#2C2724]">
                          "{booking.notes}"
                        </div>
                      )}
                    </div>

                    {/* Services & Specialist */}
                    <div className="space-y-2">
                      <span className="text-[10px] uppercase font-bold text-stone-400 block">
                        {isAm ? 'አገልግሎት እና ባለሙያ' : 'Services & Specialist'}
                      </span>
                      {booking.items.map((it) => {
                        const sName =
                          isAm && it.service?.amharicName
                            ? it.service.amharicName
                            : it.snapshotServiceName || it.service?.name || it.serviceTitleSnapshot;
                        const spName =
                          it.employee
                            ? `${it.employee.firstName} ${it.employee.lastName}`
                            : it.snapshotEmployeeName || 'Any Specialist';

                        return (
                          <div
                            key={it.id}
                            className="bg-[#0E0B09] p-2.5 rounded-lg border border-[#2C2724] flex items-center justify-between text-xs"
                          >
                            <div>
                              <span className="font-bold text-[#FAF7F2] block">{sName}</span>
                              <span className="text-[11px] text-stone-400 flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-[13px] text-[#D4AF37]">
                                  face
                                </span>
                                {spName}
                                {it.employee?.workstation && (
                                  <span className="font-mono text-stone-500">
                                    • {it.employee.workstation}
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="font-mono font-bold text-[#D4AF37] block">
                                {Number(it.snapshotPrice || it.priceSnapshot || 0).toLocaleString()} ETB
                              </span>
                              <span className="text-[10px] text-stone-500">
                                {it.snapshotDurationMinutes || it.durationSnapshot || 0} min
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Financial & Operational Actions */}
                  <div className="pt-3 border-t border-[#2C2724] flex flex-wrap items-center justify-between gap-3 text-xs">
                    {/* Financial summary */}
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="text-stone-400">
                        {isAm ? 'ጠቅላላ:' : 'Total:'}{' '}
                        <strong className="text-[#FAF7F2]">
                          {Number(booking.totalAmount).toLocaleString()} ETB
                        </strong>
                      </span>
                      <span className="text-emerald-400">
                        {isAm ? 'ተከፍሏል:' : 'Paid:'}{' '}
                        <strong>{Number(booking.depositPaid || 0).toLocaleString()} ETB</strong>
                      </span>
                      <span className="text-[#D4AF37]">
                        {isAm ? 'ቀሪ:' : 'Due:'}{' '}
                        <strong>{Number(booking.balanceDue || 0).toLocaleString()} ETB</strong>
                      </span>
                    </div>

                    {/* Operational Action Buttons (strictly 1-2 words) */}
                    <div className="flex items-center gap-2">
                      {booking.status === 'CONFIRMED' && (
                        <>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleCheckIn(booking)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-xs">check</span>
                            <span>{isAm ? 'ግባ' : 'Check In'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleNoShow(booking)}
                            className="px-3 py-1.5 rounded-lg bg-[#2C2724] hover:bg-rose-950 hover:text-rose-400 text-stone-300 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-xs">person_off</span>
                            <span>{isAm ? 'አልመጡም' : 'No Show'}</span>
                          </button>
                        </>
                      )}

                      {booking.status === 'IN_PROGRESS' && (
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleComplete(booking)}
                          className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#C59A3F] text-[#0E0B09] text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-xs">done_all</span>
                          <span>{isAm ? 'ጨርስ' : 'Complete'}</span>
                        </button>
                      )}

                      {(booking.status === 'CONFIRMED' || booking.status === 'IN_PROGRESS') && (
                        <button
                          type="button"
                          onClick={() => {
                            if (firstItem) {
                              setReassignTarget({ booking, item: firstItem });
                              setNewSpecialistId(firstItem.employeeId || '');
                              setReassignError(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#0E0B09] hover:bg-[#2C2724] text-stone-300 border border-[#2C2724] text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-xs">swap_horiz</span>
                          <span>{isAm ? 'ቀይር' : 'Reassign'}</span>
                        </button>
                      )}

                      {booking.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelTarget(booking);
                            setCancelReason('');
                            setCancelError(null);
                            setRefundAmount(Number(booking.depositPaid || 0));
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-950 text-rose-400 border border-rose-800/60 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-xs">close</span>
                          <span>{isAm ? 'ሰርዝ' : 'Cancel'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Specialist Reassignment Modal */}
        {reassignTarget && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#181412] rounded-xl max-w-md w-full p-6 shadow-2xl border border-[#2C2724] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#2C2724]">
                <h3 className="font-serif text-lg font-bold text-[#D4AF37]">
                  {isAm ? 'ባለሙያ ቀይር' : 'Reassign Specialist'}
                </h3>
                <button
                  type="button"
                  onClick={() => setReassignTarget(null)}
                  className="text-stone-400 hover:text-white cursor-pointer"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="bg-[#0E0B09] p-3 rounded-lg border border-[#2C2724] text-xs space-y-1">
                <span className="text-stone-400 block">
                  {isAm ? 'ቀጠሮ:' : 'Booking:'} #{reassignTarget.booking.bookingNumber}
                </span>
                <span className="text-[#FAF7F2] font-bold block">
                  {reassignTarget.item.snapshotServiceName ||
                    reassignTarget.item.service?.name ||
                    reassignTarget.item.serviceTitleSnapshot}
                </span>
              </div>

              <div>
                <label className="text-[11px] font-bold text-stone-300 block mb-1.5">
                  {isAm ? 'አዲስ ባለሙያ ይምረጡ' : 'Select Specialist'}
                </label>
                <select
                  value={newSpecialistId}
                  onChange={(e) => setNewSpecialistId(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg bg-[#0E0B09] border border-[#2C2724] text-[#FAF7F2] outline-none focus:border-[#D4AF37] cursor-pointer"
                >
                  <option value="">{isAm ? '-- ባለሙያ ይምረጡ --' : '-- Choose Specialist --'}</option>
                  {specialists.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.firstName} {sp.lastName} {sp.workstation ? `(${sp.workstation})` : ''}
                    </option>
                  ))}
                </select>
                {reassignError && (
                  <span className="text-[11px] text-rose-400 block mt-2">{reassignError}</span>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReassignTarget(null)}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-stone-400 hover:bg-[#2C2724] cursor-pointer"
                >
                  {isAm ? 'ተመለስ' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={!newSpecialistId || reassignSubmitting}
                  onClick={handleExecuteReassign}
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#C59A3F] text-[#0E0B09] text-xs font-bold transition cursor-pointer"
                >
                  {reassignSubmitting ? (isAm ? 'በማስቀመጥ...' : 'Saving...') : isAm ? 'መዝግብ' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Emergency Cancellation Modal */}
        {cancelTarget && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#181412] rounded-xl max-w-md w-full p-6 shadow-2xl border border-[#2C2724] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#2C2724]">
                <h3 className="font-serif text-lg font-bold text-rose-400">
                  {isAm ? 'ቀጠሮ ሰርዝ' : 'Cancel Booking'}
                </h3>
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="text-stone-400 hover:text-white cursor-pointer"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="text-xs text-stone-400">
                {isAm
                  ? `የቀጠሮ #${cancelTarget.bookingNumber} ስረዛ`
                  : `Cancel appointment #${cancelTarget.bookingNumber}`}
              </div>

              <div>
                <label className="text-[11px] font-bold text-stone-300 block mb-1">
                  {isAm ? 'የስረዛ ምክንያት' : 'Reason'}
                </label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder={isAm ? 'የስረዛ ምክንያት...' : 'Reason for cancellation...'}
                  rows={2}
                  className="w-full text-xs p-2.5 rounded-lg bg-[#0E0B09] border border-[#2C2724] text-[#FAF7F2] outline-none focus:border-rose-400"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-stone-300 block mb-1">
                  {isAm ? 'የተቀማጭ ተመላሽ' : 'Refund Decision'}
                </label>
                <select
                  value={refundDetermination}
                  onChange={(e) => setRefundDetermination(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg bg-[#0E0B09] border border-[#2C2724] text-[#FAF7F2] outline-none focus:border-[#D4AF37] cursor-pointer"
                >
                  <option value="FULL_REFUND">{isAm ? 'ሙሉ ተመላሽ' : 'Full Refund'}</option>
                  <option value="PARTIAL_REFUND">{isAm ? 'ከፊል ተመላሽ' : 'Partial Refund'}</option>
                  <option value="FORFEITED">{isAm ? 'ተቀማጭ ይቅር' : 'Forfeited'}</option>
                  <option value="CREDIT_VOUCHER">{isAm ? 'የክሬዲት ቫውቸር' : 'Credit Voucher'}</option>
                </select>
              </div>

              {refundDetermination === 'PARTIAL_REFUND' && (
                <div>
                  <label className="text-[11px] font-bold text-stone-300 block mb-1">
                    {isAm ? 'የተመላሽ መጠን (ETB)' : 'Refund Amount (ETB)'}
                  </label>
                  <input
                    type="number"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(Number(e.target.value))}
                    className="w-full text-xs p-2.5 rounded-lg bg-[#0E0B09] border border-[#2C2724] text-[#FAF7F2] outline-none focus:border-[#D4AF37]"
                  />
                </div>
              )}

              {cancelError && (
                <span className="text-[11px] text-rose-400 block">{cancelError}</span>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-stone-400 hover:bg-[#2C2724] cursor-pointer"
                >
                  {isAm ? 'ተመለስ' : 'Keep'}
                </button>
                <button
                  type="button"
                  disabled={cancelSubmitting}
                  onClick={handleExecuteCancel}
                  className="px-4 py-2 rounded-lg bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold uppercase transition cursor-pointer"
                >
                  {cancelSubmitting ? (isAm ? 'በመሰረዝ...' : 'Cancelling...') : isAm ? 'አረጋግጥ' : 'Confirm'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default ReceptionCalendarPage;
