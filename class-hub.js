/* class-hub.js — «کلاس · دفتر · نمرات» در پنل معلم + نوار تب پایین (الهام از پنل معلم sms_test)
   - حضور و غیاب دو مدرسه جدا، لینک روزانهٔ هر پایه، قانون ۱۰/۲۵ دقیقه (منطق سمت سرور: att_*.php)
   - ثبت نمره برای کل کلاس با Enter
   فقط از رمز و دادهٔ فعلی پنل استفاده می‌کند (teacherPassword, allData, schoolData, fetchData). */
(function () {
  'use strict';
  var API = 'https://api.motadars.ir/';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var norm = function (s) { return String(s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[‌‏]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); };
  var SCHOOLS = { hazrat_mahdi: 'حضرت مهدی (سرزه)', hasan_bin_ali: 'حسن بن علی' };
  var SCHOOL_DATA_KEY = { hazrat_mahdi: 'hazrat_mahdi', hasan_bin_ali: 'hasan_bin_ali' };
  var GRADES = { '7': 'هفتم', '8': 'هشتم', '9': 'نهم' };
  var ICONS = {
    class: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    daftar: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/><path d="M9 8h7M9 12h5"/>',
    grades: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h9"/>',
    report: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'
  };
  var svg = function (k) { return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[k] + '</svg>'; };
  var S = { tab: 'class', school: 'hazrat_mahdi', grade: '7', q: '', data: null, offset: 0, reg: null, timer: null, tick: null, busy: false };
  try { var sv = JSON.parse(localStorage.getItem('hub_sel') || '{}'); if (SCHOOLS[sv.school]) S.school = sv.school; if (GRADES[sv.grade]) S.grade = sv.grade; } catch (e) {}
  var saveSel = function () { try { localStorage.setItem('hub_sel', JSON.stringify({ school: S.school, grade: S.grade })); } catch (e) {} };

  /* ---------------- ابزارها ---------------- */
  function pw() {
    var p = (typeof teacherPassword !== 'undefined' && teacherPassword) || sessionStorage.getItem('teacher_pass');
    if (!p) { p = prompt('رمز عبور دبیر:'); if (!p) throw new Error('رمز وارد نشد'); try { teacherPassword = p; } catch (e) {} sessionStorage.setItem('teacher_pass', p); }
    return p;
  }
  function tapi(body) {
    return fetch(API + 'att_teacher.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ password: pw() }, body)) })
      .then(function (r) { return r.json().catch(function () { throw new Error('پاسخ نامعتبر از سرور'); }); })
      .then(function (j) { if (j.status !== 'success') { if (/رمز/.test(j.message || '')) { sessionStorage.removeItem('teacher_pass'); try { teacherPassword = null; } catch (e) {} } throw new Error(j.message || 'خطا'); } return j; });
  }
  function toast(msg, bad) {
    var t = document.createElement('div'); t.className = 'hb-toast' + (bad ? ' bad' : ''); t.textContent = msg; document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('show'); }); setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 300); }, 2600);
  }
  function avatar(name, url) {
    if (url) return '<img class="hb-av" src="' + esc(url) + '" alt="" loading="lazy">';
    var h = 0; for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
    return '<span class="hb-av ini" style="background:hsl(' + h + ' 62% 46%)">' + esc(name.trim().charAt(0)) + '</span>';
  }
  var STAT = { present: ['حاضر', 'ok'], late: ['تأخیر', 'warn'], absent: ['غایب', 'bad'] };
  function jal(d, o) { try { return new Intl.DateTimeFormat('fa-IR-u-ca-persian', o || { day: 'numeric', month: 'short' }).format(new Date(d + 'T12:00:00')); } catch (e) { return d; } }
  var cls = function () { return S.data && S.data.classes.filter(function (c) { return c.school_key === S.school && c.grade === S.grade; })[0]; };
  function rosterOf(school, grade) { try { var s = schoolData[SCHOOL_DATA_KEY[school]]; return { name: s.name, list: s.grades[grade] || [] }; } catch (e) { return { name: SCHOOLS[school], list: [] }; } }

  /* ---------------- ساخت اسکلت ---------------- */
  function build() {
    var host = $('#dashboard'); if (!host || $('#hubSection')) return;
    var sec = document.createElement('div'); sec.id = 'hubSection'; sec.style.display = 'none';
    sec.innerHTML =
      '<div class="hb-pickers">' +
      '<div class="hb-seg" id="hbSchool" role="tablist" aria-label="مدرسه">' + Object.keys(SCHOOLS).map(function (k) { return '<button role="tab" data-school="' + k + '">' + esc(SCHOOLS[k]) + '</button>'; }).join('') + '</div>' +
      '<div class="hb-seg" id="hbGrade" role="tablist" aria-label="پایه">' + Object.keys(GRADES).map(function (k) { return '<button role="tab" data-grade="' + k + '">' + GRADES[k] + '</button>'; }).join('') + '</div>' +
      '<div class="hb-search" id="hbSearchWrap"><input id="hbSearch" type="search" placeholder="جستجوی نام دانش‌آموز…" autocomplete="off" aria-label="جستجو"></div></div>' +
      '<div id="hbBody"></div>';
    host.appendChild(sec);

    var bar = document.createElement('nav'); bar.id = 'hbBar'; bar.setAttribute('aria-label', 'منوی اصلی');
    var items = [['class', 'کلاس'], ['daftar', 'دفتر'], ['grades', 'نمرات'], ['report', 'گزارش'], ['more', 'بیشتر']];
    bar.innerHTML = items.map(function (i) { return '<button data-nav="' + i[0] + '">' + svg(i[0]) + '<span>' + i[1] + '</span></button>'; }).join('');
    host.appendChild(bar);

    var sheet = document.createElement('div'); sheet.id = 'hbSheet'; sheet.innerHTML = '<div class="hb-sheet-bg"></div><div class="hb-sheet-box" role="dialog" aria-label="بیشتر"><div class="hb-grab"></div><div class="hb-sheet-grid"></div></div>';
    host.appendChild(sheet);
    var more = [['dashboard', '📊', 'داشبورد'], ['messages', '💬', 'پیام‌ها'], ['leaderboard', '🏆', 'رتبه‌بندی'], ['announcements', '📢', 'اطلاع‌رسانی'], ['essay', '📝', 'تصحیح تشریحی'], ['examLinks', '🧪', 'مدیریت آزمون‌ها'], ['class', '📚', 'نمرات و کارنامه'], ['accounts', '👥', 'اکانت‌ها']];
    $('.hb-sheet-grid', sheet).innerHTML = more.map(function (m) { return '<button data-old="' + m[0] + '"><b>' + m[1] + '</b><span>' + m[2] + '</span></button>'; }).join('') + '<button data-old="__logout" class="out"><b>🚪</b><span>خروج</span></button>';

    // رویدادها
    $('#hbSchool', sec).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.school = b.dataset.school; saveSel(); S.reg = null; render(); if (S.tab === 'daftar') loadRegister(); });
    $('#hbGrade', sec).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.grade = b.dataset.grade; saveSel(); S.reg = null; render(); if (S.tab === 'daftar') loadRegister(); });
    $('#hbSearch', sec).addEventListener('input', function (e) { S.q = norm(e.target.value); render(); });
    bar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var k = b.dataset.nav; if (k === 'more') return toggleSheet(true); if (k === 'report') return legacy('report'); openHub(k); });
    sheet.addEventListener('click', function (e) {
      if (e.target.classList.contains('hb-sheet-bg')) return toggleSheet(false);
      var b = e.target.closest('button[data-old]'); if (!b) return; toggleSheet(false);
      if (b.dataset.old === '__logout') return logout();
      legacy(b.dataset.old);
    });
    $('#hbBody', sec).addEventListener('click', onBodyClick);
    $('#hbBody', sec).addEventListener('keydown', onGradeKey);
  }
  function toggleSheet(on) { $('#hbSheet').classList.toggle('open', on); }
  function setBar(k) { document.querySelectorAll('#hbBar button').forEach(function (b) { b.classList.toggle('on', b.dataset.nav === k); }); }
  var OLD_SECTIONS = ['dashboard', 'class', 'accounts', 'attendance', 'essay', 'examLinks', 'announcements', 'messages', 'leaderboard', 'report'];

  function hideHub() { var s = $('#hubSection'); if (s) s.style.display = 'none'; clearInterval(S.timer); clearInterval(S.tick); S.timer = S.tick = null; }
  function legacy(name) { hideHub(); window.__origSwitchTab(name); setBar(name === 'report' ? 'report' : 'more'); window.scrollTo({ top: 0 }); }
  function openHub(tab) {
    S.tab = tab;
    OLD_SECTIONS.forEach(function (id) { var el = document.getElementById(id + 'Section'); if (el) el.style.display = 'none'; });
    document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); });
    $('#hubSection').style.display = 'block'; setBar(tab); window.scrollTo({ top: 0 });
    $('#hbSearchWrap').style.display = tab === 'daftar' ? 'none' : '';
    render();
    if (tab === 'class') loadToday(true);
    if (tab === 'daftar') loadRegister();
    clearInterval(S.timer); clearInterval(S.tick);
    if (tab === 'class') {
      S.timer = setInterval(function () { if (!document.hidden) loadToday(false); }, 15000);
      S.tick = setInterval(tickInfo, 1000);
    }
  }

  /* ---------------- بارگذاری داده ---------------- */
  function loadToday(showErr) {
    return tapi({ action: 'today' }).then(function (j) { S.data = j; S.offset = j.now - Math.floor(Date.now() / 1000); if (S.tab === 'class') render(); })
      .catch(function (e) { if (showErr) renderError(e.message); });
  }
  function loadRegister() {
    S.reg = null; render();
    return tapi({ action: 'register', school_key: S.school, grade: S.grade, days: 24 }).then(function (j) { S.reg = j; if (S.tab === 'daftar') render(); })
      .catch(function (e) { renderError(e.message); });
  }
  function renderError(m) { var b = $('#hbBody'); if (b) b.innerHTML = '<div class="hb-empty">⚠️ ' + esc(m) + '<br><button class="hb-btn" data-act="retry">تلاش دوباره</button></div>'; }

  /* ---------------- رندر ---------------- */
  function render() {
    var sec = $('#hubSection'); if (!sec) return;
    sec.querySelectorAll('#hbSchool button').forEach(function (b) { b.classList.toggle('on', b.dataset.school === S.school); });
    sec.querySelectorAll('#hbGrade button').forEach(function (b) { b.classList.toggle('on', b.dataset.grade === S.grade); });
    var body = $('#hbBody');
    if (S.tab === 'class') body.innerHTML = viewClass();
    else if (S.tab === 'daftar') body.innerHTML = viewDaftar();
    else body.innerHTML = viewGrades();
    if (S.tab === 'class') tickInfo();
  }

  function viewClass() {
    var c = cls(); if (!c) return '<div class="hb-empty">در حال بارگذاری…</div>';
    var cnt = { present: 0, late: 0, absent: 0, none: 0 };
    c.students.forEach(function (s) { cnt[s.status || 'none']++; });
    var link = location.origin + location.pathname.replace(/[^\/]*$/, '') + 'attendance.html?t=' + c.token;
    var list = c.students.filter(function (s) { return !S.q || norm(s.name).indexOf(S.q) > -1; });
    return '' +
      '<div class="hb-card hb-link"><div class="hb-card-h">🔗 لینک حاضری امروز · پایه ' + GRADES[S.grade] + ' · ' + esc(SCHOOLS[S.school]) + '</div>' +
      '<div class="hb-linkrow"><input id="hbLink" readonly value="' + esc(link) + '" aria-label="لینک حاضری"><button class="hb-btn" data-act="copy">کپی</button><button class="hb-btn ghost" data-act="share">ارسال</button></div>' +
      '<div class="hb-info" id="hbInfo"></div>' +
      '<div class="hb-mini"><button class="hb-btn ghost sm" data-act="startnow">▶ شروع کلاس همین الان</button><button class="hb-btn ghost sm" data-act="settime">🕒 تنظیم ساعت شروع</button>' + (c.ref_ts ? '<button class="hb-btn ghost sm" data-act="clearstart">↺ پاک‌کردن ملاک</button>' : '') + '</div></div>' +
      '<div class="hb-stats"><span class="ok">' + fa(cnt.present) + ' حاضر</span><span class="warn">' + fa(cnt.late) + ' تأخیر</span><span class="bad">' + fa(cnt.absent) + ' غایب</span><span>' + fa(cnt.none) + ' ثبت‌نشده</span>' +
      (cnt.none ? '<button class="hb-btn ok sm" data-act="rest">✓ بقیه حاضر</button>' : '') + '</div>' +
      '<div class="hb-list">' + (list.length ? list.map(function (s) {
        var st = s.status ? STAT[s.status] : null;
        return '<div class="hb-row ' + (s.status || '') + '" data-name="' + esc(s.name) + '">' + avatar(s.name, s.avatar) +
          '<div class="hb-nm"><b>' + esc(s.name) + '</b><small class="chip ' + (st ? st[1] : '') + '">' + (st ? st[0] + (s.time ? ' · ' + fa(s.time) : '') + (s.via === 'auto' ? ' (خودکار)' : '') : 'ثبت نشده') + '</small></div>' +
          '<div class="hb-q"><button class="q ok' + (s.status === 'present' ? ' on' : '') + '" data-mark="present" aria-label="حاضر">✓</button>' +
          '<button class="q warn' + (s.status === 'late' ? ' on' : '') + '" data-mark="late" aria-label="تأخیر">⏰</button>' +
          '<button class="q bad' + (s.status === 'absent' ? ' on' : '') + '" data-mark="absent" aria-label="غایب">✗</button></div></div>';
      }).join('') : '<div class="hb-empty">موردی پیدا نشد.</div>') + '</div>';
  }
  function tickInfo() {
    var el = $('#hbInfo'), c = cls(); if (!el || !c) return;
    var now = Math.floor(Date.now() / 1000) + S.offset, t = function (ts) { return fa(new Date(ts * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })); };
    if (!c.ref_ts) { el.innerHTML = '⏳ کلاس هنوز شروع نشده — با حاضری <b>نفر دوم</b> ساعت شروع ثبت می‌شود (یا دستی تنظیم کنید).'; return; }
    var st = now < c.late_from_ts ? '🟢 در حال حاضری (حاضر)' : now < c.close_ts ? '🟠 حاضری با «تأخیر»' : '🔴 حاضری بسته شد؛ غایب‌ها ثبت شدند';
    el.innerHTML = 'شروع کلاس <b>' + t(c.ref_ts) + '</b>' + (c.ref_src === 'teacher' ? ' (دستی)' : ' (خودکار)') + ' · حاضر تا ' + t(c.late_from_ts) + ' · تأخیر تا ' + t(c.close_ts) + '<br>' + st;
  }

  function viewDaftar() {
    var r = S.reg; if (!r) return '<div class="hb-empty">در حال بارگذاری دفتر…</div>';
    var ds = r.dates;
    var head = '<tr><th class="nm">دانش‌آموز</th>' + ds.map(function (d) { return '<th>' + esc(jal(d)) + '</th>'; }).join('') + '<th class="tt">غ</th><th class="tt">ت</th></tr>';
    var rows = r.students.map(function (s) {
      return '<tr data-name="' + esc(s.name) + '"><td class="nm">' + avatar(s.name, s.avatar) + '<span>' + esc(s.name) + '</span></td>' + ds.map(function (d) {
        var m = s.marks[d]; var k = m ? m.s : '';
        return '<td><button class="cell ' + k + '" data-date="' + d + '" data-cur="' + k + '" aria-label="' + esc(s.name + ' ' + d) + '">' + (k === 'present' ? '✓' : k === 'late' ? 'ت' : k === 'absent' ? '✗' : '·') + '</button></td>';
      }).join('') + '<td class="tt bad">' + (s.absent ? fa(s.absent) : '') + '</td><td class="tt warn">' + (s.late ? fa(s.late) : '') + '</td></tr>';
    }).join('');
    return '<div class="hb-card"><div class="hb-card-h">📒 دفتر حضور و غیاب · پایه ' + GRADES[S.grade] + ' · ' + esc(SCHOOLS[S.school]) + '</div>' +
      '<p class="hb-hint">برای تغییر هر خانه، روی آن بزنید: حاضر ← تأخیر ← غایب ← خالی</p>' +
      '<div class="hb-reg-wrap"><table class="hb-reg"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div></div>';
  }

  function viewGrades() {
    var ro = rosterOf(S.school, S.grade), all = (typeof allData !== 'undefined' && allData.grades) || [];
    var by = {}; all.forEach(function (g) { var n = (g.student_name || '').trim(); (by[n] = by[n] || []).push(g); });
    var exams = {}; ro.list.forEach(function (n) { (by[n] || []).forEach(function (g) { if (g.exam_name) exams[g.exam_name] = 1; }); });
    var list = ro.list.filter(function (n) { return !S.q || norm(n).indexOf(S.q) > -1; });
    return '<div class="hb-card"><div class="hb-card-h">✏️ ثبت نمرهٔ کلاس · پایه ' + GRADES[S.grade] + ' · ' + esc(SCHOOLS[S.school]) + '</div>' +
      '<div class="hb-form"><label>عنوان آزمون<input id="gExam" list="gExamList" placeholder="مثلاً: کوییز درس ۳" maxlength="80"></label>' +
      '<datalist id="gExamList">' + Object.keys(exams).slice(0, 40).map(function (e) { return '<option value="' + esc(e) + '">'; }).join('') + '</datalist>' +
      '<label>نوع<select id="gType"><option value="testi">تستی</option><option value="tashrihi">تشریحی</option></select></label></div>' +
      '<p class="hb-hint">نمره را از ۰ تا ۲۰ بنویسید و Enter بزنید تا به نفر بعد بروید. خانهٔ خالی ثبت نمی‌شود.</p></div>' +
      '<div class="hb-list">' + list.map(function (n) {
        var g = (by[n] || []).filter(function (x) { return parseFloat(x.score) > 0; }), avg = g.length ? g.reduce(function (a, x) { return a + parseFloat(x.score); }, 0) / g.length : null;
        return '<div class="hb-row" data-name="' + esc(n) + '">' + avatar(n, null) + '<div class="hb-nm"><b>' + esc(n) + '</b><small class="chip">' + (avg === null ? 'بدون نمره' : 'میانگین ' + fa((Math.round(avg * 10) / 10).toString().replace('.', '٫')) + ' · ' + fa(g.length) + ' آزمون') + '</small></div>' +
          '<input class="hb-score" inputmode="decimal" type="number" min="0" max="20" step="0.25" aria-label="نمره ' + esc(n) + '" placeholder="—"></div>';
      }).join('') + '</div><div class="hb-savebar"><button class="hb-btn big" data-act="savegrades">💾 ذخیرهٔ نمره‌ها</button></div>';
  }
  function onGradeKey(e) {
    if (e.key !== 'Enter' || !e.target.classList.contains('hb-score')) return;
    e.preventDefault(); var all = Array.prototype.slice.call(document.querySelectorAll('.hb-score')), i = all.indexOf(e.target);
    (all[i + 1] || e.target).focus();
  }

  /* ---------------- کنش‌ها ---------------- */
  function onBodyClick(e) {
    var t = e.target.closest('button'); if (!t) return;
    var c = cls(), row = t.closest('[data-name]');
    if (t.dataset.mark && row) {
      var name = row.dataset.name, st = t.dataset.mark, rec = c.students.filter(function (s) { return s.name === name; })[0];
      var next = rec.status === st ? 'clear' : st, prev = { s: rec.status, t: rec.time, v: rec.via };
      rec.status = next === 'clear' ? null : st; rec.time = null; rec.via = 'teacher'; render();
      tapi({ action: 'mark', school_key: S.school, grade: S.grade, student_name: name, mark: next }).then(function (j) { rec.time = next === 'clear' ? null : j.time; render(); })
        .catch(function (er) { rec.status = prev.s; rec.time = prev.t; rec.via = prev.v; render(); toast(er.message, true); });
      return;
    }
    if (t.classList.contains('cell')) {
      var cur = t.dataset.cur, order = ['', 'present', 'late', 'absent'], nx = order[(order.indexOf(cur) + 1) % 4], nm = row.dataset.name, d = t.dataset.date;
      var stu = S.reg.students.filter(function (s) { return s.name === nm; })[0], old = stu.marks[d];
      if (nx) stu.marks[d] = { s: nx }; else delete stu.marks[d]; recount(stu); render();
      tapi({ action: 'mark', school_key: S.school, grade: S.grade, student_name: nm, date: d, mark: nx || 'clear' }).catch(function (er) { if (old) stu.marks[d] = old; else delete stu.marks[d]; recount(stu); render(); toast(er.message, true); });
      return;
    }
    var a = t.dataset.act; if (!a) return;
    if (a === 'retry') return S.tab === 'daftar' ? loadRegister() : loadToday(true);
    if (a === 'copy') { var inp = $('#hbLink'); inp.select(); (navigator.clipboard ? navigator.clipboard.writeText(inp.value) : Promise.reject()).catch(function () { document.execCommand('copy'); }).then(function () { toast('لینک کپی شد'); }); return; }
    if (a === 'share') { var u = $('#hbLink').value, tx = 'حاضری امروز پایه ' + GRADES[S.grade] + ' — فقط نام خود را بنویسید:'; if (navigator.share) navigator.share({ title: 'حاضری', text: tx, url: u }).catch(function () {}); else window.open('https://wa.me/?text=' + encodeURIComponent(tx + '\n' + u), '_blank', 'noopener'); return; }
    if (a === 'rest') { if (!confirm('همهٔ ثبت‌نشده‌ها «حاضر» شوند؟')) return; return tapi({ action: 'mark_rest', school_key: S.school, grade: S.grade }).then(function (j) { toast(fa(j.count) + ' نفر حاضر شدند'); loadToday(); }).catch(function (er) { toast(er.message, true); }); }
    if (a === 'startnow') return tapi({ action: 'set_start', school_key: S.school, grade: S.grade, time: 'now' }).then(function () { toast('شروع کلاس ثبت شد'); loadToday(); }).catch(function (er) { toast(er.message, true); });
    if (a === 'clearstart') return tapi({ action: 'set_start', school_key: S.school, grade: S.grade, time: 'clear' }).then(function () { loadToday(); }).catch(function (er) { toast(er.message, true); });
    if (a === 'settime') { var v = prompt('ساعت شروع کلاس را به صورت ۲۴ ساعته بنویسید (مثلاً 07:30). ارقام انگلیسی:', ''); if (!v) return; return tapi({ action: 'set_start', school_key: S.school, grade: S.grade, time: v.trim() }).then(function () { toast('ساعت شروع تنظیم شد'); loadToday(); }).catch(function (er) { toast(er.message, true); }); }
    if (a === 'savegrades') return saveGrades(t);
  }
  function recount(s) { var c = { present: 0, late: 0, absent: 0 }; Object.keys(s.marks).forEach(function (d) { c[s.marks[d].s]++; }); s.present = c.present; s.late = c.late; s.absent = c.absent; }

  function saveGrades(btn) {
    var exam = ($('#gExam').value || '').trim(), type = $('#gType').value;
    if (!exam) return toast('عنوان آزمون را بنویسید', true);
    var ro = rosterOf(S.school, S.grade), jobs = [];
    document.querySelectorAll('.hb-row[data-name]').forEach(function (r) {
      var v = r.querySelector('.hb-score').value; if (v === '') return; var n = parseFloat(v);
      if (!isFinite(n) || n < 0 || n > 20) { r.classList.add('err'); jobs.push(null); } else { r.classList.remove('err'); jobs.push({ name: r.dataset.name, score: n }); }
    });
    if (!jobs.length) return toast('هیچ نمره‌ای وارد نشده است', true);
    if (jobs.indexOf(null) > -1) return toast('نمره باید بین ۰ تا ۲۰ باشد', true);
    if (!confirm('نمرهٔ ' + fa(jobs.length) + ' نفر برای «' + exam + '» ثبت شود؟')) return;
    btn.disabled = true; var done = 0, fail = 0, now = new Date(), when = now.toLocaleDateString('fa-IR') + ' - ' + now.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
    (function next(i) {
      if (i >= jobs.length) { btn.disabled = false; toast(fa(done) + ' نمره ثبت شد' + (fail ? ' · ' + fa(fail) + ' ناموفق' : ''), !!fail); if (typeof fetchData === 'function') fetchData().then(function () { if (S.tab === 'grades') render(); }); return; }
      fetch(API + 'save_manual_grade.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ student_name: jobs[i].name, school_name: ro.name, exam_name: exam, score: jobs[i].score, exam_type: type, exam_date: when }) })
        .then(function (r) { return r.json(); }).then(function (j) { if (j.status === 'success') done++; else fail++; }).catch(function () { fail++; }).then(function () { next(i + 1); });
    })(0);
  }

  /* ---------------- راه‌اندازی ---------------- */
  function init() {
    if (!$('#dashboard') || typeof switchTab !== 'function') return;
    document.body.classList.add('hb-on');
    window.__origSwitchTab = window.switchTab;
    window.switchTab = function (name) { hideHub(); window.__origSwitchTab(name); setBar(name === 'report' ? 'report' : (name === 'dashboard' || name === 'class' ? 'more' : 'more')); };
    build();
    var dash = $('#dashboard'), started = false;
    function maybeStart() { if (!started && dash.style.display !== 'none' && getComputedStyle(dash).display !== 'none') { started = true; openHub('class'); } }
    new MutationObserver(maybeStart).observe(dash, { attributes: true, attributeFilter: ['style'] });
    maybeStart();
    document.addEventListener('visibilitychange', function () { if (!document.hidden && S.tab === 'class' && $('#hubSection').style.display !== 'none') loadToday(false); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
