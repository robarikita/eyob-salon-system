import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { branchApi, BranchDTO } from '../../api/branchApi';
import { useLanguage } from '../../context/LanguageContext';

interface LocationsSectionProps {
  onSelectBranch?: (branchId: string) => void;
}

export const LocationsSection: React.FC<LocationsSectionProps> = ({ onSelectBranch }) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [branches, setBranches] = useState<BranchDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    branchApi
      .listBranches()
      .then((list) => {
        const active = (list || []).filter((b) => b.isActive !== false);
        setBranches(active);
      })
      .catch(() => setBranches([]))
      .finally(() => setLoading(false));
  }, []);

  const handleBranchClick = (branchId: string) => {
    if (onSelectBranch) {
      onSelectBranch(branchId);
    }
    navigate(`/book?branchId=${encodeURIComponent(branchId)}`);
  };

  return (
    <section className="relative bg-brand-cream dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] py-20 px-6 lg:px-12 border-t border-[#EAE1D1] dark:border-[#2C2724] transition-colors duration-300" id="locations">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-amber-800 dark:text-[#D4AF37]">
              {isAm ? 'ምቹ የውበት ማዕከላት' : 'Convenient Luxury'}
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold font-luxury text-stone-900 dark:text-[#FAF7F2] tracking-tight mt-1.5">
              {isAm ? 'ቅርንጫፎቻችን' : 'Branch Locations'}
            </h2>
            <p className="text-stone-600 dark:text-stone-400 text-sm sm:text-base mt-1">
              {isAm
                ? 'በአዲስ አበባ በሚገኙ የውበት ማዕከሎቻችን ይጎብኙን።'
                : 'Visit us at our premier sanctuaries across Addis Ababa.'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {[1, 2].map((i) => (
              <div key={i} className="bg-brand-cream-card dark:bg-[#181412] rounded-2xl p-6 h-44 animate-pulse border border-[#EAE1D1] dark:border-[#2C2724]" />
            ))}
          </div>
        ) : branches.length === 0 ? (
          <p className="text-center text-sm text-stone-500 dark:text-stone-400">
            {isAm ? 'በአሁኑ ጊዜ ክፍት ቅርንጫፎች የሉም።' : 'No active branches available at the moment.'}
          </p>
        ) : (
          <div
            className={
              branches.length === 1
                ? 'max-w-md mx-auto'
                : branches.length === 2
                ? 'grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto'
                : 'grid grid-cols-1 md:grid-cols-3 gap-6'
            }
          >
            {branches.map((branch) => (
              <div
                key={branch.id}
                className="bg-brand-cream-card dark:bg-[#181412] rounded-2xl p-6 border border-[#EAE1D1] dark:border-[#2C2724] shadow-sm flex flex-col justify-between hover:shadow-md hover:border-amber-700 dark:hover:border-[#D4AF37] transition-all"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold font-luxury text-xl text-stone-900 dark:text-[#FAF7F2]">
                      {branch.name}
                    </h3>
                    <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-transparent dark:border-emerald-800/50 font-medium">
                      {isAm ? 'ክፍት' : 'Open'}
                    </span>
                  </div>
                  <p className="text-sm text-stone-600 dark:text-stone-300 mb-2">
                    {branch.addressLine || branch.city || 'Addis Ababa'}
                  </p>
                  {branch.phoneNumber && (
                    <p className="text-xs text-stone-500 dark:text-stone-400 mb-4 font-mono">
                      {branch.phoneNumber}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleBranchClick(branch.id)}
                  className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-[#D4AF37] hover:text-amber-900 dark:hover:text-white flex items-center gap-1.5 pt-3 border-t border-stone-200/80 dark:border-[#2C2724] transition-colors text-left cursor-pointer"
                >
                  <span>{isAm ? 'በዚህ ቅርንጫፍ ይያዙ' : 'Book This Branch'}</span>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
