import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { serviceApi, ServiceRitual } from '../../api/serviceApi';
import { reviewApi } from '../../api/reviewApi';
import { useLanguage } from '../../context/LanguageContext';
import { optimizeCloudinaryUrl } from '../../utils/cloudinaryUrl';

interface ServicesSectionProps {
  onSelectService?: (serviceName: string) => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({ onSelectService }) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [services, setServices] = useState<ServiceRitual[]>([]);
  const [serviceRatings, setServiceRatings] = useState<Record<string, { sum: number; count: number }>>({});
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadServices() {
      try {
        setLoading(true);
        const [data, revData] = await Promise.all([
          serviceApi.listServices({ status: 'active' }),
          reviewApi.listReviews({ limit: 50 }).catch(() => ({ reviews: [], averageRating: 0, totalReviews: 0 })),
        ]);
        setServices(data || []);
        const map: Record<string, { sum: number; count: number }> = {};
        for (const r of revData.reviews || []) {
          if (r.serviceId) {
            if (!map[r.serviceId]) map[r.serviceId] = { sum: 0, count: 0 };
            map[r.serviceId].sum += r.rating;
            map[r.serviceId].count += 1;
          }
        }
        setServiceRatings(map);
      } catch (err) {
        console.error('Failed to load services:', err);
      } finally {
        setLoading(false);
      }
    }
    loadServices();
  }, []);

  const handleServiceClick = (service: ServiceRitual) => {
    try {
      sessionStorage.setItem('booking_service', JSON.stringify(service));
    } catch {
      // Ignore
    }
    if (onSelectService) {
      onSelectService(service.name);
    }
    navigate(`/book?serviceId=${encodeURIComponent(service.id)}`);
  };

  const displayServices = services.slice(0, 8);

  return (
    <section className="relative bg-[#F4EFE6] dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] pt-20 pb-20 px-6 lg:px-12 border-t border-[#EAE1D1] dark:border-[#2C2724] transition-colors duration-300" id="services">
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 pb-4 border-b border-[#EAE1D1] dark:border-[#2C2724]">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-amber-800 dark:text-[#D4AF37] font-semibold block mb-1">
              {isAm ? 'ልዩ አገልግሎቶች' : 'Sanctuary Rituals'}
            </span>
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-stone-900 dark:text-[#FAF7F2] tracking-tight">
              {isAm ? 'አገልግሎቶች' : 'Services'}
            </h2>
          </div>
          <Link
            to="/book"
            className="mt-4 sm:mt-0 inline-flex items-center gap-1.5 text-amber-800 dark:text-[#D4AF37] hover:text-stone-900 dark:hover:text-white font-bold text-xs uppercase tracking-wider transition-colors group cursor-pointer"
          >
            <span>{isAm ? 'ሁሉም አገልግሎቶች' : 'All Services'}</span>
            <span className="material-symbols-outlined text-[16px] transition-transform group-hover:translate-x-1">
              arrow_forward
            </span>
          </Link>
        </div>

        {/* Loading Skeletons */}
        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-[#FFFDFB] dark:bg-[#181412] rounded-xl p-4 border border-[#EAE1D1] dark:border-[#2C2724] animate-pulse space-y-3">
                <div className="w-full aspect-video bg-[#EAE1D1] dark:bg-[#2C2724] rounded-lg" />
                <div className="h-4 bg-[#EAE1D1] dark:bg-[#2C2724] rounded w-3/4" />
                <div className="h-4 bg-[#EAE1D1] dark:bg-[#2C2724] rounded w-1/3" />
              </div>
            ))}
          </div>
        )}

        {/* Live Services Grid Cards */}
        {!loading && displayServices.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {displayServices.map((service) => {
              const price = Number(service.effectivePrice ?? service.basePrice);
              const duration = service.effectiveDuration ?? service.durationMinutes;
              const title = isAm && (service.nameAm || service.amharicName)
                ? service.nameAm || service.amharicName
                : service.name;
              const ratingInfo = serviceRatings[service.id];
              const avgRating = ratingInfo ? (ratingInfo.sum / ratingInfo.count).toFixed(1) : null;

              return (
                <article
                  key={service.id}
                  onClick={() => handleServiceClick(service)}
                  className="bg-[#FFFDFB] dark:bg-[#181412] rounded-xl p-4 border border-[#EAE1D1] dark:border-[#2C2724] hover:border-amber-700 dark:hover:border-[#D4AF37] transition-all duration-300 flex flex-col justify-between group cursor-pointer shadow-sm dark:shadow-md"
                >
                  <div>
                    {/* Aspect-Video Image Banner with Gradient Fallback */}
                    <div className="w-full aspect-video rounded-lg overflow-hidden bg-gradient-to-br from-[#F4EFE6] to-[#EAE1D1] dark:from-[#181412] dark:to-[#2C2724] relative mb-3 border border-[#EAE1D1] dark:border-[#2C2724]">
                      {service.imageUrl ? (
                        <img
                          src={optimizeCloudinaryUrl(service.imageUrl, 600)}
                          alt={title || service.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-amber-800/60 dark:text-[#D4AF37]/60">
                          <span className="material-symbols-outlined text-3xl mb-1">spa</span>
                          <span className="text-[9px] uppercase tracking-widest font-semibold text-stone-500 dark:text-stone-400">
                            {isAm ? 'ልዩ አገልግሎት' : 'Sanctuary Ritual'}
                          </span>
                        </div>
                      )}

                      {service.isUniformPrice === false && (
                        <span className="absolute top-2 right-2 bg-black/80 backdrop-blur-sm text-[#D4AF37] border border-[#D4AF37]/40 px-2 py-0.5 rounded text-[10px] font-semibold">
                          {isAm ? 'ተለዋዋጭ' : 'Variable'}
                        </span>
                      )}
                    </div>

                    {/* Category & Verified Rating */}
                    <div className="flex items-center justify-between gap-1.5 mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-[#D4AF37] bg-[#F4EFE6] dark:bg-[#0E0B09] px-2 py-0.5 rounded border border-[#EAE1D1] dark:border-[#2C2724]">
                        {service.category?.split('&')[0]?.trim() || service.code || (isAm ? 'አገልግሎት' : 'Ritual')}
                      </span>
                      {avgRating && ratingInfo && (
                        <span className="text-[11px] font-semibold text-amber-700 dark:text-[#D4AF37] flex items-center gap-0.5">
                          ★ {avgRating} <span className="text-stone-500 dark:text-stone-400">({ratingInfo.count})</span>
                        </span>
                      )}
                    </div>

                    {/* Ritual Title */}
                    <h3 className="font-serif font-bold text-stone-900 dark:text-[#FAF7F2] text-base group-hover:text-amber-800 dark:group-hover:text-[#D4AF37] transition-colors line-clamp-1 leading-snug">
                      {title}
                    </h3>
                  </div>

                  {/* Duration, Price & Action Button */}
                  <div className="mt-4 pt-3 border-t border-[#EAE1D1] dark:border-[#2C2724] space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1 font-medium text-[11px]">
                        <span className="material-symbols-outlined text-xs text-amber-800 dark:text-[#D4AF37]">schedule</span>
                        {duration} {isAm ? 'ደቂቃ' : 'min'}
                      </span>
                      <div className="text-right">
                        <span className="font-bold text-sm text-amber-800 dark:text-[#D4AF37] font-serif">
                          {service.isUniformPrice === false
                            ? `${isAm ? 'ከ' : 'From'} ${Number(service.minPrice || price).toLocaleString()} ETB`
                            : `${Number(price).toLocaleString()} ETB`}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="w-full py-2 rounded-lg bg-[#EAE1D1] dark:bg-[#2C2724] group-hover:bg-[#D4AF37] text-stone-800 dark:text-stone-300 group-hover:text-[#0E0B09] text-xs font-bold uppercase tracking-wider transition-colors duration-200 flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <span>{isAm ? 'ያዝ' : 'Book'}</span>
                      <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export default ServicesSection;
