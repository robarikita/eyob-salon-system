import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';

export const Footer: React.FC = () => {
  const { isDark } = useTheme();
  const { language } = useLanguage();
  const isAm = language === 'am';

  const scrollTo = (hash: string) => {
    if (hash === '#') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.querySelector(hash);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Reverse-themed footer:
  // - When site is in Dark Mode -> Light Mode palette (#F4EFE6 / #FFFDFB / stone-900)
  // - When site is in Light Mode -> Dark Mode palette (#0E0B09 / #181412 / #FAF7F2)
  const footerBg = isDark
    ? 'bg-[#F4EFE6] border-t border-[#EAE1D1] text-stone-600'
    : 'bg-[#0E0B09] border-t border-[#2C2724] text-stone-400';
  const dividerBorder = isDark ? 'border-[#EAE1D1]' : 'border-[#2C2724]';
  const brandColor = isDark ? 'text-amber-800' : 'text-[#D4AF37]';
  const headingColor = isDark ? 'text-stone-900' : 'text-[#FAF7F2]';
  const mutedText = isDark ? 'text-stone-600' : 'text-stone-400';
  const linkHover = isDark ? 'hover:text-amber-800' : 'hover:text-[#D4AF37]';

  return (
    <footer className={`${footerBg} pt-14 pb-8 text-xs transition-colors duration-300`} id="contact">
      <div className={`max-w-7xl mx-auto px-6 lg:px-12 grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b ${dividerBorder}`}>
        <div className="space-y-3 md:col-span-2">
          <div className="flex items-center gap-2">
            <span className={`${brandColor} font-luxury text-2xl font-bold`}>Eyob Beauty</span>
            <span className={isDark ? 'text-stone-400' : 'text-stone-600'}>|</span>
            <span className={`text-xs uppercase tracking-widest ${mutedText}`}>Salon &amp; Spa</span>
          </div>
          <p className={`${mutedText} max-w-sm text-xs leading-relaxed`}>
            {isAm
              ? 'በአዲስ አበባ በልዩ የፀጉር አሠራር፣ የቆዳ እንክብካቤ እና የውበት አገልግሎቶች በራስ መተማመንዎን ከፍ እናደርጋለን።'
              : 'Elevating self-confidence through bespoke hair styling, luxury skin care, and elevated glam in Addis Ababa.'}
          </p>
        </div>

        <div>
          <h4 className={`${headingColor} font-semibold mb-3`}>
            {isAm ? 'ፈጣን አሰሳ' : 'Quick Navigation'}
          </h4>
          <ul className="space-y-2">
            <li>
              <button
                type="button"
                onClick={() => scrollTo('#')}
                className={`${linkHover} transition-colors text-left`}
              >
                {isAm ? 'መነሻ' : 'Home'}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => scrollTo('#services')}
                className={`${linkHover} transition-colors text-left`}
              >
                {isAm ? 'አገልግሎቶች እና ዋጋ' : 'Services & Pricing'}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => scrollTo('#team')}
                className={`${linkHover} transition-colors text-left`}
              >
                {isAm ? 'ባለሙያዎቻችን' : 'Master Stylists'}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => scrollTo('#locations')}
                className={`${linkHover} transition-colors text-left`}
              >
                {isAm ? 'ቅርንጫፎች' : 'Branch Locations'}
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h4 className={`${headingColor} font-semibold mb-3`}>
            {isAm ? 'ያግኙን' : 'Contact Us'}
          </h4>
          <p className={mutedText}>Phone: +251 911 234 567</p>
          <p className={`${mutedText} mt-1`}>Email: contact@eyobbeauty.com</p>
          <p className={`${mutedText} mt-1`}>Addis Ababa, Ethiopia</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 lg:px-12 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p>
          {isAm
            ? '© 2026 ኢዮብ የውበት ሳሎን እና ስፓ። መብቱ በህግ የተጠበቀ ነው።'
            : '© 2026 Eyob Beauty Salon & Spa. All rights reserved.'}
        </p>
        <div className={`flex items-center space-x-6 ${mutedText}`}>
          <a href="#" className={`${linkHover} transition-colors`}>
            {isAm ? 'የግላዊነት ፖሊሲ' : 'Privacy Policy'}
          </a>
          <a href="#" className={`${linkHover} transition-colors`}>
            {isAm ? 'የአገልግሎት ውሎች' : 'Terms of Service'}
          </a>
          <a href="#" className={`${linkHover} transition-colors`}>
            {isAm ? 'ድጋፍ' : 'Support'}
          </a>
        </div>
      </div>
    </footer>
  );
};
