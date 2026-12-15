// پارامتر سوم (examType) مشخص می‌کنه آزمون تستیه یا تشریحی
function submitScoreToTelegram(score, correctCount, examType = "testi") {
    let studentName = localStorage.getItem('student_name');
    let schoolName = localStorage.getItem('school_name');
    
    if (!studentName || !schoolName) {
        alert("⚠️ لطفاً ابتدا از منوی سایت وارد حساب کاربری خود شوید.");
        return;
    }

    const examName = document.title; 
    
    // 👇 تغییر در این بخش: گرفتن تاریخ و ساعت دقیق
    const now = new Date();
    const datePart = now.toLocaleDateString('fa-IR');
    const timePart = now.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
    const today = datePart + ' - ساعت ' + timePart;
    // 👆 پایان تغییر

    const apiUrl = "https://api.motadars.ir/save_grade.php"; 

    const payload = {
        student_name: studentName,
        school_name: schoolName,
        exam_name: examName,
        exam_type: examType,
        score: score,
        correct_count: correctCount,
        exam_date: today
    };

    // اگر ارتباط با سرور قطع بود، نمره در گوشی می‌ماند و بعداً خودکار ارسال می‌شود
    function box() { try { return JSON.parse(localStorage.getItem('grade_outbox') || '[]'); } catch (e) { return []; } }
    function setBox(a) { try { localStorage.setItem('grade_outbox', JSON.stringify(a)); } catch (e) {} }
    function post(p) {
        const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
        return fetch(apiUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p), signal: c.signal })
            .then(r => { clearTimeout(t); return r.json(); });
    }

    post(payload)
    .then(data => {
        if(data.status === 'success') {
            alert("✅ نمره شما با موفقیت ثبت شد.");
        } else {
            alert("❌ خطای دیتابیس: " + data.message);
        }
    })
    .catch(error => {
        const b = box(); b.push(payload); setBox(b);
        alert("⏳ ارتباط با سرور برقرار نشد (اگر بدون فیلترشکن هستید، آن را روشن کنید).\nنمره شما در این گوشی ذخیره شد و به‌محض اتصال، خودکار ثبت می‌شود.");
    });
}

// ارسال نمره‌های ذخیره‌شده‌ای که قبلاً ارسال نشده‌اند
(function () {
    const apiUrl = "https://api.motadars.ir/save_grade.php";
    function flushBox() {
        let b; try { b = JSON.parse(localStorage.getItem('grade_outbox') || '[]'); } catch (e) { b = []; }
        if (!b.length) return;
        const p = b[0];
        fetch(apiUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) })
            .then(r => r.json())
            .then(d => {
                if (d.status === 'success') {
                    try { const cur = JSON.parse(localStorage.getItem('grade_outbox') || '[]'); cur.shift(); localStorage.setItem('grade_outbox', JSON.stringify(cur)); } catch (e) {}
                    flushBox();
                }
            }).catch(() => {});
    }
    setTimeout(flushBox, 2000);
    setInterval(flushBox, 30000);
})();
