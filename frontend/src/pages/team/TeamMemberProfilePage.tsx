import React, { useState, useEffect } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin, Award, Clock, Star, Sparkles } from 'lucide-react';
import { Navbar } from '../../components/home/Navbar';
import { Footer } from '../../components/home/Footer';
import { employeeApi, Employee } from '../../api/employeeApi';
import { reviewApi, VerifiedReviewDTO } from '../../api/reviewApi';
import { useLanguage } from '../../context/LanguageContext';
import { getInitials } from '../../utils/getInitials';
import { formatEthiopianTime } from '../../utils/ethiopianTime';

const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_NAMES_AM = ['እሑድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'];

export const TeamMemberProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const stateSpecialist = (location.state as { specialist?: Employee } | null)?.specialist || null;
  const [specialist, setSpecialist] = useState<Employee | null>(stateSpecialist);
  const [reviews, setReviews] = useState<VerifiedReviewDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(!stateSpecialist);
  const [notFound, setNotFound] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    async function loadData() {
      if (!id) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      try {
        const [allEmps, revRes] = await Promise.all([
          employeeApi.getAllEmployees({ status: true }).catch(() => []),
          reviewApi.listReviews({ limit: 50 }).catch(() => ({ reviews: [], averageRating: 0, totalReviews: 0 })),
        ]);
        if (!active) return;

        const found = (allEmps || []).find((e) => e.id === id) || stateSpecialist;
        if (!found) {
          setNotFound(true);
        } else {
          setSpecialist(found);
          setNotFound(false);
        }

        const empReviews = (revRes.reviews || []).filter((r) => r.employeeId === id);
        setReviews(empReviews);
      } catch {
        if (active && !stateSpecialist) {
          setNotFound(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [id]);

  const handleBookWithSpecialist = () => {
    if (!specialist) return;
    const fullName = `${specialist.firstName} ${specialist.lastName}`.trim();
    const spPayload = {
      id: specialist.id,
      name: fullName,
      role: specialist.ritualTitle || (isAm ? 'የውበት ባለሙያ' : 'Senior Specialist'),
      initials: getInitials(specialist.firstName, specialist.lastName),
    };
    try {
      sessionStorage.setItem('booking_specialist', JSON.stringify(spPayload));
      if (specialist.branch) {
        sessionStorage.setItem('booking_branch', JSON.stringify(specialist.branch));
      }
    } catch {
      // Ignore storage errors
    }
    const params = new URLSearchParams();
    params.set('specialistId', specialist.id);
    if (specialist.branchId) params.set('branchId', specialist.branchId);
    navigate(`/book?${params.toString()}`);
  };

  const displayName = specialist
    ? isAm && specialist.amharicName
      ? specialist.amharicName
      : `${specialist.firstName} ${specialist.lastName}`.trim()
    : '';

  const initials = specialist
    ? getInitials(specialist.firstName, specialist.lastName)
    : 'ES';

  const yearsExp = specialist?.joinedDate
    ? Math.max(1, new Date().getFullYear() - new Date(specialist.joinedDate).getFullYear())
    : null;

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : specialist?.rating
      ? Number(specialist.rating).toFixed(1)
      : null;

  return (
    <div className="min-h-screen bg-[#F4EFE6] dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] flex flex-col font-sans transition-colors duration-300">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 lg:px-12 py-12">
        <div className="mb-8">
          <Link
            to="/#team"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-[#D4AF37] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isAm ? 'ወደ ባለሙያዎች ተመለስ' : 'Back to Our Team'}</span>
          </Link>
        </div>

        {loading ? (
          <div className="bg-[#FFFDFB] dark:bg-[#181412] rounded-3xl p-8 border border-[#EAE1D1] dark:border-[#2C2724] animate-pulse space-y-6">
            <div className="flex items-center gap-6">
              <div className="w-24 h-24 rounded-full bg-[#EAE1D1] dark:bg-[#2C2724]" />
              <div className="space-y-3 flex-1">
                <div className="h-6 bg-[#EAE1D1] dark:bg-[#2C2724] rounded w-1/3" />
                <div className="h-4 bg-[#EAE1D1] dark:bg-[#2C2724] rounded w-1/4" />
              </div>
            </div>
            <div className="h-24 bg-[#EAE1D1] dark:bg-[#2C2724] rounded-xl" />
          </div>
        ) : notFound || !specialist ? (
          <div className="bg-[#FFFDFB] dark:bg-[#181412] rounded-3xl p-12 border border-[#EAE1D1] dark:border-[#2C2724] text-center space-y-4">
            <h1 className="font-luxury text-3xl font-bold text-stone-900 dark:text-[#FAF7F2]">
              {isAm ? 'ባለሙያው አልተገኘም' : 'Specialist Not Found'}
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {isAm
                ? 'ይህ የባለሙያ መገለጫ አልተገኘም ወይም ተወግዷል።'
                : 'This specialist profile could not be found or is no longer active.'}
            </p>
            <Link
              to="/book"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-stone-950 font-semibold text-sm gold-gradient-btn"
            >
              {isAm ? 'ቀጠሮ ይያዙ' : 'Book an Appointment'}
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Hero Profile Card */}
            <section className="bg-[#FFFDFB] dark:bg-[#181412] rounded-3xl p-8 sm:p-10 border border-[#EAE1D1] dark:border-[#2C2724] shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
                  <div className="w-28 h-28 rounded-full bg-gradient-to-tr from-amber-200 to-amber-100 dark:from-[#2C2724] dark:to-[#1F1A17] border-2 border-amber-400/50 dark:border-[#D4AF37]/40 flex items-center justify-center text-amber-800 dark:text-[#D4AF37] font-luxury text-4xl font-bold shadow-inner shrink-0">
                    {initials}
                  </div>
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-800 dark:text-[#D4AF37]">
                      <Sparkles className="w-3.5 h-3.5" />
                      {specialist.ritualTitle || (isAm ? 'የውበት ባለሙያ' : 'Senior Beauty Specialist')}
                    </span>
                    <h1 className="font-luxury text-3xl sm:text-4xl font-bold text-stone-900 dark:text-[#FAF7F2]">
                      {displayName}
                    </h1>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs text-stone-600 dark:text-stone-400 pt-1">
                      {specialist.branch?.name && (
                        <span className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-amber-800 dark:text-[#D4AF37]" />
                          {specialist.branch.name}
                        </span>
                      )}
                      {yearsExp !== null && (
                        <span className="flex items-center gap-1.5">
                          <Award className="w-3.5 h-3.5 text-amber-800 dark:text-[#D4AF37]" />
                          {yearsExp}+ {isAm ? 'ዓመታት ልምድ' : 'Years Experience'}
                        </span>
                      )}
                      {avgRating && (
                        <span className="flex items-center gap-1 text-amber-700 dark:text-[#D4AF37] font-semibold">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          {avgRating} ({reviews.length || specialist.reviewsCount || 0})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleBookWithSpecialist}
                  className="px-7 py-3.5 rounded-full text-stone-950 font-semibold text-sm gold-gradient-btn inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>
                    {isAm ? `ከ ${displayName} ጋር ቀጠሮ ይያዙ` : `Book with ${specialist.firstName}`}
                  </span>
                </button>
              </div>

              {/* Bio / Story */}
              <div className="mt-8 pt-6 border-t border-[#EAE1D1] dark:border-[#2C2724]">
                <h2 className="text-xs font-bold uppercase tracking-widest text-amber-800 dark:text-[#D4AF37] mb-2">
                  {isAm ? 'ስለ ባለሙያው' : 'About Specialist'}
                </h2>
                <p className="text-sm sm:text-base text-stone-700 dark:text-stone-300 leading-relaxed">
                  {isAm
                    ? `${displayName} በኢዮብ የውበት ሳሎን ${specialist.branch?.name ? `(${specialist.branch.name})` : ''} ውስጥ የ${specialist.ritualTitle || 'ውበት'} ባለሙያ ሲሆኑ፣ ዘመናዊ እና ባህላዊ የኢትዮጵያ የውበት አገልግሎቶችን በከፍተኛ ጥራት እና እንክብካቤ ይሰጣሉ።`
                    : `${displayName} serves as a ${specialist.ritualTitle || 'Senior Beauty Specialist'}${specialist.branch?.name ? ` at our ${specialist.branch.name} sanctuary` : ''}, delivering bespoke Ethiopian luxury hair, skin, and beauty rituals with precision, warmth, and artistry.`}
                </p>
              </div>
            </section>

            {/* Specialties & Working Schedule */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Specialties / Services */}
              <section className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-6 border border-[#EAE1D1] dark:border-[#2C2724]">
                <h2 className="text-xs font-bold uppercase tracking-widest text-amber-800 dark:text-[#D4AF37] mb-4">
                  {isAm ? 'ልዩ ሙያዎች እና አገልግሎቶች' : 'Specialties & Services'}
                </h2>
                {specialist.services && specialist.services.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {specialist.services.map((es) => (
                      <span
                        key={es.id || es.serviceId}
                        className="px-3 py-1.5 rounded-lg bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724] text-xs font-medium text-stone-800 dark:text-stone-200"
                      >
                        {es.service?.title || 'Signature Ritual'}
                      </span>
                    ))}
                  </div>
                ) : specialist.specialties && specialist.specialties.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {specialist.specialties.map((sp) => (
                      <span
                        key={sp}
                        className="px-3 py-1.5 rounded-lg bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724] text-xs font-medium text-stone-800 dark:text-stone-200"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-stone-600 dark:text-stone-400">
                    {isAm
                      ? 'ሁሉንም የሳሎን የውበት እና የእንክብካቤ አገልግሎቶች ይሰጣሉ።'
                      : 'Qualified across core hair styling, treatment, and luxury beauty rituals.'}
                  </p>
                )}
              </section>

              {/* Schedule Overview */}
              <section className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-6 border border-[#EAE1D1] dark:border-[#2C2724]">
                <h2 className="text-xs font-bold uppercase tracking-widest text-amber-800 dark:text-[#D4AF37] mb-4 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{isAm ? 'የሥራ ሰዓት' : 'Working Schedule'}</span>
                </h2>
                {specialist.schedules && specialist.schedules.length > 0 ? (
                  <ul className="space-y-2 text-xs">
                    {specialist.schedules
                      .slice()
                      .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
                      .map((sch) => (
                        <li
                          key={sch.dayOfWeek}
                          className="flex items-center justify-between py-1.5 border-b border-[#EAE1D1]/60 dark:border-[#2C2724]/60 last:border-0"
                        >
                          <span className="font-medium text-stone-800 dark:text-stone-200">
                            {isAm ? DAY_NAMES_AM[sch.dayOfWeek] : DAY_NAMES_EN[sch.dayOfWeek]}
                          </span>
                          <span className="text-stone-600 dark:text-stone-400">
                            {sch.isWorking
                              ? `${formatEthiopianTime(sch.startTime, language)} – ${formatEthiopianTime(sch.endTime, language)}`
                              : isAm
                              ? 'ዝግ'
                              : 'Off'}
                          </span>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="text-sm text-stone-600 dark:text-stone-400">
                    {isAm
                      ? 'ከሰኞ እስከ ቅዳሜ — ጠዋት 2:00 እስከ ምሽት 1:00 (በኢትዮጵያ ሰዓት)'
                      : 'Monday – Saturday · Standard Salon Hours (check live slot availability during booking)'}
                  </p>
                )}
              </section>
            </div>

            {/* Client Reviews for this Specialist */}
            {reviews.length > 0 && (
              <section className="bg-[#FFFDFB] dark:bg-[#181412] rounded-2xl p-6 border border-[#EAE1D1] dark:border-[#2C2724]">
                <h2 className="text-xs font-bold uppercase tracking-widest text-amber-800 dark:text-[#D4AF37] mb-4">
                  {isAm ? 'የደንበኞች አስተያየት' : 'Client Reviews'}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {reviews.slice(0, 4).map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-xl bg-[#F4EFE6] dark:bg-[#0E0B09] border border-[#EAE1D1] dark:border-[#2C2724]"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold text-xs text-stone-900 dark:text-[#FAF7F2]">
                          {rev.customerName}
                        </span>
                        <span className="text-amber-600 dark:text-[#D4AF37] text-xs">
                          {'★'.repeat(rev.rating)}
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="text-xs text-stone-600 dark:text-stone-300 italic">
                          "{rev.comment}"
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default TeamMemberProfilePage;

