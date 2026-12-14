/* points-plus.js — امتیازدهی شش بخش هر درس (درسنامه، آزمون تستی، تشریحی، فایل‌ها، فلش کارت، بازی کلمات)
 * مقدار امتیاز فقط سمت سرور (pts_api.php) تعیین می‌شود؛ این فایل فقط می‌گوید دانش‌آموز چه فعالیتی را انجام داده.
 * هر دانش‌آموز فقط از بستهٔ پایهٔ خودش امتیاز می‌گیرد (سرور بررسی می‌کند). */
(function () {
  'use strict';
  var API = 'https://api.motadars.ir/pts_api.php';
  var m = location.pathname.match(/(haftom|hashtom|nohom)-lesson(\d{1,2})-(note|quiz|essay|files|flash|game)\.html$/);
  var ex = !m && location.pathname.match(/(haftom|hashtom|nohom)-exam-term([12])-flash\.html$/);
  var pkg, lesson, kind;
  if (m) { pkg = m[1]; lesson = m[2]; kind = m[3]; }
  else if (ex) { pkg = ex[1]; lesson = ex[2]; kind = 'exam'; }
  else return;

  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var name = get('student_name');
  if (!name) return;
  var school = get('school_name');
  var doneKey = 'pts_done_' + name + '_' + pkg + '_' + lesson + '_' + kind;

  /* ---------- زمان فعال و تعامل ---------- */
  var active = 0, lastAct = Date.now(), clicks = 0, maxScroll = 0, sent = false;
  function touch() { lastAct = Date.now(); }
  ['scroll', 'mousemove', 'touchstart', 'keydown', 'click'].forEach(function (ev) { addEventListener(ev, touch, { passive: true }); });
  addEventListener('click', function () { clicks++; }, true);
  addEventListener('touchend', function () { clicks++; }, { passive: true, capture: true });
  addEventListener('scroll', function () {
    var h = document.documentElement, den = h.scrollHeight - innerHeight;
    var p = den > 0 ? (scrollY || h.scrollTop) / den : 1;
    if (p > maxScroll) maxScroll = p;
  }, { passive: true });
  setInterval(function () { if (!document.hidden && Date.now() - lastAct < 30000) active++; check(); }, 1000);

  /* ---------- پیام کوچک ---------- */
  function toast(txt, bad) {
    var d = document.createElement('div');
    d.textContent = txt;
    d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:99999;padding:11px 18px;border-radius:14px;' +
      'font:700 14px Vazirmatn,Tahoma,sans-serif;direction:rtl;box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:90vw;text-align:center;' +
      (bad ? 'background:#475569;color:#fff' : 'background:#16a34a;color:#fff');
    document.body.appendChild(d);
    setTimeout(function () { d.style.transition = 'opacity .5s'; d.style.opacity = '0'; }, 3200);
    setTimeout(function () { d.remove(); }, 3800);
  }
  function fa(n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); }

  function send(extra) {
    var body = { action: 'award', student_name: name, school_name: school, pkg: pkg, lesson: lesson, kind: kind === 'exam' ? 'exam' : kind, secs: active };
    for (var k in extra) body[k] = extra[k];
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.status === 'success') {
          set(doneKey, extra && extra.score != null ? String(extra.score) : '1');
          if (d.gained > 0) toast('🎉 ' + fa(d.gained) + ' امتیاز گرفتید' + (d.bonus ? ' (با پاداش تکمیل درس)' : ''));
        } else if (d.status === 'denied') { set(doneKey, 'x'); toast('این بسته مخصوص پایهٔ دیگری است؛ امتیاز فقط از بستهٔ پایهٔ خودتان ثبت می‌شود.', true); }
        else if (d.status === 'capped') toast(d.message, true);
        else if (d.status === 'too_short') sent = false;
        else if (d.code === 'unknown') set(doneKey, 'x');
        return d;
      })
      .catch(function () { sent = false; });
  }

  /* ---------- قواعد هر بخش ---------- */
  function check() {
    if (sent || get(doneKey)) return;
    if (kind === 'note' && active >= 40 && maxScroll >= 0.6) go();
    else if (kind === 'files' && active >= 15 && (clicks >= 1 || maxScroll >= 0.5)) go();
    else if (kind === 'flash' && active >= 30 && clicks >= 5) go();
    else if (kind === 'exam' && active >= 30 && clicks >= 5) go();
    else if (kind === 'game' && !hasEndScreen() && active >= 45 && clicks >= 10) go();
  }
  function go(extra) { sent = true; send(extra || {}); }
  function hasEndScreen() { return !!document.getElementById('es'); }

  if (kind === 'game' && hasEndScreen()) {       // پایان بازی = نمایش صفحهٔ نتیجه
    var es = document.getElementById('es');
    new MutationObserver(function () {
      if (es.classList.contains('active') && !sent && !get(doneKey)) {
        if (active >= 30) go(); else toast('بازی را با دقت انجام دهید تا امتیاز ثبت شود.', true);
      }
    }).observe(es, { attributes: true, attributeFilter: ['class'] });
  }

  /* آزمون تستی/تشریحی: همان تابعی که نمره را برای دبیر می‌فرستد */
  if (kind === 'quiz' || kind === 'essay') {
    var wrap = function () {
      var orig = window.submitScoreToTelegram;
      if (typeof orig !== 'function' || orig.__pts) return;
      var f = function (score) {
        var r = orig.apply(this, arguments);
        try {
          var s = Number(score);
          if (isFinite(s)) {
            s = Math.max(0, Math.min(20, s));
            if (get(doneKey) === 'x') return r;
            var prev = parseFloat(get(doneKey));
            if (kind === 'essay' ? !get(doneKey) : !(prev >= s)) send(kind === 'quiz' ? { score: s } : {});
          }
        } catch (e) {}
        return r;
      };
      f.__pts = 1;
      window.submitScoreToTelegram = f;
    };
    wrap(); addEventListener('load', wrap);
  }
})();
