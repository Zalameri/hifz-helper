// تذكير يومي. المتصفح لا يسمح لتطبيق ويب بإرسال تنبيه وهو مغلق بشكل موثوق،
// لذلك يظهر التذكير عندما يكون التطبيق مفتوحًا (أو في الخلفية) بعد الوقت المختار،
// وتُحدَّث شارة الأيقونة بعدد الوحدات المستحقة حيث يدعمها الجهاز.
export const DEFAULT_REMINDER = { enabled: false, time: '17:00', last: '' };

export function normalizeTime(t) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t ?? '').trim());
  if (!m) return null;
  const h = +m[1], min = +m[2];
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

export function getReminder(settings) {
  const r = { ...DEFAULT_REMINDER, ...(settings && settings.reminder) };
  r.enabled = r.enabled === true;
  r.time = normalizeTime(r.time) || DEFAULT_REMINDER.time;
  r.last = typeof r.last === 'string' ? r.last : '';
  return r;
}

// today = 'YYYY-MM-DD' (محلي)، nowMinutes = دقائق منذ منتصف الليل (محلي)
export function isReminderDue(reminder, today, nowMinutes, dueCount) {
  if (!reminder.enabled || dueCount <= 0 || reminder.last === today) return false;
  const [h, m] = reminder.time.split(':').map(Number);
  return nowMinutes >= h * 60 + m;
}

export function reminderText(dueCount) {
  return dueCount === 1 ? 'عندك وحدة واحدة اليوم في مساعد الحفظ' : `عندك ${dueCount} وحدات اليوم في مساعد الحفظ`;
}

export function withReminder(state, patch) {
  return { ...state, settings: { ...state.settings, reminder: { ...getReminder(state.settings), ...patch } } };
}
