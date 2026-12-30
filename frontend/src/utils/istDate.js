// IST (Asia/Kolkata, UTC+05:30, no DST) helpers for business dates (YYYY-MM-DD).
const IST_OFFSET_MS = 330 * 60 * 1000;
export const PAUSE_CUTOFF = '09:30';
export const PAUSE_CUTOFF_LABEL = '09:30 AM IST';
export const PAUSE_CUTOFF_MINUTES = 9 * 60 + 30;

const CUTOFF_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const getISTDate = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
};

export const getISTMinutes = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
};

export const formatCutoffLabel = (cutoff = PAUSE_CUTOFF) => {
  const match = CUTOFF_RE.exec(String(cutoff || ''));
  if (!match) return PAUSE_CUTOFF_LABEL;
  const hour = Number(match[1]);
  const minutes = match[2];
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${String(hour12).padStart(2, '0')}:${minutes} ${suffix} IST`;
};

const cutoffToMinutes = (cutoff) => {
  const match = CUTOFF_RE.exec(String(cutoff || ''));
  if (!match) return PAUSE_CUTOFF_MINUTES;
  return Number(match[1]) * 60 + Number(match[2]);
};

export const isPastPauseCutoff = (cutoff = PAUSE_CUTOFF, date = new Date()) => {
  // Backwards-compatible: if a Date is passed directly, use the default 09:30 cutoff.
  if (cutoff instanceof Date) {
    const minutes = getISTMinutes(cutoff);
    return minutes !== null && minutes >= PAUSE_CUTOFF_MINUTES;
  }
  const minutes = getISTMinutes(date);
  return minutes !== null && minutes >= cutoffToMinutes(cutoff);
};

const MONTHS = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
};

const isValidISODate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
};

// Accepts ISO YYYY-MM-DD and legacy Date.prototype.toDateString() ("Mon Dec 25 2026") entries.
export const toISODate = (value) => {
  if (!value) return null;
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return isValidISODate(str) ? str : null;
  const legacy = str.match(/^[A-Za-z]{3}\s+([A-Za-z]{3})\s+(\d{1,2})\s+(\d{4})$/);
  if (legacy) {
    const month = MONTHS[legacy[1].toLowerCase()];
    if (!month) return null;
    const iso = `${legacy[3]}-${month}-${String(legacy[2]).padStart(2, '0')}`;
    return isValidISODate(iso) ? iso : null;
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : getISTDate(parsed);
};

export const isPausedOnDate = (pausedDates, dateISO) => {
  const target = toISODate(dateISO);
  if (!target || !Array.isArray(pausedDates)) return false;
  return pausedDates.some((entry) => toISODate(entry) === target);
};

export const normalizePausedDates = (pausedDates) => {
  if (!Array.isArray(pausedDates)) return [];
  const seen = new Set();
  const result = [];
  pausedDates.forEach((entry) => {
    const iso = toISODate(entry);
    if (iso && !seen.has(iso)) {
      seen.add(iso);
      result.push(iso);
    }
  });
  return result;
};

export const removePausedDate = (pausedDates, dateISO) => {
  const target = toISODate(dateISO);
  if (!target || !Array.isArray(pausedDates)) return [];
  return pausedDates.filter((entry) => toISODate(entry) !== target);
};
