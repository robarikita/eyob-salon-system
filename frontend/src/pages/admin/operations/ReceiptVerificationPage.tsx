import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  ZoomIn,
  X,
  Receipt,
  Settings,
  Save,
  Clock,
  RefreshCw,
} from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { bookingApi, BookingDTO, SalonPaymentAccountDTO } from '../../../api/bookingApi';
import { useBranchFilter } from '../../../context/BranchFilterContext';
import { optimizeCloudinaryUrl } from '../../../utils/cloudinaryUrl';

type FilterTab = 'RECEIPT_SUBMITTED' | 'VERIFIED' | 'REJECTED' | 'ALL';

export const ReceiptVerificationPage: React.FC = () => {
  const { selectedBranchId } = useBranchFilter();
  const [activeTab, setActiveTab] = useState<FilterTab>('RECEIPT_SUBMITTED');
  const [receipts, setReceipts] = useState<BookingDTO[]>([]);
  const [accounts, setAccounts] = useState<SalonPaymentAccountDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAccountsManager, setShowAccountsManager] = useState(false);

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [rejectingBooking, setRejectingBooking] = useState<BookingDTO | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [savingAccount, setSavingAccount] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadReceipts = async () => {
    try {
      setLoading(true);
      const [recList, accList] = await Promise.all([
        bookingApi.listAdminReceipts({
          status: activeTab,
          branchId: selectedBranchId,
        }),
        bookingApi.getPaymentAccounts(true),
      ]);
      setReceipts(recList);
      setAccounts(accList);
    } catch (err: any) {
      setFeedback(err.message || 'Failed to load deposit receipts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReceipts();
  }, [activeTab, selectedBranchId]);

  const handleApprove = async (bookingId: string) => {
    try {
      setProcessingId(bookingId);
      setFeedback(null);
      await bookingApi.verifyReceipt(bookingId, { action: 'APPROVE' });
      setFeedback('Deposit approved and booking confirmed.');
      await loadReceipts();
    } catch (err: any) {
      setFeedback(err.message || 'Failed to approve receipt.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectSubmit = async () => {
    if (!rejectingBooking) return;
    try {
      setProcessingId(rejectingBooking.id);
      setFeedback(null);
      await bookingApi.verifyReceipt(rejectingBooking.id, {
        action: 'REJECT',
        reason: rejectReason.trim() || undefined,
      });
      setRejectingBooking(null);
      setRejectReason('');
      setFeedback('Receipt rejected. Customer can now re-upload a corrected screenshot.');
      await loadReceipts();
    } catch (err: any) {
      setFeedback(err.message || 'Failed to reject receipt.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleSaveAccount = async (acc: SalonPaymentAccountDTO) => {
    try {
      setSavingAccount(acc.provider);
      await bookingApi.upsertPaymentAccount({
        provider: acc.provider,
        accountName: acc.accountName,
        accountNumber: acc.accountNumber,
        instructions: acc.instructions,
        instructionsAm: acc.instructionsAm,
        isActive: acc.isActive,
      });
      setFeedback(`${acc.provider} payment account saved.`);
    } catch (err: any) {
      setFeedback(err.message || 'Failed to save payment account.');
    } finally {
      setSavingAccount(null);
    }
  };

  const pendingCount = receipts.filter((r) => r.paymentStatus === 'RECEIPT_SUBMITTED').length;

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37] block">
              Financial Verification / የቅድሚያ ክፍያ ማረጋገጫ
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#FAF7F2]">
              Deposit Receipt Queue
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowAccountsManager((p) => !p)}
              className="px-3.5 py-2 rounded-xl bg-[#181412] border border-[#2C2724] hover:border-[#D4AF37] text-xs font-semibold text-stone-200 flex items-center gap-1.5 transition cursor-pointer"
            >
              <Settings className="w-4 h-4 text-[#D4AF37]" />
              <span>Payment Accounts</span>
            </button>
            <button
              type="button"
              onClick={loadReceipts}
              className="px-3.5 py-2 rounded-xl bg-[#181412] border border-[#2C2724] hover:border-[#D4AF37] text-xs font-semibold text-stone-200 flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-[#D4AF37]" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div className="p-3.5 rounded-xl bg-[#181412] border border-[#D4AF37]/40 text-xs text-[#D4AF37] font-medium flex items-center justify-between">
            <span>{feedback}</span>
            <button type="button" onClick={() => setFeedback(null)} className="text-stone-400 hover:text-white">
              ✕
            </button>
          </div>
        )}

        {/* Payment Accounts Manager */}
        {showAccountsManager && (
          <section className="bg-[#181412] rounded-2xl p-6 border border-[#2C2724] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#2C2724]">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#FAF7F2]">
                  Salon Payment Accounts (CBE / Telebirr / Awash)
                </h2>
                <p className="text-xs text-stone-400">
                  Customers see these account details during deposit checkout.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {accounts.map((acc) => (
                <div
                  key={acc.provider}
                  className="p-4 rounded-xl bg-[#0E0B09] border border-[#2C2724] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                      {acc.provider}
                    </span>
                    <label className="flex items-center gap-1.5 text-[11px] text-stone-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={acc.isActive}
                        onChange={(e) =>
                          setAccounts((prev) =>
                            prev.map((a) =>
                              a.provider === acc.provider ? { ...a, isActive: e.target.checked } : a
                            )
                          )
                        }
                        className="accent-[#D4AF37]"
                      />
                      Active
                    </label>
                  </div>
                  <div>
                    <label className="text-[10px] text-stone-400 uppercase block mb-1">Account Name</label>
                    <input
                      type="text"
                      value={acc.accountName}
                      onChange={(e) =>
                        setAccounts((prev) =>
                          prev.map((a) =>
                            a.provider === acc.provider ? { ...a, accountName: e.target.value } : a
                          )
                        )
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[#181412] border border-[#2C2724] text-xs text-[#FAF7F2] focus:border-[#D4AF37] outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-stone-400 uppercase block mb-1">Account / Phone Number</label>
                    <input
                      type="text"
                      value={acc.accountNumber}
                      onChange={(e) =>
                        setAccounts((prev) =>
                          prev.map((a) =>
                            a.provider === acc.provider ? { ...a, accountNumber: e.target.value } : a
                          )
                        )
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[#181412] border border-[#2C2724] text-xs font-mono text-[#D4AF37] focus:border-[#D4AF37] outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={savingAccount === acc.provider}
                    onClick={() => handleSaveAccount(acc)}
                    className="w-full py-2 rounded-lg bg-[#D4AF37] hover:bg-[#C59A3F] text-[#0E0B09] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingAccount === acc.provider ? 'Saving...' : 'Save Account'}</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'RECEIPT_SUBMITTED', label: `Pending Review${pendingCount > 0 ? ` (${pendingCount})` : ''}` },
              { id: 'VERIFIED', label: 'Verified' },
              { id: 'REJECTED', label: 'Rejected' },
              { id: 'ALL', label: 'All Receipts' },
            ] as Array<{ id: FilterTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#D4AF37] text-[#0E0B09]'
                  : 'bg-[#181412] text-stone-300 border border-[#2C2724] hover:border-[#D4AF37]/50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Receipt Cards Grid */}
        {loading ? (
          <div className="py-20 text-center flex flex-col items-center gap-3 text-stone-400">
            <div className="w-8 h-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
            <span className="text-xs uppercase tracking-wider">Loading receipts...</span>
          </div>
        ) : receipts.length === 0 ? (
          <div className="bg-[#181412] rounded-2xl p-12 border border-[#2C2724] text-center space-y-3">
            <Receipt className="w-10 h-10 text-stone-500 mx-auto" />
            <h3 className="font-serif text-lg font-bold text-[#FAF7F2]">No Receipts in This Queue</h3>
            <p className="text-xs text-stone-400">
              Submitted CBE, Telebirr, and Awash Bank deposit screenshots will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {receipts.map((bk) => {
              const customerName = bk.customer
                ? `${bk.customer.firstName} ${bk.customer.lastName}`.trim()
                : 'Guest';
              const isSubmitted = bk.paymentStatus === 'RECEIPT_SUBMITTED';
              const isVerified = bk.paymentStatus === 'VERIFIED' || bk.paymentStatus === 'PAID';
              const isRejected = bk.paymentStatus === 'REJECTED';

              return (
                <article
                  key={bk.id}
                  className="bg-[#181412] rounded-2xl p-5 border border-[#2C2724] flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#D4AF37] bg-[#0E0B09] px-2.5 py-0.5 rounded border border-[#D4AF37]/30">
                          #{bk.bookingNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            isVerified
                              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-700/50'
                              : isSubmitted
                              ? 'bg-amber-950/60 text-[#D4AF37] border border-[#D4AF37]/40'
                              : isRejected
                              ? 'bg-red-950/60 text-red-300 border border-red-700/50'
                              : 'bg-stone-900 text-stone-300 border border-stone-700'
                          }`}
                        >
                          {bk.paymentStatus || 'PENDING'}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-[#FAF7F2]">{customerName}</h3>
                      <p className="text-xs text-stone-400 font-mono">{bk.customer?.phone || '—'}</p>
                      <p className="text-xs text-stone-400">{bk.branch?.name}</p>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] uppercase tracking-wider text-stone-400 block">
                        Deposit Amount
                      </span>
                      <span className="text-xl font-serif font-bold text-[#D4AF37]">
                        {Number(bk.depositRequired || 0).toLocaleString()} ETB
                      </span>
                      {bk.paymentMethod && (
                        <span className="block text-[11px] font-bold text-stone-300 mt-0.5">
                          via {bk.paymentMethod}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Reference + Screenshot Thumbnail */}
                  <div className="p-3.5 rounded-xl bg-[#0E0B09] border border-[#2C2724] flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1 text-xs">
                      <div>
                        <span className="text-[10px] uppercase text-stone-500 block">Transaction Ref</span>
                        <span className="font-mono font-bold text-[#FAF7F2] break-all">
                          {bk.transactionReference || '—'}
                        </span>
                      </div>
                      {bk.receiptSubmittedAt && (
                        <span className="text-[10px] text-stone-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(bk.receiptSubmittedAt).toLocaleString()}
                        </span>
                      )}
                      {bk.receiptRejectionReason && (
                        <p className="text-[11px] text-red-400 mt-1">Reason: {bk.receiptRejectionReason}</p>
                      )}
                    </div>

                    {bk.receiptImageUrl ? (
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(bk.receiptImageUrl!)}
                        className="relative w-20 h-20 rounded-lg overflow-hidden border border-[#D4AF37]/40 shrink-0 group cursor-pointer"
                        title="View full receipt"
                      >
                        <img
                          src={optimizeCloudinaryUrl(bk.receiptImageUrl, 300)}
                          alt="Deposit receipt"
                          className="w-full h-full object-cover group-hover:scale-105 transition"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                          <ZoomIn className="w-5 h-5 text-white" />
                        </div>
                      </button>
                    ) : (
                      <span className="text-[11px] text-stone-500 italic shrink-0">No screenshot</span>
                    )}
                  </div>

                  {/* Actions */}
                  {!isVerified && (
                    <div className="flex items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={processingId === bk.id}
                        onClick={() => handleApprove(bk.id)}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Approve Deposit</span>
                      </button>
                      <button
                        type="button"
                        disabled={processingId === bk.id}
                        onClick={() => {
                          setRejectingBooking(bk);
                          setRejectReason('');
                        }}
                        className="flex-1 py-2.5 rounded-xl bg-red-950/50 hover:bg-red-900/60 text-red-300 border border-red-800/60 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div className="relative max-w-3xl w-full max-h-[90vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="self-end mb-3 p-2 rounded-full bg-[#181412] text-white border border-white/20 hover:border-[#D4AF37] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxUrl}
              alt="Full receipt screenshot"
              className="max-h-[80vh] w-auto rounded-2xl border border-[#D4AF37]/40 shadow-2xl object-contain"
            />
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectingBooking && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#181412] border border-[#2C2724] rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-serif text-lg font-bold text-[#FAF7F2]">
              Reject Deposit Receipt (#{rejectingBooking.bookingNumber})
            </h3>
            <p className="text-xs text-stone-400">
              Provide a clear reason so the customer can re-upload a valid screenshot.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="E.g. Blurry screenshot, wrong transfer amount, or invalid FT reference..."
              className="w-full p-3 rounded-xl bg-[#0E0B09] border border-[#2C2724] text-xs text-[#FAF7F2] focus:border-[#D4AF37] outline-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingBooking(null)}
                className="px-4 py-2 rounded-xl border border-[#2C2724] text-xs font-semibold text-stone-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingId === rejectingBooking.id}
                onClick={handleRejectSubmit}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default ReceiptVerificationPage;

