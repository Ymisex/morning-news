const CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

export function intToChinese(num) {
  const n = Math.floor(Math.abs(Number(num)));
  if (!Number.isFinite(n)) return '';
  if (n < 10) return CN_DIGITS[n];
  if (n < 20) return n === 10 ? '十' : `十${CN_DIGITS[n % 10]}`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return `${CN_DIGITS[tens]}十${ones ? CN_DIGITS[ones] : ''}`;
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rest = n % 100;
    if (rest === 0) return `${CN_DIGITS[hundreds]}百`;
    if (rest < 10) return `${CN_DIGITS[hundreds]}百零${CN_DIGITS[rest]}`;
    if (rest < 20) return `${CN_DIGITS[hundreds]}百一${intToChinese(rest)}`;
    return `${CN_DIGITS[hundreds]}百${intToChinese(rest)}`;
  }
  return String(n)
    .split('')
    .map((d) => CN_DIGITS[Number(d)] ?? d)
    .join('');
}

export function yearToChinese(year) {
  return String(year)
    .split('')
    .map((d) => CN_DIGITS[Number(d)] ?? d)
    .join('');
}

const WEEKDAY_ZH = {
  Monday: '星期一',
  Tuesday: '星期二',
  Wednesday: '星期三',
  Thursday: '星期四',
  Friday: '星期五',
  Saturday: '星期六',
  Sunday: '星期日',
};

/**
 * Returns local calendar date & weekday strictly in the configured timezone
 * (default: America/Los_Angeles / San Francisco time).
 */
export function getLocalDateInfo(timezone = 'America/Los_Angeles', date = new Date(), forceWeekday = '') {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'long',
  }).formatToParts(date);

  const pick = (type) => parts.find((p) => p.type === type)?.value || '';
  const year = Number(pick('year'));
  const month = Number(pick('month'));
  const day = Number(pick('day'));
  const hour = pick('hour');
  const minute = pick('minute');
  const rawWeekday = pick('weekday');
  const weekdayEn = forceWeekday || rawWeekday;
  const weekdayZh = WEEKDAY_ZH[weekdayEn] || '今日';

  const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const displayDate = `${year}年${month}月${day}日`;
  const spokenDate = `${yearToChinese(year)}年${intToChinese(month)}月${intToChinese(day)}日`;
  const displayTime = `${hour}:${minute}`;

  return {
    timezone,
    year,
    month,
    day,
    isoDate,
    displayDate,
    spokenDate,
    displayTime,
    weekdayEn,
    weekdayZh,
    isSaturday: weekdayEn === 'Saturday',
    isSunday: weekdayEn === 'Sunday',
  };
}

export function subtractDaysIso(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - days);
  return dt.toISOString().slice(0, 10);
}
