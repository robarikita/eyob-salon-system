import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';

interface BookingStepperProps {
  currentStep: 1 | 2 | 3;
  onBeforeNavigate?: (targetStep: 1 | 2 | 3) => void;
  onStepSelect?: (step: 1 | 2 | 3) => void;
  canAccessSchedule?: boolean;
  canAccessReview?: boolean;
}

export const BookingStepper: React.FC<BookingStepperProps> = ({
  currentStep,
  onBeforeNavigate,
  onStepSelect,
  canAccessSchedule,
  canAccessReview,
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const hasServices =
    canAccessSchedule ??
    (Boolean(sessionStorage.getItem('booking_services')) ||
      Boolean(sessionStorage.getItem('booking_service')));
  const hasSlot = canAccessReview ?? Boolean(sessionStorage.getItem('booking_slot'));

  const handleStepClick = (step: 1 | 2 | 3, path: string, enabled: boolean) => {
    if (!enabled) return;
    if (onBeforeNavigate) {
      onBeforeNavigate(step);
    }
    if (onStepSelect) {
      onStepSelect(step);
      return;
    }
    if (step === currentStep) return;
    navigate(path);
  };

  const steps: Array<{
    num: 1 | 2 | 3;
    label: string;
    path: string;
    enabled: boolean;
  }> = [
    {
      num: 1,
      label: isAm ? 'አገልግሎት' : 'Services',
      path: '/book',
      enabled: true,
    },
    {
      num: 2,
      label: isAm ? 'ቀጠሮ ሰዓት' : 'Schedule',
      path: '/book',
      enabled: currentStep >= 2 || hasServices,
    },
    {
      num: 3,
      label: isAm ? 'ማጠቃለያ እና ክፍያ' : 'Review & Payment',
      path: '/book',
      enabled: currentStep >= 3 || (hasServices && hasSlot),
    },
  ];

  return (
    <div className="sticky top-16 z-30 bg-[#F4EFE6]/95 dark:bg-[#0B0B0D]/95 backdrop-blur-md border-b border-[#EAE1D1] dark:border-white/10 text-stone-900 dark:text-[#FAF7F2] px-4 lg:px-12 py-3 shadow-sm dark:shadow-md transition-colors duration-300">
      <div className="max-w-7xl mx-auto flex items-center justify-between text-xs font-semibold">
        {steps.map((step) => {
          const isCurrent = step.num === currentStep;
          const isCompleted = step.num < currentStep;
          const isClickable = step.enabled && (!isCurrent || Boolean(onStepSelect));

          return (
            <button
              key={step.num}
              type="button"
              disabled={!isClickable}
              onClick={() => handleStepClick(step.num, step.path, isClickable)}
              className={`flex items-center gap-2 transition ${
                isCurrent
                  ? 'text-amber-800 dark:text-[#D4AF37] cursor-pointer'
                  : isCompleted || isClickable
                  ? 'text-stone-700 dark:text-stone-200 hover:text-amber-800 dark:hover:text-[#D4AF37] cursor-pointer'
                  : 'text-stone-400 dark:text-stone-500 cursor-not-allowed'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold transition ${
                  isCurrent
                    ? 'bg-[#D4AF37] text-[#0E0B09]'
                    : isCompleted
                    ? 'bg-emerald-700 dark:bg-emerald-800 text-white dark:text-emerald-200 border border-emerald-500/40'
                    : 'bg-[#EAE1D1] dark:bg-[#2C2724] text-stone-600 dark:text-stone-400'
                }`}
              >
                {isCompleted ? '✓' : step.num}
              </span>
              <span className={isCurrent ? 'inline' : 'hidden sm:inline'}>
                {step.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
