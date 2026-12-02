import { SURAHS } from './surahs.js';
import { todayLocal } from './dates.js';
import { createState, buildSession, markMemorised, gradeReview, progress, unitLabel } from './plan.js';
import { loadState, saveState, clearState, exportJson, importJson } from './store.js';
import { demoState } from './demo.js';

const $ = (s) => document.querySelector(s);
const app = $('#app');
let state = loadState(localStorage);
let tab = 'today';
const today = () => todayLocal();

// كل النصوص تدخل كنصوص DOM عادية (بدون HTML خام) فلا يوجد XSS حتى لو استُورد ملف ملغوم.
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const k of kids.flat()) e.append(k);
  return e;
}
const commit = (next) => { state = next; saveState(localStorage, state); render(); };

function surahOptions(sel, def) {
  SURAHS.forEach(([n], i) => sel.append(el('option', { value: i + 1, ...(i + 1 === def ? { selected: '' } : {}) }, `${i + 1}. ${n}`)));
}

function viewSetup() {
  const first = el('select', { id: 'first' }); surahOptions(first, 78);
  const last = el('select', { id: 'last' }); surahOptions(last, 114);
  const dir = el('select', { id: 'dir' }, el('option', { value: 'desc' }, 'من الأخيرة إلى الأولى (مثل جزء عمّ)'), el('option', { value: 'asc' }, 'بترتيب المصحف'));
  const size = el('input', { id: 'size', type: 'number', min: 1, max: 20, value: 5, inputmode: 'numeric' });
  const per = el('input', { id: 'per', type: 'number', min: 1, max: 5, value: 1, inputmode: 'numeric' });
  return el('section', {},
    el('div', { class: 'card' }, el('h2', {}, 'ابدئي خطتك'), el('p', { class: 'mut' }, 'اختاري السور التي تريدين حفظها. التطبيق يقسمها إلى وحدات صغيرة ويجدول مراجعتها. لا يعرض نص القرآن: احفظي من المصحف.'),
      el('label', {}, 'من سورة'), first, el('label', {}, 'إلى سورة'), last, el('label', {}, 'الترتيب'), dir,
      el('label', {}, 'عدد آيات الوحدة'), size, el('label', {}, 'وحدات جديدة في اليوم'), per,
      el('button', { class: 'main', onclick: () => {
        const a = +first.value, b = +last.value;
        if (a > b) { alert('اختاري سورة البداية قبل سورة النهاية'); return; }
        commit(createState({ firstSurah: a, lastSurah: b, direction: dir.value, today: today(), settings: { unitSize: +size.value || 5, newPerDay: +per.value || 1 } }));
      } }, 'ابدأ الخطة')),
    el('button', { class: 'main', style: 'background:var(--gold)', onclick: () => commit(demoState(today())) }, 'جرّبي بيانات تجريبية'));
}

function viewToday() {
  const s = buildSession(state, today());
  const out = [];
  if (s.newBlocked) out.push(el('div', { class: 'card warn' }, `عندك ${s.backlog} وحدات تنتظر المراجعة. أوقفنا الحفظ الجديد اليوم حتى تنتهي المراجعة، فالمحفوظ القديم أهم.`));
  if (s.newUnits.length) {
    out.push(el('h2', {}, 'حفظ جديد'));
    for (const u of s.newUnits) out.push(el('div', { class: 'card' }, el('div', { class: 'unit' }, unitLabel(u)), el('div', { class: 'mut' }, 'اقرئيها وكرريها من المصحف حتى تثبت'),
      el('button', { class: 'main', onclick: () => commit(markMemorised(state, u, today())) }, 'حفظتها ✓')));
  }
  if (s.reviews.length) {
    out.push(el('h2', {}, `مراجعة (${s.reviews.length})`));
    for (const r of s.reviews) {
      const g = (q) => () => commit(gradeReview(state, r.id, q, today()));
      out.push(el('div', { class: 'card' }, el('div', { class: 'unit' }, unitLabel(r)), el('div', { class: 'mut' }, 'سمّعي من الذاكرة ثم قيّمي نفسك'),
        el('div', { class: 'row' }, el('button', { class: 'forgot', onclick: g(1) }, 'نسيتها'), el('button', { onclick: g(3) }, 'صعبة'), el('button', { onclick: g(4) }, 'جيدة'), el('button', { onclick: g(5) }, 'ممتازة'))));
    }
  }
  if (!s.newUnits.length && !s.reviews.length) {
    out.push(el('div', { class: 'card empty' }, s.remainingNew ? 'خلصتِ اليوم 🌿 جزاك الله خيرًا. ارجعي بكرة.' : 'ما بقي شيء في الخطة 🎉 أضيفي سورًا جديدة من الإعدادات.'));
  }
  return el('section', {}, out);
}

function viewProgress() {
  const p = progress(state, today());
  return el('section', {},
    el('div', { class: 'card' }, el('div', { class: 'unit' }, `${p.percent}%`), el('div', { class: 'bar' }, el('i', { style: `width:${p.percent}%` })),
      el('p', { class: 'mut' }, `${p.ayahs} من ${p.totalAyahs} آية في الخطة (${p.units} من ${p.totalUnits} وحدة)`)),
    el('div', { class: 'card' }, `الأيام المتتالية: ${p.streak}`),
    el('div', { class: 'card' }, `مراجعات متأخرة: ${p.overdue} · وحدات ضعيفة: ${p.weak}`),
    el('div', { class: 'card' }, `بهذا الإيقاع تنتهي الخطة بعد حوالي ${p.daysToFinish} يومًا (تقدير: مع استمرار الحفظ الجديد يوميًا).`));
}

function viewSettings() {
  const file = el('input', { type: 'file', accept: 'application/json', 'aria-label': 'استيراد نسخة احتياطية' });
  file.addEventListener('change', async () => {
    try { commit(importJson(await file.files[0].text())); } catch { alert('الملف غير صالح'); }
  });
  return el('section', {},
    el('div', { class: 'card' }, el('h2', {}, 'نسخة احتياطية'), el('p', { class: 'mut' }, 'بياناتك على هذا الجوال فقط. صدّريها لتنقليها لجهاز آخر.'),
      el('button', { class: 'main', onclick: () => {
        const a = el('a', { href: URL.createObjectURL(new Blob([exportJson(state)], { type: 'application/json' })), download: 'hifz-helper-backup.json' });
        a.click();
      } }, 'تصدير'), el('label', {}, 'استيراد'), file),
    el('div', { class: 'card' }, el('h2', {}, 'خطة جديدة'), el('p', { class: 'mut' }, 'يحذف خطتك وتقدمك الحاليين من هذا الجهاز.'),
      el('button', { class: 'main', style: 'background:var(--bad)', onclick: () => { if (confirm('تأكيد: حذف الخطة الحالية؟')) { clearState(localStorage); state = null; render(); } } }, 'حذف الخطة والبدء من جديد')),
    el('p', { class: 'mut' }, 'التطبيق أداة تنظيم فقط ولا يغني عن معلّم يصحّح التلاوة.'));
}

function render() {
  app.replaceChildren();
  $('#tabs').hidden = !state;
  const st = $('#streak');
  if (!state) { st.hidden = true; app.append(viewSetup()); return; }
  const n = progress(state, today()).streak;
  st.hidden = n === 0; st.textContent = `🔥 ${n}`;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  app.append({ today: viewToday, progress: viewProgress, settings: viewSettings }[tab]());
}

$('#tabs').addEventListener('click', (e) => { if (e.target.dataset.tab) { tab = e.target.dataset.tab; render(); } });
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
