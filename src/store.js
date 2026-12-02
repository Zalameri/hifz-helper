// حفظ الحالة على الجهاز فقط (localStorage). لا حساب ولا سيرفر ولا بيانات تخرج من الجوال.
const KEY = 'hifz-helper:v1';

export function loadState(storage) {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s && s.version === 1 && Array.isArray(s.queue) && s.cards && s.log && s.settings ? s : null;
  } catch {
    return null;
  }
}

export function saveState(storage, state) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearState(storage) {
  try {
    storage.removeItem(KEY);
  } catch { /* ignore */ }
}

export function exportJson(state) {
  return JSON.stringify(state, null, 2);
}

export function importJson(text) {
  const s = JSON.parse(text);
  if (!s || s.version !== 1 || !Array.isArray(s.queue) || !s.cards || !s.log || !s.settings) {
    throw new Error('ملف غير صالح');
  }
  return s;
}
