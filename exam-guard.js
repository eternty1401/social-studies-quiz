/* exam-guard.js — حداکثر ۲ بار آزمون برای هر دانش‌آموز + هر گوشی فقط یک دانش‌آموز (در هر آزمون)
   examGuard(examKey, studentName, function (ok, message) {...})
   اگر سرور در دسترس نبود، همان قانون به‌صورت محلی (در همین گوشی) اعمال می‌شود. */
(function () {
  'use strict';
  var API = 'https://api.motadars.ir/exam_guard.php', MAX = 2;
  function devId() {
    var k = 'att_dev', v = '';
    try { v = localStorage.getItem(k) || ''; } catch (e) {}
    if (!v) { var m = document.cookie.match(/(?:^|; )att_dev=([\w-]+)/); v = m ? m[1] : ''; }
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(v)) { var a = new Uint8Array(16); (window.crypto || window.msCrypto).getRandomValues(a); v = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
    try { localStorage.setItem(k, v); } catch (e) {}
    try { document.cookie = 'att_dev=' + v + '; max-age=31536000; path=/; SameSite=Lax'; } catch (e) {}
    return v;
  }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  function nm(s) { return String(s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').trim(); }

  /* قانون محلی (پشتیبان وقتی سرور جواب نمی‌دهد) */
  function local(key, name) {
    var owner = ls('eg_dev_' + key);
    if (owner && owner !== nm(name)) return { ok: false, msg: 'در این گوشی قبلاً دانش‌آموز دیگری در همین آزمون شرکت کرده است. هر گوشی فقط برای یک دانش‌آموز مجاز است.' };
    var used = parseInt(ls('eg_n_' + key + '_' + nm(name)) || '0', 10);
    if (used >= MAX) return { ok: false, msg: 'شما در این آزمون ' + MAX + ' بار شرکت کرده‌اید و بیشتر مجاز نیست. برای فرصت دوباره با دبیر صحبت کنید.' };
    return { ok: true };
  }
  function mark(key, name) {
    ls('eg_dev_' + key, nm(name));
    ls('eg_n_' + key + '_' + nm(name), String(parseInt(ls('eg_n_' + key + '_' + nm(name)) || '0', 10) + 1));
  }

  window.examGuard = function (key, name, cb) {
    var pre = local(key, name);
    if (!pre.ok) return cb(false, pre.msg);          // قفل محلی همیشه اعمال می‌شود
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 8000);
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ action: 'begin', exam_key: key, student_name: name, device: devId() }) })
      .then(function (r) { clearTimeout(t); return r.json(); })
      .then(function (d) {
        if (d.status === 'success') { mark(key, name); cb(true, ''); }
        else if (d.status === 'denied') { ls('eg_dev_' + key, d.reason === 'device' ? '#other' : ls('eg_dev_' + key) || nm(name)); if (d.reason === 'attempts') ls('eg_n_' + key + '_' + nm(name), String(MAX)); cb(false, d.message); }
        else { mark(key, name); cb(true, ''); }       // خطای غیرمنتظرهٔ سرور: آزمون‌دهنده را معطل نکن
      })
      .catch(function () { clearTimeout(t); mark(key, name); cb(true, ''); });   // سرور در دسترس نیست: فقط قفل محلی
  };

  window.examGuardBlockHtml = function (msg) {
    return '<div style="text-align:center;padding:34px 18px"><div style="font-size:3rem">⛔</div>' +
      '<h2 style="color:#ef4444;margin:12px 0">امکان شرکت در آزمون نیست</h2>' +
      '<p style="color:#475569;line-height:1.9">' + String(msg).replace(/</g, '&lt;') + '</p>' +
      '<a href="index.html" style="display:inline-block;margin-top:18px;background:#1e3c72;color:#fff;padding:12px 25px;border-radius:8px;text-decoration:none;font-weight:bold">بازگشت به صفحهٔ اصلی</a></div>';
  };
})();
