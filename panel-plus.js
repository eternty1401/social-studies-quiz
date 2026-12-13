/* panel-plus.js — نشان‌ها و نوار پیشرفت در پنل دانش‌آموز (فقط خواندنِ داده‌های موجود؛ بدون درخواست جدید به سرور) */
(function () {
  'use strict';
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };
  function seenCount(grade) {
    try {
      var o = JSON.parse(localStorage.getItem('tp_seen_g' + grade) || '{}');
      return Object.keys(o).filter(function (k) { return /lesson\d+-/.test(k); }).length;
    } catch (e) { return 0; }
  }
  function ensureBox() {
    var box = document.getElementById('pp-progress');
    if (box) return box;
    var anchor = document.querySelector('.grades-title'); if (!anchor) return null;
    box = document.createElement('div'); box.id = 'pp-progress'; box.className = 'pp-card';
    anchor.parentNode.insertBefore(box, anchor);
    return box;
  }
  function render(grades) {
    var box = ensureBox(); if (!box) return;
    grades = Array.isArray(grades) ? grades : [];
    var valid = grades.filter(function (g) { return parseFloat(g.score) > 0; });
    var avg = valid.length ? valid.reduce(function (s, g) { return s + parseFloat(g.score); }, 0) / valid.length : 0;
    var g = '7'; try { g = String(getStudentGrade()); } catch (e) {}
    if (!/^[789]$/.test(g)) g = '';
    var seen = g ? seenCount(g) : 0, total = 24 * 6, pct = Math.min(100, Math.round(seen / total * 100));
    var top = grades.some(function (x) { return parseFloat(x.score) >= 20; });
    var defs = [
      { e: '🌱', t: 'شروع کننده', d: 'اولین آزمون', ok: grades.length >= 1 },
      { e: '🔟', t: 'پرتلاش', d: '۵ آزمون', ok: grades.length >= 5 },
      { e: '⭐', t: 'نمرهٔ کامل', d: 'گرفتن ۲۰', ok: top },
      { e: '🏅', t: 'ستارهٔ کلاس', d: 'میانگین ۱۷+ در ۳ آزمون', ok: valid.length >= 3 && avg >= 17 },
      { e: '📚', t: 'درس‌خوان', d: '۱۰ بخش درسی', ok: seen >= 10 },
      { e: '🚀', t: 'کاوشگر', d: '۵۰ بخش درسی', ok: seen >= 50 }
    ];
    var got = defs.filter(function (d) { return d.ok; }).length;
    box.innerHTML =
      '<h3>🧭 مسیر یادگیری من</h3>' +
      (g ? '<div class="pp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:0"></i></div>' +
        '<div class="pp-bar-meta"><span>' + fa(seen) + ' از ' + fa(total) + ' بخش درسی در پایهٔ ' + fa(g) + ' دیده‌ای</span><span>' + fa(pct) + '٪</span></div>' : '') +
      '<div class="pp-bar-meta" style="margin-top:14px"><span>🎖️ نشان‌ها: ' + fa(got) + ' از ' + fa(defs.length) + '</span></div>' +
      '<div class="pp-badges">' + defs.map(function (d) {
        return '<div class="pp-badge ' + (d.ok ? 'got' : 'locked') + '"><span class="e">' + d.e + '</span><b>' + d.t + '</b><small>' + d.d + '</small></div>';
      }).join('') + '</div>';
    var bar = box.querySelector('.pp-bar>i'); if (bar) requestAnimationFrame(function () { bar.style.width = pct + '%'; });
  }
  // به‌جای دست‌زدن به منطق صفحه، تابع نمایش کارنامه را «دور می‌پیچیم» تا بعد از آن نشان‌ها هم رسم شوند
  function hook() {
    if (typeof window.renderGrades !== 'function' || window.renderGrades.__pp) return false;
    var orig = window.renderGrades;
    var wrapped = function (grades) { var r = orig.apply(this, arguments); try { render(grades); } catch (e) {} return r; };
    wrapped.__pp = true; window.renderGrades = wrapped; return true;
  }
  document.addEventListener('DOMContentLoaded', function () { hook(); try { render([]); } catch (e) {} });
})();
