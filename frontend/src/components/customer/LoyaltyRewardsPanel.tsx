import React, { useState, useEffect } from 'react';
import { Crown, Gift, BellRing, Send, X } from 'lucide-react';
import { loyaltyApi, LoyaltySummaryDTO } from '../../api/loyaltyApi';
import { useLanguage } from '../../context/LanguageContext';

export const LoyaltyRewardsPanel: React.FC = () => {
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [summary, setSummary] = useState<LoyaltySummaryDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [showGiftModal, setShowGiftModal] = useState(false);

  const [giftAmount, setGiftAmount] = useState(1000);
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [personalMessage, setPersonalMessage] = useState('');
  const [purchasing, setPurchasing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadSummary = () => {
    setLoading(true);
    loyaltyApi
      .getSummary()
      .then((res) => setSummary(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSummary();
  }, []);

  const handlePurchaseVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setPurchasing(true);
      const v = await loyaltyApi.purchaseVoucher({
        amount: Number(giftAmount),
        recipientName: recipientName.trim() || undefined,
        recipientEmail: recipientEmail.trim() || undefined,
        personalMessage: personalMessage.trim() || undefined,
      });
      setShowGiftModal(false);
      setRecipientName('');
      setRecipientEmail('');
      setPersonalMessage('');
      setFeedback(
        isAm
          ? `የስጦታ ካርድ ተፈጥሯል፡ ${v.code}`
          : `Digital Gift Voucher created: ${v.code} (${Number(v.initialAmount).toLocaleString()} ETB)`
      );
      loadSummary();
    } catch (err: any) {
      setFeedback(err.message || 'Failed to create gift voucher');
    } finally {
      setPurchasing(false);
    }
  };

  if (loading || !summary) return null;

  const tierPct =
    summary.tier === 'Royal Diamond'
      ? 100
      : summary.tier === 'Gold'
      ? Math.min(100, Math.round((summary.loyaltyPoints / 200) * 100))
      : Math.min(100, Math.round((summary.loyaltyPoints / 50) * 100));

  return (
    <section className="mt-10 space-y-6">
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-700/50 text-xs text-emerald-300 font-medium">
          {feedback}
        </div>
      )}

      {/* VIP Loyalty Card */}
      <div className="bg-[#140F0D] border border-[#D4AF37]/30 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#D4AF37] font-bold block">
                {isAm ? 'የVIP ታማኝነት ነጥቦች' : 'VIP Loyalty Tier'}
              </span>
              <h3 className="font-serif text-xl font-bold text-[#FAF7F2]">
                {summary.tier} Member · {summary.loyaltyPoints} pts
              </h3>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-stone-400 block">
              {isAm ? 'የቅናሽ ዋጋ' : 'Redeemable Value'}
            </span>
            <span className="font-mono text-lg font-bold text-[#D4AF37]">
              {summary.etbValue.toLocaleString()} ETB
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] text-stone-400">
            <span>{summary.tier}</span>
            <span>
              {summary.nextTier
                ? `${summary.pointsToNext} pts to ${summary.nextTier}`
                : isAm
                ? 'ከፍተኛ ደረጃ ላይ ነዎት'
                : 'Top Royal Tier Unlocked'}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#0E0B09] overflow-hidden">
            <div style={{ width: `${tierPct}%` }} className="h-full bg-[#D4AF37] rounded-full transition-all" />
          </div>
        </div>

        {summary.transactions.length > 0 && (
          <div className="pt-3 border-t border-stone-800 space-y-1.5">
            <span className="text-[10px] uppercase tracking-wider text-stone-400 font-bold block">
              {isAm ? 'የነጥብ ታሪክ' : 'Recent Points Activity'}
            </span>
            {summary.transactions.slice(0, 4).map((t) => (
              <div key={t.id} className="flex items-center justify-between text-xs">
                <span className="text-stone-300 truncate mr-2">{t.description}</span>
                <span className={`font-mono font-bold ${t.points >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {t.points >= 0 ? `+${t.points}` : t.points} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Gift Vouchers & Waitlist */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Gift Vouchers */}
        <div className="bg-[#140F0D] border border-stone-800/80 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold text-[#FAF7F2] flex items-center gap-2">
              <Gift className="w-4 h-4 text-[#D4AF37]" />
              <span>{isAm ? 'ዲጂታል የስጦታ ካርዶች' : 'Digital Gift Vouchers'}</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowGiftModal(true)}
              className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0E0B09] text-xs font-bold cursor-pointer"
            >
              {isAm ? '+ ስጦታ ላክ' : '+ Send Gift'}
            </button>
          </div>
          {summary.vouchers.length === 0 ? (
            <p className="text-xs text-stone-400">
              {isAm ? 'ምንም የስጦታ ካርድ የለም።' : 'No active gift vouchers yet.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {summary.vouchers.map((v) => (
                <div
                  key={v.id}
                  className="p-3 rounded-xl bg-[#0E0B09] border border-[#D4AF37]/30 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-[#D4AF37] block">{v.code}</span>
                    <span className="text-[11px] text-stone-400">
                      {v.recipientName ? `For ${v.recipientName}` : v.title}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[#FAF7F2]">
                    {Number(v.remainingBalance).toLocaleString()} ETB
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Waitlist Alerts */}
        <div className="bg-[#140F0D] border border-stone-800/80 rounded-2xl p-6 space-y-4">
          <h3 className="font-serif text-lg font-bold text-[#FAF7F2] flex items-center gap-2">
            <BellRing className="w-4 h-4 text-[#D4AF37]" />
            <span>{isAm ? 'የተጠባባቂ ዝርዝር' : 'Smart Waitlist Alerts'}</span>
          </h3>
          {summary.waitlist.length === 0 ? (
            <p className="text-xs text-stone-400">
              {isAm ? 'ምንም የተጠባባቂ መዝገብ የለም።' : 'You are not waiting on any full dates.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {summary.waitlist.map((w) => (
                <div
                  key={w.id}
                  className="p-3 rounded-xl bg-[#0E0B09] border border-stone-800 flex items-center justify-between text-xs gap-2"
                >
                  <div>
                    <span className="font-bold text-[#FAF7F2] block">
                      {isAm && w.service?.amharicName ? w.service.amharicName : w.service?.name}
                    </span>
                    <span className="text-[11px] text-stone-400">
                      {w.targetDate} · {w.branch?.name} ({w.status})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await loyaltyApi.cancelWaitlist(w.id);
                      loadSummary();
                    }}
                    className="text-xs text-red-400 hover:underline cursor-pointer"
                  >
                    {isAm ? 'ሰርዝ' : 'Remove'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Purchase / Send Gift Voucher Modal */}
      {showGiftModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handlePurchaseVoucher}
            className="bg-[#181412] border border-[#2C2724] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#2C2724]">
              <h4 className="font-serif text-lg font-bold text-[#D4AF37]">
                {isAm ? 'ዲጂታል የስጦታ ካርድ ይላኩ' : 'Send a Digital Gift Voucher'}
              </h4>
              <button
                type="button"
                onClick={() => setShowGiftModal(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="text-xs text-stone-400 block mb-1">Amount (ETB)</label>
              <input
                type="number"
                min={100}
                max={100000}
                required
                value={giftAmount}
                onChange={(e) => setGiftAmount(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0E0B09] border border-[#2C2724] text-sm text-[#FAF7F2]"
              />
            </div>
            <div>
              <label className="text-xs text-stone-400 block mb-1">Recipient Name (Optional)</label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0E0B09] border border-[#2C2724] text-sm text-[#FAF7F2]"
              />
            </div>
            <div>
              <label className="text-xs text-stone-400 block mb-1">Recipient Email (Optional)</label>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0E0B09] border border-[#2C2724] text-sm text-[#FAF7F2]"
              />
            </div>
            <div>
              <label className="text-xs text-stone-400 block mb-1">Personal Message (Optional)</label>
              <textarea
                rows={2}
                value={personalMessage}
                onChange={(e) => setPersonalMessage(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0E0B09] border border-[#2C2724] text-xs text-[#FAF7F2]"
              />
            </div>
            <button
              type="submit"
              disabled={purchasing}
              className="w-full py-3 rounded-xl bg-[#D4AF37] text-[#0E0B09] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{purchasing ? 'Creating...' : 'Create & Send Gift Voucher'}</span>
            </button>
          </form>
        </div>
      )}
    </section>
  );
};

