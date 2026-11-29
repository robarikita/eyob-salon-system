import React from 'react';
import { QrCode, MapPin, Clock, Sparkles } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { formatEthiopianTime } from '../../utils/ethiopianTime';

interface BookingQrPassProps {
  bookingId: string;
  bookingNumber: string;
  branchName?: string;
  startTime?: string;
  specialistName?: string;
  serviceName?: string;
  compact?: boolean;
}

/**
 * Deterministic 21x21 QR-style Finder + Payload Matrix SVG generator
 * (works 100% offline with zero external network dependencies).
 */
function buildDeterministicMatrix(payload: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (top: number, left: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[top + r][left + c] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic payload hash bits
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 8 && c < 8) ||
        (r < 8 && c >= size - 8) ||
        (r >= size - 8 && c < 8) ||
        r === 6 ||
        c === 6;
      if (inFinder) continue;

      const idx = r * size + c;
      const charCode = payload.charCodeAt(idx % payload.length) || 0;
      const mixed = (hash ^ (charCode * (idx + 17)) ^ (r * 31 + c * 13)) >>> 0;
      grid[r][c] = (mixed & 1) === 1;
    }
  }

  return grid;
}

export const BookingQrPass: React.FC<BookingQrPassProps> = ({
  bookingId,
  bookingNumber,
  branchName,
  startTime,
  specialistName,
  serviceName,
  compact = false,
}) => {
  const { language } = useLanguage();
  const isAm = language === 'am';

  const qrPayload = `EYOB:${bookingNumber}:${bookingId}`;
  const matrix = buildDeterministicMatrix(qrPayload);

  const timeFormatted = startTime ? formatEthiopianTime(startTime, language) : null;
  const dateFormatted = startTime
    ? new Date(startTime).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <div
      className={`rounded-2xl bg-gradient-to-br from-[#181412] to-[#0E0B09] text-[#FAF7F2] border border-[#D4AF37]/40 shadow-xl ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex flex-col sm:flex-row items-center gap-5">
        {/* Crisp White-Backed SVG QR Matrix */}
        <div className="p-2.5 rounded-xl bg-white shadow-inner shrink-0">
          <svg
            viewBox="0 0 21 21"
            className={compact ? 'w-24 h-24' : 'w-32 h-32'}
            shapeRendering="crispEdges"
            aria-label={`QR Pass for ${bookingNumber}`}
          >
            <rect width="21" height="21" fill="#FFFFFF" />
            {matrix.map((row, r) =>
              row.map((cell, c) =>
                cell ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0E0B09" /> : null
              )
            )}
          </svg>
        </div>

        {/* Pass Metadata */}
        <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <QrCode className="w-4 h-4 text-[#D4AF37]" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              {isAm ? 'ዲጂታል የመግቢያ ካርድ' : 'Digital Salon Pass'}
            </span>
          </div>

          <p className="font-mono text-lg font-bold text-[#FAF7F2] tracking-wider">
            #{bookingNumber}
          </p>

          <div className="space-y-1 text-xs text-stone-300">
            {serviceName && (
              <p className="flex items-center justify-center sm:justify-start gap-1.5 font-semibold text-[#FAF7F2] truncate">
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span className="truncate">{serviceName}</span>
              </p>
            )}
            {timeFormatted && (
              <p className="flex items-center justify-center sm:justify-start gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span>
                  {dateFormatted} · {timeFormatted}
                </span>
              </p>
            )}
            {branchName && (
              <p className="flex items-center justify-center sm:justify-start gap-1.5 text-stone-400">
                <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span>
                  {branchName}
                  {specialistName ? ` · ${specialistName}` : ''}
                </span>
              </p>
            )}
          </div>

          <p className="text-[10px] text-stone-400 pt-1">
            {isAm
              ? 'ሳሎን ሲደርሱ ለመቀበያ ባለሙያው ይህን QR ኮድ ያሳዩ'
              : 'Present this QR pass at reception for instant check-in'}
          </p>
        </div>
      </div>
    </div>
  );
};

