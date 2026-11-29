import React, { useState, useEffect } from 'react';
import { employeeApi, Employee } from '../../api/employeeApi';
import { reviewApi } from '../../api/reviewApi';
import { useLanguage } from '../../context/LanguageContext';

interface SpecialistRating {
  sum: number;
  count: number;
}

export const TeamSection: React.FC = () => {
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [specialists, setSpecialists] = useState<Employee[]>([]);
  const [ratingsMap, setRatingsMap] = useState<Record<string, SpecialistRating>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      employeeApi.getAllEmployees({ status: true }).catch(() => []),
      reviewApi.listReviews({ limit: 50 }).catch(() => ({ reviews: [], averageRating: 0, totalReviews: 0 })),
    ])
      .then(([empList, revData]) => {
        setSpecialists((empList || []).slice(0, 6));
        const map: Record<string, SpecialistRating> = {};
        for (const r of revData.reviews || []) {
          if (r.employeeId) {
            if (!map[r.employeeId]) map[r.employeeId] = { sum: 0, count: 0 };
            map[r.employeeId].sum += r.rating;
            map[r.employeeId].count += 1;
          }
        }
        setRatingsMap(map);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="relative bg-[#F4EFE6] text-stone-900 py-20 px-6 lg:px-12 border-t border-[#EAE1D1]" id="team">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-amber-800">
            {isAm ? 'ባለሙያዎቻችን' : 'Master Specialists'}
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold font-luxury text-stone-900 tracking-tight mt-1.5">
            {isAm ? 'የውበት ባለሙያዎቻችን' : 'Meet Our Team'}
          </h2>
          <p className="text-stone-600 text-sm sm:text-base mt-2">
            {isAm
              ? 'ልምድ ያላቸው የውበት ባለሙያዎቻችን የእርስዎን ውበት ለማድመቅ ዝግጁ ናቸው'
              : 'Dedicated specialists crafting timeless Ethiopian luxury beauty.'}
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-brand-cream-card rounded-2xl p-6 h-56 animate-pulse" />
            ))}
          </div>
        ) : specialists.length === 0 ? (
          <p className="text-center text-sm text-stone-500">
            {isAm ? 'በአሁኑ ጊዜ የተመዘገቡ ባለሙያዎች የሉም።' : 'No specialists listed yet.'}
          </p>
        ) : (
          <div
            className={
              specialists.length === 1
                ? 'max-w-sm mx-auto'
                : specialists.length === 2
                ? 'grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto'
                : 'grid grid-cols-1 md:grid-cols-3 gap-8'
            }
          >
            {specialists.map((emp) => {
              const name =
                isAm && emp.amharicName
                  ? emp.amharicName
                  : `${emp.firstName} ${emp.lastName}`.trim();
              const initials = `${emp.firstName?.[0] || ''}${emp.lastName?.[0] || ''}`.toUpperCase();
              const ratingInfo = ratingsMap[emp.id];
              const avg = ratingInfo ? (ratingInfo.sum / ratingInfo.count).toFixed(1) : null;

              return (
                <div
                  key={emp.id}
                  className="bg-brand-cream-card rounded-2xl p-6 service-card-border shadow-sm hover:shadow-md transition-shadow text-center flex flex-col items-center"
                >
                  <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-amber-200 to-amber-100 flex items-center justify-center text-amber-800 font-luxury text-3xl font-bold mb-4 shadow-inner">
                    {initials || 'ES'}
                  </div>
                  <h3 className="font-bold text-lg text-stone-900 font-luxury">
                    {name}
                  </h3>
                  <p className="text-xs text-amber-700 font-medium uppercase tracking-wider mt-0.5">
                    {emp.ritualTitle || (isAm ? 'የውበት ባለሙያ' : 'Senior Specialist')}
                  </p>
                  {avg && ratingInfo ? (
                    <div className="flex items-center gap-1 text-amber-600 mt-2 text-xs font-semibold">
                      <span>★ {avg}</span>
                      <span className="text-stone-500">({ratingInfo.count})</span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-stone-500 mt-2">
                      {emp.branch?.name || (isAm ? 'ንቁ ባለሙያ' : 'On-Duty Specialist')}
                    </div>
                  )}
                  {emp.workstation && (
                    <p className="text-xs text-stone-500 mt-2">
                      {emp.workstation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
