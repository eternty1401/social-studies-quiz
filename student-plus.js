/* student-plus.js — پنل دانش‌آموز: حاضری زمان‌دار، تب‌بار پایین و عکس پروفایل
   فقط توابع موجود صفحه را صدا می‌زند (openChatModal, openLeaderboardModal, openPasswordModal, logout …). */
(function () {
  'use strict';
  var API = 'https://api.motadars.ir/';
  var $ = function (i) { return document.getElementById(i); };
  var panel = $('panel-content'); if (!panel) return;
  var uname = localStorage.getItem('student_username') || '';
  function toast(m, bad) { var t = document.createElement('div'); t.className = 'sp-toast' + (bad ? ' bad' : ''); t.textContent = m; document.body.appendChild(t); requestAnimationFrame(function () { t.classList.add('show'); }); setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 300); }, 3200); }

  /* ---------- حاضری: ثبت با قانون ۱۰/۲۵ دقیقه (سرور) ---------- */
function devId() {
    var k = 'att_dev', v = '';
    try { v = localStorage.getItem(k) || ''; } catch (e) {}
    if (!v) { var m = document.cookie.match(/(?:^|; )att_dev=([\w-]+)/); v = m ? m[1] : ''; }
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(v)) { var a = new Uint8Array(16); (window.crypto || window.msCrypto).getRandomValues(a); v = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
    try { localStorage.setItem(k, v); } catch (e) {}
    try { document.cookie = 'att_dev=' + v + '; max-age=31536000; path=/; SameSite=Lax'; } catch (e) {}
    return v;
  }
  window.checkIn = async function () {
    var btn = $('btn-checkin'), today = new Date().toLocaleDateString('fa-IR');
    if (localStorage.getItem('last_checkin_date') === today) { alert('⚠️ شما امروز حاضری خود را ثبت کرده‌اید.'); return; }
    var grade = String(getStudentGrade()), school = /حسن/.test(schoolName) ? 'hasan_bin_ali' : 'hazrat_mahdi';
    if (!/^[789]$/.test(grade)) { alert('خطا: نام شما در فهرست کلاس پیدا نشد.'); return; }
    btn.disabled = true; btn.innerHTML = 'در حال ثبت... ⏳';
    try {
      var res = await fetch(API + 'att_checkin.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ student_name: studentName, school_key: school, grade: grade, device: devId() }) });
      var d = await res.json();
      if (d.status === 'success' || d.status === 'already') {
        localStorage.setItem('last_checkin_date', today); updateCheckinButton();
        var t = d.time ? ' ساعت ' + String(d.time).replace(/\d/g, function (x) { return '۰۱۲۳۴۵۶۷۸۹'[x]; }) : '';
        alert(d.status === 'already' ? 'ℹ️ حاضری شما قبلاً ثبت شده بود' + t + '.' : (d.result === 'late' ? '⏰ حاضری ثبت شد' + t + ' (با تأخیر).' : '✅ حاضری شما' + t + ' ثبت شد.'));
      } else { alert('❌ ' + (d.message || 'ثبت نشد.')); updateCheckinButton(); }
    } catch (e) { alert('❌ خطا در ارتباط با سرور.'); updateCheckinButton(); }
  };

  /* ---------- عکس پروفایل ---------- */
  var av = $('student-avatar');
  function setAvatar(url) {
    if (!av) return;
    var cam = av.querySelector('.sp-cam');
    if (url) { av.innerHTML = '<img alt="" src="' + url.replace(/"/g, '') + '">'; try { localStorage.setItem('student_avatar', url); } catch (e) {} }
    if (!av.querySelector('.sp-cam')) { var c = document.createElement('span'); c.className = 'sp-cam'; c.textContent = '📷'; av.appendChild(c); }
  }
  if (av) {
    av.setAttribute('role', 'button'); av.setAttribute('tabindex', '0'); av.setAttribute('aria-label', 'تغییر عکس پروفایل');
    var cached = ''; try { cached = localStorage.getItem('student_avatar') || ''; } catch (e) {}
    if (cached) setAvatar(cached);
    new MutationObserver(function () { if (!av.querySelector('.sp-cam')) { var u = ''; try { u = localStorage.getItem('student_avatar') || ''; } catch (e) {} if (u && !av.querySelector('img')) setAvatar(u); else setAvatar(null); } }).observe(av, { childList: true });
    setAvatar(null);
    if (uname) fetch(API + 'att_avatar.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'get', username: uname }) })
      .then(function (r) { return r.json(); }).then(function (j) { if (j && j.url) setAvatar(j.url); else { try { localStorage.removeItem('student_avatar'); } catch (e) {} } }).catch(function () {});
    var pick = function () { $('spFile').click(); };
    av.addEventListener('click', pick); av.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  }
  var file = document.createElement('input'); file.type = 'file'; file.id = 'spFile'; file.accept = 'image/jpeg,image/png,image/webp'; file.hidden = true; document.body.appendChild(file);
  file.addEventListener('change', function () {
    var f = file.files && file.files[0]; file.value = ''; if (!f) return;
    if (!/^image\//.test(f.type)) return toast('فقط فایل عکس انتخاب کنید', true);
    if (!uname) return toast('نام کاربری شما پیدا نشد؛ دوباره وارد شوید', true);
    var url = URL.createObjectURL(f), img = new Image();
    img.onload = function () {
      var s = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 256;
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256); URL.revokeObjectURL(url);
      c.toBlob(function (blob) {
        if (!blob) return toast('پردازش عکس انجام نشد', true);
        var pw = prompt('برای تغییر عکس، رمز عبور خودت را وارد کن:'); if (!pw) return;
        var fd = new FormData(); fd.append('action', 'upload'); fd.append('username', uname); fd.append('password', pw); fd.append('image', blob, 'avatar.jpg');
        toast('در حال بارگذاری عکس…');
        fetch(API + 'att_avatar.php', { method: 'POST', body: fd }).then(function (r) { return r.json(); })
          .then(function (j) { if (j.status === 'success' && j.url) { setAvatar(j.url); toast('عکس پروفایل ذخیره شد ✅'); } else toast(j.message || 'ذخیره نشد', true); })
          .catch(function () { toast('خطا در ارتباط با سرور', true); });
      }, 'image/jpeg', 0.88);
    };
    img.onerror = function () { URL.revokeObjectURL(url); toast('این عکس قابل خواندن نیست', true); };
    img.src = url;
  });

  /* ---------- تب‌بار پایین ---------- */
  document.body.classList.add('sp-on');
  var bar = document.createElement('nav'); bar.id = 'spBar'; bar.setAttribute('aria-label', 'منوی اصلی');
  bar.innerHTML = '<button data-go="home" class="on"><b>🏠</b>خانه</button><button data-go="grades"><b>📊</b>کارنامه</button>' +
    '<button data-go="checkin" class="ck" id="spCk"><b>📍</b><span id="spCkT">حاضری</span></button><button data-go="chat"><b>💬</b>پیام</button><button data-go="more"><b>⋯</b>بیشتر</button>';
  document.body.appendChild(bar);
  var syncVis = function () { bar.style.display = panel.style.display === 'none' ? 'none' : ''; };
  new MutationObserver(syncVis).observe(panel, { attributes: true, attributeFilter: ['style'] }); syncVis();
  var sheet = document.createElement('div'); sheet.id = 'spSheet';
  sheet.innerHTML = '<div class="bg"></div><div class="box" role="dialog" aria-label="بیشتر"><div class="grab"></div><div class="grid">' +
    '<button data-s="lb"><b>🏆</b>رتبه‌بندی</button><button data-s="pw"><b>🔑</b>تغییر رمز</button><button data-s="ph"><b>📷</b>تغییر عکس</button><button data-s="out" class="out"><b>🚪</b>خروج</button></div></div>';
  document.body.appendChild(sheet);
  var tog = function (on) { sheet.classList.toggle('open', on); };
  function mark(k) { bar.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.go === k); }); }
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var g = b.dataset.go;
    if (g === 'home') { window.scrollTo({ top: 0, behavior: 'smooth' }); mark('home'); }
    else if (g === 'grades') { var t = document.querySelector('.grades-title'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); mark('grades'); }
    else if (g === 'checkin') { $('btn-checkin').click(); }
    else if (g === 'chat') { openChatModal(); }
    else if (g === 'more') { tog(true); }
  });
  sheet.addEventListener('click', function (e) {
    if (e.target.classList.contains('bg')) return tog(false);
    var b = e.target.closest('button'); if (!b) return; tog(false);
    ({ lb: function () { openLeaderboardModal(); }, pw: function () { openPasswordModal(); }, ph: function () { $('spFile').click(); }, out: function () { logout(); } })[b.dataset.s]();
  });
  // وضعیت دکمهٔ حاضری را از دکمهٔ اصلی صفحه بخوان
  var src = $('btn-checkin');
  function syncCk() { var done = src.classList.contains('checked-in') || src.disabled && /ثبت شد/.test(src.textContent); $('spCk').classList.toggle('done', !!done); $('spCkT').textContent = done ? 'حاضر شدی' : 'حاضری'; }
  new MutationObserver(syncCk).observe(src, { attributes: true, childList: true, subtree: true }); syncCk();
})();
