/**
 * Date, timezone, and billing-cycle calculation utilities.
 */

const isValidTimeZone = (tz) => {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const getDaysInMonth = (year, month) => {
  // month is 1-12; day 0 of next month gives last day of current month (handles leap years)
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
};

const isValidDateString = (dateStr) => {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m < 1 || m > 12) return false;
  const maxDay = getDaysInMonth(y, m);
  return d >= 1 && d <= maxDay;
};

const toUtcDateString = (date) => {
  const d = new Date(date);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const getUserLocalDateParts = (date = new Date(), timeZone = 'UTC') => {
  const tz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const d = new Date(date);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(d);
  const year = Number(parts.find((p) => p.type === 'year').value);
  const month = Number(parts.find((p) => p.type === 'month').value);
  const day = Number(parts.find((p) => p.type === 'day').value);
  const dateString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, dateString };
};

const getMonthRangeUTC = (year, month) => {
  const days = getDaysInMonth(year, month);
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month - 1, days, 23, 59, 59, 999));
  const mm = String(month).padStart(2, '0');
  const startStr = `${year}-${mm}-01`;
  const endStr = `${year}-${mm}-${String(days).padStart(2, '0')}`;
  return { start, end, startStr, endStr, daysInMonth: days };
};

/**
 * Convert a local wall-clock date/time in an IANA timezone to the exact UTC Date.
 */
const zonedDateTimeToUTC = (year, month, day, hour = 0, minute = 0, second = 0, ms = 0, timeZone = 'UTC') => {
  const tz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const targetUtc = Date.UTC(year, month - 1, day, hour, minute, second, ms);

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const getOffsetMs = (utcMs) => {
    const parts = formatter.formatToParts(new Date(utcMs));
    const y = Number(parts.find((p) => p.type === 'year').value);
    const m = Number(parts.find((p) => p.type === 'month').value);
    const d = Number(parts.find((p) => p.type === 'day').value);
    const h = Number(parts.find((p) => p.type === 'hour').value);
    const min = Number(parts.find((p) => p.type === 'minute').value);
    const s = Number(parts.find((p) => p.type === 'second').value);
    const localAsUtc = Date.UTC(y, m - 1, d, h, min, s, ms);
    return localAsUtc - utcMs;
  };

  // Two-pass convergence handles DST transitions accurately
  const firstGuess = targetUtc - getOffsetMs(targetUtc);
  const finalUtc = targetUtc - getOffsetMs(firstGuess);
  return new Date(finalUtc);
};

/**
 * Return exact UTC [start, end] instants for a user-local calendar month (year, month 1-12)
 * in the given IANA timezone, handling month/year transitions cleanly.
 */
const getMonthRangeInTimeZone = (year, month, timeZone = 'UTC') => {
  const tz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const daysInMonth = getDaysInMonth(year, month);
  const start = zonedDateTimeToUTC(year, month, 1, 0, 0, 0, 0, tz);

  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonthStart = zonedDateTimeToUTC(nextYear, nextMonth, 1, 0, 0, 0, 0, tz);
  const end = new Date(nextMonthStart.getTime() - 1);

  const mm = String(month).padStart(2, '0');
  const startStr = `${year}-${mm}-01`;
  const endStr = `${year}-${mm}-${String(daysInMonth).padStart(2, '0')}`;

  return { start, end, startStr, endStr, daysInMonth, timezone: tz };
};

/**
 * Advance a billing date by frequency ('weekly' | 'monthly' | 'yearly'),
 * preserving anchorDay (1-31) across month-ends and leap years.
 */
const advanceBillingDate = (currentDate, frequency, anchorDay) => {
  const d = new Date(currentDate);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1; // 1-12
  const day = anchorDay || d.getUTCDate();

  if (frequency === 'weekly') {
    const next = new Date(Date.UTC(year, month - 1, d.getUTCDate() + 7));
    return next;
  }

  if (frequency === 'monthly') {
    let targetMonth = month + 1;
    let targetYear = year;
    if (targetMonth > 12) {
      targetMonth = 1;
      targetYear += 1;
    }
    const maxDay = getDaysInMonth(targetYear, targetMonth);
    return new Date(Date.UTC(targetYear, targetMonth - 1, Math.min(day, maxDay)));
  }

  if (frequency === 'yearly') {
    const targetYear = year + 1;
    const maxDay = getDaysInMonth(targetYear, month);
    return new Date(Date.UTC(targetYear, month - 1, Math.min(day, maxDay)));
  }

  throw new Error(`Unsupported billing frequency: ${frequency}`);
};

/**
 * Count remaining days (inclusive of today) in (year, month) relative to user's local date.
 */
const countRemainingDaysInPeriod = (year, month, referenceDate = new Date(), timeZone = 'UTC') => {
  const daysInMonth = getDaysInMonth(year, month);
  const local = getUserLocalDateParts(referenceDate, timeZone);

  if (year > local.year || (year === local.year && month > local.month)) {
    return daysInMonth;
  }
  if (year < local.year || (year === local.year && month < local.month)) {
    return 0;
  }
  return Math.max(1, daysInMonth - local.day + 1);
};

module.exports = {
  isValidTimeZone,
  isValidDateString,
  getDaysInMonth,
  toUtcDateString,
  getUserLocalDateParts,
  getMonthRangeUTC,
  zonedDateTimeToUTC,
  getMonthRangeInTimeZone,
  advanceBillingDate,
  countRemainingDaysInPeriod,
};
