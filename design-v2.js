/* design-v2.js — فقط تزئین ظاهری: آیکن‌های خطی به‌جای ایموجی و شمارهٔ بزرگ پایه‌ها */
(function () {
  'use strict';
  var I = {
    note: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V5.5M9 8h7M9 12h5"/>',
    quiz: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="m8 12.5 2.8 2.8L16.5 9"/>',
    essay: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17z"/><path d="m14.5 7.5 3 3"/>',
    files: '<path d="M3.5 7a2 2 0 0 1 2-2H10l2 2.5h6.5a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    flash: '<rect x="7" y="3.5" width="13.5" height="10" rx="2"/><path d="M4 8v9a2 2 0 0 0 2 2h10"/><path d="M11 8.5h5M11 11h3"/>',
    game: '<path d="M10 4a2 2 0 1 1 4 0v1.5h3.5V9H19a2 2 0 1 1 0 4h-1.5v3.5H14V15a2 2 0 1 0-4 0v1.5H6.5V13H5a2 2 0 1 1 0-4h1.5V5.5H10z"/>'
  };
  function ready(f) { document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', f) : f(); }
  ready(function () {
    var b = document.body;
    if (b.classList.contains('tp-hub')) {
      document.querySelectorAll('a.action-btn').forEach(function (a) {
        var k = (a.className.match(/btn-(note|quiz|essay|files|flash|game)/) || [])[1];
        var ic = a.querySelector('.action-icon');
        if (k && ic && !ic.querySelector('svg')) ic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + I[k] + '</svg>';
      });
    }
    if (b.classList.contains('tp-home')) {
      var fa = ['۷', '۸', '۹'];
      document.querySelectorAll('.grade-card').forEach(function (c, i) {
        c.setAttribute('data-n', fa[i] || '');
        var g = c.querySelector('.grade-icon'); if (g) g.setAttribute('data-n', fa[i] || '');
      });
    }
  });
})();
