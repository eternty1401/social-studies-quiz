/* report-plus.js — تب «گزارش کلاس» پنل معلم
   فقط از داده‌هایی که پنل از قبل دریافت کرده (allData.grades و schoolData) محاسبه می‌کند؛
   هیچ درخواست جدیدی به سرور نمی‌فرستد و رمز یا احراز هویت را لمس نمی‌کند. نمرات از ۲۰. */
(function () {
  'use strict';
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (v) { var x = parseFloat(v); return isFinite(x) ? x : 0; };
  var cls = function (a) { return a >= 15 ? 'c-ok' : a >= 10 ? 'c-mid' : 'c-bad'; };
  var f1 = function (x) { return fa((Math.round(x * 10) / 10).toString().replace('.', '٫')); };
  var last = { rows: [], exams: [] };

  function roster() {
    var out = [];
    if (typeof schoolData === 'undefined') return out;
    for (var sk in schoolData) for (var gn in schoolData[sk].grades)
      schoolData[sk].grades[gn].forEach(function (n) { out.push({ name: n.trim(), school: schoolData[sk].name, grade: gn }); });
    return out;
  }

  window.renderReport = function () {
    var box = document.getElementById('reportBox'); if (!box) return;
    var all = roster(), grades = (typeof allData !== 'undefined' && allData.grades) || [];
    var schools = Array.from(new Set(all.map(function (r) { return r.school; })));
    var fSchool = (document.getElementById('prSchool') || {}).value || '';
    var fGrade = (document.getElementById('prGrade') || {}).value || '';
    var fType = (document.getElementById('prType') || {}).value || '';
    if (!document.getElementById('prSchool')) {
      var fl = document.getElementById('reportFilters');
      fl.innerHTML =
        '<select id="prSchool" aria-label="مدرسه"><option value="">همهٔ مدرسه‌ها</option>' + schools.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select>' +
        '<select id="prGrade" aria-label="پایه"><option value="">همهٔ پایه‌ها</option><option value="7">هفتم</option><option value="8">هشتم</option><option value="9">نهم</option></select>' +
        '<select id="prType" aria-label="نوع آزمون"><option value="">تستی و تشریحی</option><option value="test">فقط تستی</option><option value="tashrihi">فقط تشریحی</option></select>';
      fl.addEventListener('change', window.renderReport);
    }
    var students = all.filter(function (r) { return (!fSchool || r.school === fSchool) && (!fGrade || r.grade === fGrade); });
    var byName = {};
    grades.forEach(function (g) {
      if (!g || !g.student_name) return;
      var isT = g.exam_type === 'tashrihi';
      if (fType === 'tashrihi' && !isT) return; if (fType === 'test' && isT) return;
      (byName[g.student_name.trim()] = byName[g.student_name.trim()] || []).push(g);
    });
    var rows = students.map(function (s) {
      var gs = byName[s.name] || [], v = gs.filter(function (g) { return num(g.score) > 0; });
      var avg = v.length ? v.reduce(function (a, g) { return a + num(g.score); }, 0) / v.length : null;
      return { name: s.name, school: s.school, grade: s.grade, count: gs.length, avg: avg };
    });
    var part = rows.filter(function (r) { return r.count > 0; });
    var scored = rows.filter(function (r) { return r.avg !== null; });
    var overall = scored.length ? scored.reduce(function (a, r) { return a + r.avg; }, 0) / scored.length : 0;
    var low = scored.filter(function (r) { return r.avg < 10; });
    var none = rows.filter(function (r) { return r.count === 0; });

    // آمار هر آزمون
    var names = new Set(students.map(function (s) { return s.name; })), ex = {};
    grades.forEach(function (g) {
      if (!g || !names.has((g.student_name || '').trim()) || num(g.score) <= 0) return;
      var isT = g.exam_type === 'tashrihi';
      if (fType === 'tashrihi' && !isT) return; if (fType === 'test' && isT) return;
      var k = (g.exam_name || 'نامشخص') + '|' + (isT ? 'T' : 'Q');
      var e = ex[k] = ex[k] || { name: g.exam_name || 'نامشخص', type: isT ? 'تشریحی' : 'تستی', s: [] };
      e.s.push(num(g.score));
    });
    var exams = Object.keys(ex).map(function (k) {
      var e = ex[k], sum = e.s.reduce(function (a, b) { return a + b; }, 0);
      return { name: e.name, type: e.type, n: e.s.length, avg: sum / e.s.length, min: Math.min.apply(null, e.s), max: Math.max.apply(null, e.s) };
    }).sort(function (a, b) { return a.avg - b.avg; });
    last = { rows: rows, exams: exams };

    var top = scored.slice().sort(function (a, b) { return b.avg - a.avg; }).slice(0, 5);
    var pctPart = rows.length ? Math.round(part.length / rows.length * 100) : 0;
    box.innerHTML =
      '<div class="pr-kpis">' +
      '<div class="pr-kpi"><b>' + fa(rows.length) + '</b><span>دانش‌آموز</span></div>' +
      '<div class="pr-kpi ok"><b>' + fa(pctPart) + '٪</b><span>شرکت در حداقل یک آزمون</span></div>' +
      '<div class="pr-kpi"><b>' + f1(overall) + '</b><span>میانگین کل (از ۲۰)</span></div>' +
      '<div class="pr-kpi bad"><b>' + fa(low.length) + '</b><span>میانگین زیر ۱۰</span></div>' +
      '<div class="pr-kpi bad"><b>' + fa(none.length) + '</b><span>هنوز آزمون نداده‌اند</span></div></div>' +

      '<div class="pr-card"><h3>📉 آزمون‌ها از ضعیف‌ترین نتیجه <span class="pr-hint">(میانگین کلاس؛ مرتب از کمترین)</span></h3>' +
      (exams.length ? exams.map(function (e) {
        return '<div class="pr-row"><div class="pr-name">' + esc(e.name) + '<small>' + e.type + ' · کمترین ' + fa(e.min) + ' · بیشترین ' + fa(e.max) + '</small></div>' +
          '<div class="pr-track"><i class="' + cls(e.avg) + '" style="width:' + Math.min(100, e.avg / 20 * 100) + '%"></i></div>' +
          '<div class="pr-avg ' + cls(e.avg) + '">' + f1(e.avg) + '</div><div class="pr-n">' + fa(e.n) + ' نفر</div></div>';
      }).join('') : '<div class="pr-empty">برای این فیلتر هنوز نمره‌ای ثبت نشده است.</div>') + '</div>' +

      '<div class="pr-card"><h3>🚩 نیازمند توجه <span class="pr-hint">میانگین زیر ۱۰</span></h3><div class="pr-chips">' +
      (low.length ? low.sort(function (a, b) { return a.avg - b.avg; }).map(function (r) { return '<span class="pr-chip bad">' + esc(r.name) + ' · ' + f1(r.avg) + '</span>'; }).join('') : '<span class="pr-chip ok">✓ موردی نیست</span>') + '</div></div>' +

      '<div class="pr-card"><h3>⏳ هنوز آزمون نداده‌اند <span class="pr-hint">' + fa(none.length) + ' نفر</span></h3><div class="pr-chips">' +
      (none.length ? none.map(function (r) { return '<span class="pr-chip">' + esc(r.name) + '</span>'; }).join('') : '<span class="pr-chip ok">✓ همه شرکت کرده‌اند</span>') + '</div></div>' +

      '<div class="pr-card"><h3>🏆 پنج نفر برتر</h3><div class="pr-chips">' +
      (top.length ? top.map(function (r, i) { return '<span class="pr-chip ok">' + fa(i + 1) + '. ' + esc(r.name) + ' · ' + f1(r.avg) + '</span>'; }).join('') : '<span class="pr-hint">داده‌ای نیست</span>') + '</div></div>';
  };

  window.exportReportCSV = function () {
    var q = function (s) { return '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'; };
    var csv = '﻿' + 'نام,مدرسه,پایه,تعداد آزمون,میانگین (از ۲۰)\n' +
      last.rows.map(function (r) { return [q(r.name), q(r.school), q(r.grade), r.count, r.avg === null ? '' : (Math.round(r.avg * 10) / 10)].join(','); }).join('\n') +
      '\n\n' + 'آزمون,نوع,تعداد,میانگین,کمترین,بیشترین\n' +
      last.exams.map(function (e) { return [q(e.name), q(e.type), e.n, Math.round(e.avg * 10) / 10, e.min, e.max].join(','); }).join('\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'گزارش_کلاس_' + new Date().toLocaleDateString('fa-IR').replace(/\//g, '-') + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };
})();
