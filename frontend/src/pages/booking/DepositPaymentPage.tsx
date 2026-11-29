import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Copy,
  Check,
  Upload,
  ShieldCheck,
  AlertCircle,
  ArrowLeft,
  Building2,
  Smartphone,
  Landmark,
  Image as ImageIcon,
} from 'lucide-react';
import { bookingApi, BookingDTO, SalonPaymentAccountDTO } from '../../api/bookingApi';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { LanguageToggle } from '../../components/common/LanguageToggle';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { Footer } from '../../components/home/Footer';
import { getInitials } from '../../utils/getInitials';

const PROVIDER_META: Record<
  string,
  { label: string; labelAm: string; icon: React.ReactNode; badge: string }
> = {
  CBE: {
    label: 'CBE (Commercial Bank of Ethiopia)',
    labelAm: 'የኢትዮጵያ ንግድ ባንክ (CBE)',
    icon: <Landmark className="w-5 h-5" />,
    badge: 'CBE',
  },
  TELEBIRR: {
    label: 'Telebirr Mobile Money',
    labelAm: 'ቴሌብር (Telebirr)',
    icon: <Smartphone className="w-5 h-5" />,
    badge: 'Telebirr',
  },
  AWASH: {
    label: 'Awash Bank / AwashBirr',
    labelAm: 'አዋሽ ባንክ / AwashBirr',
    icon: <Building2 className="w-5 h-5" />,
    badge: 'Awash',
  },
};

export const DepositPaymentPage: React.FC = () => {
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [booking, setBooking] = useState<BookingDTO | null>(null);
  const [accounts, setAccounts] = useState<SalonPaymentAccountDTO[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<'CBE' | 'TELEBIRR' | 'AWASH'>('CBE');
  const [transactionReference, setTransactionReference] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedProvider, setCopiedProvider] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    if (!bookingId) return;
    let active = true;
    async function loadData() {
      try {
        setLoading(true);
        const [bk, accs] = await Promise.all([
          bookingApi.getBookingByIdOrRef(bookingId!),
          bookingApi.getPaymentAccounts(false),
        ]);
        if (!active) return;
        setBooking(bk);
        setAccounts(accs);
        if (accs.length > 0) {
          setSelectedProvider(accs[0].provider);
        }
        if (bk.transactionReference) setTransactionReference(bk.transactionReference);
        if (bk.receiptImageUrl) setReceiptUrl(bk.receiptImageUrl);
      } catch (err: any) {
        if (active) setError(err.message || 'Failed to load booking payment details.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [bookingId]);

  const activeAccount = accounts.find((a) => a.provider === selectedProvider) || accounts[0];

  const handleCopyAccount = async (provider: string, accountNumber: string) => {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedProvider(provider);
      setTimeout(() => setCopiedProvider(null), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleFileSelected = async (file?: File | null) => {
    if (!file) return;
    setError(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError(isAm ? 'JPEG, PNG ወይም WEBP ምስል ብቻ ይፈቀዳል።' : 'Please upload a JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(isAm ? 'ምስሉ ከ5MB መብለጥ የለበትም።' : 'Receipt image must be under 5MB.');
      return;
    }

    try {
      setUploading(true);
      const uploaded = await bookingApi.uploadReceiptImage(file);
      setReceiptUrl(uploaded.url);
    } catch (err: any) {
      setError(err.message || 'Failed to upload receipt image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    setError(null);

    if (!transactionReference.trim()) {
      setError(isAm ? 'እባክዎ የግብይት ማጣቀሻ ቁጥር (FT/Ref) ያስገቡ።' : 'Please enter your transaction reference number.');
      return;
    }
    if (!receiptUrl) {
      setError(isAm ? 'እባክዎ የክፍያ ደረሰኝ ስክሪንሾት ይጫኑ።' : 'Please upload a screenshot of your transfer receipt.');
      return;
    }

    try {
      setSubmitting(true);
      const updated = await bookingApi.submitReceipt(booking.id, {
        paymentMethod: selectedProvider,
        transactionReference: transactionReference.trim(),
        receiptImageUrl: receiptUrl,
      });
      navigate(`/book/confirmation/${updated.bookingNumber || updated.id}`);
    } catch (err: any) {
      setError(err.message || 'Failed to submit receipt.');
    } finally {
      setSubmitting(false);
    }
  };

  const customerInitials = getInitials(user?.firstName, user?.lastName, user?.email || user?.phone);

  return (
    <div className="min-h-screen bg-[#F4EFE6] dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] flex flex-col font-sans transition-colors duration-300">
      {/* Header */}
      <header className="bg-[#F4EFE6]/95 dark:bg-[#181412] border-b border-[#EAE1D1] dark:border-[#2C2724] px-4 lg:px-12 py-3.5 flex items-center justify-between sticky top-0 z-40 backdrop-blur-md">
        <Link to="/" className="text-xl font-serif tracking-widest text-amber-800 dark:text-[#D4AF37] font-bold">
          EYOB{' '}
          <span className="text-[10px] uppercase tracking-normal font-sans text-stone-500 dark:text-stone-400 block -mt-1">
            {isAm ? 'የውበት ሳሎን' : 'Sanctuary & Spa'}
          </span>
        </Link>
        <div className="flex items-center gap-3 text-xs">
          <LanguageToggle />
          <ThemeToggle />
          {isAuthenticated && (
            <Link
              to="/account/profile"
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#FFFDFB] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#D4AF37]/25"
            >
              <span className="material-symbols-outlined text-[18px] text-amber-800 dark:text-[#D4AF37]">account_circle</span>
              <span className="tracking-widest font-bold text-amber-800 dark:text-[#D4AF37]">{customerInitials}</span>
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/my-bookings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-[#D4AF37] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isAm ? 'ወደ ቀጠሮዎቼ' : 'My Bookings'}</span>
          </Link>
          {booking && (
            <span className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-[#FFFDFB] dark:bg-[#181412] border border-[#EAE1D1] dark:border-[#D4AF37]/40 text-amber-800 dark:text-[#D4AF37]">
              #{booking.bookingNumber}
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-24 text-center flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
            <span className="text-xs uppercase tracking-wider text-stone-500 dark:text-stone-400">
              {isAm ? 'በመጫን ላይ...' : 'Loading payment details...'}
            </span>
          </div>
        ) : !booking ? (
          <div className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-10 border border-[#EAE1D1] dark:border-[#2C2724] text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
            <p className="text-sm text-stone-700 dark:text-stone-300">{error || 'Booking not found.'}</p>
            <Link to="/book" className="inline-block px-6 py-2.5 rounded-full text-stone-950 font-bold text-xs gold-gradient-btn">
              {isAm ? 'ወደ ቀጠሮ ተመለስ' : 'Back to Booking'}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Payment Accounts & Receipt Submission */}
            <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-6">
              <div className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-6 border border-[#EAE1D1] dark:border-[#2C2724] shadow-sm space-y-5">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.25em] text-amber-800 dark:text-[#D4AF37] font-bold block mb-1">
                    {isAm ? 'የቅድሚያ ክፍያ ማረጋገጫ' : 'Manual Deposit Transfer'}
                  </span>
                  <h1 className="font-serif text-2xl font-bold text-stone-900 dark:text-[#FAF7F2]">
                    {isAm ? 'ቅድሚያ ክፍያ ይላኩ እና ደረሰኝ ይጫኑ' : 'Transfer Deposit & Upload Receipt'}
                  </h1>
                  <p className="text-xs text-stone-600 dark:text-stone-400 mt-1">
                    {isAm
                      ? 'ከታች ካሉት አንዱን አካውንት ይምረጡ፣ ትክክለኛውን መጠን ያስተላልፉና ደረሰኙን ይጫኑ።'
                      : 'Select a payment provider below, transfer the exact deposit amount, and submit your screenshot.'}
                  </p>
                </div>

                {booking.paymentStatus === 'REJECTED' && booking.receiptRejectionReason && (
                  <div className="p-3.5 rounded-xl bg-red-950/20 border border-red-800/50 text-xs text-red-400 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-bold">
                        {isAm ? 'የቀድሞው ደረሰኝ ተቀባይነት አላገኘም' : 'Previous Receipt Rejected'}
                      </strong>
                      <span>{booking.receiptRejectionReason}</span>
                    </div>
                  </div>
                )}

                {/* Payment Method Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {accounts.map((acc) => {
                    const meta = PROVIDER_META[acc.provider] || PROVIDER_META.CBE;
                    const isSelected = selectedProvider === acc.provider;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setSelectedProvider(acc.provider)}
                        className={`p-3.5 rounded-xl border text-left transition flex flex-col gap-2 cursor-pointer ${
                          isSelected
                            ? 'border-[#D4AF37] bg-[#F4EFE6] dark:bg-[#241E1A] ring-2 ring-[#D4AF37]/40'
                            : 'border-[#EAE1D1] dark:border-[#2C2724] bg-[#F4EFE6]/50 dark:bg-[#0E0B09] hover:border-[#D4AF37]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between text-amber-800 dark:text-[#D4AF37]">
                          {meta.icon}
                          <span className="text-[10px] font-bold uppercase tracking-wider">{meta.badge}</span>
                        </div>
                        <span className="text-xs font-bold text-stone-900 dark:text-[#FAF7F2] line-clamp-1">
                          {isAm ? meta.labelAm : meta.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Account Details + One-Click Copy */}
                {activeAccount && (
                  <div className="p-4 rounded-xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#D4AF37]/30 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400 block">
                          {isAm ? 'የባንክ አካውንት ስም' : 'Account Name'}
                        </span>
                        <p className="text-sm font-bold text-stone-900 dark:text-[#FAF7F2]">
                          {activeAccount.accountName}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded text-[10px] font-bold uppercase bg-[#D4AF37]/20 text-amber-800 dark:text-[#D4AF37]">
                        {activeAccount.provider}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EAE1D1] dark:border-[#2C2724]">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400 block">
                          {isAm ? 'የአካውንት / የስልክ ቁጥር' : 'Account / Phone Number'}
                        </span>
                        <p className="font-mono text-lg font-bold text-amber-800 dark:text-[#D4AF37] tracking-wider">
                          {activeAccount.accountNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyAccount(activeAccount.provider, activeAccount.accountNumber)}
                        className="px-3.5 py-2 rounded-lg bg-[#FFFDFB] dark:bg-[#181412] border border-[#EAE1D1] dark:border-[#2C2724] hover:border-[#D4AF37] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        {copiedProvider === activeAccount.provider ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {isAm ? 'ተቀድቷል' : 'Copied'}
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-amber-800 dark:text-[#D4AF37]" />
                            <span>{isAm ? 'ቁጥሩን ቅዳ' : 'Copy Number'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {(activeAccount.instructions || activeAccount.instructionsAm) && (
                      <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed pt-1">
                        {isAm && activeAccount.instructionsAm
                          ? activeAccount.instructionsAm
                          : activeAccount.instructions}
                      </p>
                    )}
                  </div>
                )}

                {/* Transaction Reference Input */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300 mb-1.5">
                    {isAm ? 'የግብይት ማጣቀሻ ቁጥር (FT / Reference)' : 'Transaction Reference / FT Number'}
                  </label>
                  <input
                    type="text"
                    required
                    value={transactionReference}
                    onChange={(e) => setTransactionReference(e.target.value)}
                    placeholder={isAm ? 'ለምሳሌ፡ FT24335ABC123' : 'e.g. FT24335ABC123 or Telebirr ID'}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724] text-sm font-mono text-stone-900 dark:text-[#FAF7F2] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {/* Drag & Drop Receipt Upload */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300 mb-1.5">
                    {isAm ? 'የደረሰኝ ስክሪንሾት ይጫኑ' : 'Transfer Receipt Screenshot'}
                  </label>

                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      handleFileSelected(e.dataTransfer.files?.[0]);
                    }}
                    className={`flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed transition cursor-pointer text-center ${
                      dragActive
                        ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                        : 'border-[#EAE1D1] dark:border-[#2C2724] bg-[#F4EFE6]/60 dark:bg-[#0E0B09] hover:border-[#D4AF37]'
                    }`}
                  >
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleFileSelected(e.target.files?.[0])}
                    />
                    {uploading ? (
                      <div className="flex flex-col items-center gap-2 py-4">
                        <div className="w-7 h-7 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs text-stone-500 dark:text-stone-400">
                          {isAm ? 'ምስሉ በመጫን ላይ ነው...' : 'Uploading screenshot...'}
                        </span>
                      </div>
                    ) : receiptUrl ? (
                      <div className="space-y-3 w-full">
                        <img
                          src={receiptUrl}
                          alt="Transfer receipt preview"
                          className="max-h-56 mx-auto rounded-xl border border-[#EAE1D1] dark:border-[#2C2724] object-contain"
                        />
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-[#D4AF37]">
                          <ImageIcon className="w-4 h-4" />
                          <span>{isAm ? 'ሌላ ምስል ለመቀየር ይጫኑ' : 'Click or drop to replace screenshot'}</span>
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-2 py-2">
                        <Upload className="w-8 h-8 text-amber-800 dark:text-[#D4AF37] mx-auto" />
                        <p className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                          {isAm
                            ? 'የደረሰኝ ስክሪንሾት እዚህ ይጎትቱ ወይም ይምረጡ'
                            : 'Drag & drop your receipt screenshot here, or click to browse'}
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          JPEG, PNG, WEBP (Max 5MB)
                        </p>
                      </div>
                    )}
                  </label>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-red-950/30 border border-red-800/50 text-red-400 text-xs">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={uploading || submitting}
                  className="w-full py-3.5 rounded-xl text-stone-950 font-bold text-sm gold-gradient-btn flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {submitting
                      ? isAm
                        ? 'በመላክ ላይ...'
                        : 'Submitting Receipt...'
                      : isAm
                      ? 'የክፍያ ደረሰኝ ላክ'
                      : 'Submit Deposit Receipt'}
                  </span>
                </button>
              </div>
            </form>

            {/* Right Column: Deposit Breakdown Summary */}
            <aside className="lg:col-span-5">
              <div className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-6 border border-[#EAE1D1] dark:border-[#2C2724] shadow-sm space-y-4 sticky top-24">
                <span className="text-[10px] uppercase tracking-wider text-amber-800 dark:text-[#D4AF37] font-bold block">
                  {isAm ? 'የክፍያ ማጠቃለያ' : 'Deposit Summary'}
                </span>

                <div className="p-4 rounded-xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#D4AF37]/30 text-center">
                  <span className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-stone-400 block">
                    {isAm ? 'አሁን የሚከፈል ቅድሚያ ክፍያ' : 'Exact Deposit Required'}
                  </span>
                  <p className="text-3xl font-serif font-bold text-amber-800 dark:text-[#D4AF37] mt-1">
                    {Number(booking.depositRequired || 0).toLocaleString()} ETB
                  </p>
                </div>

                <div className="space-y-2.5 text-xs pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-500 dark:text-stone-400">{isAm ? 'ቅርንጫፍ' : 'Branch'}</span>
                    <span className="font-semibold text-stone-900 dark:text-[#FAF7F2]">{booking.branch?.name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-stone-500 dark:text-stone-400">{isAm ? 'ጠቅላላ ዋጋ' : 'Total Service Tariff'}</span>
                    <span className="font-semibold text-stone-900 dark:text-[#FAF7F2]">
                      {Number(booking.totalAmount || 0).toLocaleString()} ETB
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#EAE1D1] dark:border-[#2C2724]">
                    <span className="text-stone-500 dark:text-stone-400">{isAm ? 'ሳሎን ሲደርሱ የሚከፈል' : 'Balance Due at Salon'}</span>
                    <span className="font-bold text-stone-900 dark:text-[#FAF7F2]">
                      {Math.max(0, Number(booking.totalAmount || 0) - Number(booking.depositRequired || 0)).toLocaleString()} ETB
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EAE1D1] dark:border-[#2C2724] space-y-2">
                  <span className="text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400 font-bold block">
                    {isAm ? 'አገልግሎቶች' : 'Booked Services'}
                  </span>
                  {(booking.items || []).map((item) => (
                    <div key={item.id} className="flex items-center justify-between text-xs">
                      <span className="text-stone-800 dark:text-stone-200 truncate mr-2">
                        {isAm && item.service?.amharicName ? item.service.amharicName : item.serviceTitleSnapshot}
                      </span>
                      <span className="font-mono text-stone-600 dark:text-stone-400 shrink-0">
                        {Number(item.priceSnapshot).toLocaleString()} ETB
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default DepositPaymentPage;

