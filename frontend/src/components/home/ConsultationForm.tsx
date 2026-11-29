import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { branchApi, BranchDTO } from '../../api/branchApi';
import { serviceApi, ServiceRitual } from '../../api/serviceApi';
import { useLanguage } from '../../context/LanguageContext';

interface ConsultationFormProps {
  initialService?: string;
  initialBranch?: string;
}

export const ConsultationForm: React.FC<ConsultationFormProps> = ({
  initialService = '',
  initialBranch = '',
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [branches, setBranches] = useState<BranchDTO[]>([]);
  const [services, setServices] = useState<ServiceRitual[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  useEffect(() => {
    branchApi
      .listBranches()
      .then((list) => {
        const active = (list || []).filter((b) => b.isActive !== false);
        setBranches(active);
        if (active.length === 1) {
          setSelectedBranchId(active[0].id);
        } else if (active.length > 0 && !selectedBranchId) {
          setSelectedBranchId(active[0].id);
        }
      })
      .catch(() => {});

    serviceApi
      .listServices({ status: 'active' })
      .then((list) => {
        setServices(list || []);
        if (list && list.length > 0 && !selectedServiceId) {
          setSelectedServiceId(list[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialBranch && branches.length > 0) {
      const matched = branches.find(
        (b) => b.id === initialBranch || b.name === initialBranch || b.slug === initialBranch
      );
      if (matched) setSelectedBranchId(matched.id);
    }
  }, [initialBranch, branches]);

  useEffect(() => {
    if (initialService && services.length > 0) {
      const matched = services.find(
        (s) => s.id === initialService || s.name === initialService
      );
      if (matched) setSelectedServiceId(matched.id);
    }
  }, [initialService, services]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (fullName.trim() || phoneNumber.trim()) {
        sessionStorage.setItem(
          'quick_reserve_contact',
          JSON.stringify({ fullName: fullName.trim(), phoneNumber: phoneNumber.trim() })
        );
      }
      const chosenSvc = services.find((s) => s.id === selectedServiceId);
      if (chosenSvc) {
        sessionStorage.setItem('booking_service', JSON.stringify(chosenSvc));
      }
    } catch {
      // ignore storage errors
    }

    const params = new URLSearchParams();
    if (selectedBranchId) params.set('branchId', selectedBranchId);
    if (selectedServiceId) params.set('serviceId', selectedServiceId);
    navigate(`/book?${params.toString()}`);
  };

  return (
    <section className="relative bg-brand-cream dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] py-20 px-6 lg:px-12 border-t border-[#EAE1D1] dark:border-[#2C2724] transition-colors duration-300" id="book">
      <div className="max-w-4xl mx-auto bg-gradient-to-br from-brand-cream-card to-[#F7EFE1] dark:from-[#181412] dark:to-[#140F0D] p-8 sm:p-12 rounded-3xl border border-[#EAE1D1] dark:border-[#2C2724] shadow-md">
        <div className="text-center max-w-xl mx-auto mb-8">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-amber-800 dark:text-[#D4AF37]">
            {isAm ? 'ፈጣን ቀጠሮ' : 'Quick Reservation'}
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold font-luxury text-stone-900 dark:text-[#FAF7F2] tracking-tight mt-1.5">
            {isAm ? 'ቀጠሮዎን ያስይዙ' : 'Book Your Visit'}
          </h2>
          <p className="text-stone-600 dark:text-stone-400 text-sm mt-2">
            {isAm
              ? 'ቅርንጫፍ እና አገልግሎት በመምረጥ ቀጠሮዎን በቀጥታ ያስይዙ።'
              : 'Select your preferred branch and service to choose an available time slot.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="quick-branch" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
              {isAm ? 'ቅርንጫፍ' : 'Preferred Branch'}
            </label>
            <select
              id="quick-branch"
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 dark:border-[#2C2724] focus:border-amber-600 dark:focus:border-[#D4AF37] focus:ring-1 focus:ring-amber-600 dark:focus:ring-[#D4AF37] text-sm bg-white dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] outline-none transition-all cursor-pointer"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="quick-service" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
              {isAm ? 'አገልግሎት' : 'Service'}
            </label>
            <select
              id="quick-service"
              value={selectedServiceId}
              onChange={(e) => setSelectedServiceId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 dark:border-[#2C2724] focus:border-amber-600 dark:focus:border-[#D4AF37] focus:ring-1 focus:ring-amber-600 dark:focus:ring-[#D4AF37] text-sm bg-white dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] outline-none transition-all cursor-pointer"
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {isAm && (s.nameAm || s.amharicName) ? s.nameAm || s.amharicName : s.name} — {Number(s.effectivePrice ?? s.basePrice).toLocaleString()} ETB
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="full-name" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
              {isAm ? 'ሙሉ ስም (አማራጭ)' : 'Full Name (Optional)'}
            </label>
            <input
              id="full-name"
              name="fullName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={isAm ? 'ለምሳሌ፡ ሰላም ታደሰ' : 'e.g. Selam Tadesse'}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 dark:border-[#2C2724] focus:border-amber-600 dark:focus:border-[#D4AF37] focus:ring-1 focus:ring-amber-600 dark:focus:ring-[#D4AF37] text-sm bg-white dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] outline-none transition-all"
            />
          </div>

          <div>
            <label htmlFor="phone-number" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
              {isAm ? 'ስልክ ቁጥር (አማራጭ)' : 'Phone Number (Optional)'}
            </label>
            <input
              id="phone-number"
              name="phoneNumber"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+251 9..."
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 dark:border-[#2C2724] focus:border-amber-600 dark:focus:border-[#D4AF37] focus:ring-1 focus:ring-amber-600 dark:focus:ring-[#D4AF37] text-sm bg-white dark:bg-[#0E0B09] text-stone-900 dark:text-[#FAF7F2] outline-none transition-all"
            />
          </div>

          <div className="sm:col-span-2 pt-2">
            <button
              type="submit"
              className="w-full py-3.5 rounded-xl text-sm font-bold text-stone-950 gold-gradient-btn tracking-wide shadow-md hover:opacity-95 transition cursor-pointer"
            >
              {isAm ? 'ቀጠሮ ይምረጡ →' : 'Continue to Time Selection →'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
