import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Crown, HeartHandshake, ArrowRight, ArrowLeft, Clock, UserCheck } from 'lucide-react';
import { Navbar } from '../../components/home/Navbar';
import { Footer } from '../../components/home/Footer';
import { consultationApi, ConsultationRecommendation } from '../../api/consultationApi';
import { useLanguage } from '../../context/LanguageContext';
import { getInitials } from '../../utils/getInitials';

export const BeautyConsultationPage: React.FC = () => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [occasion, setOccasion] = useState<'EVERYDAY' | 'BRIDAL' | 'EVENT' | 'RECOVERY'>('BRIDAL');
  const [hairType, setHairType] = useState('Natural / Curly');
  const [hairConcern, setHairConcern] = useState('Hydration & Silk Finish');
  const [skinType, setSkinType] = useState('Normal / Combination');
  const [skinGoal, setSkinGoal] = useState('Bridal Glow & Brightening');
  const [budgetTier, setBudgetTier] = useState<'ESSENTIAL' | 'SIGNATURE' | 'ROYAL'>('SIGNATURE');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ConsultationRecommendation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await consultationApi.recommend({
        hairType,
        hairConcern,
        skinType,
        skinGoal,
        occasion,
        budgetTier,
        notes: notes.trim() || undefined,
      });
      setResult(res);
      setStep(4);
    } catch (err: any) {
      setError(err.message || 'Failed to generate recommendation');
    } finally {
      setLoading(false);
    }
  };

  const handleBookCuratedRitual = () => {
    if (!result) return;
    try {
      const mappedServices = result.recommendedServices.map((s) => ({
        id: s.id,
        name: s.name,
        amharicName: s.amharicName,
        basePrice: s.price,
        effectivePrice: s.price,
        durationMinutes: s.durationMinutes,
        effectiveDuration: s.durationMinutes,
        imageUrl: s.imageUrl,
        category: s.category,
      }));
      if (mappedServices.length > 0) {
        sessionStorage.setItem('booking_services', JSON.stringify(mappedServices));
        sessionStorage.setItem('booking_service', JSON.stringify(mappedServices[0]));
      }
      if (result.recommendedSpecialist) {
        sessionStorage.setItem(
          'booking_specialist',
          JSON.stringify({
            id: result.recommendedSpecialist.id,
            name: result.recommendedSpecialist.name,
            role: result.recommendedSpecialist.ritualTitle,
            initials: getInitials(result.recommendedSpecialist.name),
          })
        );
      }
    } catch {
      // ignore storage errors
    }
    navigate(result.bookUrl || '/book');
  };

  return (
    <div className="min-h-screen bg-[#F4EFE6] dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] flex flex-col font-sans transition-colors duration-300">
      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Title */}
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.25em] text-amber-800 dark:text-[#D4AF37]">
            <Sparkles className="w-4 h-4" />
            <span>{isAm ? 'የAI የውበት እና የሙሽራ አማካሪ' : 'AI Beauty & Bridal Studio'}</span>
          </span>
          <h1 className="font-luxury text-3xl sm:text-5xl font-bold text-stone-900 dark:text-[#FAF7F2]">
            {isAm ? 'ለእርስዎ የተዘጋጀ የውበት ምክር' : 'Your Personalized Ritual Prescription'}
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 max-w-xl mx-auto">
            {isAm
              ? 'በፀጉርዎ፣ በቆዳዎ እና በዝግጅትዎ መሠረት ምርጥ አገልግሎቶችን እና ባለሙያን በሰከንዶች ውስጥ እንመርጥልዎታለን።'
              : 'Answer 3 quick questions to unlock a tailored Ethiopian luxury beauty & bridal lookbook curated from our live salon catalog.'}
          </p>
        </div>

        {/* Stepper Pills */}
        <div className="flex items-center justify-center gap-2 sm:gap-4 text-xs font-bold">
          {[1, 2, 3, 4].map((num) => (
            <button
              key={num}
              type="button"
              disabled={num === 4 && !result}
              onClick={() => setStep(num as 1 | 2 | 3 | 4)}
              className={`px-3.5 py-1.5 rounded-full border transition cursor-pointer disabled:opacity-40 ${
                step === num
                  ? 'bg-[#D4AF37] text-[#0E0B09] border-[#D4AF37]'
                  : 'bg-[#FFFDFB] dark:bg-[#181412] text-stone-600 dark:text-stone-300 border-[#EAE1D1] dark:border-[#2C2724]'
              }`}
            >
              {num}.{' '}
              {num === 1
                ? isAm ? 'ዝግጅት' : 'Occasion'
                : num === 2
                ? isAm ? 'ፀጉር' : 'Hair'
                : num === 3
                ? isAm ? 'ቆዳ እና በጀት' : 'Skin & Tier'
                : isAm ? 'ውጤት' : 'Lookbook'}
            </button>
          ))}
        </div>

        {/* Step 1: Occasion */}
        {step === 1 && (
          <section className="bg-[#FFFDFB] dark:bg-[#181412] rounded-3xl p-6 sm:p-8 border border-[#EAE1D1] dark:border-[#2C2724] space-y-6 shadow-sm">
            <h2 className="font-serif text-2xl font-bold text-stone-900 dark:text-[#FAF7F2]">
              {isAm ? '1. ለምን ዝግጅት እየተዘጋጁ ነው?' : '1. What is the occasion?'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(
                [
                  { id: 'BRIDAL', icon: <Crown className="w-5 h-5" />, en: 'Bridal & Wedding', am: 'የሙሽራ እና ሠርግ', descEn: 'Full bridal hair couture, makeup & glow suite' },
                  { id: 'EVENT', icon: <Sparkles className="w-5 h-5" />, en: 'Graduation / Gala', am: 'ምርቃት / ልዩ ዝግጅት', descEn: 'Red-carpet styling, blowout & glam' },
                  { id: 'RECOVERY', icon: <HeartHandshake className="w-5 h-5" />, en: 'Hair & Scalp Recovery', am: 'የፀጉር እና ቆዳ እንክብካቤ', descEn: 'Deep keratin, botanical oil & hydration' },
                  { id: 'EVERYDAY', icon: <Sparkles className="w-5 h-5" />, en: 'Everyday Glow', am: 'ዕለታዊ ውበት', descEn: 'Fresh styling, facial & manicure care' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setOccasion(opt.id)}
                  className={`p-5 rounded-2xl border text-left transition flex flex-col gap-2 cursor-pointer ${
                    occasion === opt.id
                      ? 'border-[#D4AF37] bg-[#F4EFE6] dark:bg-[#241E1A] ring-2 ring-[#D4AF37]/40'
                      : 'border-[#EAE1D1] dark:border-[#2C2724] bg-[#F4EFE6]/40 dark:bg-[#0E0B09] hover:border-[#D4AF37]/50'
                  }`}
                >
                  <div className="text-amber-800 dark:text-[#D4AF37]">{opt.icon}</div>
                  <span className="font-serif text-lg font-bold text-stone-900 dark:text-[#FAF7F2]">
                    {isAm ? opt.am : opt.en}
                  </span>
                  <span className="text-xs text-stone-600 dark:text-stone-400">{opt.descEn}</span>
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-7 py-3 rounded-full text-stone-950 font-bold text-sm gold-gradient-btn flex items-center gap-2 cursor-pointer"
              >
                <span>{isAm ? 'ቀጥል' : 'Next: Hair Profile'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* Step 2: Hair Profile */}
        {step === 2 && (
          <section className="bg-[#FFFDFB] dark:bg-[#181412] rounded-3xl p-6 sm:p-8 border border-[#EAE1D1] dark:border-[#2C2724] space-y-6 shadow-sm">
            <h2 className="font-serif text-2xl font-bold text-stone-900 dark:text-[#FAF7F2]">
              {isAm ? '2. የፀጉር ሁኔታ እና ግብ' : '2. Hair Texture & Primary Goal'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-2">
                  {isAm ? 'የፀጉር ዓይነት' : 'Hair Texture'}
                </label>
                <div className="space-y-2">
                  {['Natural / Curly', 'Coily / Afro-Textured', 'Relaxed / Silk-Pressed', 'Braided / Extensions'].map((ht) => (
                    <button
                      key={ht}
                      type="button"
                      onClick={() => setHairType(ht)}
                      className={`w-full px-4 py-2.5 rounded-xl border text-left text-xs font-semibold transition cursor-pointer ${
                        hairType === ht
                          ? 'border-[#D4AF37] bg-[#F4EFE6] dark:bg-[#241E1A] text-amber-800 dark:text-[#D4AF37]'
                          : 'border-[#EAE1D1] dark:border-[#2C2724] bg-[#F4EFE6]/40 dark:bg-[#0E0B09]'
                      }`}
                    >
                      {ht}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-2">
                  {isAm ? 'ዋና ፍላጎት' : 'Primary Hair Goal'}
                </label>
                <div className="space-y-2">
                  {['Hydration & Silk Finish', 'Keratin Smoothing', 'Bridal Updo & Volume', 'Scalp Detox & Repair'].map((hc) => (
                    <button
                      key={hc}
                      type="button"
                      onClick={() => setHairConcern(hc)}
                      className={`w-full px-4 py-2.5 rounded-xl border text-left text-xs font-semibold transition cursor-pointer ${
                        hairConcern === hc
                          ? 'border-[#D4AF37] bg-[#F4EFE6] dark:bg-[#241E1A] text-amber-800 dark:text-[#D4AF37]'
                          : 'border-[#EAE1D1] dark:border-[#2C2724] bg-[#F4EFE6]/40 dark:bg-[#0E0B09]'
                      }`}
                    >
                      {hc}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-5 py-2.5 rounded-full border border-[#EAE1D1] dark:border-[#2C2724] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isAm ? 'ተመለስ' : 'Back'}</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-7 py-3 rounded-full text-stone-950 font-bold text-sm gold-gradient-btn flex items-center gap-2 cursor-pointer"
              >
                <span>{isAm ? 'ቀጥል' : 'Next: Skin & Tier'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* Step 3: Skin & Tier */}
        {step === 3 && (
          <section className="bg-[#FFFDFB] dark:bg-[#181412] rounded-3xl p-6 sm:p-8 border border-[#EAE1D1] dark:border-[#2C2724] space-y-6 shadow-sm">
            <h2 className="font-serif text-2xl font-bold text-stone-900 dark:text-[#FAF7F2]">
              {isAm ? '3. የቆዳ እንክብካቤ እና የጥቅል ደረጃ' : '3. Skin Profile & Luxury Tier'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-2">
                  {isAm ? 'የቆዳ ዓይነት' : 'Skin Type'}
                </label>
                <select
                  value={skinType}
                  onChange={(e) => setSkinType(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724] text-sm"
                >
                  <option>Normal / Combination</option>
                  <option>Dry / Dehydrated</option>
                  <option>Oily / Blemish-Prone</option>
                  <option>Sensitive</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-2">
                  {isAm ? 'የቆዳ/ውበት ግብ' : 'Skin & Nail Focus'}
                </label>
                <select
                  value={skinGoal}
                  onChange={(e) => setSkinGoal(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724] text-sm"
                >
                  <option>Bridal Glow & Brightening</option>
                  <option>Deep Facial & Hydration</option>
                  <option>Luxury Manicure & Pedicure</option>
                  <option>Full Glam & Lashes</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-2">
                {isAm ? 'የጥቅል ደረጃ' : 'Package Tier'}
              </label>
              <div className="grid grid-cols-3 gap-3">
                {(['ESSENTIAL', 'SIGNATURE', 'ROYAL'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setBudgetTier(tier)}
                    className={`py-3 rounded-xl border text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                      budgetTier === tier
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0E0B09]'
                        : 'border-[#EAE1D1] dark:border-[#2C2724] bg-[#F4EFE6]/40 dark:bg-[#0E0B09]'
                    }`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5">
                {isAm ? 'ተጨማሪ ማስታወሻ (አማራጭ)' : 'Additional Notes (Optional)'}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isAm ? 'ለምሳሌ፡ ለሠርግ ቀን፣ ለስላሳ ቆዳ...' : 'E.g. Traditional Habesha bridal look, organic oils...'}
                className="w-full px-4 py-2.5 rounded-xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724] text-sm"
              />
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-5 py-2.5 rounded-full border border-[#EAE1D1] dark:border-[#2C2724] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isAm ? 'ተመለስ' : 'Back'}</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleGenerate}
                className="px-7 py-3 rounded-full text-stone-950 font-bold text-sm gold-gradient-btn flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {loading
                    ? isAm ? 'በማዘጋጀት ላይ...' : 'Curating Your Lookbook...'
                    : isAm ? 'የውበት ምክር አሳየኝ' : 'Generate My Lookbook'}
                </span>
              </button>
            </div>
          </section>
        )}

        {/* Step 4: Personalized Lookbook Prescription */}
        {step === 4 && result && (
          <section className="bg-[#FFFDFB] dark:bg-[#181412] rounded-3xl p-6 sm:p-8 border border-[#D4AF37]/50 space-y-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EAE1D1] dark:border-[#2C2724]">
              <div>
                <span className="text-[10px] uppercase tracking-[0.25em] text-amber-800 dark:text-[#D4AF37] font-bold block">
                  {isAm ? 'የተመረጠ ጥቅል' : 'Curated Prescription'}
                </span>
                <h2 className="font-luxury text-2xl sm:text-3xl font-bold text-stone-900 dark:text-[#FAF7F2]">
                  {isAm ? result.packageTitleAm : result.packageTitleEn}
                </h2>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-xs text-stone-500 dark:text-stone-400 flex items-center sm:justify-end gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                  {result.totalDurationMinutes} {isAm ? 'ደቂቃ' : 'min'}
                </span>
                <p className="text-2xl font-serif font-bold text-amber-800 dark:text-[#D4AF37]">
                  {result.totalPrice.toLocaleString()} ETB
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {result.recommendedServices.map((srv, idx) => (
                <div
                  key={srv.id}
                  className="p-4 rounded-2xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-[#0E0B09] text-xs font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <h3 className="font-serif font-bold text-base text-stone-900 dark:text-[#FAF7F2]">
                        {isAm && srv.amharicName ? srv.amharicName : srv.name}
                      </h3>
                    </div>
                    <p className="text-xs text-stone-600 dark:text-stone-400 pl-8">
                      {isAm ? srv.reasonAm : srv.reasonEn}
                    </p>
                  </div>
                  <div className="pl-8 sm:pl-0 text-left sm:text-right shrink-0">
                    <span className="font-mono font-bold text-sm text-amber-800 dark:text-[#D4AF37]">
                      {srv.price.toLocaleString()} ETB
                    </span>
                    <span className="block text-[11px] text-stone-500">{srv.durationMinutes} min</span>
                  </div>
                </div>
              ))}
            </div>

            {result.recommendedSpecialist && (
              <div className="p-4 rounded-2xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#D4AF37]/30 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#181412] text-[#D4AF37] flex items-center justify-center font-bold text-sm border border-[#D4AF37]/40">
                    {getInitials(result.recommendedSpecialist.name)}
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-amber-800 dark:text-[#D4AF37] font-bold flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5" />
                      {isAm ? 'የተመረጠ ባለሙያ' : 'Matched Senior Specialist'}
                    </span>
                    <p className="font-bold text-sm text-stone-900 dark:text-[#FAF7F2]">
                      {result.recommendedSpecialist.name}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {result.recommendedSpecialist.ritualTitle} · {result.recommendedSpecialist.branchName}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-full border border-[#EAE1D1] dark:border-[#2C2724] text-xs font-bold cursor-pointer"
              >
                {isAm ? 'እንደገና ጀምር' : 'Retake Consultation'}
              </button>
              <button
                type="button"
                onClick={handleBookCuratedRitual}
                className="w-full sm:w-auto px-8 py-3.5 rounded-full text-stone-950 font-bold text-sm gold-gradient-btn flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isAm ? 'ይህን የተመረጠ ጥቅል ያዝ' : 'Book This Curated Ritual'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default BeautyConsultationPage;

