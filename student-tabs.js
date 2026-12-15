/* student-tabs.js — تب‌های واقعی پنل دانش‌آموز: خانه / کارنامه (با نمودار) / رتبه‌بندی
   فقط نمایش را جدا می‌کند؛ داده‌ها از همان توابع و endpointهای موجود می‌آیند. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var panel = $('panel-content'); if (!panel) return;
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var name = '', school = '';
  try { name = localStorage.getItem('student_name') || ''; school = localStorage.getItem('school_name') || ''; } catch (e) {}
  var cur = 'home';

  /* ---- کادرها ---- */
  var chart = document.createElement('div'); chart.id = 'spChart'; chart.className = 'st-card'; chart.dataset.v = 'grades';
  chart.innerHTML = '<h3>📈 روند نمرات من</h3><div class="st-empty">هنوز نمره‌ای برای رسم نمودار نیست.</div>';
  var title = panel.querySelector('.grades-title');
  panel.insertBefore(chart, title || null);
  if (title) title.dataset.v = 'grades';
  var gc = $('grades-container'); if (gc) gc.dataset.v = 'grades';

  var rank = document.createElement('div'); rank.id = 'spRank'; rank.dataset.v = 'rank';
  rank.innerHTML = '<div class="st-card"><h3>🏆 رتبه‌بندی کلاس</h3><div class="st-empty">در حال دریافت…</div></div>';
  panel.appendChild(rank);

  /* ---- حاضری: دکمه در صفحهٔ خانه نمایش داده می‌شود ---- */
  var ck = $('btn-checkin');
  if (ck) {
    var wrap = document.createElement('div'); wrap.className = 'st-ck'; wrap.dataset.v = 'home';
    ck.style.cssText = 'width:100%;display:block'; wrap.appendChild(ck);
    var pc = panel.querySelector('.profile-card'); panel.insertBefore(wrap, pc ? pc.nextSibling : null);
  }

  /* ---- نمایش تب‌ها ---- */
  function viewOf(el) {
    if (el.dataset && el.dataset.v) return el.dataset.v;
    if (el.classList.contains('top-actions')) return 'none';
    return 'home';
  }
  function apply() {
    Array.prototype.forEach.call(panel.children, function (el) { el.classList.toggle('st-off', viewOf(el) !== cur); });
  }
  window.spShow = function (v) {
    cur = v; apply();
    var bar = $('spBar');
    if (bar) bar.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.go === v); });
    window.scrollTo({ top: 0 });
    if (v === 'rank') loadRank();
  };
  new MutationObserver(apply).observe(panel, { childList: true });
  apply();

  /* ---- نمودار نمرات (SVG ساده، بدون کتابخانه) ---- */
  function drawChart(grades) {
    var list = (grades || []).map(function (g) { return { n: g.exam_name || '', s: parseFloat(g.score) }; })
      .filter(function (g) { return isFinite(g.s) && g.s >= 0; }).reverse().slice(-12);   // سرور جدیدترین را اول می‌دهد
    if (!list.length) return;
    var W = 320, H = 170, L = 26, R = 10, T = 12, B = 22, iw = W - L - R, ih = H - T - B;
    var x = function (i) { return list.length === 1 ? L + iw / 2 : L + iw * i / (list.length - 1); };
    var y = function (v) { return T + ih * (1 - Math.min(20, v) / 20); };
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="نمودار نمرات" class="st-svg">';
    [0, 10, 20].forEach(function (t) { svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '" class="g"/><text x="' + (L - 4) + '" y="' + (y(t) + 3) + '" text-anchor="end">' + fa(t) + '</text>'; });
    svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(10) + '" y2="' + y(10) + '" class="pass"/>';
    if (list.length > 1) {
      var pts = list.map(function (g, i) { return x(i).toFixed(1) + ',' + y(g.s).toFixed(1); });
      svg += '<polygon points="' + L + ',' + y(0) + ' ' + pts.join(' ') + ' ' + x(list.length - 1).toFixed(1) + ',' + y(0) + '" class="ar"/><polyline points="' + pts.join(' ') + '" class="ln"/>';
    }
    list.forEach(function (g, i) {
      var c = g.s >= 17 ? '#10b981' : g.s >= 10 ? '#f59e0b' : '#ef4444';
      svg += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(g.s).toFixed(1) + '" r="4.5" fill="' + c + '" stroke="#fff" stroke-width="1.5"><title>' + esc(g.n) + ': ' + fa(g.s) + '</title></circle>';
      svg += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="xl">' + fa(i + 1) + '</text>';
    });
    svg += '</svg>';
    var sc = list.map(function (g) { return g.s; }), avg = sc.reduce(function (a, b) { return a + b; }, 0) / sc.length;
    var best = Math.max.apply(null, sc), trend = sc.length > 1 ? sc[sc.length - 1] - sc[0] : 0;
    chart.innerHTML = '<h3>📈 روند نمرات من</h3>' + svg +
      '<div class="st-chips"><span>میانگین: <b>' + fa(avg.toFixed(1)) + '</b></span><span>بالاترین: <b>' + fa(best) + '</b></span>' +
      (sc.length > 1 ? '<span>' + (trend >= 0 ? '📈 رو به بهبود' : '📉 نیاز به تلاش') + '</span>' : '') + '</div>' +
      '<div class="st-note">محور افقی: ' + fa(list.length) + ' آزمون آخر به ترتیب زمان (قدیمی → جدید)</div>';
  }
  function hook() {
    if (typeof window.renderGrades !== 'function' || window.renderGrades.__st) return false;
    var orig = window.renderGrades;
    var w = function (g) { var r = orig.apply(this, arguments); try { drawChart(g); } catch (e) {} return r; };
    w.__st = true; w.__pp = orig.__pp; window.renderGrades = w; return true;
  }
  hook(); document.addEventListener('DOMContentLoaded', hook); window.addEventListener('load', hook);

  /* ---- رتبه‌بندی کلاس (همان امتیازی که در کارت امتیاز نشان داده می‌شود) ---- */
  var loaded = false;
  function post(a) {
    return fetch('https://api.motadars.ir/pts_api.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: a, student_name: name, school_name: school }) }).then(function (r) { return r.json(); });
  }
  function loadRank() {
    if (loaded) return;
    Promise.all([post('summary'), post('board')]).then(function (r) {
      var s = r[0], b = r[1];
      if (s.status !== 'success' || b.status !== 'success') throw 0;
      loaded = true;
      var h = '<div class="st-card"><h3>🏆 رتبه‌بندی کلاس</h3><div class="st-me"><div><b>' + fa(s.rank) + '</b><span>رتبهٔ شما از ' + fa(s.class_size) + ' نفر</span></div><div><b>' + fa(s.total) + '</b><span>امتیاز شما</span></div></div>';
      var medal = ['🥇', '🥈', '🥉'];
      (b.rows || []).forEach(function (x) {
        h += '<div class="st-row' + (x.me ? ' me' : '') + (x.rank <= 3 ? ' t' + x.rank : '') + '"><span class="rk">' + (medal[x.rank - 1] || fa(x.rank)) + '</span><span class="nm">' + esc(x.name) + (x.me ? ' (شما)' : '') + '</span><span class="pt">' + fa(x.total) + '</span></div>';
      });
      if (s.rank > 10) h += '<div class="st-row me"><span class="rk">' + fa(s.rank) + '</span><span class="nm">' + esc(name) + ' (شما)</span><span class="pt">' + fa(s.total) + '</span></div>';
      h += '<div class="st-note">۱۰ نفر برتر کلاس شما؛ امتیاز از درسنامه، آزمون، فلش‌کارت، بازی و حضور جمع می‌شود.</div></div>';
      rank.innerHTML = h;
    }).catch(function () {
      rank.innerHTML = '<div class="st-card"><h3>🏆 رتبه‌بندی کلاس</h3><div class="st-empty">دریافت رتبه‌بندی ممکن نشد. اینترنت را بررسی و دوباره روی تب بزنید.</div></div>';
    });
  }
})();
