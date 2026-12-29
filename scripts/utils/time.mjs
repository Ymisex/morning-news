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

function periodOfDayZh(hour24) {
  if (hour24 < 5) return '凌晨';
  if (hour24 < 8) return '早上';
  if (hour24 < 12) return '上午';
  if (hour24 < 13) return '中午';
  if (hour24 < 18) return '下午';
  return '晚上';
}

function clockToSpokenZh(hour24, minute) {
  const period = periodOfDayZh(hour24);
  let h12 = hour24 % 12;
  if (h12 === 0) h12 = 12;
  const hZh = h12 === 2 ? '两' : intToChinese(h12);
  const mZh = minute === 0 ? '整' : (minute < 10 ? `零${intToChinese(minute)}分` : `${intToChinese(minute)}分`);
  return `${period}${hZh}点${mZh}`;
}

function getZoneParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'long',
  }).formatToParts(date);
  const pick = (type) => parts.find((p) => p.type === type)?.value || '';
  const hourRaw = Number(pick('hour'));
  return {
    year: Number(pick('year')),
    month: Number(pick('month')),
    day: Number(pick('day')),
    hourNum: hourRaw === 24 ? 0 : hourRaw,
    minuteNum: Number(pick('minute')),
    hour: String(hourRaw === 24 ? 0 : hourRaw).padStart(2, '0'),
    minute: pick('minute'),
    rawWeekday: pick('weekday'),
  };
}

/**
 * Returns local calendar date & weekday strictly in the configured timezone
 * (default: America/Los_Angeles / US Pacific Time), plus spoken three-zone
 * opening timestamp (US Pacific, US Eastern, Beijing).
 */
export function getLocalDateInfo(timezone = 'America/Los_Angeles', date = new Date(), forceWeekday = '') {
  const pt = getZoneParts(date, timezone);
  const et = getZoneParts(date, 'America/New_York');
  const bj = getZoneParts(date, 'Asia/Shanghai');

  const { year, month, day, hour, minute, rawWeekday } = pt;
  const weekdayEn = forceWeekday || rawWeekday;
  const weekdayZh = WEEKDAY_ZH[weekdayEn] || '今日';

  const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const displayDate = `${year}年${month}月${day}日`;
  const spokenDate = `${yearToChinese(year)}年${intToChinese(month)}月${intToChinese(day)}日`;
  const displayTime = `${hour}:${minute}`;

  const ptClock = clockToSpokenZh(pt.hourNum, pt.minuteNum);
  const etDatePrefix = et.month !== pt.month || et.day !== pt.day
    ? `${intToChinese(et.month)}月${intToChinese(et.day)}日`
    : '';
  const etClock = `${etDatePrefix}${clockToSpokenZh(et.hourNum, et.minuteNum)}`;
  const bjDatePrefix = bj.month !== pt.month || bj.day !== pt.day
    ? `${intToChinese(bj.month)}月${intToChinese(bj.day)}日`
    : '';
  const bjClock = `${bjDatePrefix}${clockToSpokenZh(bj.hourNum, bj.minuteNum)}`;
  const spokenMultiZone = `美西时间${spokenDate}${weekdayZh}${ptClock}，美东时间${etClock}，北京时间${bjClock}`;

  return {
    timezone,
    year,
    month,
    day,
    isoDate,
    displayDate,
    spokenDate,
    spokenMultiZone,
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
