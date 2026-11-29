import React, { useState, useEffect } from 'react';
import { reviewApi, VerifiedReviewDTO } from '../../api/reviewApi';
import { useLanguage } from '../../context/LanguageContext';

export const ReviewsSection: React.FC = () => {
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [reviews, setReviews] = useState<VerifiedReviewDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    reviewApi
      .listReviews({ limit: 6 })
      .then((res) => setReviews(res.reviews || []))
      .catch(() => setReviews([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="relative bg-[#F6F1E8] text-stone-900 py-20 px-6 lg:px-12 border-t border-[#EAE1D1]" id="reviews">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-amber-800">
            {isAm ? 'የደንበኞች አስተያየት' : 'Client Love'}
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold font-luxury text-stone-900 tracking-tight mt-1.5">
            {isAm ? 'ደንበኞቻችን ምን ይላሉ' : 'What Our Clients Say'}
          </h2>
          <p className="text-stone-600 text-sm sm:text-base mt-2">
            {isAm
              ? 'ከተረጋገጡ ደንበኞቻችን የተሰጡ እውነተኛ አስተያየቶች።'
              : 'Verified experiences from our valued salon guests.'}
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-brand-cream-card p-6 rounded-2xl h-40 animate-pulse" />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="max-w-xl mx-auto bg-brand-cream-card p-8 rounded-2xl service-card-border text-center">
            <span className="material-symbols-outlined text-3xl text-amber-700 mb-2 block">
              verified
            </span>
            <p className="text-sm text-stone-700 leading-relaxed">
              {isAm
                ? 'ከአገልግሎትዎ በኋላ ልምድዎን ያካፍሉን — የተረጋገጡ አስተያየቶች እዚህ ይታያሉ።'
                : 'Share your experience after your salon visit — verified client reviews will appear here.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.map((review) => (
              <div
                key={review.id}
                className="bg-brand-cream-card p-6 rounded-2xl service-card-border shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-1 text-amber-500 mb-3 text-sm">
                    {'★'.repeat(review.rating)}
                    {'☆'.repeat(Math.max(0, 5 - review.rating))}
                  </div>
                  <p className="text-stone-700 text-sm italic leading-relaxed">
                    {review.comment ? `"${review.comment}"` : isAm ? 'በጣም ጥሩ አገልግሎት!' : 'Exceptional service!'}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-stone-900 text-sm font-luxury block">
                      {review.customerName}
                    </span>
                    <span className="text-[11px] text-stone-500">
                      {isAm && review.serviceNameAm ? review.serviceNameAm : review.serviceName}
                    </span>
                  </div>
                  <span className="text-xs text-emerald-700 font-medium">
                    {isAm ? 'የተረጋገጠ' : 'Verified Client'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
