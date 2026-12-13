/* theme-plus.js — افزونهٔ ظاهری و تجربه کاربری (بدون دست‌زدن به منطق ورود، امنیت یا ربات) */
(function () {
  'use strict';
  var d = document;
  function ls(get, k, v) {            // دسترسی امن به localStorage
    try { return get ? JSON.parse(localStorage.getItem(k) || 'null') : localStorage.setItem(k, JSON.stringify(v)); }
    catch (e) { return null; }
  }
  function ready(fn) { d.readyState === 'loading' ? d.addEventListener('DOMContentLoaded', fn) : fn(); }

  ready(function () {
    var body = d.body;

    /* ---------- ظاهر شدن تدریجی هنگام اسکرول ---------- */
    if ('IntersectionObserver' in window) {
      var targets = d.querySelectorAll('body.tp-home .grade-card, body.tp-home .museum-banner, body.tp-home .history-banner, body.tp-home .life-banner, body.tp-home .about-section, body.tp-home .tp-stat, body.tp-hub .chapter-box');
      if (targets.length) {
        d.documentElement.classList.add('tp-js');
        var io = new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('tp-in'); io.unobserve(e.target); } });
        }, { threshold: 0.08 });
        targets.forEach(function (el, i) { el.classList.add('tp-r'); el.style.transitionDelay = (i % 4) * 70 + 'ms'; io.observe(el); });
        // اگر به هر دلیل مشاهده‌گر کار نکرد، همه‌چیز دیده شود
        setTimeout(function () { targets.forEach(function (el) { el.classList.add('tp-in'); }); }, 2500);
      }
    }

    /* ---------- نور دنبال‌کنندهٔ ماوس روی کارت پایه‌ها ---------- */
    d.querySelectorAll('body.tp-home .grade-card').forEach(function (c) {
      c.addEventListener('pointermove', function (e) {
        var r = c.getBoundingClientRect();
        c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        c.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });

    /* ---------- صفحهٔ پایه‌ها ---------- */
    if (body.classList.contains('tp-hub')) initHub();
  });

  function initHub() {
    var grade = (body_grade() || 'g');
    var KEY = 'tp_seen_' + grade;
    var LAST = 'tp_last_' + grade;
    var seen = ls(true, KEY) || {};

    // دسترس‌پذیری: سرتیترِ درس با کیبورد هم باز شود (منطق اصلی toggleLesson دست‌نخورده می‌ماند)
    d.querySelectorAll('.lesson-header').forEach(function (h) {
      h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0');
      var item = h.closest('.lesson-item');
      h.setAttribute('aria-expanded', item && item.classList.contains('active') ? 'true' : 'false');
      h.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h.click(); }
      });
    });
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        var it = m.target; var h = it.querySelector && it.querySelector('.lesson-header');
        if (h) h.setAttribute('aria-expanded', it.classList.contains('active') ? 'true' : 'false');
      });
    }).observe(d.querySelector('.main-container') || d.body, { attributes: true, attributeFilter: ['class'], subtree: true });

    // نشانهٔ «دیده‌شده» و شمارندهٔ پیشرفت هر درس
    function paint() {
      d.querySelectorAll('.lesson-item').forEach(function (item) {
        var links = item.querySelectorAll('a.action-btn'); if (!links.length) return;
        var n = 0;
        links.forEach(function (a) {
          var on = !!seen[a.getAttribute('href')];
          a.classList.toggle('tp-seen', on); if (on) n++;
        });
        var pill = item.querySelector('.tp-prog');
        if (!pill) {
          pill = d.createElement('span'); pill.className = 'tp-prog';
          var hd = item.querySelector('.lesson-header'), ic = item.querySelector('.toggle-icon');
          if (hd && ic) hd.insertBefore(pill, ic);
        }
        pill.textContent = n + ' از ' + links.length;
        pill.classList.toggle('done', n === links.length);
        pill.style.display = n ? '' : 'none';
      });
    }
    d.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a.action-btn'); if (!a) return;
      var href = a.getAttribute('href'); seen[href] = 1; ls(false, KEY, seen);
      var item = a.closest('.lesson-item'), nm = item && item.querySelector('.lesson-name');
      ls(false, LAST, { href: href, lesson: nm ? nm.textContent.trim() : '', what: a.textContent.trim() });
      paint();
    }, true); // capture: چون .buttons-grid انتشار کلیک را متوقف می‌کند
    paint();

    // نوار ابزار: جستجو + ادامهٔ مطالعه
    var main = d.querySelector('.main-container'); if (!main) return;
    var tools = d.createElement('div'); tools.className = 'tp-tools';
    tools.innerHTML =
      '<label class="tp-search"><span class="tp-sr" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">جستجوی درس</span>' +
      '<input type="search" id="tp-q" placeholder="جستجوی درس…" autocomplete="off"></label>' +
      '<a class="tp-resume" id="tp-resume" href="#"><span>▶</span><span><small>ادامهٔ مطالعه</small><b></b></span></a>';
    main.parentNode.insertBefore(tools, main);
    var empty = d.createElement('div'); empty.className = 'tp-empty'; empty.textContent = 'درسی با این عنوان پیدا نشد. عبارت دیگری را امتحان کن.';
    main.parentNode.insertBefore(empty, main);

    var last = ls(true, LAST), r = d.getElementById('tp-resume');
    if (last && last.href) {
      r.href = last.href; r.classList.add('show');
      r.querySelector('b').textContent = 'درس ' + last.lesson + ' — ' + last.what;
    }

    function norm(s) { // یکسان‌سازی ی/ک عربی و ارقام فارسی برای جستجو
      return (s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 0x06F0; })
        .replace(/[‌‏]/g, ' ').replace(/\s+/g, ' ').toLowerCase().trim();
    }
    var q = d.getElementById('tp-q');
    q.addEventListener('input', function () {
      var v = norm(q.value), shown = 0;
      d.querySelectorAll('.lesson-item').forEach(function (it) {
        var t = norm((it.querySelector('.lesson-num') || {}).textContent + ' ' + (it.querySelector('.lesson-name') || {}).textContent);
        var ok = !v || t.indexOf(v) > -1; it.style.display = ok ? '' : 'none'; if (ok) shown++;
      });
      d.querySelectorAll('.chapter-box').forEach(function (b) {
        var any = Array.prototype.some.call(b.querySelectorAll('.lesson-item'), function (i) { return i.style.display !== 'none'; });
        b.style.display = any ? '' : 'none';
      });
      empty.classList.toggle('show', !shown);
    });
  }
  function body_grade() { return (d.body.className.match(/\bg(\d)\b/) || [])[0]; }
})();
