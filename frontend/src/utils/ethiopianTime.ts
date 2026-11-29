/**
 * Ethiopian Time (EAT / Local Time) Formatter
 * Converts 24-hour "HH:mm" or Date/ISO strings into Ethiopian clock format alongside
 * international 12h time, while preserving underlying 24h/ISO payloads for the API.
 *
 * Mapping:
 *  06:00 -> 12:00 Morning / ጠዋት
 *  07:00 -> 1:00 Morning / ጠዋት
 *  12:00 -> 6:00 Midday / ቀን
 *  13:00 -> 7:00 Midday / ከሰዓት
 *  18:00 -> 12:00 Evening / ማታ
 *  19:00 -> 1:00 Evening / ማታ
 */
export function formatEthiopianTime(
  input: string | Date | undefined | null,
  language: 'en' | 'am' = 'en'
): string {
  if (!input) return '--:--';

  let hours24 = 0;
  let minutes = 0;

  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return '--:--';
    hours24 = input.getHours();
    minutes = input.getMinutes();
  } else if (/^\d{1,2}:\d{2}/.test(input.trim())) {
    const parts = input.trim().split(':');
    hours24 = Number(parts[0]);
    minutes = Number(parts[1]);
  } else {
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) return String(input);
    hours24 = parsed.getHours();
    minutes = parsed.getMinutes();
  }

  const minStr = String(minutes).padStart(2, '0');

  // International 12h representation
  const intlSuffix = hours24 >= 12 ? 'PM' : 'AM';
  const intlHour = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const intlStr = `${intlHour}:${minStr} ${intlSuffix}`;

  // Ethiopian clock calculation (offset by -6 hours)
  const ethOffset = (hours24 - 6 + 24) % 24;
  const ethHour12 = ethOffset % 12 === 0 ? 12 : ethOffset % 12;

  let periodEn = 'Morning';
  let periodAm = 'ጠዋት';

  if (hours24 >= 6 && hours24 < 12) {
    periodEn = 'Morning';
    periodAm = 'ጠዋት';
  } else if (hours24 >= 12 && hours24 < 15) {
    periodEn = 'Midday';
    periodAm = 'ቀን';
  } else if (hours24 >= 15 && hours24 < 18) {
    periodEn = 'Afternoon';
    periodAm = 'ከሰዓት';
  } else if (hours24 >= 18 && hours24 < 22) {
    periodEn = 'Evening';
    periodAm = 'ማታ';
  } else {
    periodEn = 'Night';
    periodAm = 'ሌሊት';
  }

  if (language === 'am') {
    return `${periodAm} ${ethHour12}:${minStr} (${intlStr})`;
  }
  return `${ethHour12}:${minStr} ${periodEn} (${intlStr})`;
}

export function formatEthiopianTimeRange(
  start: string | Date | undefined | null,
  end: string | Date | undefined | null,
  language: 'en' | 'am' = 'en'
): string {
  return `${formatEthiopianTime(start, language)} – ${formatEthiopianTime(end, language)}`;
}

