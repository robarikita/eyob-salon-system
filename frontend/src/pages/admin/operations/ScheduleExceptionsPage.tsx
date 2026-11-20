import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../../components/admin/AdminLayout';
import { employeeApi, Employee, ScheduleExceptionItem } from '../../../api/employeeApi';
import { useAuth } from '../../../context/AuthContext';
import { useLanguage } from '../../../context/LanguageContext';

export const ScheduleExceptionsPage: React.FC = () => {
  const { user } = useAuth();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [selectedBranch, setSelectedBranch] = useState(
    user?.role === 'BRANCH_ADMIN' && user.branchId ? user.branchId : 'all'
  );

  const [exceptions, setExceptions] = useState<ScheduleExceptionItem[]>([]);
  const [specialists, setSpecialists] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [exceptionDate, setExceptionDate] = useState(new Date().toISOString().split('T')[0]);
  const [isOff, setIsOff] = useState(true);
  const [customStartTime, setCustomStartTime] = useState('09:00');
  const [customEndTime, setCustomEndTime] = useState('17:00');
  const [reasonCategory, setReasonCategory] = useState('Sick Leave');
  const [customReason, setCustomReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Conflict Alert banner state after creation
  const [conflictAlert, setConflictAlert] = useState<{
    count: number;
    date: string;
  } | null>(null);

  const effectiveBranchId =
    user?.role === 'BRANCH_ADMIN' && user.branchId
      ? user.branchId
      : selectedBranch !== 'all'
      ? selectedBranch
      : undefined;

  const loadData = async () => {
    try {
      setLoading(true);
      setErrorNotice(null);
      const [exList, empList] = await Promise.all([
        employeeApi.getBranchExceptions({ branchId: effectiveBranchId }),
        employeeApi.getAllEmployees({ branchId: effectiveBranchId, status: 'ACTIVE' }),
      ]);
      setExceptions(exList || []);
      setSpecialists(empList || []);
    } catch (err: any) {
      console.error('Failed to load schedule exceptions:', err);
      setErrorNotice(err.message || (isAm ? 'መጫን አልተሳካም' : 'Failed to load exceptions'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [effectiveBranchId]);

  const handleCreateException = async () => {
    if (!selectedEmployeeId) {
      setModalError(isAm ? 'እባክዎ ባለሙያ ይምረጡ' : 'Select a specialist');
      return;
    }
    const finalReason = customReason.trim()
      ? `${reasonCategory}: ${customReason.trim()}`
      : reasonCategory;

    try {
      setSubmitting(true);
      setModalError(null);
      const res = await employeeApi.createException(selectedEmployeeId, {
        date: exceptionDate,
        isOff,
        reason: finalReason,
        startTime: !isOff ? customStartTime : undefined,
        endTime: !isOff ? customEndTime : undefined,
      });

      setShowAddModal(false);
      setSelectedEmployeeId('');
      setCustomReason('');
      setSuccessNotice(isAm ? 'የፈረቃ ለውጥ ተመዝግቧል' : 'Exception recorded');
      setTimeout(() => setSuccessNotice(null), 3000);

      // Check if any bookings conflicted
      if (res?.conflictingBookings && res.conflictingBookings > 0) {
        setConflictAlert({
          count: res.conflictingBookings,
          date: exceptionDate,
        });
      } else {
        setConflictAlert(null);
      }

      await loadData();
    } catch (err: any) {
      setModalError(err.message || (isAm ? 'መመዝገብ አልተሳካም' : 'Creation failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteException = async (exceptionId: string) => {
    const confirmed = window.confirm(
      isAm ? 'ይህን የፈረቃ ለውጥ መሰረዝ ይፈልጋሉ?' : 'Remove this shift exception?'
    );
    if (!confirmed) return;

    try {
      setErrorNotice(null);
      await employeeApi.deleteExceptionDirect(exceptionId);
      setSuccessNotice(isAm ? 'ለውጡ ተሰርዟል' : 'Exception removed');
      setTimeout(() => setSuccessNotice(null), 3000);
      await loadData();
    } catch (err: any) {
      setErrorNotice(err.message || (isAm ? 'ስረዛ አልተሳካም' : 'Delete failed'));
    }
  };

  return (
    <AdminLayout
      selectedBranch={selectedBranch}
      onBranchChange={setSelectedBranch}
      activePath="/admin/exceptions"
    >
      <div className="space-y-6 text-[#FAF7F2]">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#2C2724]">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-bold block mb-1">
              {isAm ? 'የፈረቃ አስተዳደር' : 'Shift Governance'}
            </span>
            <h1 className="text-2xl font-serif font-bold text-[#FAF7F2]">
              {isAm ? 'የፈረቃ ለውጥ' : 'Shift Exceptions'}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowAddModal(true);
              setModalError(null);
            }}
            className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#C59A3F] text-[#0E0B09] text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md self-start sm:self-auto"
          >
            <span className="material-symbols-outlined text-sm">add_circle</span>
            <span>{isAm ? 'ለውጥ ጨምር' : 'Add Exception'}</span>
          </button>
        </div>

        {/* Conflict Alert Banner */}
        {conflictAlert && (
          <div className="p-4 bg-amber-950/80 border border-amber-500/60 rounded-xl text-amber-200 text-xs font-bold flex flex-wrap items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-400 text-lg">warning</span>
              <span>
                {isAm
                  ? `ማስጠንቀቂያ፡ ${conflictAlert.count} ቀጠሮዎች በዚህ ቀን ተጎድተዋል!`
                  : `Conflict: ${conflictAlert.count} appointment(s) scheduled on this exception date.`}
              </span>
            </div>
            <Link
              to={`/admin/operations?date=${conflictAlert.date}`}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-xs">arrow_forward</span>
              <span>{isAm ? 'ግጭቶችን እይ' : 'View Schedule'}</span>
            </Link>
          </div>
        )}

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

        {/* Shift Exceptions List */}
        {loading ? (
          <div className="py-16 text-center text-stone-500 text-xs font-bold">
            {isAm ? 'በመጫን ላይ...' : 'Loading Exceptions...'}
          </div>
        ) : exceptions.length === 0 ? (
          <div className="bg-[#181412] p-12 rounded-xl border border-[#2C2724] text-center space-y-2">
            <span className="material-symbols-outlined text-4xl text-stone-600 block">event_available</span>
            <p className="text-sm font-bold text-stone-300">
              {isAm ? 'ምንም የፈረቃ ለውጥ የለም' : 'No Exceptions'}
            </p>
            <p className="text-xs text-stone-500">
              {isAm
                ? 'ሁሉም ባለሙያዎች በተለመደው የሳምንት ፕሮግራማቸው መሰረት ይሰራሉ'
                : 'All specialists are working according to regular shift templates.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {exceptions.map((ex) => {
              const spName =
                ex.employee
                  ? isAm && ex.employee.amharicName
                    ? ex.employee.amharicName
                    : `${ex.employee.firstName} ${ex.employee.lastName}`
                  : 'Specialist';
              const dateStr = new Date(ex.date).toLocaleDateString([], {
                weekday: 'short',
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              });

              return (
                <div
                  key={ex.id}
                  className="bg-[#181412] p-4 rounded-xl border border-[#2C2724] hover:border-[#D4AF37]/40 transition space-y-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[#2C2724]">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[#D4AF37] text-lg">person</span>
                      <div>
                        <span className="text-sm font-bold text-[#FAF7F2] block">{spName}</span>
                        {ex.employee?.ritualTitle && (
                          <span className="text-[10px] text-stone-400 block">
                            {ex.employee.ritualTitle}
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      {ex.isOff ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-950/80 text-rose-300 border border-rose-800">
                          {isAm ? 'እረፍት' : 'Day Off'}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-950/80 text-amber-300 border border-amber-700">
                          {isAm ? 'ልዩ ሰዓት' : 'Custom'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between text-stone-400">
                      <span>{isAm ? 'ቀን:' : 'Date:'}</span>
                      <span className="font-mono font-bold text-[#FAF7F2]">{dateStr}</span>
                    </div>

                    {!ex.isOff && ex.customStartTime && ex.customEndTime && (
                      <div className="flex items-center justify-between text-stone-400">
                        <span>{isAm ? 'ሰዓት:' : 'Hours:'}</span>
                        <span className="font-mono font-bold text-[#D4AF37]">
                          {ex.customStartTime} - {ex.customEndTime}
                        </span>
                      </div>
                    )}

                    {ex.reason && (
                      <div className="pt-1 text-[11px] text-stone-300 bg-[#0E0B09] p-2 rounded border border-[#2C2724]">
                        <span className="text-stone-500 block text-[9px] uppercase font-bold">
                          {isAm ? 'ምክንያት' : 'Reason'}
                        </span>
                        {ex.reason}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#2C2724] flex items-center justify-between">
                    <span className="text-[10px] font-mono text-stone-500">
                      {ex.status || 'ACTIVE'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteException(ex.id)}
                      className="px-2.5 py-1 rounded bg-rose-950/40 hover:bg-rose-950 text-rose-400 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-xs">delete</span>
                      <span>{isAm ? 'አጥፋ' : 'Remove'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add Exception Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#181412] rounded-xl max-w-md w-full p-6 shadow-2xl border border-[#2C2724] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#2C2724]">
                <h3 className="font-serif text-lg font-bold text-[#D4AF37]">
                  {isAm ? 'የፈረቃ ለውጥ መዝግብ' : 'Add Shift Exception'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="text-stone-400 hover:text-white cursor-pointer"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              {/* Specialist dropdown */}
              <div>
                <label className="text-[11px] font-bold text-stone-300 block mb-1">
                  {isAm ? 'ባለሙያ ይምረጡ' : 'Select Specialist'}
                </label>
                <select
                  value={selectedEmployeeId}
                  onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg bg-[#0E0B09] border border-[#2C2724] text-[#FAF7F2] outline-none focus:border-[#D4AF37] cursor-pointer"
                >
                  <option value="">{isAm ? '-- ባለሙያ ይምረጡ --' : '-- Choose Specialist --'}</option>
                  {specialists.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.firstName} {sp.lastName} {sp.workstation ? `(${sp.workstation})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date */}
              <div>
                <label className="text-[11px] font-bold text-stone-300 block mb-1">
                  {isAm ? 'ቀን' : 'Date'}
                </label>
                <input
                  type="date"
                  value={exceptionDate}
                  onChange={(e) => setExceptionDate(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg bg-[#0E0B09] border border-[#2C2724] text-[#FAF7F2] outline-none focus:border-[#D4AF37] cursor-pointer"
                />
              </div>

              {/* Type toggle */}
              <div>
                <label className="text-[11px] font-bold text-stone-300 block mb-1.5">
                  {isAm ? 'ዓይነት' : 'Exception Type'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsOff(true)}
                    className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer border ${
                      isOff
                        ? 'bg-rose-950/80 border-rose-600 text-rose-300'
                        : 'bg-[#0E0B09] border-[#2C2724] text-stone-400'
                    }`}
                  >
                    {isAm ? 'እረፍት' : 'Day Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOff(false)}
                    className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer border ${
                      !isOff
                        ? 'bg-amber-950/80 border-amber-600 text-amber-300'
                        : 'bg-[#0E0B09] border-[#2C2724] text-stone-400'
                    }`}
                  >
                    {isAm ? 'ልዩ ሰዓት' : 'Custom Hours'}
                  </button>
                </div>
              </div>

              {/* Custom Hours (if not off) */}
              {!isOff && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-stone-400 block mb-1">
                      {isAm ? 'መግቢያ' : 'Start Time'}
                    </label>
                    <input
                      type="time"
                      value={customStartTime}
                      onChange={(e) => setCustomStartTime(e.target.value)}
                      className="w-full text-xs p-2 rounded bg-[#0E0B09] border border-[#2C2724] text-[#FAF7F2]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-stone-400 block mb-1">
                      {isAm ? 'መውጫ' : 'End Time'}
                    </label>
                    <input
                      type="time"
                      value={customEndTime}
                      onChange={(e) => setCustomEndTime(e.target.value)}
                      className="w-full text-xs p-2 rounded bg-[#0E0B09] border border-[#2C2724] text-[#FAF7F2]"
                    />
                  </div>
                </div>
              )}

              {/* Reason Category */}
              <div>
                <label className="text-[11px] font-bold text-stone-300 block mb-1">
                  {isAm ? 'ምክንያት' : 'Category'}
                </label>
                <select
                  value={reasonCategory}
                  onChange={(e) => setReasonCategory(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg bg-[#0E0B09] border border-[#2C2724] text-[#FAF7F2] outline-none focus:border-[#D4AF37] cursor-pointer"
                >
                  <option value="Sick Leave">{isAm ? 'የሕመም ፈቃድ' : 'Sick Leave'}</option>
                  <option value="Vacation">{isAm ? 'ዓመታዊ እረፍት' : 'Vacation'}</option>
                  <option value="Emergency">{isAm ? 'ድንገተኛ ጉዳይ' : 'Emergency'}</option>
                  <option value="Training">{isAm ? 'ስልጠና' : 'Training'}</option>
                  <option value="Personal">{isAm ? 'የግል ጉዳይ' : 'Personal'}</option>
                </select>
              </div>

              {/* Reason Details */}
              <div>
                <label className="text-[11px] font-bold text-stone-300 block mb-1">
                  {isAm ? 'ተጨማሪ ማስታወሻ' : 'Details'}
                </label>
                <input
                  type="text"
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder={isAm ? 'አጭር ማስታወሻ...' : 'Brief note...'}
                  className="w-full text-xs p-2.5 rounded-lg bg-[#0E0B09] border border-[#2C2724] text-[#FAF7F2] outline-none focus:border-[#D4AF37]"
                />
              </div>

              {modalError && (
                <span className="text-[11px] text-rose-400 block">{modalError}</span>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-stone-400 hover:bg-[#2C2724] cursor-pointer"
                >
                  {isAm ? 'ተመለስ' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCreateException}
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#C59A3F] text-[#0E0B09] text-xs font-bold transition cursor-pointer"
                >
                  {submitting ? (isAm ? 'በማስቀመጥ...' : 'Saving...') : isAm ? 'መዝግብ' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default ScheduleExceptionsPage;
