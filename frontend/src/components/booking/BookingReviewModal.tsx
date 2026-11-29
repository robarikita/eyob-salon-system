import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Lock, Calendar, Clock, CreditCard, Sparkles } from 'lucide-react';
import { bookingApi, MultiServiceChainOptionDTO } from '../../api/bookingApi';
import { BranchDTO } from '../../api/branchApi';
import { Employee } from '../../api/employeeApi';
import { ServiceRitual } from '../../api/serviceApi';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatEthiopianTime, formatEthiopianTimeRange } from '../../utils/ethiopianTime';
import { SpecialistOption } from '../../pages/booking/BookAppointmentPage';

export interface SelectedDateOption {
  dateStr: string;
  dayName: string;
  monthName: string;
  dayNum: number;
  full: string;
}

interface BookingReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  branch: BranchDTO;
  activeBranches: BranchDTO[];
  onChangeBranch: (branch: BranchDTO) => void;
  selectedServices: ServiceRitual[];
  specialist: SpecialistOption;
  qualifiedEmployees: Employee[];
  onChangeSpecialist: (specialist: SpecialistOption) => void;
  selectedDate: SelectedDateOption;
  selectedSlot: string;
  chainOption?: MultiServiceChainOptionDTO | null;
}

export const BookingReviewModal: React.FC<BookingReviewModalProps> = ({
  isOpen,
  onClose,
  branch,
  activeBranches,
  onChangeBranch,
  selectedServices,
  specialist,
  qualifiedEmployees,
  onChangeSpecialist,
  selectedDate,
  selectedSlot,
  chainOption,
}) => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [timeLeft, setTimeLeft] = useState(899);
  const [notes, setNotes] = useState(() => sessionStorage.getItem('booking_notes') || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTimeLeft(899);
    setError(null);
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const isMultiService = selectedServices.length > 1;
  const primaryService = selectedServices[0];

  const totalTariff = selectedServices.reduce(
    (acc, s) =>
      acc +
      (s.effectivePrice !== undefined ? Number(s.effectivePrice) : Number(s.basePrice || 0)),
    0
  );

  const depositRequired = selectedServices.reduce((acc, s) => {
    const dep =
      s.effectiveDeposit !== undefined && s.effectiveDeposit !== null
        ? s.effectiveDeposit
        : s.depositAmount || 0;
    return acc + Number(dep);
  }, 0);

  const balanceDue = Math.max(0, totalTariff - depositRequired);

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const customerDisplayName = user?.firstName
    ? `${user.firstName} ${user.lastName || ''}`.trim()
    : user?.email || user?.phone || '';

  const handleGoToPayment = async () => {
    setError(null);

    if (!isAuthenticated) {
      const pendingBooking = {
        branch,
        service: primaryService,
        services: selectedServices,
        chainOption,
        specialist,
        selectedDate,
        slot: selectedSlot,
        notes,
      };
      sessionStorage.setItem('pending_booking', JSON.stringify(pendingBooking));
      sessionStorage.setItem('booking_branch', JSON.stringify(branch));
      if (primaryService) sessionStorage.setItem('booking_service', JSON.stringify(primaryService));
      sessionStorage.setItem('booking_services', JSON.stringify(selectedServices));
      if (chainOption) {
        sessionStorage.setItem('booking_chain_option', JSON.stringify(chainOption));
      }
      sessionStorage.setItem('booking_specialist', JSON.stringify(specialist));
      sessionStorage.setItem('booking_date', JSON.stringify(selectedDate));
      sessionStorage.setItem('booking_slot', selectedSlot);
      sessionStorage.setItem('booking_notes', notes);
      sessionStorage.setItem('open_review_modal', '1');

      navigate('/login?redirect=/book&message=login_required');
      return;
    }

    try {
      setSubmitting(true);
      const [h, m] = selectedSlot.split(':').map(Number);
      const [year, month, day] = selectedDate.dateStr.split('-').map(Number);
      const startIso = new Date(Date.UTC(year, month - 1, day, h - 3, m, 0)).toISOString();

      const resolvedEmployeeId =
        specialist?.id && specialist.id !== 'any' ? specialist.id : undefined;

      const bookingPayload: any = {
        branchId: branch?.id || activeBranches[0]?.id,
        notes: notes.trim() || undefined,
      };

      if (chainOption && chainOption.steps && chainOption.steps.length > 0) {
        bookingPayload.items = chainOption.steps.map((st: any, idx: number) => ({
          serviceId: st.serviceId,
          employeeId: st.employeeId || resolvedEmployeeId,
          startTime: st.startTimeISO,
          sequenceOrder: idx,
        }));
        bookingPayload.serviceId = primaryService?.id;
        bookingPayload.startTime = chainOption.chainStartTimeISO;
      } else if (isMultiService) {
        let currentAddisMinutes = h * 60 + m;
        const items = selectedServices.map((srv: any, idx: number) => {
          const duration = srv.effectiveDuration || srv.durationMinutes || 60;
          const stepStartUtcEpoch = Date.UTC(
            year,
            month - 1,
            day,
            Math.floor(currentAddisMinutes / 60) - 3,
            currentAddisMinutes % 60,
            0,
            0
          );
          const stepIso = new Date(stepStartUtcEpoch).toISOString();
          currentAddisMinutes += duration;
          return {
            serviceId: srv.id,
            employeeId: resolvedEmployeeId,
            startTime: stepIso,
            sequenceOrder: idx,
          };
        });
        bookingPayload.items = items;
        bookingPayload.serviceId = primaryService?.id;
        bookingPayload.employeeId = resolvedEmployeeId;
        bookingPayload.startTime = items[0]?.startTime || startIso;
      } else {
        bookingPayload.serviceId = primaryService?.id;
        bookingPayload.employeeId = resolvedEmployeeId;
        bookingPayload.startTime = startIso;
      }

      const booking = await bookingApi.createBooking(bookingPayload);

      sessionStorage.removeItem('pending_booking');
      sessionStorage.removeItem('booking_branch');
      sessionStorage.removeItem('booking_service');
      sessionStorage.removeItem('booking_services');
      sessionStorage.removeItem('booking_chain_option');
      sessionStorage.removeItem('booking_specialist');
      sessionStorage.removeItem('booking_date');
      sessionStorage.removeItem('booking_slot');
      sessionStorage.removeItem('booking_notes');
      sessionStorage.removeItem('open_review_modal');

      onClose();
      if (Number(booking.depositRequired || 0) > 0) {
        navigate(`/book/payment/${booking.id}`);
      } else {
        navigate(`/book/confirmation/${booking.bookingNumber || booking.id}`);
      }
    } catch (err: any) {
      console.error('Booking failed:', err);
      setError(err.message || 'Failed to complete reservation. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#F4EFE6] dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] border border-[#EAE1D1] dark:border-[#2C2724] shadow-2xl p-6 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EAE1D1] dark:border-[#2C2724]">
          <div>
            <span className="text-[10px] uppercase tracking-[0.25em] text-amber-800 dark:text-[#D4AF37] font-bold block mb-1">
              {isAm ? 'የቀጠሮ ማጠቃለያ' : 'Reservation Review'}
            </span>
            <h2
              id="review-modal-title"
              className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 dark:text-[#FAF7F2]"
            >
              {isAm ? 'ቀጠሮዎን ያረጋግጡ' : 'Confirm Your Visit'}
            </h2>
          </div>
          <button
            type="button"
            aria-label={isAm ? 'ዝጋ' : 'Close'}
            disabled={submitting}
            onClick={onClose}
            className="p-2 rounded-full bg-[#FFFDFB] dark:bg-[#181412] border border-[#EAE1D1] dark:border-[#2C2724] text-stone-600 dark:text-stone-300 hover:text-amber-800 dark:hover:text-[#D4AF37] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hold Timer Banner */}
        <div className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-4 border border-[#D4AF37]/40 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-[#D4AF37] animate-pulse shrink-0" />
            <div>
              <p className="text-xs font-bold text-amber-800 dark:text-[#D4AF37] uppercase tracking-wider">
                {isAm ? 'ሰዓቱ ለጊዜው ተይዟል' : 'Slot Temporarily Held'}
              </p>
              <p className="text-xs text-stone-600 dark:text-stone-300">
                {isAm
                  ? `የመረጡት ሰዓት ለ ${formatTimer(timeLeft)} ደቂቃ ተይዟል`
                  : `Your selected slot is reserved for ${formatTimer(timeLeft)} minutes`}
              </p>
            </div>
          </div>
          <span className="text-base sm:text-lg font-mono font-bold text-amber-800 dark:text-[#D4AF37]">
            {formatTimer(timeLeft)}
          </span>
        </div>

        {/* Conditional Branch Selector (only when >1 active branch) */}
        {activeBranches.length > 1 && (
          <div className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-5 border border-[#EAE1D1] dark:border-[#2C2724]">
            <label className="text-[10px] uppercase tracking-wider text-amber-800 dark:text-[#D4AF37] font-bold block mb-2">
              {isAm ? 'ቅርንጫፍ' : 'Branch Location'}
            </label>
            <select
              value={branch.id}
              onChange={(e) => {
                const chosen = activeBranches.find((b) => b.id === e.target.value);
                if (chosen) onChangeBranch(chosen);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724] text-sm font-serif font-bold text-stone-900 dark:text-[#FAF7F2] focus:outline-none focus:border-[#D4AF37] cursor-pointer"
            >
              {activeBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} — {b.addressLine || b.city || 'Addis Ababa'}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Services & Specialist Breakdown */}
        <div className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-5 border border-[#EAE1D1] dark:border-[#2C2724] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EAE1D1] dark:border-[#2C2724]">
            <span className="text-[10px] uppercase tracking-wider text-amber-800 dark:text-[#D4AF37] font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAm ? 'የተመረጡ አገልግሎቶች እና ባለሙያ' : 'Selected Services & Specialist'}</span>
            </span>

            {qualifiedEmployees.length > 1 && (
              <select
                value={specialist.id || 'any'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'any') {
                    onChangeSpecialist({
                      id: 'any',
                      name: isAm ? 'ማንኛውም ዝግጁ ባለሙያ' : 'Any Available Specialist',
                      role: isAm ? 'ቀዳሚ ክፍት' : 'First Available',
                      initials: 'ANY',
                    });
                  } else {
                    const chosen = qualifiedEmployees.find((emp) => emp.id === val);
                    if (chosen) {
                      onChangeSpecialist({
                        id: chosen.id,
                        name: `${chosen.firstName} ${chosen.lastName}`.trim(),
                        role: chosen.ritualTitle || 'Specialist',
                        initials: `${chosen.firstName?.[0] || ''}${chosen.lastName?.[0] || ''}`.toUpperCase(),
                      });
                    }
                  }
                }}
                className="text-xs px-3 py-1.5 rounded-lg bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724] text-stone-900 dark:text-[#FAF7F2] font-semibold focus:outline-none focus:border-[#D4AF37] cursor-pointer"
              >
                <option value="any">
                  {isAm ? 'ማንኛውም ዝግጁ ባለሙያ' : 'Any Available Specialist'}
                </option>
                {qualifiedEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.firstName} {emp.lastName}
                  </option>
                ))}
              </select>
            )}
          </div>

          {chainOption && chainOption.steps && chainOption.steps.length > 0 ? (
            <div className="space-y-2">
              {chainOption.steps.map((st: any, idx: number) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724]"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#181412] dark:bg-[#2C2724] text-[#D4AF37] flex items-center justify-center text-[10px] font-bold">
                      {idx + 1}
                    </span>
                    <div>
                      <h4 className="font-bold text-xs text-stone-900 dark:text-[#FAF7F2]">
                        {st.serviceName}
                      </h4>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {st.employeeName} • {st.durationMinutes} {isAm ? 'ደቂቃ' : 'min'}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-amber-800 dark:text-[#D4AF37] bg-[#FFFDFB] dark:bg-[#181412] px-2.5 py-1 rounded-lg border border-[#EAE1D1] dark:border-[#2C2724] text-xs">
                    {formatEthiopianTimeRange(st.startTime, st.endTime, language)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {selectedServices.map((srv, idx) => (
                <div
                  key={srv.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724] text-xs"
                >
                  <div>
                    <span className="font-bold text-stone-900 dark:text-[#FAF7F2]">
                      {isMultiService ? `${idx + 1}. ` : ''}
                      {isAm && (srv.nameAm || srv.amharicName)
                        ? srv.nameAm || srv.amharicName
                        : srv.name}
                    </span>
                    <p className="text-stone-500 dark:text-stone-400 text-[11px]">
                      {srv.effectiveDuration || srv.durationMinutes || 60}{' '}
                      {isAm ? 'ደቂቃ' : 'min'} •{' '}
                      {Number(srv.effectivePrice ?? srv.basePrice).toLocaleString()} ETB
                    </p>
                  </div>
                  <span className="font-semibold text-amber-800 dark:text-[#D4AF37]">
                    {specialist.name.split('/')[0].trim()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Date & Time Itinerary */}
        <div className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-5 border border-[#EAE1D1] dark:border-[#2C2724] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1 mb-1">
              <Calendar className="w-3.5 h-3.5 text-amber-800 dark:text-[#D4AF37]" />
              <span>{isAm ? 'የተመረጠ ቀን' : 'Reserved Date'}</span>
            </span>
            <p className="font-bold text-sm text-stone-900 dark:text-[#FAF7F2]">
              {selectedDate.full}
            </p>
          </div>
          <div>
            <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1 mb-1">
              <Clock className="w-3.5 h-3.5 text-amber-800 dark:text-[#D4AF37]" />
              <span>{isAm ? 'የቀጠሮ ሰዓት' : 'Session Window'}</span>
            </span>
            <p className="font-bold text-sm text-amber-800 dark:text-[#D4AF37]">
              {chainOption
                ? formatEthiopianTimeRange(
                    chainOption.chainStartTime,
                    chainOption.chainEndTime,
                    language
                  )
                : formatEthiopianTime(selectedSlot, language)}
            </p>
          </div>
        </div>

        {/* Notes */}
        <div className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-5 border border-[#EAE1D1] dark:border-[#2C2724]">
          <label className="text-[10px] uppercase tracking-wider text-amber-800 dark:text-[#D4AF37] font-bold block mb-2">
            {isAm ? 'ልዩ ማስታወሻ (አማራጭ)' : 'Special Requests / Notes (Optional)'}
          </label>
          <textarea
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              sessionStorage.setItem('booking_notes', e.target.value);
            }}
            rows={2}
            placeholder={
              isAm
                ? 'ለምሳሌ፡ ለፀጉር ወይም ለቆዳ የሚያስፈልግ ልዩ ጥንቃቄ...'
                : 'E.g. Sensitive scalp, bridal crown pinning, organic preferences...'
            }
            className="w-full text-xs p-3 rounded-xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724] text-stone-900 dark:text-[#FAF7F2] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] outline-none"
          />
        </div>

        {/* Tariff Summary */}
        <div className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-5 border border-[#EAE1D1] dark:border-[#2C2724] space-y-2 text-xs">
          {isAuthenticated && customerDisplayName && (
            <div className="flex items-center justify-between text-stone-600 dark:text-stone-400">
              <span>{isAm ? 'ደንበኛ' : 'Guest'}</span>
              <span className="font-semibold text-stone-900 dark:text-[#FAF7F2]">
                {customerDisplayName}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between text-stone-600 dark:text-stone-400">
            <span>{isAm ? 'ጠቅላላ ዋጋ' : 'Total Service Tariff'}</span>
            <span className="font-bold text-stone-900 dark:text-[#FAF7F2]">
              {totalTariff.toLocaleString()} ETB
            </span>
          </div>
          <div className="flex items-center justify-between text-stone-600 dark:text-stone-400">
            <span>{isAm ? 'ቅድሚያ ክፍያ (Deposit)' : 'Deposit Due Now'}</span>
            <span className="font-bold text-amber-800 dark:text-[#D4AF37]">
              {depositRequired.toLocaleString()} ETB
            </span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-[#EAE1D1] dark:border-[#2C2724] text-stone-600 dark:text-stone-400">
            <span>{isAm ? 'ሳሎን ሲደርሱ የሚከፈል' : 'Balance Due at Salon'}</span>
            <span className="font-semibold text-stone-900 dark:text-[#FAF7F2]">
              {balanceDue.toLocaleString()} ETB
            </span>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-950/30 border border-red-800/50 text-red-400 text-xs font-medium">
            {error}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-3 rounded-xl border border-[#EAE1D1] dark:border-[#2C2724] text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300 hover:border-[#D4AF37] transition cursor-pointer"
          >
            {isAm ? 'ተመለስ' : 'Back to Edit'}
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoToPayment}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl text-stone-950 font-bold text-sm gold-gradient-btn flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <CreditCard className="w-4 h-4" />
            <span>
              {submitting
                ? isAm
                  ? 'በማስኬድ ላይ...'
                  : 'Processing...'
                : isAuthenticated
                ? isAm
                  ? 'ወደ ክፍያ ቀጥል'
                  : 'Go to Payment'
                : isAm
                ? 'ለመክፈል ይግቡ'
                : 'Sign In & Go to Payment'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

