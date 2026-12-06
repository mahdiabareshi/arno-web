/* ============================================================
   ARNO LIVE PROJECTS — 360° virtual tours (v4.13)
   ------------------------------------------------------------
   Data-driven section: every [data-live-root] on any page is
   filled from the registry below. To add a new live project
   later, append ONE object to ARNO_LIVE_TOURS — no other code
   change is needed:

   {
     id: 'unique-id',
     poster: '../assets/images/live/<file>.webp',
     tour: 'https://kuula.co/share/collection/XXXX?...',
     fa: { name, location, desc, note },
     en: { name, location, desc, note }
   }

   The fullscreen viewer (big clean modal, distraction-free 360°
   experience) is built automatically for every card.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- REGISTRY ---------- */
  var T = [
    {
      id: 'nowshahr-villa-01',
      poster: '../assets/images/live/nowshahr-villa-01.webp',
      tour: 'https://kuula.co/share/collection/7Tygr?logo=0&info=1&fs=1&vr=0&sd=1&thumbs=1',
      fa: {
        name: 'ویلای نوشهر ۰۱',
        location: 'نوشهر، مازندران',
        desc: 'ویلای مدرن در نوشهر؛ طراحی بر پایه فضای باز، نور طبیعی غالب و متریال‌های گرم، برای زندگی آرام در شمال کشور.',
        note: 'این پروژه به‌صورت تور مجازی تعاملی ۳۶۰ درجه منتشر شده است؛ با ماوس یا لمس داخل فضا حرکت کنید و همه اتاق‌ها را بازدید کنید.'
      },
      en: {
        name: 'Nowshahr Villa 01',
        location: 'Nowshahr, Mazandaran',
        desc: 'A modern villa in Nowshahr shaped around generous open space, abundant natural light and warm materials — designed for calm northern living.',
        note: 'This project is published as an interactive 360° virtual tour — move through the space with your mouse or touch and visit every room.'
      }
    },
    {
      id: 'rooms-design',
      poster: '../assets/images/live/rooms-design.webp',
      tour: 'https://kuula.co/share/collection/7TyRX?logo=1&info=1&fs=1&vr=0&sd=1&thumbs=1',
      fa: {
        name: 'پروژه Rooms Design',
        location: 'ایران',
        desc: 'پروژه‌ای در طراحی داخلی که فضاهای زندگی را اتاق‌به‌اتاق روایت می‌کند؛ مطالعه‌ای فشرده در متریال، نورپردازی و حال‌وهوای فضا.',
        note: 'بازدید مجازی این پروژه به‌صورت تعاملی و ۳۶۰ درجه در دسترس است؛ وارد تور شوید و فضا را از هر زاویه ببینید.'
      },
      en: {
        name: 'Rooms Design',
        location: 'Iran',
        desc: 'An interior design project narrated room by room — a compact study of materials, lighting and spatial mood across connected living spaces.',
        note: 'The virtual visit is available as an interactive 360° tour — step inside and look around from any angle.'
      }
    }
  ];
  window.ARNO_LIVE_TOURS = T;

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var isFa = (document.documentElement.getAttribute('lang') || 'fa') === 'fa';
  var L = {
    fa: {
      open: 'مشاهده زنده پروژه', close: 'بستن بازدید زنده', fs: 'نمایش تمام‌صفحه',
      frame: 'تور مجازی ۳۶۰ درجه'
    },
    en: {
      open: 'View Live Project', close: 'Close live tour', fs: 'Fullscreen',
      frame: '360 virtual tour'
    }
  }[isFa ? 'fa' : 'en'];

  var ICON_360 = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="9.6" ry="4.3"/><path d="M4.7 14.4 3.3 18c-.3.8.2 1.7 1 1.8 2.4.3 5 .5 7.7.5s5.3-.2 7.7-.5c.8-.1 1.3-1 1-1.8l-1.4-3.6"/><path d="M12 7.6l2.1 3.7H9.9z"/></svg>';
  var ICON_PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.4-6.5-10.2A6.5 6.5 0 0 1 12 4.3a6.5 6.5 0 0 1 6.5 6.5C18.5 15.6 12 21 12 21z"/><circle cx="12" cy="10.8" r="2.3"/></svg>';
  var ICON_VR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 8.6c0-1.2 1-2.2 2.2-2.2h12.8c1.2 0 2.2 1 2.2 2.2v6.8c0 1.2-1 2.2-2.2 2.2h-3.3l-2.1-2.4h-4l-2.1 2.4H5.6c-1.2 0-2.2-1-2.2-2.2z"/><circle cx="12" cy="11.9" r="1.9"/></svg>';

  /* ---------- card renderer ---------- */
  function render() {
    var roots = document.querySelectorAll('[data-live-root]');
    if (!roots.length) return;
    roots.forEach(function (root) {
      if (root.getAttribute('data-live-done')) return;
      root.setAttribute('data-live-done', '1');
      var limit = parseInt(root.getAttribute('data-live-limit') || '0', 10);
      var list = limit > 0 ? T.slice(0, limit) : T;
      var html = '';
      list.forEach(function (p) {
        var d = p[isFa ? 'fa' : 'en'] || p.fa;
        html +=
          '<article class="lt-card">' +
            '<div class="lt-media">' +
              '<img loading="lazy" decoding="async" src="' + esc(p.poster) + '" alt="' + esc(d.name) + ' — 360° virtual tour">' +
              '<span class="lt-badge">' + ICON_360 + '<b>360°</b></span>' +
              '<span class="lt-live"><i></i>LIVE</span>' +
            '</div>' +
            '<div class="lt-body">' +
              '<div class="lt-head"><h3>' + esc(d.name) + '</h3>' +
                (d.location ? '<span class="lt-loc">' + ICON_PIN + esc(d.location) + '</span>' : '') +
              '</div>' +
              '<p class="lt-desc">' + esc(d.desc) + '</p>' +
              '<p class="lt-note">' + ICON_VR + '<span>' + esc(d.note) + '</span></p>' +
              '<button type="button" class="btn lt-open" data-live-open="' + esc(p.id) + '" aria-haspopup="dialog"><span>' + L.open + '</span><b>&#8599;</b></button>' +
            '</div>' +
          '</article>';
      });
      root.innerHTML = html;
      root.querySelectorAll('[data-live-open]').forEach(function (btn) {
        btn.addEventListener('click', function () { openTour(btn.getAttribute('data-live-open')); });
      });
    });
  }

  /* ---------- fullscreen viewer ---------- */
  var modal = null, frame = null, mTitle = null, mLoc = null, cur = null, lastFocus = null;

  function build() {
    modal = document.createElement('div');
    modal.className = 'lt-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', L.frame);
    modal.innerHTML =
      '<div class="lt-modal-bar">' +
        '<div class="lt-modal-title"><span class="lt-dot"></span><b></b><span class="lt-modal-loc"></span></div>' +
        '<div class="lt-modal-actions">' +
          '<button type="button" class="lt-mbtn lt-full" aria-label="' + L.fs + '" title="' + L.fs + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></svg></button>' +
          '<button type="button" class="lt-mbtn lt-close" aria-label="' + L.close + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '</div>' +
      '</div>' +
      '<div class="lt-modal-stage"><div class="lt-loader"><span></span></div>' +
      '<iframe class="lt-frame" allow="fullscreen; gyroscope; accelerometer; xr-spatial-tracking" allowfullscreen scrolling="no"></iframe></div>';
    document.body.appendChild(modal);
    frame = modal.querySelector('.lt-frame');
    mTitle = modal.querySelector('.lt-modal-title b');
    mLoc = modal.querySelector('.lt-modal-loc');
    modal.querySelector('.lt-close').addEventListener('click', closeTour);
    modal.querySelector('.lt-full').addEventListener('click', toggleFs);
    document.addEventListener('keydown', onKey);
    frame.addEventListener('load', function () {
      if (frame.getAttribute('src') && frame.getAttribute('src') !== 'about:blank') modal.classList.add('loaded');
    });
  }

  function openTour(id) {
    var p = null;
    for (var i = 0; i < T.length; i++) if (T[i].id === id) p = T[i];
    if (!p) return;
    var d = p[isFa ? 'fa' : 'en'] || p.fa;
    lastFocus = document.activeElement;
    if (!modal) build();
    cur = p;
    mTitle.textContent = d.name;
    mLoc.textContent = d.location || '';
    frame.title = d.name + ' — ' + L.frame;
    modal.classList.remove('loaded');
    frame.setAttribute('src', p.tour);
    modal.classList.add('open');
    if (window.__arnoLenis) { try { window.__arnoLenis.stop(); } catch (e) {} }
    document.body.style.overflow = 'hidden';
    if (window.gsap) gsap.fromTo(modal, { opacity: 0 }, { opacity: 1, duration: .3, ease: 'power2.out' });
    var c = modal.querySelector('.lt-close'); if (c) c.focus();
  }

  function closeTour() {
    if (!modal || !modal.classList.contains('open')) return;
    var done = function () {
      modal.classList.remove('open', 'loaded');
      frame.setAttribute('src', 'about:blank'); /* stops tour engine + audio */
      if (document.fullscreenElement && document.exitFullscreen) { try { document.exitFullscreen(); } catch (e) {} }
      if (window.__arnoLenis) { try { window.__arnoLenis.start(); } catch (e) {} }
      document.body.style.overflow = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };
    if (window.gsap) gsap.to(modal, { opacity: 0, duration: .24, ease: 'power2.in', onComplete: done });
    else done();
  }

  function toggleFs() {
    try {
      if (document.fullscreenElement) { if (document.exitFullscreen) document.exitFullscreen(); }
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
    } catch (e) {}
  }

  function onKey(e) {
    if (!modal || !modal.classList.contains('open')) return;
    if (e.key === 'Escape') closeTour();
  }

  render();
})();
