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
  var S = { tab: 'class', school: 'hazrat_mahdi', grade: '7', q: '', data: null, offset: 0, reg: null, range: (function () { try { var m = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { month: 'numeric', timeZone: 'Asia/Tehran' }).format(new Date()); m = parseInt(m, 10); return m >= 7 && m <= 10 ? 't1' : 't2'; } catch (e) { return 't1'; } })(), grades: null, gf: { grade: 'all', kind: 'all', q: '' }, timer: null, tick: null, busy: false };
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


  /* ---------------- تاریخ شمسی و نمره ---------------- */
  var JM = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  var latn = function (v) { return String(v == null ? '' : v).replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[٫،,]/g, '.'); };
  function isoToJ(iso) {
    var p = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' }).formatToParts(new Date(iso + 'T12:00:00Z')), o = {};
    p.forEach(function (x) { o[x.type] = parseInt(x.value, 10); }); return { y: o.year, m: o.month, d: o.day };
  }
  function j2g(jy, jm, jd) {
    jy += 1595; var days = -355668 + (365 * jy) + (~~(jy / 33)) * 8 + ~~(((jy % 33) + 3) / 4) + jd + ((jm < 7) ? (jm - 1) * 31 : ((jm - 7) * 30) + 186);
    var gy = 400 * ~~(days / 146097); days %= 146097;
    if (days > 36524) { gy += 100 * ~~(--days / 36524); days %= 36524; if (days >= 365) days++; }
    gy += 4 * ~~(days / 1461); days %= 1461;
    if (days > 365) { gy += ~~((days - 1) / 365); days = (days - 1) % 365; }
    var gd = days + 1, sal = [0, 31, ((gy % 4 === 0 && gy % 100 !== 0) || (gy % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], gm;
    for (gm = 0; gm < 13; gm++) { var v = sal[gm]; if (gd <= v) break; gd -= v; }
    return gy + '-' + ('0' + gm).slice(-2) + '-' + ('0' + gd).slice(-2);
  }
  function todayISO() { var d = new Date(Date.now() + (S.offset || 0) * 1000); return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(d); }
  function jfull(iso) { var j = isoToJ(iso); return fa(j.d) + ' ' + JM[j.m - 1] + ' ' + fa(j.y); }
  function jshort(iso) { var j = isoToJ(iso); return fa(('0' + j.m).slice(-2) + '/' + ('0' + j.d).slice(-2)); }
  function dateSel(id, iso) {
    var j = isoToJ(iso || todayISO()), cy = isoToJ(todayISO()).y, o = '<div class="hb-dsel" id="' + id + '">';
    o += '<select data-p="d" aria-label="روز">'; for (var d = 1; d <= 31; d++) o += '<option value="' + d + '"' + (d === j.d ? ' selected' : '') + '>' + fa(d) + '</option>'; o += '</select>';
    o += '<select data-p="m" aria-label="ماه">'; JM.forEach(function (n, i) { o += '<option value="' + (i + 1) + '"' + (i + 1 === j.m ? ' selected' : '') + '>' + n + '</option>'; }); o += '</select>';
    o += '<select data-p="y" aria-label="سال">'; for (var y = cy - 1; y <= cy; y++) o += '<option value="' + y + '"' + (y === j.y ? ' selected' : '') + '>' + fa(y) + '</option>'; o += '</select></div>';
    return o;
  }
  function readDate(id) {
    var w = document.getElementById(id), g = function (p) { return parseInt(w.querySelector('[data-p="' + p + '"]').value, 10); };
    var iso = j2g(g('y'), g('m'), g('d')), back = isoToJ(iso);
    if (back.d !== g('d') || back.m !== g('m')) return null;      // مثلاً ۳۱ آبان
    return iso;
  }
  function fmtN(n) { return fa((Math.round(n * 100) / 100).toString().replace('.', '٫')); }
  function parseScore(v) { v = latn(v).trim(); if (v === '') return null; var n = parseFloat(v); return isFinite(n) && n >= 0 && n <= 20 ? n : NaN; }
  var scCls = function (n) { return n >= 17 ? 'hi' : n >= 12 ? 'mid' : n >= 10 ? 'lo' : 'bad'; };
  var rosterNames = function (school, grade) { return rosterOf(school, grade).list; };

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
    var modal = document.createElement('div'); modal.id = 'hbModal'; modal.innerHTML = '<div class="hb-sheet-bg"></div><div class="hb-sheet-box" role="dialog" aria-modal="true"></div>'; host.appendChild(modal);
    modal.addEventListener('click', onModalClick); modal.addEventListener('change', onModalChange); modal.addEventListener('keydown', onModalKey);
    var more = [['dashboard', '📊', 'داشبورد'], ['messages', '💬', 'پیام‌ها'], ['leaderboard', '🏆', 'رتبه‌بندی'], ['announcements', '📢', 'اطلاع‌رسانی'], ['essay', '📝', 'تصحیح تشریحی'], ['examLinks', '🧪', 'مدیریت آزمون‌ها'], ['class', '📚', 'نمرات و کارنامه'], ['accounts', '👥', 'اکانت‌ها'], ['__export', '📥', 'دانلود کل نمرات']];
    $('.hb-sheet-grid', sheet).innerHTML = more.map(function (m) { return '<button data-old="' + m[0] + '"><b>' + m[1] + '</b><span>' + m[2] + '</span></button>'; }).join('') + '<button data-old="__logout" class="out"><b>🚪</b><span>خروج</span></button>';

    // رویدادها
    $('#hbSchool', sec).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.school = b.dataset.school; saveSel(); S.reg = null; S.grades = null; render(); if (S.tab === 'daftar') loadRegister(); if (S.tab === 'grades') loadGrades(); });
    $('#hbGrade', sec).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.grade = b.dataset.grade; saveSel(); S.reg = null; render(); if (S.tab === 'daftar') loadRegister(); });
    $('#hbSearch', sec).addEventListener('input', function (e) { S.q = norm(e.target.value); render(); });
    bar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var k = b.dataset.nav; if (k === 'more') return toggleSheet(true); if (k === 'report') return legacy('report'); openHub(k); });
    sheet.addEventListener('click', function (e) {
      if (e.target.classList.contains('hb-sheet-bg')) return toggleSheet(false);
      var b = e.target.closest('button[data-old]'); if (!b) return; toggleSheet(false);
      if (b.dataset.old === '__logout') return logout();
      if (b.dataset.old === '__export') return exportAllToCSV();
      legacy(b.dataset.old);
    });
    $('#hbBody', sec).addEventListener('click', onBodyClick);
    $('#hbBody', sec).addEventListener('input', function (e) { if (e.target.id === 'gfQ') { S.gf.qRaw = e.target.value; S.gf.q = norm(e.target.value); var pos = e.target.selectionStart; render(); var q = $('#gfQ'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (x) {} } } });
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
    render();
    if (tab === 'class') loadToday(true);
    if (tab === 'daftar') loadRegister();
    if (tab === 'grades') loadGrades();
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
    return tapi(Object.assign({ action: 'register', school_key: S.school, grade: S.grade, range: S.range }, S.range === 't1' || S.range === 't2' ? termRange(S.range) : {})).then(function (j) { S.reg = j; if (S.tab === 'daftar') render(); })
      .catch(function (e) { renderError(e.message); });
  }
  function loadGrades() {
    S.grades = null; render();
    return tapi({ action: 'grade_list', school_key: S.school }).then(function (j) { S.grades = j.grades; if (S.tab === 'grades') render(); })
      .catch(function (e) { renderError(e.message); });
  }
  function renderError(m) { var b = $('#hbBody'); if (b) b.innerHTML = '<div class="hb-empty">⚠️ ' + esc(m) + '<br><button class="hb-btn" data-act="retry">تلاش دوباره</button></div>'; }

  /* ---------------- رندر ---------------- */
  function render() {
    var sec = $('#hubSection'); if (!sec) return;
    sec.querySelectorAll('#hbSchool button').forEach(function (b) { b.classList.toggle('on', b.dataset.school === S.school); });
    sec.querySelectorAll('#hbGrade button').forEach(function (b) { b.classList.toggle('on', b.dataset.grade === S.grade); });
    $('#hbGrade').style.display = S.tab === 'grades' ? 'none' : '';
    $('#hbSearchWrap').style.display = (S.tab === 'daftar' || S.tab === 'grades') ? 'none' : '';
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
    var link = c.token ? location.origin + location.pathname.replace(/[^\/]*$/, '') + 'attendance.html?t=' + c.token : '';
    var list = c.students.filter(function (s) { return !S.q || norm(s.name).indexOf(S.q) > -1; });
    return '' +
      '<div class="hb-card hb-link"><div class="hb-card-h">🔗 لینک حاضری امروز · پایه ' + GRADES[S.grade] + ' · ' + esc(SCHOOLS[S.school]) + '</div>' +
      '<div class="hb-termrow"><span>ثبت در دفتر:</span>' + [['t1', 'نوبت اول'], ['t2', 'نوبت دوم']].map(function (x) { return '<button class="hb-chipbtn' + (c.term === x[0] ? ' on' : '') + '" data-term="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (c.token ?
        '<div class="hb-linkrow"><input id="hbLink" readonly value="' + esc(link) + '" aria-label="لینک حاضری"><button class="hb-btn" data-act="copy">کپی</button><button class="hb-btn ghost" data-act="share">ارسال</button></div>' +
        '<div class="hb-expire"><span>⏱ اعتبار باقی‌مانده: <b id="hbCount">—</b></span><button class="hb-btn danger sm" data-act="revoke">🗑 حذف لینک</button></div>'
      : '<div class="hb-nolink">لینکی فعال نیست. با «ساخت لینک» یک لینک <b>یک‌ساعته</b> برای این کلاس بسازید؛ بعد از یک ساعت یا با حذف دستی، لینک از کار می‌افتد. هر گوشی فقط برای یک نفر می‌تواند حاضری بزند.<br><button class="hb-btn big" data-act="mklink">🔗 ساخت لینک حاضری (۱ ساعت)</button></div>') +
      '<div class="hb-info" id="hbInfo"></div>' +
      '<div class="hb-mini"><button class="hb-btn ghost sm" data-act="startnow">▶ شروع کلاس همین الان</button><button class="hb-btn ghost sm" data-act="settime">🕒 تنظیم ساعت شروع</button>' + (c.ref_ts ? '<button class="hb-btn ghost sm" data-act="clearstart">↺ پاک‌کردن ملاک</button>' : '') + '</div></div>' +
      '<div class="hb-stats"><span class="ok">' + fa(cnt.present) + ' حاضر</span><span class="warn">' + fa(cnt.late) + ' تأخیر</span><span class="bad">' + fa(cnt.absent) + ' غایب</span><span>' + fa(cnt.none) + ' ثبت‌نشده</span>' +
      (cnt.none ? '<button class="hb-btn ok sm" data-act="rest">✓ بقیه حاضر</button><button class="hb-btn danger sm" data-act="restabs">✗ بقیه غایب</button>' : '') + '</div>' +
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
    var now = Math.floor(Date.now() / 1000) + S.offset, cd = $('#hbCount');
    if (cd && c.link_expires_ts) { var left = c.link_expires_ts - now; if (left <= 0) { c.token = null; c.link_expires_ts = null; render(); return; } cd.textContent = fa(('0' + Math.floor(left / 60)).slice(-2) + ':' + ('0' + left % 60).slice(-2)); }
    var t = function (ts) { return fa(new Date(ts * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })); };
    if (!c.ref_ts) { el.innerHTML = '⏳ کلاس هنوز شروع نشده — با حاضری <b>نفر دوم</b> ساعت شروع ثبت می‌شود (یا دستی تنظیم کنید).'; return; }
    var st = now < c.late_from_ts ? '🟢 در حال حاضری (حاضر)' : now < c.close_ts ? '🟠 حاضری با «تأخیر»' : '🔴 حاضری بسته شد؛ غایب‌ها ثبت شدند';
    el.innerHTML = 'شروع کلاس <b>' + t(c.ref_ts) + '</b>' + (c.ref_src === 'teacher' ? ' (دستی)' : ' (خودکار)') + ' · حاضر تا ' + t(c.late_from_ts) + ' · تأخیر تا ' + t(c.close_ts) + '<br>' + st;
  }

  var RANGES = [['t1', 'نوبت اول'], ['t2', 'نوبت دوم']];
  var LET = { present: 'ح', late: 'ت', absent: 'غ' };
  function termRange(k) {      // سال تحصیلی از ۱ مهر؛ نوبت اول مهر تا دی، نوبت دوم بهمن تا خرداد
    var j = isoToJ(todayISO()), y = j.m >= 7 ? j.y : j.y - 1;
    return k === 't1' ? { from: j2g(y, 7, 1), to: j2g(y, 10, 30) } : { from: j2g(y, 11, 1), to: j2g(y + 1, 3, 31) };
  }
  function viewDaftar() {
    var chips = '<div class="hb-ranges"><span>بازه:</span>' + RANGES.map(function (r) { return '<button class="hb-chipbtn' + (S.range === r[0] ? ' on' : '') + '" data-range="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div>';
    var legend = '<div class="hb-legend"><span class="lg ok">حاضر</span><span class="lg bad">غایب</span><span class="lg sc">نمره</span><span class="lg warn">تأخیر</span><em>· روی هر خانه بزنید</em></div>';
    var r = S.reg; if (!r) return '<div class="hb-card">' + chips + '</div>' + legend + '<div class="hb-empty">در حال بارگذاری دفتر…</div>';
    var ds = r.dates, today = r.today;
    var head = '<tr><th class="nm">دانش‌آموز</th>' + ds.map(function (d) { return '<th class="' + (d === today ? 'today' : '') + '">' + jshort(d) + (d === today ? '<em>امروز</em>' : '') + '</th>'; }).join('') + '<th class="av">میانگین</th></tr>';
    var rows = r.students.map(function (s) {
      return '<tr data-name="' + esc(s.name) + '"><td class="nm"><span>' + esc(s.name) + '</span></td>' + ds.map(function (d) {
        var m = s.marks[d] || {}, h = '';
        if (m.s) h += '<i class="pl ' + m.s + '">' + LET[m.s] + '</i>';
        if (m.sc != null) h += '<i class="pl sc">' + fmtN(m.sc) + '</i>';
        return '<td class="' + (d === today ? 'today' : '') + '"><button class="cell" data-date="' + d + '" aria-label="' + esc(s.name + ' ' + jfull(d)) + '">' + (h || '<span class="dot">·</span>') + '</button></td>';
      }).join('') + '<td class="av">' + (s.avg != null ? '<i class="pl avg">' + fmtN(s.avg) + '</i>' : '<span class="dash">-</span>') + '</td></tr>';
    }).join('');
    return '<div class="hb-card">' + chips + '</div>' + legend +
      '<div class="hb-reg-wrap"><table class="hb-reg"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="hb-addday"><button class="hb-btn" data-act="pdf">⬇ دانلود دفتر به صورت PDF</button><button class="hb-btn" data-act="examreg">📝 ثبت نمرهٔ آزمون (همهٔ این کلاس)</button><button class="hb-btn ghost" data-act="addday">＋ افزودن روز قبلی (برای ثبت حضور یا نمره)</button></div>';
  }


  /* ---------- خروجی PDF دفتر (صفحهٔ چاپی؛ در پنجرهٔ چاپ «ذخیره به‌صورت PDF» را بزنید) ---------- */
  function printRegister() {
    var r = S.reg; if (!r) return toast('دفتر هنوز بارگذاری نشده', true);
    var label = (RANGES.filter(function (x) { return x[0] === S.range; })[0] || ['', ''])[1];
    var th = r.dates.map(function (d) { return '<th>' + jshort(d) + '</th>'; }).join('');
    var rows = r.students.map(function (s, i) {
      return '<tr><td class="n">' + fa(i + 1) + '</td><td class="nm">' + esc(s.name) + '</td>' + r.dates.map(function (d) {
        var m = s.marks[d] || {}, h = '';
        if (m.s) h += '<b class="' + m.s + '">' + LET[m.s] + '</b>';
        if (m.sc != null) h += '<i>' + fmtN(m.sc) + '</i>';
        return '<td>' + (h || '') + '</td>';
      }).join('') + '<td>' + (s.present ? fa(s.present) : '') + '</td><td>' + (s.late ? fa(s.late) : '') + '</td><td>' + (s.absent ? fa(s.absent) : '') + '</td><td class="av">' + (s.avg != null ? fmtN(s.avg) : '-') + '</td></tr>';
    }).join('');
    var html = '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>دفتر حضور و غیاب - پایه ' + GRADES[S.grade] + '</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
      '@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font-family:"B Nazanin","Vazirmatn",Tahoma,sans-serif;margin:0;color:#111}' +
      'h1{font-size:18pt;margin:0 0 4px}p{margin:0 0 10px;color:#444;font-size:11pt}.bar{position:sticky;top:0;background:#4f46e5;color:#fff;padding:10px;text-align:center;font-size:12pt}.bar button{font:inherit;padding:6px 18px;border:0;border-radius:8px;margin-inline:6px}@media print{.bar{display:none}}' +
      'table{border-collapse:collapse;width:100%;font-size:10pt}th,td{border:1px solid #888;padding:3px 4px;text-align:center;height:22px}th{background:#eee}td.nm{text-align:right;white-space:nowrap}td.n{width:24px}td.av,th:last-child{background:#f3f1ff;font-weight:bold}' +
      'b{display:inline-block;min-width:18px;padding:1px 4px;border-radius:4px;margin-inline:1px}b.present{background:#d5f0df;color:#0d6b39}b.late{background:#fbe5b8;color:#8a4a06}b.absent{background:#f9d2d2;color:#a31d1d}i{font-style:normal;color:#1d5fb4;font-weight:bold;margin-inline:2px}' +
      'tr{break-inside:avoid}.lg{font-size:9pt;margin-top:8px;color:#444}</style></head><body>' +
      '<div class="bar">برای ذخیره: «چاپ» را بزنید و مقصد را «ذخیره به‌صورت PDF» بگذارید <button onclick="print()">چاپ / ذخیره PDF</button></div><div style="padding:10px">' +
      '<h1>دفتر حضور و غیاب · پایه ' + GRADES[S.grade] + '</h1><p>' + esc(SCHOOLS[S.school]) + ' · بازه: ' + label + ' · تاریخ تهیه: ' + jfull(todayISO()) + '</p>' +
      '<table><thead><tr><th>#</th><th>دانش‌آموز</th>' + th + '<th>حاضر</th><th>تأخیر</th><th>غایب</th><th>میانگین</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="lg">ح = حاضر · ت = تأخیر · غ = غایب · عدد آبی = نمرهٔ آن روز</div></div></body></html>';
    var url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    var w = window.open(url, '_blank');
    if (!w) { URL.revokeObjectURL(url); return toast('پنجره مسدود شد؛ اجازهٔ باز شدن پنجره را بدهید', true); }
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 120000);
  }

  /* ----- ویرایش یک خانهٔ دفتر ----- */
  var MODAL_CTX = null;
  function openModal(html) { var m = $('#hbModal'); $('.hb-sheet-box', m).innerHTML = '<div class="hb-grab"></div>' + html; m.classList.add('open'); }
  function closeModal() { MODAL_CTX = null; $('#hbModal').classList.remove('open'); }
  function openCell(name, date) {
    var stu = S.reg.students.filter(function (s) { return s.name === name; })[0], m = stu.marks[date] || {};
    MODAL_CTX = { type: 'cell', name: name, date: date, st: m.s || '', st0: m.s || '', sc0: m.sc != null ? m.sc : null, ti0: m.ti && m.ti !== 'نمره کلاسی' ? m.ti : '' };
    openModal('<div class="hb-mh"><b>' + esc(name) + '</b><span>' + jfull(date) + (date === S.reg.today ? ' · امروز' : '') + '</span></div>' +
      '<div class="hb-lab">وضعیت</div><div class="hb-stseg" id="mStat">' +
      [['present', 'ح', 'حاضر'], ['late', 'ت', 'تأخیر'], ['absent', 'غ', 'غایب'], ['', '·', 'بدون ثبت']].map(function (x) { return '<button data-st="' + x[0] + '" class="' + (x[0] || 'none') + (x[0] === MODAL_CTX.st ? ' on' : '') + '"><b>' + x[1] + '</b><span>' + x[2] + '</span></button>'; }).join('') + '</div>' +
      '<div class="hb-lab">نمرهٔ این روز (۰ تا ۲۰)</div><input id="mScore" class="hb-bigin" inputmode="decimal" placeholder="بدون نمره" value="' + (m.sc != null ? fmtN(m.sc) : '') + '" autocomplete="off">' +
      '<label class="hb-fl">عنوان نمره (اختیاری، مثلاً آزمون)<input id="mTitle" list="mTitles" maxlength="80" placeholder="نمره کلاسی" value="' + esc(m.ti && m.ti !== 'نمره کلاسی' ? m.ti : '') + '"></label>' + titleList() +
      '<div class="hb-quick">' + [20, 19, 18, 17, 16, 15, 14, 12, 10].map(function (n) { return '<button data-q="' + n + '">' + fa(n) + '</button>'; }).join('') + '</div>' +
      '<div class="hb-mbtns"><button class="hb-btn big" data-m="save">ذخیره</button><button class="hb-btn ghost" data-m="close">انصراف</button></div>');
  }
  function saveCell(btn) {
    var c = MODAL_CTX, raw = $('#mScore').value, sc = parseScore(raw);
    if (sc !== null && isNaN(sc)) return toast('نمره باید عددی بین ۰ تا ۲۰ باشد', true);
    var body = { action: 'cell_save', school_key: S.school, grade: S.grade, student_name: c.name, date: c.date, mark: c.st === c.st0 ? 'keep' : (c.st || 'clear') };
    var ti = ($('#mTitle').value || '').trim(); if (sc !== c.sc0 || (sc !== null && ti !== (c.ti0 || ''))) { body.score = sc === null ? '' : sc; body.title = ti; }
    if (body.mark === 'keep' && !('score' in body)) return closeModal();
    btn.disabled = true;
    tapi(body).then(function () {
      var stu = S.reg.students.filter(function (s) { return s.name === c.name; })[0], m = stu.marks[c.date] = stu.marks[c.date] || {};
      if (body.mark !== 'keep') { if (c.st) m.s = c.st; else delete m.s; }
      if ('score' in body) { if (sc === null) { delete m.sc; delete m.ti; } else { m.sc = sc; m.ti = body.title || 'نمره کلاسی'; } }
      if (!m.s && m.sc == null) delete stu.marks[c.date];
      var cnt = { present: 0, late: 0, absent: 0 }, sum = [], k; for (k in stu.marks) { if (stu.marks[k].s) cnt[stu.marks[k].s]++; if (stu.marks[k].sc != null) sum.push(stu.marks[k].sc); }
      stu.present = cnt.present; stu.late = cnt.late; stu.absent = cnt.absent; stu.avg = sum.length ? Math.round(sum.reduce(function (a, b) { return a + b; }, 0) / sum.length * 100) / 100 : null;
      closeModal(); render(); toast('ذخیره شد');
    }).catch(function (er) { btn.disabled = false; toast(er.message, true); });
  }
  function examRows(date) {
    var by = {}; S.reg.students.forEach(function (s) { var m = s.marks[date]; if (m && m.sc != null) by[s.name] = m.sc; });
    return S.reg.students.map(function (s) { return '<div class="hb-brow" data-n="' + esc(s.name) + '"><span>' + esc(s.name) + '</span><input class="hb-score" inputmode="decimal" placeholder="—" value="' + (by[s.name] != null ? fmtN(by[s.name]) : '') + '" aria-label="نمره ' + esc(s.name) + '" autocomplete="off"></div>'; }).join('');
  }
  function openExamReg() {
    MODAL_CTX = { type: 'examreg' };
    openModal('<div class="hb-mh"><b>ثبت نمرهٔ آزمون · پایه ' + GRADES[S.grade] + '</b><span>' + esc(SCHOOLS[S.school]) + ' — نمره‌ها در ستون همان روز دفتر ثبت می‌شود</span></div>' +
      '<label class="hb-fl">عنوان<input id="mTitle" list="mTitles" value="آزمون" maxlength="80"></label>' + titleList() +
      '<div class="hb-lab">تاریخ آزمون</div>' + dateSel('mDate', null) +
      '<div class="hb-blist" id="mBatch">' + examRows(todayISO()) + '</div>' +
      '<div class="hb-mbtns"><button class="hb-btn big" data-m="examok">ذخیرهٔ نمره‌ها در دفتر</button><button class="hb-btn ghost" data-m="close">انصراف</button></div>');
  }
  function openAddDay() {
    MODAL_CTX = { type: 'addday' };
    openModal('<div class="hb-mh"><b>افزودن روز به دفتر</b><span>روزی را انتخاب کنید که می‌خواهید وضعیت یا نمره‌اش را ثبت کنید</span></div>' + dateSel('mDate', null) +
      '<div class="hb-mbtns"><button class="hb-btn big" data-m="adddayok">افزودن ستون</button><button class="hb-btn ghost" data-m="close">انصراف</button></div>');
  }

  /* ----- تب نمرات ----- */
  function viewGrades() {
    var f = S.gf, rows = (S.grades || []).filter(function (g) {
      return (f.grade === 'all' || g.grade === f.grade) && (f.kind === 'all' || g.kind === f.kind) && (!f.q || norm(g.name).indexOf(f.q) > -1 || norm(g.title).indexOf(f.q) > -1);
    });
    var seg = function (id, items, cur) { return '<div class="hb-seg" id="' + id + '">' + items.map(function (i) { return '<button data-v="' + i[0] + '" class="' + (cur === i[0] ? 'on' : '') + '">' + i[1] + '</button>'; }).join('') + '</div>'; };
    return '<div class="hb-hero"><div><h2>نمره‌ها</h2><p>فهرست نمره‌های ثبت‌شدهٔ ' + esc(SCHOOLS[S.school]) + '</p></div>' +
      '<svg viewBox="0 0 64 64" width="84" height="84" aria-hidden="true"><rect x="12" y="8" width="38" height="48" rx="6" fill="#fff" opacity=".95"/><path d="M20 22l3 3 6-6M20 34l3 3 6-6" stroke="#10b981" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 22h10M34 34h10M20 46h24" stroke="#c7cdf5" stroke-width="3" stroke-linecap="round"/><path d="M48 46l10-22 5 3-10 22-7 3z" fill="#fbbf24"/></svg></div>' +
      '<div class="hb-card">' + seg('gfGrade', [['all', 'همه پایه‌ها'], ['7', 'هفتم'], ['8', 'هشتم'], ['9', 'نهم']], f.grade) +
      seg('gfKind', [['all', 'همه'], ['class', 'نمره‌های کلاسی'], ['exam', 'آزمون‌ها']], f.kind) +
      '<div class="hb-search" style="margin-top:10px"><input id="gfQ" type="search" placeholder="نام دانش‌آموز یا عنوان…" value="' + esc(S.gf.qRaw || '') + '" autocomplete="off"></div></div>' +
      '<div class="hb-actions"><button class="hb-btn" data-act="gbatch">☑ ثبت گروهی کلاس</button><button class="hb-btn ghost" data-act="gnew">＋ نمرهٔ جدید</button></div>' +
      (S.grades === null ? '<div class="hb-empty">در حال بارگذاری…</div>' : rows.length ?
        '<div class="hb-glist">' + rows.map(function (g) {
          return '<div class="hb-g ' + scCls(g.score) + '" data-id="' + g.id + '"><div class="gi"><b>' + esc(g.name) + '</b><div class="gm"><span class="gp">' + GRADES[g.grade] + '</span><span>' + esc(g.title) + '</span><span>' + fa(g.date_fa) + '</span></div></div>' +
            '<span class="gs">' + fmtN(g.score) + '</span><button class="gb ed" data-act="gedit" aria-label="ویرایش">✎</button><button class="gb del" data-act="gdel" aria-label="حذف">🗑</button></div>';
        }).join('') + '</div>' : '<div class="hb-empty">نمره‌ای با این فیلتر پیدا نشد.</div>');
  }
  function gradeOpts(sel) { return Object.keys(GRADES).map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + GRADES[k] + '</option>'; }).join(''); }
  function nameOpts(grade, sel) { return rosterNames(S.school, grade).map(function (n) { return '<option' + (n === sel ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join(''); }
  function titleList() { var t = { 'نمره کلاسی': 1 }; (S.grades || []).forEach(function (g) { t[g.title] = 1; }); return '<datalist id="mTitles">' + Object.keys(t).slice(0, 40).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>'; }
  function openGradeNew() {
    var g0 = S.gf.grade !== 'all' ? S.gf.grade : S.grade; MODAL_CTX = { type: 'gnew' };
    openModal('<div class="hb-mh"><b>نمرهٔ جدید</b><span>' + esc(SCHOOLS[S.school]) + '</span></div>' +
      '<div class="hb-fgrid"><label>پایه<select id="mGrade">' + gradeOpts(g0) + '</select></label><label>دانش‌آموز<select id="mName">' + nameOpts(g0) + '</select></label></div>' +
      '<label class="hb-fl">عنوان<input id="mTitle" list="mTitles" value="نمره کلاسی" maxlength="80"></label>' + titleList() +
      '<label class="hb-fl">نمره (۰ تا ۲۰)<input id="mScore" class="hb-bigin" inputmode="decimal" placeholder="مثلاً ۱۸٫۵" autocomplete="off"></label>' +
      '<div class="hb-lab">تاریخ</div>' + dateSel('mDate', null) +
      '<div class="hb-mbtns"><button class="hb-btn big" data-m="gnewok">ثبت نمره</button><button class="hb-btn ghost" data-m="close">انصراف</button></div>');
  }
  function openGradeEdit(id) {
    var g = (S.grades || []).filter(function (x) { return x.id === id; })[0]; if (!g) return;
    MODAL_CTX = { type: 'gedit', id: id, g: g };
    openModal('<div class="hb-mh"><b>ویرایش نمره</b><span>' + esc(g.name) + ' · ' + GRADES[g.grade] + '</span></div>' +
      '<label class="hb-fl">عنوان<input id="mTitle" list="mTitles" value="' + esc(g.title) + '" maxlength="80"></label>' + titleList() +
      '<label class="hb-fl">نمره (۰ تا ۲۰)<input id="mScore" class="hb-bigin" inputmode="decimal" value="' + fmtN(g.score) + '" autocomplete="off"></label>' +
      (g.date ? '<div class="hb-lab">تاریخ</div>' + dateSel('mDate', g.date) : '') +
      '<div class="hb-mbtns"><button class="hb-btn big" data-m="geditok">ذخیره</button><button class="hb-btn ghost" data-m="close">انصراف</button></div>');
  }
  function openBatch() {
    var g0 = S.gf.grade !== 'all' ? S.gf.grade : S.grade; MODAL_CTX = { type: 'batch', grade: g0 };
    openModal('<div class="hb-mh"><b>ثبت گروهی کلاس</b><span>نمره را بنویسید و Enter بزنید؛ خانهٔ خالی ثبت نمی‌شود</span></div>' +
      '<div class="hb-fgrid"><label>پایه<select id="mGrade">' + gradeOpts(g0) + '</select></label><label>عنوان<input id="mTitle" list="mTitles" value="نمره کلاسی" maxlength="80"></label></div>' + titleList() +
      '<div class="hb-lab">تاریخ</div>' + dateSel('mDate', null) +
      '<div class="hb-blist" id="mBatch">' + batchRows(g0) + '</div>' +
      '<div class="hb-mbtns"><button class="hb-btn big" data-m="batchok">ذخیرهٔ نمره‌ها</button><button class="hb-btn ghost" data-m="close">انصراف</button></div>');
  }
  function batchRows(g) { return rosterNames(S.school, g).map(function (n) { return '<div class="hb-brow" data-n="' + esc(n) + '"><span>' + esc(n) + '</span><input class="hb-score" inputmode="decimal" placeholder="—" aria-label="نمره ' + esc(n) + '" autocomplete="off"></div>'; }).join(''); }

  function onModalClick(e) {
    var m = $('#hbModal');
    if (e.target.classList.contains('hb-sheet-bg')) return closeModal();
    var t = e.target.closest('button'); if (!t || !MODAL_CTX) return;
    if (t.dataset.st !== undefined && t.closest('#mStat')) { MODAL_CTX.st = t.dataset.st; m.querySelectorAll('#mStat button').forEach(function (b) { b.classList.toggle('on', b === t); }); return; }
    if (t.dataset.q) { $('#mScore').value = fa(t.dataset.q); return; }
    var a = t.dataset.m; if (!a) return;
    if (a === 'close') return closeModal();
    if (a === 'save') return saveCell(t);
    if (a === 'adddayok') {
      var iso = readDate('mDate'); if (!iso) return toast('تاریخ معتبر نیست', true);
      if (iso > todayISO()) return toast('روز آینده قابل ثبت نیست', true);
      if (S.reg.dates.indexOf(iso) < 0) { S.reg.dates.push(iso); S.reg.dates.sort(); }
      closeModal(); render(); return toast('ستون اضافه شد؛ روی خانه‌ها بزنید');
    }
    if (a === 'gnewok' || a === 'geditok') {
      var sc = parseScore($('#mScore').value); if (sc === null || isNaN(sc)) return toast('نمره باید عددی بین ۰ تا ۲۰ باشد', true);
      var title = ($('#mTitle').value || '').trim() || 'نمره کلاسی', dEl = $('#mDate'), date = dEl ? readDate('mDate') : null;
      if (dEl && !date) return toast('تاریخ معتبر نیست', true);
      var body = a === 'gnewok' ? { action: 'grade_create', school_key: S.school, grade: $('#mGrade').value, student_name: $('#mName').value, title: title, score: sc, date: date }
        : { action: 'grade_update', id: MODAL_CTX.id, title: title, score: sc, date: date || '' };
      t.disabled = true;
      return tapi(body).then(function () { closeModal(); toast('ذخیره شد'); loadGrades(); }).catch(function (er) { t.disabled = false; toast(er.message, true); });
    }
    if (a === 'examok') {
      var et = ($('#mTitle').value || '').trim() || 'آزمون', ed = readDate('mDate'), es = {}, en = 0, ebad = false;
      if (!ed) return toast('تاریخ معتبر نیست', true);
      m.querySelectorAll('.hb-brow').forEach(function (r) { var v = parseScore(r.querySelector('input').value); r.classList.toggle('err', isNaN(v)); if (isNaN(v)) ebad = true; else if (v !== null) { es[r.dataset.n] = v; en++; } });
      if (ebad) return toast('نمره باید بین ۰ تا ۲۰ باشد', true); if (!en) return toast('هیچ نمره‌ای وارد نشده', true);
      t.disabled = true;
      return tapi({ action: 'grade_batch', school_key: S.school, grade: S.grade, title: et, date: ed, scores: es }).then(function (j) { closeModal(); toast(fa(j.count) + ' نمره در دفتر ثبت شد'); loadRegister(); }).catch(function (er) { t.disabled = false; toast(er.message, true); });
    }
    if (a === 'batchok') {
      var ttl = ($('#mTitle').value || '').trim(), gd = readDate('mDate'), scores = {}, n = 0, bad = false;
      if (!ttl) return toast('عنوان را بنویسید', true); if (!gd) return toast('تاریخ معتبر نیست', true);
      m.querySelectorAll('.hb-brow').forEach(function (r) { var v = parseScore(r.querySelector('input').value); r.classList.toggle('err', isNaN(v)); if (isNaN(v)) bad = true; else if (v !== null) { scores[r.dataset.n] = v; n++; } });
      if (bad) return toast('نمره باید بین ۰ تا ۲۰ باشد', true);
      if (!n) return toast('هیچ نمره‌ای وارد نشده', true);
      t.disabled = true;
      return tapi({ action: 'grade_batch', school_key: S.school, grade: $('#mGrade').value, title: ttl, date: gd, scores: scores }).then(function (j) { closeModal(); toast(fa(j.count) + ' نمره ثبت شد'); loadGrades(); }).catch(function (er) { t.disabled = false; toast(er.message, true); });
    }
  }
  function onModalChange(e) {
    if (MODAL_CTX && MODAL_CTX.type === 'examreg' && e.target.closest('#mDate')) { var d = readDate('mDate'); if (d) $('#mBatch').innerHTML = examRows(d); return; }
    if (e.target.id !== 'mGrade') return;
    var g = e.target.value;
    if ($('#mName')) $('#mName').innerHTML = nameOpts(g);
    if ($('#mBatch')) $('#mBatch').innerHTML = batchRows(g);
  }
  function onModalKey(e) {
    if (e.key !== 'Enter' || !e.target.classList.contains('hb-score')) return;
    e.preventDefault(); var all = Array.prototype.slice.call(document.querySelectorAll('#mBatch .hb-score')), i = all.indexOf(e.target); (all[i + 1] || e.target).focus();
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
    if (t.classList.contains('cell')) return openCell(row.dataset.name, t.dataset.date);
    if (t.dataset.term) { var tm = t.dataset.term; return tapi({ action: 'set_term', school_key: S.school, grade: S.grade, term: tm }).then(function () { S.range = tm; S.reg = null; toast('از این لحظه در دفتر ' + (tm === 't1' ? 'نوبت اول' : 'نوبت دوم') + ' ثبت می‌شود'); return loadToday(); }).catch(function (er) { toast(er.message, true); }); }
    if (t.dataset.range) { S.range = t.dataset.range; return loadRegister(); }
    var gc = t.closest('.hb-g');
    if (gc && t.dataset.act === 'gedit') return openGradeEdit(+gc.dataset.id);
    if (gc && t.dataset.act === 'gdel') {
      var gg = (S.grades || []).filter(function (x) { return x.id === +gc.dataset.id; })[0];
      if (!gg || !confirm('نمرهٔ ' + gg.name + ' (' + gg.title + ') حذف شود؟')) return;
      return tapi({ action: 'grade_delete', id: gg.id }).then(function () { toast('حذف شد'); loadGrades(); }).catch(function (er) { toast(er.message, true); });
    }
    if (t.closest('#gfGrade')) { S.gf.grade = t.dataset.v; return render(); }
    if (t.closest('#gfKind')) { S.gf.kind = t.dataset.v; return render(); }
    var a = t.dataset.act; if (!a) return;
    if (a === 'retry') return S.tab === 'daftar' ? loadRegister() : S.tab === 'grades' ? loadGrades() : loadToday(true);
    if (a === 'copy') { var inp = $('#hbLink'); inp.select(); (navigator.clipboard ? navigator.clipboard.writeText(inp.value) : Promise.reject()).catch(function () { document.execCommand('copy'); }).then(function () { toast('لینک کپی شد'); }); return; }
    if (a === 'share') { var u = $('#hbLink').value, tx = 'حاضری امروز پایه ' + GRADES[S.grade] + ' — فقط نام خود را بنویسید:'; if (navigator.share) navigator.share({ title: 'حاضری', text: tx, url: u }).catch(function () {}); else window.open('https://wa.me/?text=' + encodeURIComponent(tx + '\n' + u), '_blank', 'noopener'); return; }
    if (a === 'rest') { if (!confirm('همهٔ ثبت‌نشده‌ها «حاضر» شوند؟')) return; return tapi({ action: 'mark_rest', school_key: S.school, grade: S.grade }).then(function (j) { toast(fa(j.count) + ' نفر حاضر شدند'); loadToday(); }).catch(function (er) { toast(er.message, true); }); }
    if (a === 'startnow') return tapi({ action: 'set_start', school_key: S.school, grade: S.grade, time: 'now' }).then(function () { toast('شروع کلاس ثبت شد'); loadToday(); }).catch(function (er) { toast(er.message, true); });
    if (a === 'clearstart') return tapi({ action: 'set_start', school_key: S.school, grade: S.grade, time: 'clear' }).then(function () { loadToday(); }).catch(function (er) { toast(er.message, true); });
    if (a === 'settime') { var v = prompt('ساعت شروع کلاس را به صورت ۲۴ ساعته بنویسید (مثلاً 07:30). ارقام انگلیسی:', ''); if (!v) return; return tapi({ action: 'set_start', school_key: S.school, grade: S.grade, time: v.trim() }).then(function () { toast('ساعت شروع تنظیم شد'); loadToday(); }).catch(function (er) { toast(er.message, true); }); }
    if (a === 'pdf') return printRegister();
    if (a === 'examreg') return openExamReg();
    if (a === 'gnew') return openGradeNew();
    if (a === 'gbatch') return openBatch();
    if (a === 'addday') return openAddDay();
    if (a === 'mklink') return tapi({ action: 'link_create', school_key: S.school, grade: S.grade, term: cls().term }).then(function () { toast('لینک ساخته شد'); return loadToday(); }).catch(function (er) { toast(er.message, true); });
    if (a === 'revoke') { if (!confirm('لینک حاضری حذف شود؟ دانش‌آموزان دیگر نمی‌توانند با آن حاضری بزنند.')) return; return tapi({ action: 'link_revoke', school_key: S.school, grade: S.grade }).then(function () { toast('لینک حذف شد'); return loadToday(); }).catch(function (er) { toast(er.message, true); }); }
    if (a === 'restabs') { if (!confirm('همهٔ ثبت‌نشده‌ها «غایب» شوند؟')) return; return tapi({ action: 'mark_rest', school_key: S.school, grade: S.grade, as: 'absent' }).then(function (j) { toast(fa(j.count) + ' نفر غایب شدند'); loadToday(); }).catch(function (er) { toast(er.message, true); }); }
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
