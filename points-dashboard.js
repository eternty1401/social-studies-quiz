/* points-dashboard.js — کارت «امتیاز و پیشرفت من» در پنل دانش‌آموز (داده از pts_api.php) */
(function () {
  'use strict';
  var API = 'https://api.motadars.ir/pts_api.php';
  var name = '', school = '';
  try { name = localStorage.getItem('student_name') || ''; school = localStorage.getItem('school_name') || ''; } catch (e) {}
  if (!name) return;
  var anchor = document.getElementById('motivation-box');
  if (!anchor) return;
  function fa(n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function post(a) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: a, student_name: name, school_name: school }) }).then(function (r) { return r.json(); });
  }
  var st = document.createElement('style');
  st.textContent = '.pp-card{background:#fff;border-radius:18px;padding:16px;margin:14px 0;box-shadow:0 4px 16px rgba(0,0,0,.07);direction:rtl}' +
    '.pp-top{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}.pp-big{flex:1 1 120px;background:#fefce8;border:2px solid #fde047;border-radius:14px;padding:10px;text-align:center}' +
    '.pp-big b{display:block;font-size:1.6rem;color:#ca8a04}.pp-big span{font-size:.8rem;color:#555}' +
    '.pp-row{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}.pp-chip{background:#f1f5f9;border-radius:10px;padding:5px 10px;font-size:.8rem}' +
    '.pp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:6px;margin-bottom:12px}' +
    '.pp-l{border-radius:10px;padding:6px 2px;text-align:center;font-size:.72rem;background:#f1f5f9;color:#64748b}.pp-l.p{background:#dbeafe;color:#1d4ed8}.pp-l.d{background:#dcfce7;color:#15803d;font-weight:700}' +
    '.pp-b{display:flex;justify-content:space-between;padding:6px 8px;border-radius:8px;font-size:.85rem}.pp-b.me{background:#eff6ff;font-weight:700}';
  document.head.appendChild(st);
  var card = document.createElement('div'); card.className = 'pp-card'; card.innerHTML = '<div style="text-align:center;color:#888">در حال دریافت امتیازها...</div>';
  anchor.parentNode.insertBefore(card, anchor.nextSibling);
  var K = { note: '📖 درسنامه', quiz: '📝 آزمون تستی', essay: '✍️ تشریحی', files: '🖼️ فایل‌ها', flash: '🃏 فلش‌کارت', game: '🔤 بازی', exercise: '✏️ تمرین', exam: '🎓 فلش آزمون ترم', final: '🏆 آزمون جامع', bonus: '🎁 پاداش درس' };
  var PK = { haftom: 'هفتم', hashtom: 'هشتم', nohom: 'نهم' };
  Promise.all([post('summary'), post('board')]).then(function (r) {
    var s = r[0], b = r[1];
    if (s.status !== 'success') { card.innerHTML = '<div style="text-align:center;color:#888">' + esc(s.message || 'امتیازی موجود نیست') + '</div>'; return; }
    var el = document.getElementById('student-points');
    if (el) { var set = function () { if (el.innerText !== fa(s.total)) el.innerText = fa(s.total); }; set(); setTimeout(set, 1500); setTimeout(set, 4000); }
    var h = '<div class="pp-top"><div class="pp-big"><b>' + fa(s.total) + '</b><span>مجموع امتیاز</span></div>' +
      '<div class="pp-big" style="background:#eff6ff;border-color:#93c5fd"><b style="color:#1d4ed8">' + fa(s.rank) + '<small style="font-size:.9rem"> از ' + fa(s.class_size) + '</small></b><span>رتبه در کلاس</span></div></div>';
    h += '<div class="pp-row"><span class="pp-chip">✅ حضور: ' + fa(s.attendance.points) + ' (' + fa(s.attendance.present) + ' حاضر، ' + fa(s.attendance.late) + ' تأخیر)</span>';
    Object.keys(K).forEach(function (k) { if (s.by_kind[k]) h += '<span class="pp-chip">' + K[k] + ': ' + fa(s.by_kind[k]) + '</span>'; });
    h += '</div><div style="font-weight:700;margin-bottom:6px">پیشرفت درس‌ها (بستهٔ پایهٔ ' + PK[s.pkg] + ')</div><div class="pp-grid">';
    for (var i = 1; i <= 24; i++) {
      var L = s.lessons[s.pkg + '-' + i] || {}, n = Object.keys(L).length;
      h += '<div class="pp-l ' + (n >= 7 ? 'd' : n ? 'p' : '') + '">درس ' + fa(i) + '<br>' + fa(n) + '/۷</div>';
    }
    h += '</div><div style="font-weight:700;margin-bottom:6px">🏅 برترین‌های کلاس</div>';
    (b.rows || []).forEach(function (x) { h += '<div class="pp-b' + (x.me ? ' me' : '') + '"><span>' + fa(x.rank) + '. ' + esc(x.name) + (x.me ? ' (شما)' : '') + '</span><span>' + fa(x.total) + '</span></div>'; });
    h += '<div style="font-size:.75rem;color:#888;margin-top:8px">امتیاز فقط از بستهٔ پایهٔ خودتان محاسبه می‌شود.</div>';
    card.innerHTML = h;
  }).catch(function () { card.innerHTML = '<div style="text-align:center;color:#888">دریافت امتیازها ممکن نشد.</div>'; });
})();
