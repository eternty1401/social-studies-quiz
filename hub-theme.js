/* hub-theme.js — دکمهٔ شب/روز صفحهٔ پایه‌ها (با همان کلید theme صفحهٔ اصلی هماهنگ است) */
(function () {
  'use strict';
  function get() { try { return localStorage.getItem('theme'); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem('theme', v); } catch (e) {} }
  function apply(dark) {
    document.body.classList.toggle('dark-mode', dark);
    var b = document.getElementById('hbTheme'); if (b) { b.textContent = dark ? '☀️' : '🌙'; b.setAttribute('aria-label', dark ? 'حالت روز' : 'حالت شب'); }
  }
  function init() {
    apply(get() === 'dark');
    var b = document.getElementById('hbTheme');
    if (b) b.addEventListener('click', function () { var d = !document.body.classList.contains('dark-mode'); set(d ? 'dark' : 'light'); apply(d); });
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
