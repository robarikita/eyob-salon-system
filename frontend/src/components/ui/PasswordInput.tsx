import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  containerClassName?: string;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  className = '',
  containerClassName = '',
  ...props
}) => {
  const [visible, setVisible] = useState(false);
  const { language } = useLanguage();
  const isAm = language === 'am';

  const ariaLabel = visible
    ? isAm
      ? 'የይለፍ ቃል ደብቅ'
      : 'Hide password'
    : isAm
    ? 'የይለፍ ቃል አሳይ'
    : 'Show password';

  return (
    <div className={`relative ${containerClassName}`}>
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={`${className} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={ariaLabel}
        title={ariaLabel}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E7E73] hover:text-[#D4AF37] transition-colors cursor-pointer flex items-center justify-center"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
};

