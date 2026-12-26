/**
 * UTC-safe anchored date rollover utilities.
 * Ensures monthly/quarterly/yearly recurrences keep their original day-of-month
 * (e.g. Jan 31 -> Feb 28 -> Mar 31 -> Apr 30 -> May 31, and Feb 29 leap year -> Feb 28 -> Feb 29).
 */

export function getDaysInMonthUTC(year, monthIndex) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function normalizeAnchorDay(anchorDay, fallbackDate) {
  const num = Number(anchorDay);
  if (Number.isInteger(num) && num >= 1 && num <= 31) {
    return num;
  }
  const d = new Date(fallbackDate || Date.now());
  return isNaN(d.getTime()) ? 1 : d.getUTCDate();
}

export function addMonthsAnchoredUTC(dateVal, monthsToAdd, anchorDay = null) {
  const base = new Date(dateVal);
  const resolvedAnchor = normalizeAnchorDay(anchorDay, base);
  const totalMonths = base.getUTCFullYear() * 12 + base.getUTCMonth() + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const clampedDay = Math.min(resolvedAnchor, getDaysInMonthUTC(targetYear, targetMonth));

  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      clampedDay,
      base.getUTCHours(),
      base.getUTCMinutes(),
      base.getUTCSeconds(),
      base.getUTCMilliseconds()
    )
  );
}

export function advanceDateByFrequency(dateVal, frequency, { anchorDay = null, advancePastNow = false } = {}) {
  const start = new Date(dateVal || Date.now());
  const resolvedAnchor = normalizeAnchorDay(anchorDay, start);

  const step = (d) => {
    if (frequency === 'daily') {
      const next = new Date(d);
      next.setUTCDate(next.getUTCDate() + 1);
      return next;
    }
    if (frequency === 'weekly') {
      const next = new Date(d);
      next.setUTCDate(next.getUTCDate() + 7);
      return next;
    }
    if (frequency === 'biweekly') {
      const next = new Date(d);
      next.setUTCDate(next.getUTCDate() + 14);
      return next;
    }
    if (frequency === 'quarterly') {
      return addMonthsAnchoredUTC(d, 3, resolvedAnchor);
    }
    if (frequency === 'yearly') {
      return addMonthsAnchoredUTC(d, 12, resolvedAnchor);
    }
    return addMonthsAnchoredUTC(d, 1, resolvedAnchor);
  };

  let next = step(start);
  if (advancePastNow) {
    const now = Date.now();
    let safety = 0;
    while (next.getTime() <= now && safety < 240) {
      next = step(next);
      safety += 1;
    }
  }
  return next;
}
