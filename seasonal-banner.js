(function () {
  function getSeasonalConfig() {
    try {
      return JSON.parse(localStorage.getItem('gsdc_seasonal_cfg') || '{}');
    } catch {
      return {};
    }
  }

  function renderSeasonalBanner(targetId) {
    const el = document.getElementById(targetId);
    if (!el) return;

    const cfg = getSeasonalConfig();
    if (cfg.enabled === false) {
      el.innerHTML = '';
      el.style.display = 'none';
      return;
    }

    const now = new Date();
    const m = now.getMonth() + 1;
    const d = now.getDate();

    let message = '';
    let badge = 'Good Smile Dental Care';

    // Manual override from Dashboard Settings
    if (cfg.overrideMode === 'eid_fitr') {
      badge = 'ঈদ মোবারক';
      message = 'পবিত্র ঈদ-উল-ফিতরের আন্তরিক শুভেচ্ছা! সবার জীবন হোক সুস্থ ও সুন্দর।';
    } else if (cfg.overrideMode === 'ramadan' && cfg.ramadanStart) {
      const start = new Date(cfg.ramadanStart);
      const diffDays = Math.floor((now - start) / 86400000) + 1;
      const totalDays = Number(cfg.ramadanDays || 30);
      if (diffDays >= 1 && diffDays <= totalDays) {
        const left = totalDays - diffDays + 1;
        badge = `পবিত্র রমজান • ${diffDays}ম দিন`;
        message = `রমজানুল মোবারক! পবিত্র ঈদ-উল-ফিতরের আর মাত্র ${left} দিন বাকি।`;
      }
    } else if (cfg.overrideMode === 'custom' && cfg.customText) {
      badge = cfg.customBadge || 'বিশেষ শুভেচ্ছা';
      message = cfg.customText;
    } else {
      // Automatic Calendar Dates
      if (m === 1 && d === 1) {
        badge = 'Happy New Year';
        message = `নতুন ইংরেজি বছর ${now.getFullYear()}-এর শুভেচ্ছা! আপনার সুস্থ ও সুন্দর হাসির প্রত্যাশায় Good Smile Dental Care।`;
      } else if (m === 3 && d === 6) {
        badge = 'World Dentist Day';
        message = 'বিশ্ব ডেন্টিস্ট দিবস (৬ মার্চ)-এর শুভেচ্ছা! সুস্থ দাঁত, সুন্দর হাসি।';
      } else {
        // Automatic Hijri date check (Islamic calendar)
        try {
          const hijri = new Intl.DateTimeFormat('en-u-ca-islamic', {
            day: 'numeric',
            month: 'numeric',
            year: 'numeric'
          }).formatToParts(now);
          const hDay = Number(hijri.find(p => p.type === 'day')?.value);
          const hMonth = Number(hijri.find(p => p.type === 'month')?.value);
          const hYear = hijri.find(p => p.type === 'year')?.value;

          if (hMonth === 1 && hDay === 1) {
            badge = 'হিজরি নববর্ষ';
            message = `নতুন আরবি বছর ${hYear} হিজরি-এর আন্তরিক শুভেচ্ছা ও মোবারকবাদ।`;
          } else if (hMonth === 9) {
            const left = Math.max(0, 30 - hDay + 1);
            badge = `পবিত্র রমজান • ${hDay}ম দিন`;
            message = `রমজানুল মোবারক! ঈদ-উল-ফিতরের আর আনুমানিক ${left} দিন বাকি।`;
          } else if (hMonth === 10 && hDay >= 1 && hDay <= 3) {
            badge = 'ঈদ মোবারক';
            message = 'পবিত্র ঈদ-উল-ফিতরের আন্তরিক শুভেচ্ছা! তকাব্বালাল্লাহু মিন্না ওয়া মিনকুম।';
          }
        } catch (e) {}
      }
    }

    if (!message) {
      el.innerHTML = '';
      el.style.display = 'none';
      return;
    }

    el.style.display = 'block';
    el.innerHTML = `
      <div style="background:linear-gradient(90deg,#087eaa,#0b98c5);color:#fff;padding:10px 16px;text-align:center;font-family:'Hind Siliguri',sans-serif;font-size:14px;line-height:1.5;box-shadow:0 2px 6px rgba(8,126,170,0.2);">
        <span style="background:rgba(255,255,255,0.2);padding:2px 10px;border-radius:999px;font-weight:700;margin-right:8px;font-size:12px;">${badge}</span>
        <span>${message}</span>
      </div>
    `;
  }

  window.renderSeasonalBanner = renderSeasonalBanner;
})();
