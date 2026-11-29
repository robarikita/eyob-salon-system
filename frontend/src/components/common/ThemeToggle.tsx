import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';

interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { isDark, toggleTheme } = useTheme();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const label = isDark
    ? isAm
      ? 'ወደ ብርሃን ገጽታ ቀይር'
      : 'Switch to Light Mode'
    : isAm
    ? 'ወደ ጨለማ ገጽታ ቀይር'
    : 'Switch to Dark Mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors cursor-pointer ${
        isDark
          ? 'bg-[#181412] border-[#D4AF37]/25 text-[#D4AF37] hover:border-[#D4AF37]/60'
          : 'bg-[#FFFDFB] border-[#EAE1D1] text-amber-800 hover:border-amber-600/50 shadow-sm'
      } ${className}`}
    >
      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
};

export default ThemeToggle;

