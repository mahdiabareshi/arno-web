/* ============================================================
   ARNO ENGINEERS GROUP — v4.23 LUXURY MOTION ENGINE (VASNA SYSTEM)
   Lightweight scroll-reveal: pure CSS + IntersectionObserver.
   NO animation library (GSAP/ScrollTrigger fully removed).
   Only opacity + transform are animated → GPU-composited, no jank.
   - Lenis smooth scroll stays on desktop only (self-driven rAF)
   - Every IntersectionObserver disconnects after first reveal
   - Scroll listeners: requestAnimationFrame + { passive: true }
   - prefers-reduced-motion honored
   - Watchdogs: nothing can pop in all at once, nothing stays hidden
   ============================================================ */
(function () {
  'use strict';

  var docEl = document.documentElement;
  docEl.classList.remove('no-js');
  docEl.classList.add('js');

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  var lang = docEl.lang === 'fa' ? 'fa' : 'en';
  var rtl = (docEl.getAttribute('dir') || '').toLowerCase() === 'rtl';
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  /* desktop rig (Lenis / cursor / magnetic / parallax / page-exit) — the
     reveal engine itself is UNIFIED: same IntersectionObserver path on
     every device, so mobile scrolling is as smooth as desktop. */
  var isMobile = !finePointer || window.innerWidth < 820;

  var TXT = {
    fa: {
      menuOpen: 'باز کردن منو', menuClose: 'بستن منو',
      sending: 'در حال ارسال…',
      okTitle: 'درخواست شما ثبت شد',
      okBody: 'از توجه شما سپاسگزاریم. تیم آرنو در اولین فرصت با شما تماس می‌گیرد.',
      errFields: 'لطفاً نام، شماره تماس معتبر و نوع درخواست را کامل کنید.'
    },
    en: {
      menuOpen: 'Open menu', menuClose: 'Close menu',
      sending: 'Sending…',
      okTitle: 'Your request has been received',
      okBody: 'Thank you for your interest. The ARNO team will contact you shortly.',
      errFields: 'Please complete your name, a valid phone number and the request type.'
    }
  };
  var T = TXT[lang];

  /* ---------- v5.0 API client (PHP backend on shared hosting) ---------- */
  var API = (function () {
    var LS_BASE = 'arno_api_base_v1', LS_TOK = 'arno_api_token_v1';
    var state = { base: '', online: false, token: '', probed: false, promise: null };
    function rootPath() {
      /* site root even when page lives in /fa/, /en/ or /backend/ (and on project pages like /arno-web/) */
      var p = location.pathname.replace(/[^/]*$/, '');
      p = p.replace(/\/(fa|en|backend)\/?$/, '/');
      return p.charAt(0) === '/' ? p : '/' + p;
    }
    function base() {
      if (state.base) return state.base;
      var meta = document.querySelector('meta[name="arno-api"]');
      var saved = '';
      try { saved = localStorage.getItem(LS_BASE) || ''; } catch (e) { }
      var b = saved || (meta && meta.getAttribute('content')) || '';
      if (!b) b = rootPath() + 'backend/api';
      else if (!/^https?:\/\//i.test(b) && b.charAt(0) !== '/') b = rootPath() + b.replace(/\/+$/, '');
      state.base = b.replace(/\/+$/, '');
      return state.base;
    }
    function req(path, opts, timeout) {
      opts = opts || {};
      opts.headers = opts.headers || {};
      if (state.token) opts.headers['Authorization'] = 'Bearer ' + state.token;
      var done = false;
      return new Promise(function (resolve) {
        var timer = setTimeout(function () {
          if (!done) { done = true; resolve({ ok: false, error: 'timeout', offline: true }); }
        }, timeout || 6000);
        fetch(base() + '/' + path, opts).then(function (r) {
          return r.json();
        }).then(function (j) {
          if (done) return; done = true; clearTimeout(timer);
          resolve(j && typeof j === 'object' ? j : { ok: false, error: 'bad_json' });
        }).catch(function (err) {
          if (done) return; done = true; clearTimeout(timer);
          resolve({ ok: false, error: 'network', offline: true, message: String(err && err.message || err) });
        });
      });
    }
    function probe(force) {
      if (force) { state.probed = false; state.online = false; state.promise = null; state.base = ''; }
      if (state.promise) return state.promise;
      state.promise = req('ping.php', { cache: 'no-store' }, 3500).then(function (res) {
        state.online = !!(res && res.ok);
        state.probed = true;
        return state.online;
      });
      return state.promise;
    }
    function tok(t) {
      if (t === undefined) return state.token;
      state.token = t || '';
      try { if (state.token) localStorage.setItem(LS_TOK, state.token); else localStorage.removeItem(LS_TOK); } catch (e) { }
    }
    function get(path) { return req(path, { cache: 'no-store' }); }
    function post(path, body) { return req(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); }
    function put(path, body) { return req(path, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); }
    function del(path) { return req(path, { method: 'DELETE' }); }
    function abs(u) { try { return new URL(u, location.href).href; } catch (e) { return u; } }
    return {
      probe: probe, base: base, tok: tok, abs: abs,
      get: get, post: post, put: put, del: del,
      isOnline: function () { return state.online; },
      sendContact: function (rec) { return post('contact.php', rec); },
      getArticles: function (lg) { return get('articles.php?limit=12' + (lg ? '&lang=' + lg : '')); },
      getProjects: function (lg) { return get('projects.php?limit=12' + (lg ? '&lang=' + lg : '')); },
      getRatings: function (slug, lang) { return get('ratings.php?slug=' + encodeURIComponent(slug) + (lang ? '&lang=' + lang : '')); },
      postRating: function (rec) { return post('ratings.php', rec); }
    };
  })();
  window.ARNOAPI = API;

  /* ---------- v4.23: motion flags — no GSAP anywhere ---------- */
  var anim = !reduced;                 /* animate at all?                  */
  var desktopFX = finePointer && !isMobile && anim;  /* desktop-only rigs  */
  if (!anim) docEl.classList.add('no-anim');
  /* v4.24: phones & tablets run ZERO scroll animation. Client report:
     the scroll-reveal chase + preloader still felt laggy on mobile.
     Touch now paints the FINISHED layout on the very first frame — no
     hidden elements, no IntersectionObserver work, no scroll-time JS,
     no boot screen. The resting look is identical; only the transient
     motion is removed. Desktop keeps the full premium system. */
  var touchInstant = isMobile && anim;
  if (touchInstant) docEl.classList.add('instant');

  /* ============================================================
     VASNA REVEAL ENGINE — the heart of the system
     CSS does the animating (opacity + transform transitions);
     this observer ONLY adds the final-state class once, then
     disconnects. Scroll costs nothing after an element appeared.
     ============================================================ */
  var SEL_REVEAL = '.reveal, .reveal-image, .stagger, .cta h2';
  var ioEngine = null, ioStarted = false;
  var pending = []; /* unrevealed targets — fling-scroll skip guard below */

  function revealEl(el) {
    if (el.dataset.ioDone) return;
    el.dataset.ioDone = '1';
    var pi = pending.indexOf(el); if (pi > -1) pending.splice(pi, 1);
    if (el.classList.contains('rv')) { el.classList.add('rv-on'); return; }
    if (el.classList.contains('dl')) { el.classList.add('dl-on'); return; }
    el.classList.add('visible');
    if (el.classList.contains('stagger')) {
      /* children got inline transition-delays — clear them after the
         entrance so hover feedback stays instant (no lingering lag) */
      setTimeout(function () {
        var kids = el.children;
        for (var i = 0; i < kids.length; i++) kids[i].style.transitionDelay = '';
      }, 1500);
    }
  }

  function showAllInstantly() {
    docEl.classList.add('booted');
    var ph0 = $('.page-hero'); if (ph0) ph0.classList.add('in');
    $$(SEL_REVEAL).forEach(function (el) { el.classList.add('visible'); });
    $$('.rv').forEach(function (el) { el.classList.add('rv-on'); });
    $$('.dl').forEach(function (el) { el.classList.add('dl-on'); });
    $$('.hero h1 i, .hero .eyebrow, .hero-copy p, .hero-copy .btn, .header, .page-hero .index, .page-hero p, .page-hero h1').forEach(function (el) {
      el.style.opacity = ''; el.style.transform = ''; el.style.visibility = '';
    });
    $$('.stagger').forEach(function (g) {
      var kids = g.children;
      for (var i = 0; i < kids.length; i++) kids[i].style.transitionDelay = '';
    });
  }

  function startReveals() {
    if (ioStarted) return; ioStarted = true;
    if (!anim || touchInstant || !('IntersectionObserver' in window)) { showAllInstantly(); return; }
    ioEngine = new IntersectionObserver(function (entries) {
      var batch = [], i;
      for (i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) { batch.push(entries[i].target); ioEngine.unobserve(entries[i].target); }
      }
      if (!batch.length) return;
      /* several containers entering together: tiny top-first offset so the
         page never "flashes" everything in a single frame (v4.24: snappier) */
      batch.sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; });
      for (i = 0; i < batch.length; i++) {
        (function (el, d) { setTimeout(function () { revealEl(el); }, d); })(batch[i], Math.min(i * 40, 200));
      }
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    $$(SEL_REVEAL).forEach(function (el) {
      if (el.dataset.ioBound) return;
      el.dataset.ioBound = '1';
      ioEngine.observe(el);
      pending.push(el);
    });
    $$('.rv, .dl').forEach(function (el) {
      if (el.dataset.ioBound) return;
      el.dataset.ioBound = '1';
      ioEngine.observe(el);
    });
    /* skip guard (v4.25 hardened): a fast fling can jump an element clean OVER
       the viewport in one frame — and IO delivery itself can lag seconds behind
       smooth scrolling (client-visible as images that "never come"). This tiny
       rAF-throttled scroll pass now reveals anything OFF-SCREEN ABOVE **and**
       anything already INSIDE the viewport on the very next frame, so reveal
       timing can never drift late. The list shrinks as elements reveal; when
       it empties the pass costs nothing. */
    var skipTick = false;
    function skipPass() {
      skipTick = false;
      if (!pending.length) return; /* nothing left to guard → zero work */
      var vh = window.innerHeight;
      for (var i = pending.length - 1; i >= 0; i--) {
        var r = pending[i].getBoundingClientRect();
        if (r.bottom < 0 || (r.top < vh && r.bottom > 0)) revealEl(pending[i]);
      }
    }
    function requestSkipPass() { if (!skipTick) { skipTick = true; requestAnimationFrame(skipPass); } }
    window.addEventListener('scroll', requestSkipPass, { passive: true });
    skipPass();
    /* stagger delays for grid children (Vasna Reveal pattern) */
    $$('.stagger').forEach(function (grid) {
      var kids = grid.children;
      for (var i = 1; i < kids.length; i++) {
        kids[i].style.transitionDelay = Math.min(i * 0.05, 0.45).toFixed(2) + 's';
      }
    });
    /* watchdog: anything still hidden while inside the viewport 3.5s after
       boot gets revealed — nothing can stay invisible, whatever happens */
    setTimeout(function () {
      $$(SEL_REVEAL).forEach(function (el) {
        if (el.dataset.ioDone) return;
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) revealEl(el);
      });
    }, 3500);
  }

  /* ---------- v4.9 guard: reveal-image never stuck half-clipped ---------- */
  function guardRevealImages() {
    if (!anim || touchInstant || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        io.unobserve(el);
        setTimeout(function () { el.classList.add('visible'); }, 2400);
      });
    }, { threshold: .1 });
    $$('.reveal-image').forEach(function (el) { io.observe(el); });
  }

  /* ---------- Smooth scroll (Lenis, desktop only — own rAF loop) ---------- */
  var lenis = null;
  if (window.Lenis && desktopFX) {
    try {
      lenis = new Lenis({ duration: 1.15, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
      window.__arnoLenis = lenis; /* admin panel: freeze page scroll while open */
      lenis.stop(); // locked until preloader finishes
      var lenisRaf = function (time) { lenis.raf(time); requestAnimationFrame(lenisRaf); };
      requestAnimationFrame(lenisRaf);
    } catch (e) { lenis = null; }
  }

  /* ---------- Header + progress bar (rAF-throttled, passive) ---------- */
  var header = $('.header'), progress = $('#progress'), lastP = -1, scrollTick = false;
  function updateScrollUI() {
    scrollTick = false;
    var y = window.scrollY || docEl.scrollTop || 0;
    if (header) header.classList.toggle('scrolled', y > 30);
    if (progress) {
      var max = docEl.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, y / max) : 0;
      if (Math.abs(p - lastP) > 0.001) { progress.style.transform = 'scaleX(' + p + ')'; lastP = p; }
    }
  }
  function requestScrollUI() { if (!scrollTick) { scrollTick = true; requestAnimationFrame(updateScrollUI); } }
  if (lenis) lenis.on('scroll', requestScrollUI);
  else {
    window.addEventListener('scroll', requestScrollUI, { passive: true });
    window.addEventListener('resize', requestScrollUI, { passive: true });
  }
  updateScrollUI();

  /* ---------- Footer year ---------- */
  $$('[data-year]').forEach(function (x) { x.textContent = new Date().getFullYear(); });

  /* ---------- Mobile menu ---------- */
  var mt = $('.menu-toggle'), mm = $('.mobile-menu'), menuOpen = false;
  if (mt && mm) {
    mm.setAttribute('data-lenis-prevent', ''); /* v4.9: wheel/touch scroll belongs to the menu */
    var mVeil = document.createElement('div');
    mVeil.className = 'mobile-veil';
    document.body.appendChild(mVeil);
    /* v4.9: highlight the current page inside the compact menu */
    var curPath = (location.pathname.split('/').pop() || 'index.html');
    $$('a', mm).forEach(function (a) {
      var h = (a.getAttribute('href') || '').split('/').pop();
      if (h && h === curPath) a.classList.add('active');
    });
    var setMenu = function (state) {
      menuOpen = state;
      mm.classList.toggle('open', state);
      mt.classList.toggle('open', state);
      document.body.classList.toggle('menu-open', state);
      mt.setAttribute('aria-expanded', state ? 'true' : 'false');
      mt.setAttribute('aria-label', state ? T.menuClose : T.menuOpen);
      if (lenis) { state ? lenis.stop() : lenis.start(); }
    };
    mt.addEventListener('click', function () { setMenu(!menuOpen); });
    mVeil.addEventListener('click', function () { setMenu(false); });
    $$('a', mm).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menuOpen) setMenu(false); });
    window.addEventListener('resize', function () { if (menuOpen && window.innerWidth > 980) setMenu(false); });
  }

  /* ---------- Custom cursor + magnetic buttons (vanilla rAF lerp — desktop) ---------- */
  var pointerLoopOn = false;
  function startPointerLoop(items) {
    if (pointerLoopOn) return;
    pointerLoopOn = true;
    /* v4.24: the lerp loop SLEEPS once every item has converged (delta <
       .08px) and wakes on the next mousemove — no permanent rAF burning
       frames while the desktop idles. Visually identical. */
    var tick = function () {
      var busy = false;
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var dx = it.tx - it.x, dy = it.ty - it.y;
        if (Math.abs(dx) > 0.08 || Math.abs(dy) > 0.08) busy = true;
        it.x += dx * it.k; it.y += dy * it.k;
        it.el.style.transform = 'translate3d(' + it.x.toFixed(1) + 'px,' + it.y.toFixed(1) + 'px,0)';
      }
      if (busy) requestAnimationFrame(tick);
      else pointerLoopOn = false;
    };
    requestAnimationFrame(tick);
  }
  function setupCursor() {
    if (!desktopFX) return;
    var cur = $('.cursor'), dot = $('.cursor-dot');
    if (!cur || !dot) return;
    docEl.classList.add('cursor-on');
    var cx0 = window.innerWidth / 2, cy0 = window.innerHeight / 2;
    var ring = { el: cur, x: cx0, y: cy0, tx: cx0, ty: cy0, k: 0.11 };
    var dotS = { el: dot, x: cx0, y: cy0, tx: cx0, ty: cy0, k: 0.3 };
    window.addEventListener('mousemove', function (e) {
      ring.tx = e.clientX; ring.ty = e.clientY;
      dotS.tx = e.clientX; dotS.ty = e.clientY;
      cur.classList.add('on'); dot.classList.add('on');
      startPointerLoop([ring, dotS]);
    }, { passive: true });
    document.addEventListener('mouseleave', function () { cur.classList.remove('on'); dot.classList.remove('on'); });
    $$('a, button, .project-card, .service-card, .article-card').forEach(function (el) {
      el.addEventListener('mouseenter', function () { cur.classList.add('big'); });
      el.addEventListener('mouseleave', function () { cur.classList.remove('big'); });
    });
  }
  function setupMagnetic() {
    if (!desktopFX) return;
    var mags = [];
    $$('.btn').forEach(function (b) {
      var m = { el: b, x: 0, y: 0, tx: 0, ty: 0, k: 0.16 };
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        m.tx = (e.clientX - r.left - r.width / 2) * .18;
        m.ty = (e.clientY - r.top - r.height / 2) * .26;
        startPointerLoop(mags);
      });
      b.addEventListener('mouseleave', function () { m.tx = 0; m.ty = 0; });
      mags.push(m);
    });
    if (mags.length) startPointerLoop(mags);
  }

  /* ---------- Inline stagger helper (opacity+transform only) ----------
     Used by filters / insights expand / gallery expand — the vanilla
     equivalent of the old GSAP fromTo stagger tweens. */
  function animateIn(els, o) {
    els = Array.prototype.slice.call(els || []);
    if (!els.length) return;
    o = o || {};
    var y = o.y != null ? o.y : 26, dur = o.dur || 0.6, step = o.step || 0.05, cap = o.cap != null ? o.cap : 0.45;
    if (reduced) { els.forEach(function (el) { el.style.transition = ''; el.style.transitionDelay = ''; el.style.opacity = ''; el.style.transform = ''; }); return; }
    els.forEach(function (el) {
      el.style.transition = 'none';
      el.style.opacity = '0';
      el.style.transform = 'translateY(' + y + 'px)';
    });
    void docEl.offsetWidth; /* commit the start state before transitioning */
    els.forEach(function (el, i) {
      el.style.transition = 'opacity ' + dur + 's var(--ease),transform ' + dur + 's var(--ease)';
      el.style.transitionDelay = Math.min(i * step, cap).toFixed(2) + 's';
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
    setTimeout(function () {
      els.forEach(function (el) {
        el.style.transition = ''; el.style.transitionDelay = ''; el.style.opacity = ''; el.style.transform = '';
      });
    }, (dur + cap) * 1000 + 160);
  }

  /* ---------- v4.9 Project gallery: 6 previews + show more/less + fullscreen lightbox ---------- */
  function faDig(n) { return String(n).replace(/[0-9]/g, function (d) { return '\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9'[+d]; }); }
  function setupGallery() {
    var roots = document.querySelectorAll('[data-gallery-root]');
    if (!roots.length) return;
    var isFa = (document.documentElement.getAttribute('lang') || 'fa') === 'fa';

    roots.forEach(function (root) {
      var more = root.querySelector('[data-gmore]');
      var tgl = root.querySelector('[data-gtoggle]');
      if (!more || !tgl || !more.innerHTML.trim()) return;
      tgl.addEventListener('click', function () {
        var closing = !more.hasAttribute('hidden');
        if (closing) {
          more.setAttribute('hidden', '');
          tgl.setAttribute('aria-expanded', 'false');
          tgl.classList.remove('is-open');
          var s1 = tgl.querySelector('span'); if (s1) s1.textContent = tgl.getAttribute('data-more') || '';
        } else {
          more.removeAttribute('hidden');
          tgl.setAttribute('aria-expanded', 'true');
          tgl.classList.add('is-open');
          var s2 = tgl.querySelector('span'); if (s2) s2.textContent = tgl.getAttribute('data-less') || '';
          animateIn(more.querySelectorAll('.g-item'), { y: 26, dur: .65, step: .06, cap: .5 });
        }
        updateParallax();
      });
    });

    var items = [];
    roots.forEach(function (root) {
      root.querySelectorAll('[data-gitem]').forEach(function (btn) {
        var img = btn.querySelector('img');
        if (!img || !img.getAttribute('src')) return;
        var gi = items.length;
        btn.setAttribute('data-gi', String(gi));
        items.push({ src: img.getAttribute('data-full') || img.getAttribute('src'), alt: img.getAttribute('alt') || '' });
        btn.addEventListener('click', function () { openLB(gi); });
      });
    });
    if (!items.length) return;

    var lb = null, lbImg = null, lbCap = null, lbCount = null, cur = 0, lastFocus = null, lbBusy = false;

    function buildLB() {
      lb = document.createElement('div');
      lb.className = 'lb';
      lb.setAttribute('role', 'dialog');
      lb.setAttribute('aria-modal', 'true');
      lb.setAttribute('aria-label', isFa ? '\u06AF\u0627\u0644\u0631\u06CC \u062A\u0635\u0627\u0648\u06CC\u0631 \u067E\u0631\u0648\u0698\u0647' : 'Project photo gallery');
      lb.innerHTML =
        '<div class="lb-stage"><img class="lb-img" alt=""></div>' +
        '<span class="lb-count"></span>' +
        '<button type="button" class="lb-btn lb-close" aria-label="' + (isFa ? '\u0628\u0633\u062A\u0646' : 'Close') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '<button type="button" class="lb-btn lb-prev" aria-label="' + (isFa ? '\u0642\u0628\u0644\u06CC' : 'Previous') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5l7 7-7 7"/></svg></button>' +
        '<button type="button" class="lb-btn lb-next" aria-label="' + (isFa ? '\u0628\u0639\u062F\u06CC' : 'Next') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7"/></svg></button>' +
        '<div class="lb-cap"></div>';
      document.body.appendChild(lb);
      lbImg = lb.querySelector('.lb-img');
      lbCap = lb.querySelector('.lb-cap');
      lbCount = lb.querySelector('.lb-count');
      lb.querySelector('.lb-close').addEventListener('click', closeLB);
      lb.querySelector('.lb-prev').addEventListener('click', function () { step(-1); });
      lb.querySelector('.lb-next').addEventListener('click', function () { step(1); });
      lb.addEventListener('click', function (e) { if (e.target === lb) closeLB(); });
      document.addEventListener('keydown', onKey);
      var sx = 0, sy = 0, on = false;
      lb.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; on = true; });
      lb.addEventListener('pointerup', function (e) {
        if (!on) return; on = false;
        var dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy)) step(dx > 0 ? (isFa ? 1 : -1) : (isFa ? -1 : 1));
      });
    }
    function onKey(e) {
      if (!lb || !lb.classList.contains('open')) return;
      if (e.key === 'Escape') closeLB();
      else if (e.key === 'ArrowLeft') step(isFa ? 1 : -1);
      else if (e.key === 'ArrowRight') step(isFa ? -1 : 1);
    }
    function num(n) { return isFa ? faDig(n) : String(n); }
    function paint(n) {
      cur = (n + items.length) % items.length;
      var it = items[cur];
      lbImg.src = it.src; lbImg.alt = it.alt;
      lbCap.textContent = it.alt;
      lbCount.textContent = num(cur + 1) + ' / ' + num(items.length);
    }
    function step(dir) {
      if (lbBusy || !lb.classList.contains('open')) return;
      lbBusy = true;
      if (reduced) { paint(cur + dir); lbBusy = false; return; }
      lbImg.style.transition = 'opacity .16s ease,transform .16s ease';
      lbImg.style.opacity = '0';
      lbImg.style.transform = 'translateX(' + (dir * -26) + 'px)';
      setTimeout(function () {
        paint(cur + dir);
        var nx = new Image(); nx.src = items[(cur + 1) % items.length].src;
        lbImg.style.transition = 'none';
        lbImg.style.transform = 'translateX(' + (dir * 26) + 'px) scale(.985)';
        void lbImg.offsetWidth;
        lbImg.style.transition = 'opacity .34s ease,transform .34s cubic-bezier(.22,.61,.36,1)';
        lbImg.style.opacity = '1';
        lbImg.style.transform = 'none';
        setTimeout(function () { lbImg.style.transition = ''; lbBusy = false; }, 380);
      }, 170);
    }
    function openLB(i) {
      lastFocus = document.activeElement;
      if (!lb) buildLB();
      paint(i);
      lb.classList.add('open');
      if (window.__arnoLenis) { try { window.__arnoLenis.stop(); } catch (err) { } }
      document.body.style.overflow = 'hidden';
      if (anim) {
        requestAnimationFrame(function () {
          lb.classList.add('vis');
          lbImg.style.transition = 'none';
          lbImg.style.opacity = '0';
          lbImg.style.transform = 'scale(.97)';
          void lbImg.offsetWidth;
          lbImg.style.transition = 'opacity .4s ease,transform .4s cubic-bezier(.22,.61,.36,1)';
          lbImg.style.opacity = '1';
          lbImg.style.transform = 'none';
          setTimeout(function () { lbImg.style.transition = ''; }, 440);
        });
      }
      var c = lb.querySelector('.lb-close'); if (c) c.focus();
    }
    function closeLB() {
      if (!lb || !lb.classList.contains('open')) return;
      var done = function () {
        lb.classList.remove('open', 'vis');
        lbImg.src = '';
        if (window.__arnoLenis) { try { window.__arnoLenis.start(); } catch (err) { } }
        document.body.style.overflow = '';
        if (lastFocus && lastFocus.focus) lastFocus.focus();
      };
      if (anim && !reduced) {
        lb.classList.remove('vis');
        setTimeout(done, 240);
      } else done();
    }
  }

  /* ---------- Insights: show 6 cards, toggle the rest (show more / less) ---------- */
  function setupInsightsToggle() {
    var grid = $('.article-grid');
    if (!grid) return;
    var cards = $$('.article-card', grid);
    if (cards.length <= 6) return;
    var L = lang === 'fa'
      ? { more: 'نمایش بیشتر', less: 'نمایش کمتر' }
      : { more: 'Show more', less: 'Show less' };
    grid.classList.add('collapsed');
    cards.slice(6).forEach(function (c) { c.classList.add('is-extra'); });
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'articles-toggle';
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    btn.querySelector('span').textContent = L.more;
    var wrap = document.createElement('div');
    wrap.className = 'articles-more';
    wrap.appendChild(btn);
    grid.parentNode.insertBefore(wrap, grid.nextSibling);
    var busy = false;
    btn.addEventListener('click', function () {
      if (busy) return;
      busy = true;
      var extras = cards.slice(6);
      if (grid.classList.contains('collapsed')) {
        /* expand: reveal the remaining articles with a soft stagger */
        grid.classList.remove('collapsed');
        btn.setAttribute('aria-expanded', 'true');
        extras.forEach(function (c) {
          c.dataset.ioDone = '1';
          c.classList.add('visible');
        });
        animateIn(extras, { y: 30, dur: .7, step: .05, cap: .5 });
        btn.querySelector('span').textContent = L.less;
        btn.classList.add('open');
        setTimeout(function () { busy = false; updateParallax(); }, 900);
      } else {
        /* collapse: back to the first 6, bring the reader back to the grid */
        grid.classList.add('collapsed');
        btn.setAttribute('aria-expanded', 'false');
        btn.querySelector('span').textContent = L.more;
        btn.classList.remove('open');
        if (lenis) lenis.scrollTo(cards[0], { offset: -150, duration: .8 });
        else window.scrollTo({ top: cards[0].getBoundingClientRect().top + window.scrollY - 150, behavior: reduced ? 'auto' : 'smooth' });
        setTimeout(function () { busy = false; }, 400);
      }
    });
  }

  /* ---------- Project filters ---------- */
  function setupFilters() {
    var btns = $$('[data-filter]');
    if (!btns.length) return;
    var busy = false;
    var matches = function (card, f) {
      if (f === 'all') return true;
      var cats = (card.dataset.category || '').trim().split(/\s+/);
      return cats.indexOf(f) !== -1;
    };
    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (busy || btn.classList.contains('active')) return;
        btns.forEach(function (x) { x.classList.remove('active'); });
        btn.classList.add('active');
        var f = btn.dataset.filter;
        var cards = $$('[data-category]');
        if (reduced) {
          cards.forEach(function (c) { c.classList.toggle('hidden', !matches(c, f)); });
          return;
        }
        busy = true;
        var hide = [], show = [];
        cards.forEach(function (c) { (matches(c, f) ? show : hide).push(c); });
        var showPhase = function () {
          show.forEach(function (c) { c.classList.remove('hidden'); });
          animateIn(show, { y: 22, dur: .55, step: .05, cap: .45 });
          setTimeout(function () { busy = false; updateParallax(); }, 1100);
        };
        if (!hide.length) { showPhase(); return; }
        hide.forEach(function (c, i) {
          c.style.transition = 'opacity .3s ease,transform .3s ease';
          c.style.transitionDelay = (i * 0.015).toFixed(2) + 's';
          c.style.opacity = '0';
          c.style.transform = 'scale(.97)';
        });
        setTimeout(function () {
          hide.forEach(function (c) {
            c.classList.add('hidden');
            c.style.transition = ''; c.style.transitionDelay = ''; c.style.opacity = ''; c.style.transform = '';
          });
          showPhase();
        }, 340);
      });
    });
  }

  /* ---------- v4.26 article star rating (این پست چقدر مفید بود؟) ---------- */
  function toFaDig(n) { return String(n).replace(/[0-9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[+d]; }); }
  function setupRatings() {
    var roots = $$('[data-rating]');
    if (!roots.length) return;
    var isFa = (document.documentElement.getAttribute('lang') || 'fa') === 'fa';
    var L = isFa ? {
      pick: 'اول ستاره‌ها را انتخاب کنید.',
      err: 'ثبت امتیاز ناموفق بود؛ دوباره تلاش کنید.',
      localSaved: 'امتیاز شما ذخیره شد.',
      saved: function (n, avg) {
        return 'ثبت شد — تاکنون ' + toFaDig(n) + ' نفر امتیاز داده‌اند · میانگین ' + toFaDig(avg) + ' از ۵';
      },
      savedLocal: function (n) { return 'امتیاز شما ذخیره شد — تاکنون ' + toFaDig(n) + ' امتیاز در این مرورگر ثبت شده است.'; },
      total: function (n, avg) {
        return 'تاکنون ' + toFaDig(n) + ' نفر امتیاز داده‌اند · میانگین ' + toFaDig(avg) + ' از ۵';
      },
      votedBefore: function (v) { return 'امتیاز قبلی شما: ' + toFaDig(v) + ' ستاره — می‌توانید تغییر دهید.'; },
      zero: 'هنوز امتیازی ثبت نشده — اولین نفر باشید.'
    } : {
      pick: 'Choose the stars first.',
      err: 'Rating failed; please try again.',
      localSaved: 'Your rating was saved.',
      saved: function (n, avg) {
        return 'Saved — ' + n + ' rating' + (n > 1 ? 's' : '') + ' so far · average ' + avg + ' of 5';
      },
      savedLocal: function (n) { return 'Your rating was saved — ' + n + ' rating' + (n > 1 ? 's' : '') + ' in this browser.'; },
      total: function (n, avg) {
        return n + ' rating' + (n > 1 ? 's' : '') + ' so far · average ' + avg + ' of 5';
      },
      votedBefore: function (v) { return 'Your previous rating: ' + v + ' stars — you can change it.'; },
      zero: 'No ratings yet — be the first.'
    };

    roots.forEach(function (root) {
      var slug = root.getAttribute('data-slug') || '';
      var lang = root.getAttribute('data-lang') || (isFa ? 'fa' : 'en');
      var stars = Array.prototype.slice.call(root.querySelectorAll('.star'));
      var submit = root.querySelector('.rate-submit');
      var msg = root.querySelector('.rate-msg');
      if (!stars.length || !submit || !msg || !slug) return;

      var LS_MY = 'arno_rate_my_' + slug + '_' + lang;
      var LS_AG = 'arno_rate_agg_' + slug + '_' + lang;
      var selected = 0, busy = false;

      function readJson(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
      function writeJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

      function paint(n) {
        stars.forEach(function (b, i) { b.classList.toggle('on', i < n); });
      }
      function myVote() { return parseInt(readJson(LS_MY) || 0, 10) || 0; }

      selected = myVote();
      if (selected) { paint(selected); msg.textContent = L.votedBefore(selected); }

      stars.forEach(function (b, i) {
        b.addEventListener('mouseenter', function () { paint(i + 1); });
        b.addEventListener('focus', function () { paint(i + 1); });
        b.addEventListener('click', function () {
          selected = i + 1;
          writeJson(LS_MY, selected);
          paint(selected);
          msg.classList.remove('err'); msg.classList.remove('ok');
          msg.textContent = '';
        });
      });
      root.querySelector('.stars').addEventListener('mouseleave', function () { paint(selected || 0); });

      function showTotal(n, avg) {
        if (n > 0) { msg.classList.remove('err'); msg.classList.add('ok'); msg.textContent = L.total(n, avg); }
        else { msg.classList.remove('ok', 'err'); msg.textContent = L.zero; }
      }

      /* current totals: server first, local aggregate as offline fallback */
      API.getRatings(slug, lang).then(function (r) {
        if (r && r.ok && r.data) showTotal(r.data.votes, r.data.avg || 0);
      }).catch(function () {
        var agg = readJson(LS_AG);
        if (agg && agg.n) showTotal(agg.n, agg.n ? Math.round((agg.sum / agg.n) * 10) / 10 : 0);
      });

      submit.addEventListener('click', function () {
        if (busy) return;
        if (!selected) {
          msg.classList.remove('ok'); msg.classList.add('err');
          msg.textContent = L.pick;
          return;
        }
        busy = true;
        var old = submit.querySelector('span');
        var oldTxt = old ? old.textContent : '';
        if (old) old.textContent = isFa ? 'در حال ثبت…' : 'Sending…';
        API.postRating({ slug: slug, lang: lang, stars: selected, website: '' }).then(function (r) {
          if (r && r.ok && r.data && typeof r.data.votes === 'number') {
            writeJson(LS_AG, { n: r.data.votes, sum: r.data.sum });
            msg.classList.remove('err'); msg.classList.add('ok');
            msg.textContent = L.saved(r.data.votes, r.data.avg || 0);
          } else { throw new Error('bad response'); }
        }).catch(function () {
          var agg = readJson(LS_AG) || { n: 0, sum: 0 };
          agg.n += 1; agg.sum += selected;
          writeJson(LS_AG, agg);
          msg.classList.remove('err'); msg.classList.add('ok');
          msg.textContent = L.savedLocal(agg.n);
        }).then(function () {
          busy = false;
          if (old) old.textContent = oldTxt;
        });
      });
    });
  }

  /* ---------- Contact form (validation + animated success) ---------- */
  function normDigits(s) {
    return String(s).replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
  }
  function setupForms() {
    $$('form[data-demo]').forEach(function (f) {
      f.noValidate = true;
      var btn = f.querySelector('button[type="submit"]');
      var msg = document.createElement('div');
      msg.className = 'form-msg'; msg.setAttribute('aria-live', 'polite');
      if (btn) f.insertBefore(msg, btn); else f.appendChild(msg);
      var sel = f.querySelector('select');
      if (sel) {
        var firstOpt = sel.querySelector('option');
        var placeholderVal = firstOpt ? firstOpt.textContent : '';
        sel.addEventListener('change', function () {
          var v = sel.value.trim();
          sel.classList.toggle('filled', !!v && v !== placeholderVal);
          sel.classList.remove('invalid');
        });
      }
      f.addEventListener('input', function (e) {
        if (e.target.classList) e.target.classList.remove('invalid');
        msg.textContent = '';
      });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        if (f.dataset.busy) return;
        var ok = true;
        $$('input', f).forEach(function (inp) {
          var v = normDigits(inp.value).trim();
          var isPhone = /تماس|phone|mobile/i.test(inp.placeholder || '');
          var bad = v.length < 2 || (isPhone && !/^[+\d][\d\s\-()]{6,}$/.test(v));
          inp.classList.toggle('invalid', bad);
          if (bad) ok = false;
        });
        if (sel && (!sel.value.trim() || sel.value.trim() === (sel.querySelector('option') || {}).textContent)) {
          sel.classList.add('invalid'); ok = false;
        }
        if (!ok) {
          msg.textContent = T.errFields;
          msg.classList.remove('err'); void msg.offsetWidth; msg.classList.add('err');
          return;
        }
        /* v5.0: real submit → PHP backend (graceful offline fallback to local inbox) */
        f.dataset.busy = '1';
        var span = btn ? btn.querySelector('span') : null;
        var oldLabel = span ? span.textContent : '';
        if (btn) { btn.disabled = true; if (span) span.textContent = T.sending; }
        var inputs = $$('input,select,textarea', f);
        var rec = {
          date: new Date().toISOString(),
          lang: lang,
          page: (location.pathname.split('/').pop() || 'contact.html'),
          name: inputs[0] ? inputs[0].value.trim() : '',
          phone: inputs[1] ? inputs[1].value.trim() : '',
          type: sel ? sel.value.trim() : '',
          message: ($$('textarea', f)[0] ? $$('textarea', f)[0].value.trim() : ''),
          website: ''
        };
        var okBox = document.createElement('div');
        okBox.className = 'form-success';
        okBox.innerHTML =
          '<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="#c6a05f" stroke-width="1.4"/><path fill="none" stroke="#e2c381" stroke-width="2" stroke-linecap="round" d="M15 27l8 8 15-17"/></svg>' +
          '<h3></h3><p></p>';
        okBox.querySelector('h3').textContent = T.okTitle;
        okBox.querySelector('p').textContent = T.okBody;
        var showOk = function () {
          f.appendChild(okBox);
          requestAnimationFrame(function () {
            okBox.classList.add('show');
            if (anim) {
              var path = okBox.querySelector('path'), circle = okBox.querySelector('circle');
              try {
                var L = path.getTotalLength();
                path.style.strokeDasharray = L; path.style.strokeDashoffset = L;
                circle.style.strokeDasharray = 151; circle.style.strokeDashoffset = 151;
                void path.getBoundingClientRect();
                path.style.transition = 'stroke-dashoffset .6s cubic-bezier(.22,.61,.36,1) .25s';
                circle.style.transition = 'stroke-dashoffset .8s ease-in-out';
                path.style.strokeDashoffset = '0';
                circle.style.strokeDashoffset = '0';
              } catch (err) { }
            }
          });
          setTimeout(function () {
            okBox.classList.remove('show');
            setTimeout(function () { okBox.remove(); }, 550);
            f.reset();
            if (sel) { sel.classList.remove('filled', 'invalid'); }
          }, 4200);
        };
        var storeLocal = function () {
          /* admin inbox fallback: keep submission in this browser when server is unreachable */
          try {
            var box = JSON.parse(localStorage.getItem('arno_admin_msgs_v1') || '[]');
            box.unshift({ date: rec.date, lang: rec.lang, page: rec.page, name: rec.name, phone: rec.phone, type: rec.type, message: rec.message });
            localStorage.setItem('arno_admin_msgs_v1', JSON.stringify(box.slice(0, 200)));
          } catch (err) { }
        };
        var finish = function (onServer) {
          delete f.dataset.busy;
          if (btn) { btn.disabled = false; if (span) span.textContent = oldLabel; }
          if (!onServer) storeLocal();
          showOk();
        };
        API.probe().then(function (online) {
          if (!online) { setTimeout(function () { finish(false); }, 450); return; }
          API.sendContact(rec).then(function (res) {
            setTimeout(function () { finish(!!(res && res.ok)); }, 350);
          });
        });
      });
    });
  }

  /* ---------- Services mega menu (nav hover · 2 columns) ---------- */
  var ICONS = {
    compass: '<circle cx="12" cy="5.6" r="2.1"/><path d="M10.7 7.6 4.6 19.6"/><path d="M13.3 7.6l6.1 12"/><path d="M6.9 15.2h10.2"/>',
    crane: '<path d="M3 21h18"/><path d="M8 21V4"/><path d="M8 4h13"/><path d="M21 4v3.2"/><path d="M19.5 7.2v4.2"/><path d="M17.8 11.4h3.4"/>',
    shield: '<path d="M12 3l7 2.8v5.1c0 4.4-2.9 8.3-7 10.1-4.1-1.8-7-5.7-7-10.1V5.8z"/><path d="M9.2 11.9l2 2 3.6-3.9"/>',
    clipboard: '<rect x="5.5" y="4.5" width="13" height="16.5" rx="1.6"/><path d="M9 4.5V2.8h6v1.7"/><path d="M9.3 12.6l1.9 1.9 3.5-3.7"/><path d="M9.3 17h5.4"/>',
    trend: '<path d="M3 17.2l5.6-5.6 4 4L21 7.2"/><path d="M15.6 7.2H21v5.4"/>',
    roller: '<rect x="3.5" y="3.8" width="12.5" height="5" rx="1.2"/><path d="M16 6.3h3.4a1.1 1.1 0 0 1 1.1 1.1v3.2a1.1 1.1 0 0 1-1.1 1.1h-7.6v2.6"/><rect x="10.2" y="14.3" width="3.2" height="6.9" rx="1.1"/>',
    gear: '<circle cx="12" cy="12" r="3.1"/><path d="M12 2.9v2.3M12 18.8v2.3M2.9 12h2.3M18.8 12h2.3M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/>',
    cap: '<path d="M12 4.2 2.6 8.8 12 13.4l9.4-4.6z"/><path d="M6.6 10.7v4.5c0 1.5 2.4 2.9 5.4 2.9s5.4-1.4 5.4-2.9v-4.5"/><path d="M21.4 8.8v5.2"/>'
  };

  var MEGA_DATA = {
    fa: {
      more: 'نمایش همه خدمات', less: 'نمایش کمتر', view: 'مشاهده خدمات',
      items: [
        { t: 'طراحی معماری', d: 'از تحلیل زمین و برنامه فیزیکی تا کانسپت، فاز یک و دو، نما و طراحی داخلی.', icon: 'compass', href: 'architecture.html' },
        { t: 'اجرا و مدیریت ساخت', d: 'مدیریت پیمان، برنامه‌ریزی، تدارکات، کنترل کیفیت و تحویل مستند.', icon: 'crane', href: 'construction.html' },
        { t: 'مجری ذی‌صلاح', d: 'ساختار اجرایی و مسئولیت‌پذیری فنی در چارچوب مجوزهای معتبر پروژه.', icon: 'shield', href: 'qualified-executor.html' },
        { t: 'کنترل و نظارت پروژه', d: 'کنترل روند اجرا، نقاط بازرسی، گزارش‌های QC و پیگیری اصلاحات.', icon: 'clipboard', href: 'supervision.html' },
        { t: 'مشارکت در ساخت', d: 'امکان‌سنجی، سناریوی اقتصادی، ساختار همکاری و توسعه ارزش ملک.', icon: 'trend', href: 'development.html' },
        { t: 'بازسازی', d: 'بازطراحی، برآورد، هماهنگی تأسیسات، خرید و اجرای یکپارچه.', icon: 'roller', href: 'renovation.html' },
        { t: 'خدمات مهندسی', d: 'نقشه‌برداری، هماهنگی خدمات آزمایشگاهی، BMS، مدارک و خدمات پروژه.', icon: 'gear', href: 'engineering.html' },
        { t: 'آموزش پروژه‌محور', d: 'آموزش اجرای ساختمان با اتکا به فرآیند واقعی پروژه، چک‌لیست و کیس‌استادی.', icon: 'cap', href: 'academy.html' }
      ]
    },
    en: {
      more: 'Show all services', less: 'Show less', view: 'View',
      items: [
        { t: 'Architecture Design', d: 'From site analysis and program to concept, detailed design, façade and interiors.', icon: 'compass', href: 'architecture.html' },
        { t: 'Construction & Delivery', d: 'Construction management, procurement, quality control and documented handover.', icon: 'crane', href: 'construction.html' },
        { t: 'Qualified Executor', d: 'Technical execution and accountable delivery within project-specific legal authorizations.', icon: 'shield', href: 'qualified-executor.html' },
        { t: 'Project Supervision & QC', d: 'Execution reviews, inspection points, QC reporting and corrective-action tracking.', icon: 'clipboard', href: 'supervision.html' },
        { t: 'Development & Partnership', d: 'Feasibility, project economics, partnership structuring and value development.', icon: 'trend', href: 'development.html' },
        { t: 'Renovation', d: 'Redesign, budgeting, MEP coordination, procurement and integrated execution.', icon: 'roller', href: 'renovation.html' },
        { t: 'Engineering Services', d: 'Surveying, laboratory coordination, BMS, documentation and project services.', icon: 'gear', href: 'engineering.html' },
        { t: 'ARNO Academy', d: 'Project-led construction education using real workflows, checklists and case studies.', icon: 'cap', href: 'academy.html' }
      ]
    }
  };

  function setupMega() {
    var nav = $('.nav');
    if (!nav) return;
    var link = $$('.nav a').filter(function (a) { return /services\.html/.test(a.getAttribute('href') || ''); })[0];
    if (!link) return;
    var D = MEGA_DATA[lang] || MEGA_DATA.fa;
    var items = D.items;

    var drop = document.createElement('div');
    drop.className = 'nav-drop';
    link.parentNode.insertBefore(drop, link);
    drop.appendChild(link);
    link.setAttribute('aria-haspopup', 'true');
    link.setAttribute('aria-expanded', 'false');

    /* small downward caret so visitors see the menu trigger */
    var caret = document.createElement('span');
    caret.className = 'nav-caret';
    caret.setAttribute('aria-hidden', 'true');
    caret.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 9.5l6 6 6-6"/></svg>';
    link.appendChild(caret);

    var mega = document.createElement('div');
    mega.className = 'mega';
    mega.setAttribute('role', 'menu');

    /* column 1 — service list (4 previews + expandable full list) */
    var listCol = document.createElement('div');
    listCol.className = 'mega-col mega-list';
    var anchors = items.map(function (it, i) {
      var a = document.createElement('a');
      a.className = 'mega-item' + (i >= 4 ? ' extra' : '') + (i === 0 ? ' active' : '');
      a.href = it.href;
      a.innerHTML = '<i>' + ('0' + (i + 1)).slice(-2) + '</i><span></span>';
      a.querySelector('span').textContent = it.t;
      listCol.appendChild(a);
      return a;
    });
    var more = document.createElement('button');
    more.type = 'button';
    more.className = 'mega-more';
    more.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg><span></span>';
    more.querySelector('span').textContent = D.more;
    listCol.appendChild(more);

    /* column 2 — live preview panel (icon + title + desc + view link) */
    var panelCol = document.createElement('div');
    panelCol.className = 'mega-col mega-panel';
    panelCol.innerHTML =
      '<span class="mega-icon"><svg viewBox="0 0 24 24" aria-hidden="true"></svg></span>' +
      '<h4 class="mega-title"></h4><p class="mega-desc"></p>' +
      '<a class="mega-view" href="#"><span></span><b>↗</b></a>';
    var pIcon = panelCol.querySelector('.mega-icon svg');
    var pTitle = panelCol.querySelector('.mega-title');
    var pDesc = panelCol.querySelector('.mega-desc');
    var pView = panelCol.querySelector('.mega-view');
    var pViewLabel = panelCol.querySelector('.mega-view span');

    mega.appendChild(listCol);
    mega.appendChild(panelCol);
    drop.appendChild(mega);

    var active = 0, expanded = false;
    function setPanel(i, instant) {
      active = i;
      var it = items[i];
      pIcon.innerHTML = ICONS[it.icon] || '';
      pTitle.textContent = it.t;
      pDesc.textContent = it.d;
      pView.href = it.href;
      pViewLabel.textContent = D.view + ' ' + it.t;
      anchors.forEach(function (a, j) { a.classList.toggle('active', j === i); });
      if (anim && !instant) {
        panelCol.classList.remove('swap');
        void panelCol.offsetWidth;
        panelCol.classList.add('swap');
      }
    }
    setPanel(0, true);

    var closeTimer = null;
    function openMenu() {
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      drop.classList.add('open');
      link.setAttribute('aria-expanded', 'true');
    }
    function closeMenu() {
      drop.classList.remove('open');
      link.setAttribute('aria-expanded', 'false');
    }
    drop.addEventListener('mouseenter', openMenu);
    drop.addEventListener('mouseleave', function () {
      if (closeTimer) clearTimeout(closeTimer);
      closeTimer = setTimeout(closeMenu, 200);
    });
    drop.addEventListener('focusin', openMenu);
    drop.addEventListener('focusout', function (e) {
      if (!drop.contains(e.relatedTarget)) closeMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drop.classList.contains('open')) { closeMenu(); link.blur(); }
    });
    anchors.forEach(function (a, i) {
      a.addEventListener('mouseenter', function () { setPanel(i); });
      a.addEventListener('focus', function () { setPanel(i); });
    });
    more.addEventListener('click', function () {
      expanded = !expanded;
      listCol.classList.toggle('expanded', expanded);
      more.querySelector('span').textContent = expanded ? D.less : D.more;
      var svg = more.querySelector('svg path');
      if (svg) svg.setAttribute('d', expanded ? 'M18 15.5l-6-6-6 6' : 'M6 9.5l6 6 6-6');
      updateParallax();
    });
  }

  /* ---------- Soft page transitions (desktop only — CSS class) ---------- */
  function setupPageExit() {
    if (!desktopFX) return;
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest('a') : null;
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || /^(mailto|tel|javascript):/i.test(href)) return;
      if (a.target === '_blank' || a.hasAttribute('download')) return;
      if (/^https?:\/\//i.test(href) && href.indexOf(location.host) === -1 && location.host) return;
      try { if (a.href && a.href.split('#')[0] === location.href.split('#')[0]) return; } catch (err) { }
      e.preventDefault();
      document.body.classList.add('leaving');
      setTimeout(function () { window.location.href = href; }, 280);
      setTimeout(function () { window.location.href = href; }, 700); // safety
    });
  }

  /* ---------- Preloader → intro sequence (CSS-driven, unified) ---------- */
  function runBoot() {
    var pre = $('.preloader');
    /* v4.24: touch = instant content. No boot screen, no scroll lock,
       no intro timeline — the page is simply there from frame one. */
    if (touchInstant) { showAllInstantly(); return; }
    docEl.classList.add('is-loading');
    var finished = false;
    var finish = function () {
      if (finished) return; finished = true;
      docEl.classList.remove('is-loading');
      docEl.classList.add('booted');             /* CSS reveals key off this */
      var ph = $('.page-hero');
      if (ph) ph.classList.add('in');            /* page-hero fade-in */
      if (lenis) lenis.start();
      startReveals();
    };
    if (!pre) { finish(); return; }
    if (reduced) {
      /* reduced motion: quick fade exit */
      var outFast = function () {
        pre.classList.add('out');
        setTimeout(function () { pre.style.display = 'none'; finish(); }, 150);
      };
      if (document.readyState === 'complete') setTimeout(outFast, 60);
      else {
        window.addEventListener('load', function () { setTimeout(outFast, 60); });
        setTimeout(outFast, 1600); /* safety — never stuck */
      }
      return;
    }
    /* unified premium exit: intro plays in CSS → inner fades up → panel slides away */
    var pageLoaded = (document.readyState === 'complete');
    var introDone = false, exitStarted = false;
    function maybeExit() {
      if (!introDone || !pageLoaded || exitStarted) return;
      exitStarted = true;
      pre.classList.add('exit-inner');
      setTimeout(function () { pre.classList.add('slide-out'); }, 330);
      setTimeout(function () { pre.style.display = 'none'; finish(); }, 980);
    }
    setTimeout(function () { introDone = true; maybeExit(); }, 1000);  /* matches the CSS intro */
    if (!pageLoaded) window.addEventListener('load', function () { pageLoaded = true; maybeExit(); });
    setTimeout(function () { pageLoaded = true; maybeExit(); }, 1400); /* safety — never stuck (v4.12: faster boot) */
  }

  /* ---------- v4.23 boot watchdog: nothing can stay behind the preloader ---------- */
  setTimeout(function () {
    if (!docEl.classList.contains('booted')) {
      var pre = $('.preloader');
      if (pre) {
        pre.classList.add('slide-out');
        setTimeout(function () { pre.style.display = 'none'; }, 700);
      }
      docEl.classList.remove('is-loading');
      docEl.classList.add('booted');
      var ph = $('.page-hero'); if (ph) ph.classList.add('in');
      startReveals();
    }
  }, 2600);

  /* ---------- Parallax (desktop only — rAF + passive scroll, transform only) ---------- */
  var paraItems = [], paraTick = false;
  function updateParallax() {
    paraTick = false;
    if (!desktopFX) return;
    var vh = window.innerHeight;
    for (var i = 0; i < paraItems.length; i++) {
      var it = paraItems[i];
      var r = it.box.getBoundingClientRect();
      if (r.bottom < -120 || r.top > vh + 120) continue;
      var p = (vh - r.top) / (vh + r.height);
      p = Math.max(0, Math.min(1, p));
      var yp = (it.min + (it.max - it.min) * p).toFixed(2);
      it.el.style.transform = 'translate3d(0,' + yp + '%,0)' + (it.scale ? ' scale(1.14)' : '');
    }
  }
  function requestParallax() { if (!paraTick) { paraTick = true; requestAnimationFrame(updateParallax); } }
  function setupParallax() {
    if (!desktopFX) return;
    $$('[data-parallax]').forEach(function (el) {
      if (el.closest('.hero-bg')) return; // hero has its own static composition
      var sp = parseFloat(el.dataset.parallax) || .08;
      var trig = el.closest('.page-hero') || el.parentElement || el;
      paraItems.push({ el: el, box: trig, min: -sp * 100, max: sp * 100, scale: el.tagName === 'IMG' });
    });
    $$('.image-frame img, .featured img, .quote-image img').forEach(function (img) {
      var box = img.closest('.image-frame, .featured, .quote-image') || img.parentElement;
      paraItems.push({ el: img, box: box, min: -6, max: 6, scale: true });
    });
    if (!paraItems.length) return;
    window.addEventListener('scroll', requestParallax, { passive: true });
    window.addEventListener('resize', requestParallax, { passive: true });
    updateParallax();
  }

  /* ---------- Hidden admin access: 4 quick taps on the ARNO logo ---------- */
  var ASSET_BASE = (function () {
    /* v4.25 fix: src ends with a cache-busting query (?v=…) so [src$="site.js"]
       stopped matching — the admin assets were then fetched from a wrong path
       and the panel silently never opened ("no admin panel"). Match anywhere
       in the src instead. */
    var s = document.querySelector('script[src*="site.js"]');
    return s ? s.src.replace(/js\/site\.js.*$/, '') : '';
  })();
  var ADMIN_V = '425';
  window.__arnoEnsureAdmin = function (cb) {
    if (window.__arnoAdminBooted) { if (cb) cb(); return; }
    if (!document.getElementById('arno-admin-css')) {
      var l = document.createElement('link');
      l.id = 'arno-admin-css'; l.rel = 'stylesheet'; l.href = ASSET_BASE + 'css/admin.css?v=' + ADMIN_V;
      document.head.appendChild(l);
    }
    var s = document.createElement('script');
    s.src = ASSET_BASE + 'js/admin.js?v=' + ADMIN_V;
    s.defer = true;
    s.addEventListener('load', function () { if (cb) cb(); });
    s.addEventListener('error', function () { if (cb) cb(); }); /* never wedge the tap */
    document.head.appendChild(s);
  };
  (function () {
    var logo = $('.logo');
    if (!logo) return;
    var taps = 0, navT = null, tapT = null;
    logo.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      taps++;
      clearTimeout(tapT);
      tapT = setTimeout(function () { taps = 0; }, 2200);
      if (taps >= 4) {
        taps = 0;
        clearTimeout(navT);
        window.__arnoEnsureAdmin(function () { window.__arnoOpenAdmin(e); });
        return;
      }
      clearTimeout(navT);
      navT = setTimeout(function () {
        if (taps === 1) {
          var href = logo.getAttribute('href');
          if (href) window.location.href = href;
        }
      }, 500);
    });
  })();
  /* auto-apply saved admin overrides on every load */
  try { if (localStorage.getItem('arno_admin_settings_v1')) window.__arnoEnsureAdmin(); } catch (err) { }

  /* ---------- v4.8 Mobile bottom dock (primary nav) + services sheet ---------- */
  function setupDock() {
    if ($('.dock')) return;
    var DT = {
      fa: { services: 'خدمات', about: 'درباره آرنو', home: 'خانه', projects: 'پروژه‌ها', insights: 'مقالات',
            all: 'رفتن به خدمات', sheetTitle: 'خدمات آرنو', sheetIdx: 'ARNO / SERVICES', close: 'بستن منو خدمات', nav: 'ناوبری اصلی' },
      en: { services: 'Services', about: 'About', home: 'Home', projects: 'Projects', insights: 'Insights',
            all: 'All services', sheetTitle: 'ARNO Services', sheetIdx: 'ARNO / SERVICES', close: 'Close services menu', nav: 'Main navigation' }
    }[lang] || {};
    var IK = {
      services: '<rect x="3.5" y="3.5" width="7.2" height="7.2" rx="1.7"/><rect x="13.3" y="3.5" width="7.2" height="7.2" rx="1.7"/><rect x="3.5" y="13.3" width="7.2" height="7.2" rx="1.7"/><rect x="13.3" y="13.3" width="7.2" height="7.2" rx="1.7"/>',
      about: '<circle cx="12" cy="12" r="9.1"/><path d="M12 11.2v5"/><path d="M12 7.9v.2"/>',
      home: '<path d="M4 10.6 12 3.5l8 7.1"/><path d="M6.1 9.4v11h11.8v-11"/><path d="M10.1 20.4v-5.8h3.8v5.8"/>',
      projects: '<rect x="3.2" y="7.4" width="17.6" height="12.8" rx="2"/><path d="M9 7.4V5.5a1.9 1.9 0 0 1 1.9-1.9h2.2A1.9 1.9 0 0 1 15 5.5v1.9"/><path d="M3.2 12.6h17.6"/>',
      insights: '<path d="M12 6.4C10.2 4.9 7.9 4.1 4.5 4.1v13.5c3.4 0 5.7.8 7.5 2.3 1.8-1.5 4.1-2.3 7.5-2.3V4.1c-3.4 0-5.7.8-7.5 2.3z"/><path d="M12 6.4v13.5"/>'
    };
    var dock = document.createElement('nav');
    dock.className = 'dock';
    dock.setAttribute('aria-label', DT.nav);
    var items = [
      ['services', 'services.html', DT.services, ''],
      ['about', 'about.html', DT.about, ''],
      ['home', 'index.html', DT.home, 'd-home'],
      ['projects', 'projects.html', DT.projects, ''],
      ['insights', 'insights.html', DT.insights, '']
    ];
    items.forEach(function (it) {
      var a = document.createElement('a');
      a.className = 'dock-btn ' + it[3];
      a.href = it[1];
      a.dataset.dock = it[0];
      a.innerHTML = '<i class="d-orb"><svg viewBox="0 0 24 24" aria-hidden="true">' + IK[it[0]] + '</svg></i><span>' + it[2] + '</span>';
      dock.appendChild(a);
    });
    document.body.appendChild(dock);

    /* page-aware active state (gray -> gold) */
    var path = location.pathname.split('/').pop() || 'index.html';
    var cur = 'home';
    if (path === 'about.html') cur = 'about';
    else if (path === 'services.html' || ['architecture.html', 'construction.html', 'qualified-executor.html', 'supervision.html', 'development.html', 'renovation.html', 'engineering.html'].indexOf(path) >= 0) cur = 'services';
    else if (path === 'projects.html' || path.indexOf('project-') === 0) cur = 'projects';
    else if (path === 'insights.html' || path.indexOf('article-') === 0) cur = 'insights';
    var on = dock.querySelector('[data-dock="' + cur + '"]');
    if (on) on.classList.add('on');

    /* services bottom sheet */
    var sheet = document.createElement('div');
    sheet.className = 'dock-sheet';
    var rows = (typeof MEGA_DATA !== 'undefined' && MEGA_DATA[lang] && MEGA_DATA[lang].items) || [];
    var list = rows.map(function (r, i) {
      return '<a class="dock-svc" href="' + r.href + '"><span class="dock-svc-i"><svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[r.icon] || '') + '</svg></span>' + r.t + '</a>';
    }).join('');
    sheet.innerHTML =
      '<div class="dock-veil"></div>' +
      '<div class="dock-card" role="dialog" aria-label="' + DT.sheetTitle + '">' +
      '<div class="dock-grab"></div>' +
      '<button class="dock-close" type="button" aria-label="' + DT.close + '">✕</button>' +
      '<div class="dock-sheet-head"><span class="index">' + DT.sheetIdx + '</span><b>' + DT.sheetTitle + '</b></div>' +
      '<div class="dock-svc-list">' + list + '</div>' +
      '<a class="dock-svc-all" href="services.html">' + DT.all + '<b>↗</b></a>' +
      '</div>';
    sheet.setAttribute('data-lenis-prevent', ''); /* v4.9: sheet scrolls anywhere, no stray scrollbar */
    document.body.appendChild(sheet);

    var opened = false;
    function openSheet() {
      if (opened) return;
      opened = true;
      sheet.classList.add('open');
      requestAnimationFrame(function () { requestAnimationFrame(function () { sheet.classList.add('show'); }); });
      if (lenis) { try { lenis.stop(); } catch (e) { } }
    }
    function closeSheet() {
      if (!opened) return;
      opened = false;
      sheet.classList.remove('show');
      if (lenis && !document.body.classList.contains('menu-open')) { try { lenis.start(); } catch (e) { } }
      setTimeout(function () { if (!opened) sheet.classList.remove('open'); }, 580);
    }
    dock.querySelector('[data-dock="services"]').addEventListener('click', function (e) { e.preventDefault(); openSheet(); });
    sheet.querySelector('.dock-close').addEventListener('click', closeSheet);
    sheet.querySelector('.dock-veil').addEventListener('click', closeSheet);
    sheet.querySelectorAll('.dock-svc, .dock-svc-all').forEach(function (a) { a.addEventListener('click', function () { closeSheet(); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && opened) closeSheet(); });
  }


  /* ---------- v5.0: server-published articles/projects on listing pages ---------- */
  function projectCat(s) {
    s = String(s || '');
    if (/اجرا|construction/i.test(s)) return 'construction';
    if (/توسعه|development/i.test(s)) return 'development';
    if (/بازسازی|renovation/i.test(s)) return 'renovation';
    return 'architecture';
  }
  function setupApiLists() {
    var grid = $('.article-grid'), pg = $('.projects-grid');
    if (!grid && !pg) return;
    API.probe().then(function (online) {
      if (!online) return;
      if (grid) {
        API.getArticles(lang).then(function (res) {
          if (!res || !res.ok || !res.data || !res.data.length) return;
          res.data.forEach(function (a) {
            var card = document.createElement('a');
            card.className = 'article-card reveal visible';
            card.setAttribute('href', API.abs(a.view_url));
            var img = document.createElement('img');
            img.loading = 'lazy'; img.decoding = 'async';
            img.setAttribute('src', a.cover || '../assets/images/article-01.webp?v=422');
            img.setAttribute('alt', (lang === 'fa' ? 'تصویر مقاله: ' : 'Article image — ') + a.title);
            var copy = document.createElement('div'); copy.className = 'copy';
            var sm = document.createElement('small'); sm.textContent = lang === 'fa' ? 'تازه‌های آرنو' : 'ARNO Insights';
            var h3 = document.createElement('h3'); h3.textContent = a.title;
            var p = document.createElement('p'); p.textContent = (a.excerpt || '') + ' …';
            copy.appendChild(sm); copy.appendChild(h3); copy.appendChild(p);
            card.appendChild(img); card.appendChild(copy);
            grid.insertBefore(card, grid.firstChild);
          });
        });
      }
      if (pg) {
        API.getProjects(lang).then(function (res) {
          if (!res || !res.ok || !res.data || !res.data.length) return;
          res.data.forEach(function (a) {
            var card = document.createElement('a');
            card.className = 'project-card';
            card.setAttribute('data-category', projectCat(a.excerpt));
            card.setAttribute('href', API.abs(a.view_url));
            var img = document.createElement('img');
            img.loading = 'lazy'; img.decoding = 'async';
            img.setAttribute('src', a.cover || '../assets/images/villa.webp');
            img.setAttribute('alt', (lang === 'fa' ? 'تصویر پروژه آرنو — ' : 'ARNO project image — ') + a.title);
            var copy = document.createElement('div'); copy.className = 'project-copy';
            var h3 = document.createElement('h3'); h3.textContent = a.title;
            var sp = document.createElement('span'); sp.textContent = a.excerpt || '';
            var ar = document.createElement('b'); ar.className = 'arrow'; ar.textContent = '↗';
            copy.appendChild(h3); copy.appendChild(sp); copy.appendChild(ar);
            card.appendChild(img); card.appendChild(copy);
            pg.insertBefore(card, pg.firstChild);
          });
        });
      }
    });
  }

  /* ---------- Boot ---------- */
  try {
    if (reduced) showAllInstantly();
    setupCursor();
    setupMagnetic();
    setupParallax();
    guardRevealImages();
    setupInsightsToggle();
    setupGallery();
    setupFilters();
    setupForms();
    setupRatings();
    setupApiLists();
    setupMega();
    setupDock();
    setupPageExit();
    runBoot();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { updateParallax(); });
    }
    window.addEventListener('load', function () { updateParallax(); });
  } catch (err) {
    // absolute safety: reveal everything, kill preloader
    docEl.classList.add('no-anim');
    showAllInstantly();
    var pre = $('.preloader');
    if (pre) { pre.classList.add('out'); setTimeout(function () { pre.style.display = 'none'; }, 500); }
    docEl.classList.remove('is-loading');
  }
})();
