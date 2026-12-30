// Shared IST (Asia/Kolkata, UTC+05:30, no DST) date/time helpers.
// All business dates (menus, orders, paused dates) are stored as IST YYYY-MM-DD.

const IST_OFFSET_MS = 330 * 60 * 1000; // UTC+05:30
const PAUSE_CUTOFF = '09:30';
const PAUSE_CUTOFF_MINUTES = 9 * 60 + 30; // 09:30 AM IST

const MONTHS = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
};

// Returns the IST calendar date for a given instant as YYYY-MM-DD.
const getISTDate = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
};

// Returns the IST wall-clock time for a given instant as HH:MM (24-hour).
const getISTTime = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(11, 16);
};

// Minutes elapsed since IST midnight (0-1439).
const getISTMinutes = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
};

const isValidISODate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
};

// Converts a stored/legacy date value to IST YYYY-MM-DD.
// Accepts ISO dates (YYYY-MM-DD), legacy Date.prototype.toDateString()
// strings ("Mon Dec 25 2026"), and other parseable date strings.
const toISODate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return getISTDate(value);
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return isValidISODate(str) ? str : null;

  // Legacy toDateString() format: "Mon Dec 25 2026"
  const legacy = str.match(/^[A-Za-z]{3}\s+([A-Za-z]{3})\s+(\d{1,2})\s+(\d{4})$/);
  if (legacy) {
    const month = MONTHS[legacy[1].toLowerCase()];
    if (!month) return null;
    const iso = `${legacy[3]}-${month}-${String(legacy[2]).padStart(2, '0')}`;
    return isValidISODate(iso) ? iso : null;
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) return getISTDate(parsed);
  return null;
};

// True when any paused date entry (ISO or legacy toDateString) matches dateISO.
const isPausedOnDate = (pausedDates, dateISO) => {
  const target = toISODate(dateISO);
  if (!target || !Array.isArray(pausedDates)) return false;
  return pausedDates.some((entry) => toISODate(entry) === target);
};

// Canonicalizes paused dates to IST YYYY-MM-DD, dropping invalid entries and duplicates.
const normalizePausedDates = (pausedDates) => {
  if (!Array.isArray(pausedDates)) return [];
  const seen = new Set();
  const result = [];
  for (const entry of pausedDates) {
    const iso = toISODate(entry);
    if (iso && !seen.has(iso)) {
      seen.add(iso);
      result.push(iso);
    }
  }
  return result;
};

// True when the current IST time is at/after the given cutoff ("HH:MM", default 09:30).
const isPastISTCutoff = (cutoff = PAUSE_CUTOFF, date = new Date()) => {
  const [h, m] = String(cutoff).split(':').map(Number);
  const cutoffMinutes = (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  const nowMinutes = getISTMinutes(date);
  if (nowMinutes === null) return false;
  return nowMinutes >= cutoffMinutes;
};

// Pause/resume for today closes at 09:30 AM IST by default.
const isPastPauseCutoff = (date = new Date()) => {
  const nowMinutes = getISTMinutes(date);
  if (nowMinutes === null) return false;
  return nowMinutes >= PAUSE_CUTOFF_MINUTES;
};

// Formats an HH:MM cutoff as e.g. "09:30 AM IST".
const formatCutoffLabel = (cutoff = PAUSE_CUTOFF) => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(cutoff || ''));
  if (!match) return `${PAUSE_CUTOFF} AM IST`;
  const hour = Number(match[1]);
  const minutes = match[2];
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${String(hour12).padStart(2, '0')}:${minutes} ${suffix} IST`;
};

module.exports = {
  IST_OFFSET_MS,
  PAUSE_CUTOFF,
  PAUSE_CUTOFF_MINUTES,
  getISTDate,
  getISTTime,
  getISTMinutes,
  isValidISODate,
  toISODate,
  isPausedOnDate,
  normalizePausedDates,
  isPastISTCutoff,
  isPastPauseCutoff,
  formatCutoffLabel
};
