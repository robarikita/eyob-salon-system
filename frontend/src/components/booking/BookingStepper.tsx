import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';

interface BookingStepperProps {
  currentStep: 1 | 2 | 3;
  onBeforeNavigate?: (targetStep: 1 | 2 | 3) => void;
}

export const BookingStepper: React.FC<BookingStepperProps> = ({
  currentStep,
  onBeforeNavigate,
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const hasServices =
    Boolean(sessionStorage.getItem('booking_services')) ||
    Boolean(sessionStorage.getItem('booking_service'));
  const hasSlot = Boolean(sessionStorage.getItem('booking_slot'));

  const handleStepClick = (step: 1 | 2 | 3, path: string, enabled: boolean) => {
    if (!enabled || step === currentStep) return;
    if (onBeforeNavigate) {
      onBeforeNavigate(step);
    }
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
      path: '/book/datetime',
      enabled: currentStep >= 2 || hasServices,
    },
    {
      num: 3,
      label: isAm ? 'ማጠቃለያ' : 'Review',
      path: '/book/review',
      enabled: currentStep >= 3 || (hasServices && hasSlot),
    },
  ];

  return (
    <div className="sticky top-16 z-30 bg-[#0B0B0D]/95 backdrop-blur-md border-b border-white/10 text-[#FAF7F2] px-4 lg:px-12 py-3 shadow-md">
      <div className="max-w-7xl mx-auto flex items-center justify-between text-xs font-semibold">
        {steps.map((step) => {
          const isCurrent = step.num === currentStep;
          const isCompleted = step.num < currentStep;
          const isClickable = step.enabled && !isCurrent;

          return (
            <button
              key={step.num}
              type="button"
              disabled={!isClickable}
              onClick={() => handleStepClick(step.num, step.path, isClickable)}
              className={`flex items-center gap-2 transition ${
                isCurrent
                  ? 'text-[#D4AF37] cursor-default'
                  : isCompleted || isClickable
                  ? 'text-stone-200 hover:text-[#D4AF37] cursor-pointer'
                  : 'text-stone-500 cursor-not-allowed'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold transition ${
                  isCurrent
                    ? 'bg-[#D4AF37] text-[#0E0B09]'
                    : isCompleted
                    ? 'bg-emerald-800 text-emerald-200 border border-emerald-500/40'
                    : 'bg-[#2C2724] text-stone-400'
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

