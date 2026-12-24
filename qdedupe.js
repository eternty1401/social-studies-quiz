/* qdedupe.js — جلوگیری از انتخاب سؤال‌های مشابه/تکراری در یک آزمون
   qSimilar(a, b) : آیا دو سؤال بانک (از نظر متن سؤال یا مفهوم پاسخ) شبیه‌اند؟
   qPickDistinct(pool, count, already) : از فهرست، تا count سؤال غیرمشابه (به ترتیب فهرست) برمی‌دارد */
(function (root) {
  'use strict';
  var STOP = {}; ('و در به از که را با این آن یا است هست بود شد می‌شود می شود شود های ها یک برای تا بر هر کدام کدامیک چه چرا چیست کدام‌اند کدامند را‌ بنویسید بنویس نام ببرید بیان کنید توضیح دهید مشخص کنید نمونه ذکر کنید دو سه چهار پنج چند عبارت‌اند عبارتند از‌ نیز هم اما ولی اگر آیا نه خود'.split(/\s+/)).forEach(function (w) { STOP[w] = 1; });
  function norm(s) {
    return String(s == null ? '' : s).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200f]/g, ' ')
      .replace(/[۰-۹0-9]/g, ' ').replace(/[^\u0600-\u06FFa-zA-Z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function stem(w) { return w.replace(/(ها|های|ان|ات|ی|تر|ترین)$/, '').replace(/^(می|نمی)\s?/, ''); }
  function toks(s) {
    var out = {}, n = 0;
    norm(s).split(' ').forEach(function (w) { if (w.length < 2 || STOP[w]) return; w = stem(w); if (w.length < 2 || STOP[w]) return; out[w] = 1; n++; });
    return out;
  }
  function size(o) { return Object.keys(o).length; }
  function inter(a, b) { var c = 0; for (var k in a) if (b[k]) c++; return c; }
  function answerText(q) {
    var a = q.answer;
    if (q.type === 'testi' && Array.isArray(q.options)) { var i = Array.isArray(a) ? a[0] : a; return q.options[i] || ''; }
    if (typeof q.key === 'string') return q.key;
    if (typeof a === 'string') return a;
    if (Array.isArray(a)) return a.join(' ');
    return '';
  }
  function cache(q) {
    if (!q.__dd) {
      var qs = q.q || q.question || '', as = q.type === 'truefalse' ? '' : answerText(q);
      Object.defineProperty(q, '__dd', { value: { qn: norm(qs), qt: toks(qs), at: toks(as), an: norm(as) }, enumerable: false });
    }
    return q.__dd;
  }
  function qSimilar(a, b) {
    if (a === b) return true;
    var x = cache(a), y = cache(b);
    if (x.qn && x.qn === y.qn) return true;                           // متن یکسان
    var sx = size(x.qt), sy = size(y.qt), m = Math.min(sx, sy);
    if (m >= 2) {
      var i = inter(x.qt, y.qt), j = i / (sx + sy - i), o = i / m;
      if (j >= 0.5 || (o >= 0.75 && i >= 3)) return true;             // متن سؤال شبیه
    }
    // پاسخ یکسان (مثلاً «امام علی (ع)») همراه با اشتراک موضوعی در صورت سؤال
    var ax = size(x.at), ay = size(y.at);
    if (ax >= 1 && ay >= 1 && x.an && x.an === y.an && x.an.length >= 4 && inter(x.qt, y.qt) >= 2) return true;
    if (ax >= 3 && ay >= 3) { var ia = inter(x.at, y.at); if (ia / Math.min(ax, ay) >= 0.8 && inter(x.qt, y.qt) >= 2) return true; }
    return false;
  }
  function qPickDistinct(pool, count, already) {
    var out = [], ref = (already || []).slice();
    for (var i = 0; i < pool.length && out.length < count; i++) {
      var q = pool[i], dup = false;
      for (var k = 0; k < ref.length; k++) if (qSimilar(q, ref[k])) { dup = true; break; }
      if (!dup) { out.push(q); ref.push(q); }
    }
    return out;
  }
  root.qSimilar = qSimilar; root.qPickDistinct = qPickDistinct;
})(typeof window !== 'undefined' ? window : globalThis);
