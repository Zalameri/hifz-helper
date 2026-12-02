// تواريخ بصيغة YYYY-MM-DD (بالتوقيت المحلي) وحساب الأيام بدون مشاكل المناطق الزمنية.
const MS_DAY = 86400000;

export function parseDay(s) {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function formatDay(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

export function addDays(day, n) {
  return formatDay(parseDay(day) + n * MS_DAY);
}

export function diffDays(a, b) {
  return Math.round((parseDay(a) - parseDay(b)) / MS_DAY);
}

export function todayLocal(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
