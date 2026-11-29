import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { bookingApi, BookingDTO } from '../../api/bookingApi';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { LanguageToggle } from '../../components/common/LanguageToggle';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { Footer } from '../../components/home/Footer';
import { BookingQrPass } from '../../components/booking/BookingQrPass';
import { formatEthiopianTime } from '../../utils/ethiopianTime';
import { getInitials } from '../../utils/getInitials';

export const BookingConfirmationPage: React.FC = () => {
  const { reference } = useParams<{ reference: string }>();
  const { user, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [booking, setBooking] = useState<BookingDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadBooking() {
      if (!reference) return;
      try {
        setLoading(true);
        const data = await bookingApi.getBookingByIdOrRef(reference);
        setBooking(data);
      } catch (err) {
        console.warn('Booking record load error:', err);
      } finally {
        setLoading(false);
      }
    }
    loadBooking();
  }, [reference]);

  const bookingRef = booking?.bookingNumber || reference || 'CONFIRMED';

  const handleCopy = () => {
    navigator.clipboard.writeText(bookingRef);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const items = booking?.items && booking.items.length > 0 ? booking.items : [];
  const firstItem = items[0];

  const branchName = booking?.branch?.name || (isAm ? 'እዮብ የውበት ሳሎን' : 'Eyob Beauty Salon');
  const branchAddress = booking?.branch?.addressLine || (isAm ? 'አዲስ አበባ' : 'Addis Ababa');

  const dateFormatted = firstItem?.startTime
    ? new Date(firstItem.startTime).toLocaleDateString(isAm ? 'am-ET' : 'en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : isAm ? 'የተረጋገጠ ቀን' : 'Confirmed Schedule';

  const timeFormatted = firstItem?.startTime
    ? formatEthiopianTime(firstItem.startTime, language)
    : isAm ? 'የተረጋገጠ ሰዓት' : 'Confirmed Window';

  const totalAmount = Number(booking?.totalAmount || firstItem?.priceSnapshot || 0);
  const depositPaid = Number(booking?.depositPaid || booking?.depositAmount || 0);
  const balanceDue = Math.max(0, totalAmount - depositPaid);

  const customerInitials = getInitials(user?.firstName, user?.lastName, user?.email || user?.phone);

  return (
    <div className="min-h-screen bg-[#F4EFE6] dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] flex flex-col font-sans selection:bg-[#D4AF37] selection:text-[#0E0B09] transition-colors duration-300">
      {/* 1. Header */}
      <header className="bg-[#F4EFE6]/95 dark:bg-[#181412] text-stone-900 dark:text-[#FAF7F2] border-b border-[#EAE1D1] dark:border-[#2C2724] px-4 lg:px-12 py-3.5 flex items-center justify-between sticky top-0 z-40 backdrop-blur-md">
        <Link to="/" className="text-xl font-serif tracking-widest text-amber-800 dark:text-[#D4AF37] font-bold">
          EYOB <span className="text-[10px] uppercase tracking-normal font-sans text-stone-500 dark:text-stone-400 block -mt-1">{isAm ? 'የውበት ሳሎን' : 'Sanctuary & Spa'}</span>
        </Link>
        <div className="flex items-center gap-3 sm:gap-4 text-xs">
          <LanguageToggle />
          <ThemeToggle />

          <Link to="/my-bookings" className="text-amber-800 dark:text-[#D4AF37] hover:underline flex items-center gap-1 font-semibold">
            <span className="material-symbols-outlined text-sm">bookmark_heart</span>
            <span>{isAm ? 'ቀጠሮዎቼ' : 'My Bookings'}</span>
          </Link>

          {isAuthenticated && (
            <Link
              to="/account/profile"
              className="flex items-center gap-2 text-stone-900 dark:text-stone-200 hover:text-amber-800 dark:hover:text-[#D4AF37] px-2.5 py-1.5 rounded-lg bg-[#FFFDFB] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#D4AF37]/25 transition"
            >
              <span className="material-symbols-outlined text-[18px] text-amber-800 dark:text-[#D4AF37]">account_circle</span>
              <span className="tracking-widest font-bold text-amber-800 dark:text-[#D4AF37]">
                {customerInitials}
              </span>
            </Link>
          )}
        </div>
      </header>

      {/* 2. Main Confirmation Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8">
        {loading ? (
          <div className="py-24 text-center text-stone-400 flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
            <span className="text-xs uppercase tracking-wider">{isAm ? 'በመጫን ላይ...' : 'Loading confirmation...'}</span>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Banner */}
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-full bg-[#181412] text-[#D4AF37] border-2 border-[#D4AF37] flex items-center justify-center mx-auto shadow-xl">
                <span className="material-symbols-outlined text-3xl">verified</span>
              </div>
              <h1 className="text-2xl lg:text-3xl font-serif font-bold text-[#FAF7F2]">
                {isAm ? 'ቀጠሮዎ ተረጋግጧል!' : 'Appointment Confirmed'}
              </h1>
              <p className="text-xs text-stone-400 max-w-md mx-auto">
                {isAm ? 'ቀጠሮዎ በተሳካ ሁኔታ ተመዝግቧል' : 'Your ritual reservation is securely booked'}
              </p>
            </div>

            {/* Reference Callout Card */}
            <div className="bg-[#181412] rounded-xl p-5 border border-[#2C2724] shadow-xl flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-stone-400 font-bold block mb-0.5">
                  {isAm ? 'የቀጠሮ ቁጥር' : 'Booking Reference'}
                </span>
                <span className="text-2xl font-mono font-bold text-[#D4AF37] tracking-wider">{bookingRef}</span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3.5 py-2 rounded bg-[#0E0B09] hover:bg-[#2C2724] text-xs text-[#FAF7F2] flex items-center gap-1.5 border border-[#D4AF37]/40 transition cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm text-[#D4AF37]">content_copy</span>
                <span>{copied ? (isAm ? 'ተቀድቷል!' : 'Copied!') : (isAm ? 'ቁጥሩን ቅዳ' : 'Copy')}</span>
              </button>
            </div>

            {/* Protocol Receipt Dossier */}
            <div className="bg-[#181412] rounded-xl border border-[#2C2724] p-5 lg:p-6 space-y-5 shadow-sm">
              <div className="flex items-center justify-between pb-3 border-b border-[#2C2724]">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#FAF7F2]">
                    {isAm ? 'የቀጠሮ ዝርዝር' : 'Ritual Sequence'}
                  </h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-800/80 text-xs font-bold flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">check_circle</span>
                  <span>{booking?.status || 'CONFIRMED'}</span>
                </span>
              </div>

              {/* Branch & Schedule Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3 rounded-lg bg-[#0E0B09] border border-[#2C2724]/70 space-y-1">
                  <span className="text-stone-400 text-[10px] uppercase font-bold block">{isAm ? 'ቀን እና ሰዓት' : 'Date & Time'}</span>
                  <p className="font-bold text-[#FAF7F2]">{dateFormatted}</p>
                  <p className="text-[#D4AF37] font-medium">{timeFormatted}</p>
                </div>
                <div className="p-3 rounded-lg bg-[#0E0B09] border border-[#2C2724]/70 space-y-1">
                  <span className="text-stone-400 text-[10px] uppercase font-bold block">{isAm ? 'ቅርንጫፍ' : 'Branch Location'}</span>
                  <p className="font-bold text-[#FAF7F2]">{branchName}</p>
                  <p className="text-stone-400">{branchAddress}</p>
                </div>
              </div>

              {/* Chronological Services Sequence */}
              <div className="space-y-2">
                <span className="text-[10px] uppercase tracking-wider text-stone-400 font-bold block">
                  {isAm ? 'የአገልግሎት ቅደም ተከተል' : 'Service Sequence'}
                </span>
                {items.map((it, idx) => {
                  const serviceName =
                    it.snapshotServiceName ||
                    (isAm && it.service?.amharicName ? it.service.amharicName : it.service?.name) ||
                    it.serviceTitleSnapshot ||
                    (isAm ? 'አገልግሎት' : 'Service');

                  const specialistName =
                    it.snapshotEmployeeName ||
                    (it.employee ? `${it.employee.firstName} ${it.employee.lastName || ''}`.trim() : null) ||
                    (isAm ? 'ባለሙያ' : 'Specialist');

                  const price = it.snapshotPrice ?? it.priceSnapshot ?? 0;
                  const duration = it.snapshotDurationMinutes ?? it.durationSnapshot ?? 60;

                  return (
                    <div
                      key={it.id || idx}
                      className="flex items-center justify-between p-3 rounded-lg bg-[#0E0B09] border border-[#2C2724]/70 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-5 h-5 rounded-full bg-[#181412] text-[#D4AF37] border border-[#D4AF37]/30 flex items-center justify-center font-bold text-[10px]">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="font-serif font-bold text-[#FAF7F2] text-sm">{serviceName}</div>
                          <div className="text-[11px] text-stone-400">
                            {specialistName} • {duration} {isAm ? 'ደቂቃ' : 'Mins'}
                          </div>
                        </div>
                      </div>

                      <span className="font-mono font-bold text-[#D4AF37]">
                        {Number(price).toLocaleString()} ETB
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Ledger Summary */}
              <div className="pt-4 border-t border-[#2C2724] space-y-2 text-xs">
                <div className="flex items-center justify-between text-stone-400">
                  <span>{isAm ? 'ጠቅላላ ሂሳብ' : 'Total Amount'}</span>
                  <span className="font-mono text-[#FAF7F2]">{totalAmount.toLocaleString()} ETB</span>
                </div>
                <div className="flex items-center justify-between text-stone-400">
                  <span>{isAm ? 'የተከፈለ ተቀማጭ' : 'Deposit Paid'}</span>
                  <span className="font-mono text-emerald-400">- {depositPaid.toLocaleString()} ETB</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#2C2724] font-bold text-sm">
                  <span className="text-[#FAF7F2]">{isAm ? 'ቀሪ ሂሳብ' : 'Balance Due'}</span>
                  <span className="font-mono text-[#D4AF37] text-base">{balanceDue.toLocaleString()} ETB</span>
                </div>
              </div>

              {/* Deposit Payment Verification Banner */}
              {booking && Number(booking.depositRequired || 0) > 0 && (
                <div className="mt-4 pt-4 border-t border-[#2C2724] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold text-[11px] uppercase tracking-wider ${
                        booking.paymentStatus === 'VERIFIED' || booking.paymentStatus === 'PAID'
                          ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-700/50'
                          : booking.paymentStatus === 'RECEIPT_SUBMITTED'
                          ? 'bg-amber-950/60 text-[#D4AF37] border border-[#D4AF37]/40'
                          : booking.paymentStatus === 'REJECTED'
                          ? 'bg-red-950/60 text-red-300 border border-red-700/50'
                          : 'bg-stone-900 text-stone-300 border border-stone-700'
                      }`}
                    >
                      {booking.paymentStatus === 'VERIFIED' || booking.paymentStatus === 'PAID'
                        ? isAm
                          ? 'ቅድሚያ ክፍያ ተረጋግጧል'
                          : 'Deposit Verified'
                        : booking.paymentStatus === 'RECEIPT_SUBMITTED'
                        ? isAm
                          ? 'የቅድሚያ ክፍያ ደረሰኝ በመታየት ላይ ነው'
                          : 'Deposit Receipt Under Review'
                        : booking.paymentStatus === 'REJECTED'
                        ? isAm
                          ? 'ደረሰኝ ተመልሷል — እንደገና ይጫኑ'
                          : 'Receipt Rejected — Re-upload Needed'
                        : isAm
                        ? 'ቅድሚያ ክፍያ አልተከፈለም'
                        : 'Deposit Pending'}
                    </span>
                  </div>
                  {(booking.paymentStatus === 'PENDING' || booking.paymentStatus === 'REJECTED' || !booking.paymentStatus) && (
                    <Link
                      to={`/book/payment/${booking.id}`}
                      className="px-3.5 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#C59A3F] text-[#0E0B09] font-bold text-xs uppercase tracking-wider transition text-center"
                    >
                      {isAm ? 'ደረሰኝ ይጫኑ' : 'Upload Deposit Receipt'}
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* Digital QR Salon Pass */}
            {booking && booking.status !== 'CANCELLED' && booking.status !== 'EXPIRED' && (
              <BookingQrPass
                bookingId={booking.id}
                bookingNumber={booking.bookingNumber}
                branchName={booking.branch?.name}
                startTime={booking.items?.[0]?.startTime}
                specialistName={
                  booking.items?.[0]?.employee
                    ? `${booking.items[0].employee.firstName} ${booking.items[0].employee.lastName}`
                    : booking.items?.[0]?.snapshotEmployeeName || undefined
                }
                serviceName={
                  booking.items?.[0]?.service?.name || booking.items?.[0]?.serviceTitleSnapshot
                }
              />
            )}

            {/* Next Actions (Strictly 1-2 words per button) */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/my-bookings"
                className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#C59A3F] text-[#0E0B09] text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-sm">bookmark_heart</span>
                <span>{isAm ? 'ቀጠሮዎቼ' : 'My Bookings'}</span>
              </Link>

              <button
                type="button"
                onClick={handlePrint}
                className="px-5 py-2.5 rounded-xl bg-[#181412] hover:bg-[#2C2724] text-[#FAF7F2] border border-[#2C2724] text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">print</span>
                <span>{isAm ? 'አትም' : 'Print'}</span>
              </button>

              <Link
                to="/book"
                className="px-5 py-2.5 rounded-xl bg-[#0E0B09] hover:bg-[#181412] text-[#FAF7F2] border border-[#2C2724] text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-sm">add</span>
                <span>{isAm ? 'አዲስ ያዝ' : 'Book Again'}</span>
              </Link>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default BookingConfirmationPage;
