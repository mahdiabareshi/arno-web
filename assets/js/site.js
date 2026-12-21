/* ============================================================
   ARNO ENGINEERS GROUP — v5.0 LUXURY MOTION ENGINE + PHP BACKEND LINK
   GSAP 3.12 + ScrollTrigger + Lenis smooth scroll
   - All assets local, no CDN
   - Full fallback chain: GSAP → CSS transitions → no-JS visible
   - Honors prefers-reduced-motion
   - RTL/FA aware (no letter-splitting of Persian shaping)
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
  /* v4.21: touch phones/tablets + narrow viewports get a FULL animation pass
     again — a mobile-safe IntersectionObserver engine replaces ScrollTrigger
     reveals on mobile (ST recalcs on lazy-image layout shifts made everything
     fire at once while scrolling). Desktop keeps Lenis + ScrollTrigger. */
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
      getProjects: function (lg) { return get('projects.php?limit=12' + (lg ? '&lang=' + lg : '')); }
    };
  })();
  window.ARNOAPI = API;

  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  if (!hasGsap) docEl.classList.add('no-gsap');
  else docEl.classList.add('gsap-on');
  if (hasGsap) { gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true }); }
  var anim = hasGsap && !reduced;             /* v4.21: mobile animates too  */
  var useST = anim && !isMobile;              /* ScrollTrigger path (desktop) */
  var useIO = anim && isMobile;               /* IntersectionObserver path    */

  /* ---------- Smooth scroll (Lenis) ---------- */
  var lenis = null;
  if (window.Lenis && hasGsap && !reduced && !isMobile) {
    try {
      lenis = new Lenis({ duration: 1.15, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
      window.__arnoLenis = lenis; /* admin panel: freeze page scroll while open */
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
      lenis.stop(); // locked until preloader finishes
    } catch (e) { lenis = null; }
  }

  /* ---------- Header + progress bar ---------- */
  var header = $('.header'), progress = $('#progress'), lastP = -1;
  function onScroll() {
    var y = window.scrollY || docEl.scrollTop || 0;
    if (header) header.classList.toggle('scrolled', y > 30);
    if (progress) {
      var max = docEl.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, y / max) : 0;
      if (Math.abs(p - lastP) > 0.001) { progress.style.transform = 'scaleX(' + p + ')'; lastP = p; }
    }
  }
  if (lenis) lenis.on('scroll', onScroll);
  else window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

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

  /* ---------- Custom cursor ---------- */
  if (finePointer && anim) {
    var cur = $('.cursor'), dot = $('.cursor-dot');
    if (cur && dot) {
      docEl.classList.add('cursor-on');
      gsap.set([cur, dot], { x: window.innerWidth / 2, y: window.innerHeight / 2 });
      var cx = gsap.quickTo(cur, 'x', { duration: .45, ease: 'power3' }), cy = gsap.quickTo(cur, 'y', { duration: .45, ease: 'power3' });
      var dx = gsap.quickTo(dot, 'x', { duration: .12, ease: 'power3' }), dy = gsap.quickTo(dot, 'y', { duration: .12, ease: 'power3' });
      window.addEventListener('mousemove', function (e) {
        cx(e.clientX); cy(e.clientY); dx(e.clientX); dy(e.clientY);
        cur.classList.add('on'); dot.classList.add('on');
      }, { passive: true });
      document.addEventListener('mouseleave', function () { cur.classList.remove('on'); dot.classList.remove('on'); });
      $$('a, button, .project-card, .service-card, .article-card').forEach(function (el) {
        el.addEventListener('mouseenter', function () { cur.classList.add('big'); });
        el.addEventListener('mouseleave', function () { cur.classList.remove('big'); });
      });
    }
  }

  /* ---------- Magnetic buttons ---------- */
  if (finePointer && anim) {
    $$('.btn').forEach(function (b) {
      var xTo = gsap.quickTo(b, 'x', { duration: .4, ease: 'power3' });
      var yTo = gsap.quickTo(b, 'y', { duration: .4, ease: 'power3' });
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * .18);
        yTo((e.clientY - r.top - r.height / 2) * .26);
      });
      b.addEventListener('mouseleave', function () { xTo(0); yTo(0); });
    });
  }

  /* ---------- Word splitter (word-level → safe for Persian shaping) ---------- */
  function splitWords(el) {
    if (!el || el.dataset.split) return [];
    el.dataset.split = '1';
    var words = [];
    Array.prototype.slice.call(el.childNodes).forEach(function (node) {
      if (node.nodeType !== 3) return;
      var frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
        var line = document.createElement('span'); line.className = 'wline';
        var word = document.createElement('span'); word.className = 'wword'; word.textContent = part;
        line.appendChild(word); frag.appendChild(line); words.push(word);
      });
      el.replaceChild(frag, node);
    });
    return words;
  }

  /* ---------- Reveal system ---------- */
  function showAllInstantly() {
    $$('.reveal, .reveal-image, .stagger').forEach(function (el) { el.classList.add('visible'); });
    $$('.hero h1 i, .hero .eyebrow, .hero-copy p, .hero-copy .btn, .header, .page-hero .index, .page-hero p, .page-hero h1').forEach(function (el) {
      el.style.opacity = ''; el.style.transform = ''; el.style.visibility = '';
    });
    $$('.cta h2').forEach(function (h2) { gsap.set(h2, { clearProps: 'all' }); });
    $$('.cta h2 .wword').forEach(function (w) { gsap.set(w, { yPercent: 0, clearProps: 'all' }); });
  }

  function setupReveals() {
    if (useIO) return; /* mobile: IO engine takes over after the preloader */
    /* v4.12 speed pass (desktop): sections start animating the moment they
       enter the viewport (top 97%) with short durations — no "black gap". */
    $$('.reveal').forEach(function (el) {
      gsap.fromTo(el, { y: 18, opacity: 0 }, {
        y: 0, opacity: 1, duration: .55, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 97%', once: true },
        onComplete: function () { el.classList.add('visible'); gsap.set(el, { clearProps: 'all' }); }
      });
    });
    $$('.reveal-image').forEach(function (el) {
      var from = rtl ? 'inset(0px 0px 0px 100%)' : 'inset(0px 100% 0px 0px)';
      el.classList.add('visible'); // lock final CSS state first — image can never fall back to hidden
      gsap.fromTo(el, { clipPath: from }, {
        clipPath: 'inset(0px 0% 0px 0%)', duration: .8, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 96%', once: true, toggleActions: 'play none none none' },
        onComplete: function () { gsap.set(el, { clearProps: 'clipPath' }); }
      });
    });
    $$('.stagger').forEach(function (grid) {
      var kids = Array.prototype.slice.call(grid.children);
      gsap.fromTo(kids, { y: 16, opacity: 0 }, {
        y: 0, opacity: 1, duration: .5, ease: 'power2.out', stagger: .045,
        scrollTrigger: { trigger: grid, start: 'top 97%', once: true },
        onComplete: function () {
          grid.classList.add('visible');
          kids.forEach(function (k) { gsap.set(k, { clearProps: 'all' }); });
        }
      });
    });
  }

  /* ---------- v4.21 mobile reveal engine: IntersectionObserver + GSAP ----------
     Layout-shift-proof: elements animate the moment they actually enter the
     viewport, one batch after another — nothing can "all appear at once". */
  var ioEngine = null, ioDone = false;
  function ioReveal(el, delay) {
    if (el.dataset.ioDone) return; el.dataset.ioDone = '1';
    if (el.classList.contains('stagger')) {
      var kids = Array.prototype.slice.call(el.children);
      gsap.fromTo(kids, { y: 16, opacity: 0 }, {
        y: 0, opacity: 1, duration: .5, ease: 'power2.out', stagger: .045, delay: delay,
        onComplete: function () { el.classList.add('visible'); kids.forEach(function (k) { gsap.set(k, { clearProps: 'all' }); }); }
      });
    } else if (el.classList.contains('reveal-image')) {
      var from = rtl ? 'inset(0px 0px 0px 100%)' : 'inset(0px 100% 0px 0px)';
      el.classList.add('visible');
      gsap.fromTo(el, { clipPath: from }, {
        clipPath: 'inset(0px 0% 0px 0%)', duration: .8, ease: 'power2.out', delay: delay,
        onComplete: function () { gsap.set(el, { clearProps: 'clipPath' }); }
      });
    } else if (el.classList.contains('io-words')) {
      if (el.classList.contains('duo')) {
        /* gradient (background-clip:text) headings must not be word-split */
        gsap.fromTo(el, { y: 34, opacity: 0 }, {
          y: 0, opacity: 1, duration: 1.05, ease: 'power3.out', delay: delay,
          onComplete: function () { gsap.set(el, { clearProps: 'all' }); el.classList.add('visible'); }
        });
      } else {
        var words = splitWords(el);
        gsap.fromTo(words, { yPercent: 115 }, {
          yPercent: 0, duration: .95, ease: 'power4.out', stagger: .045, delay: delay,
          onComplete: function () { gsap.set(words, { clearProps: 'all' }); el.classList.add('visible'); }
        });
      }
    } else {
      gsap.fromTo(el, { y: 18, opacity: 0 }, {
        y: 0, opacity: 1, duration: .55, ease: 'power2.out', delay: delay,
        onComplete: function () { el.classList.add('visible'); gsap.set(el, { clearProps: 'all' }); }
      });
    }
  }
  function startIOReveals() {
    if (ioDone) return; ioDone = true;
    if (!('IntersectionObserver' in window)) { showAllInstantly(); return; }
    ioEngine = new IntersectionObserver(function (entries) {
      var batch = [], i;
      for (i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) { batch.push(entries[i].target); ioEngine.unobserve(entries[i].target); }
      }
      if (!batch.length) return;
      batch.sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; });
      for (i = 0; i < batch.length; i++) ioReveal(batch[i], Math.min(i * 0.07, 0.42));
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    $$('.reveal, .reveal-image, .stagger, .cta h2').forEach(function (el) {
      if (el.dataset.ioBound) return;
      el.dataset.ioBound = '1';
      if (el.tagName === 'H2') el.classList.add('io-words');
      ioEngine.observe(el);
    });
    /* watchdog: anything still hidden while inside the viewport 4.5s after
       boot gets revealed — nothing can stay invisible, whatever happens */
    setTimeout(function () {
      $$('.reveal, .reveal-image, .stagger, .cta h2').forEach(function (el) {
        if (el.dataset.ioDone) return;
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) ioReveal(el, 0);
      });
    }, 4500);
  }

  /* ---------- v4.9 guard: reveal-image never stuck half-clipped ---------- */
  function guardRevealImages() {
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        io.unobserve(el);
        setTimeout(function () {
          if (hasGsap) {
            var t = gsap.getTweensOf(el);
            for (var i = 0; i < t.length; i++) t[i].kill();
            gsap.set(el, { clearProps: 'clipPath,opacity,transform' });
          }
          el.classList.add('visible');
        }, 2400);
      });
    }, { threshold: .1 });
    $$('.reveal-image').forEach(function (el) { io.observe(el); });
  }

  /* ---------- Parallax (ScrollTrigger scrub — desktop only; scrub rigs stay off touch devices) ---------- */
  function setupParallax() {
    if (!useST) return;
    $$('[data-parallax]').forEach(function (el) {
      if (el.closest('.hero-bg')) return; // hero has its own rig
      var sp = parseFloat(el.dataset.parallax) || .08;
      if (el.tagName === 'IMG') gsap.set(el, { scale: 1.14 });
      var trig = el.closest('.page-hero') || el.parentElement || el;
      gsap.fromTo(el, { yPercent: -sp * 100 }, {
        yPercent: sp * 100, ease: 'none',
        scrollTrigger: { trigger: trig, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
    $$('.image-frame img, .featured img, .quote-image img').forEach(function (img) {
      var box = img.closest('.image-frame, .featured, .quote-image') || img.parentElement;
      gsap.set(img, { scale: 1.14 });
      gsap.fromTo(img, { yPercent: -6 }, {
        yPercent: 6, ease: 'none',
        scrollTrigger: { trigger: box, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
  }

  /* ---------- Hero intro (home page) ---------- */
  function primeHeroStates() {
    if (!anim || !$('.hero')) return;
    var heroLines = $$('.hero h1 i');
    gsap.set(heroLines, { yPercent: 115 });
    gsap.set('.hero .eyebrow, .hero-copy p, .hero-copy .btn', { y: 20, opacity: 0 });
    gsap.set('.header', { y: -16, opacity: 0 });
  }
  function heroIntro() {
    if (!anim || !$('.hero')) return;
    gsap.timeline()
      .fromTo('.hero h1 i', { yPercent: 115 }, { yPercent: 0, duration: 1.15, ease: 'power4.out', stagger: .09 }, .05)
      .fromTo('.header', { y: -16, opacity: 0 }, { y: 0, opacity: 1, duration: .8, ease: 'power3.out' }, .3)
      .fromTo('.hero .eyebrow', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: .8, ease: 'power3.out' }, .35)
      .fromTo('.hero-copy p', { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: .9, ease: 'power3.out' }, .55)
      .fromTo('.hero-copy .btn', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: .8, ease: 'power3.out', stagger: .08, clearProps: 'all' }, .68);
  }

  /* ---------- Page-hero intro (inner pages) ---------- */
  function setupPageHero() {
    var ph = $('.page-hero');
    if (!ph) return;
    if (!anim) return;
    var h1 = $('h1', ph);
    /* v4.21: mobile runs the same intro directly (no ScrollTrigger — it is
       at the top of the page and always visible on load) */
    var tl = function () { return useST ? gsap.timeline({ scrollTrigger: { trigger: ph, start: 'top 92%', once: true } }) : gsap.timeline({ delay: .05 }); };
    if (h1 && h1.classList.contains('duo')) {
      // gradient (background-clip:text) headings must not be word-split
      gsap.set('.page-hero .index, .page-hero p', { opacity: 0, y: 18 });
      tl()
        .fromTo('.page-hero .index', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .7, ease: 'power3.out' }, 0)
        .fromTo(h1, { y: 34, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'power3.out', clearProps: 'all' }, .08)
        .fromTo('.page-hero p', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .8, ease: 'power3.out', clearProps: 'all' }, .45);
      return;
    }
    var words = h1 ? splitWords(h1) : [];
    gsap.set('.page-hero .index, .page-hero p', { opacity: 0, y: 18 });
    if (words.length) gsap.set(words, { yPercent: 115 });
    tl()
      .fromTo('.page-hero .index', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .7, ease: 'power3.out' }, 0)
      .fromTo(words, { yPercent: 115 }, { yPercent: 0, duration: 1, ease: 'power4.out', stagger: .05, onComplete: function () { gsap.set(words, { clearProps: 'all' }); } }, .08)
      .fromTo('.page-hero p', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .8, ease: 'power3.out', clearProps: 'all' }, .45);
  }

  /* ---------- CTA headline words ---------- */
  function setupCta() {
    if (!anim) return;
    if (useIO) {
      /* mobile: word states are set here; the IO engine animates them in
         when the CTA scrolls into view (see startIOReveals / io-words) */
      $$('.cta h2').forEach(function (h2) {
        if (h2.classList.contains('duo')) { gsap.set(h2, { y: 34, opacity: 0 }); return; }
        var words = splitWords(h2);
        if (words.length) gsap.set(words, { yPercent: 115 });
      });
      return;
    }
    $$('.cta h2').forEach(function (h2) {
      if (h2.classList.contains('duo')) {
        // gradient (background-clip:text) headings must not be word-split
        gsap.fromTo(h2, { y: 34, opacity: 0 }, {
          y: 0, opacity: 1, duration: 1.05, ease: 'power3.out',
          scrollTrigger: { trigger: h2, start: 'top 90%', once: true },
          onComplete: function () { gsap.set(h2, { clearProps: 'all' }); }
        });
        return;
      }
      var words = splitWords(h2);
      if (!words.length) return;
      gsap.set(words, { yPercent: 115 });
      gsap.fromTo(words, { yPercent: 115 }, {
        yPercent: 0, duration: .95, ease: 'power4.out', stagger: .045,
        scrollTrigger: { trigger: h2, start: 'top 90%', once: true },
        onComplete: function () { gsap.set(words, { clearProps: 'all' }); }
      });
    });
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
          if (window.gsap) gsap.fromTo(more.querySelectorAll('.g-item'), { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: .65, stagger: .06, ease: 'power3.out', clearProps: 'all' });
        }
        if (window.ScrollTrigger) ScrollTrigger.refresh();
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

    var lb = null, lbImg = null, lbCap = null, lbCount = null, cur = 0, lastFocus = null;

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
      if (!window.gsap) { paint(cur + dir); return; }
      gsap.to(lbImg, { opacity: 0, x: dir * -26, duration: .16, ease: 'power2.in', onComplete: function () {
        paint(cur + dir);
        var nx = new Image(); nx.src = items[(cur + 1) % items.length].src;
        gsap.fromTo(lbImg, { opacity: 0, x: dir * 26, scale: .985 }, { opacity: 1, x: 0, scale: 1, duration: .34, ease: 'power3.out' });
      } });
    }
    function openLB(i) {
      lastFocus = document.activeElement;
      if (!lb) buildLB();
      paint(i);
      lb.classList.add('open');
      if (window.__arnoLenis) { try { window.__arnoLenis.stop(); } catch (err) {} }
      document.body.style.overflow = 'hidden';
      if (window.gsap) {
        gsap.fromTo(lb, { opacity: 0 }, { opacity: 1, duration: .28, ease: 'power2.out' });
        gsap.fromTo(lbImg, { opacity: 0, scale: .97 }, { opacity: 1, scale: 1, duration: .4, ease: 'power3.out' });
      }
      var c = lb.querySelector('.lb-close'); if (c) c.focus();
    }
    function closeLB() {
      if (!lb || !lb.classList.contains('open')) return;
      var done = function () {
        lb.classList.remove('open');
        lbImg.src = '';
        if (window.__arnoLenis) { try { window.__arnoLenis.start(); } catch (err) {} }
        document.body.style.overflow = '';
        if (lastFocus && lastFocus.focus) lastFocus.focus();
      };
      if (window.gsap) gsap.to(lb, { opacity: 0, duration: .22, ease: 'power2.in', onComplete: done });
      else done();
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
          c.classList.add('visible');
          if (hasGsap) {
            var t = gsap.getTweensOf(c);
            for (var i = 0; i < t.length; i++) t[i].kill();
          }
        });
        if (hasGsap) ScrollTrigger.refresh();
        if (hasGsap && !reduced) {
          gsap.fromTo(extras, { opacity: 0, y: 30 }, {
            opacity: 1, y: 0, duration: .7, ease: 'power3.out', stagger: .05,
            onComplete: function () {
              extras.forEach(function (c) { gsap.set(c, { clearProps: 'all' }); });
              busy = false;
            }
          });
        } else {
          extras.forEach(function (c) { c.style.opacity = ''; c.style.transform = ''; });
          busy = false;
        }
        btn.querySelector('span').textContent = L.less;
        btn.classList.add('open');
      } else {
        /* collapse: back to the first 6, bring the reader back to the grid */
        grid.classList.add('collapsed');
        btn.setAttribute('aria-expanded', 'false');
        btn.querySelector('span').textContent = L.more;
        btn.classList.remove('open');
        if (hasGsap) ScrollTrigger.refresh();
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
        if (!anim) {
          cards.forEach(function (c) { c.classList.toggle('hidden', !matches(c, f)); });
          if (hasGsap) ScrollTrigger.refresh();
          return;
        }
        busy = true;
        var hide = [], show = [];
        cards.forEach(function (c) { (matches(c, f) ? show : hide).push(c); });
        var finishIn = function () {
          show.forEach(function (c) { c.classList.remove('hidden'); });
          gsap.fromTo(show, { opacity: 0, y: 22 }, {
            opacity: 1, y: 0, duration: .55, ease: 'power3.out', stagger: .05,
            onComplete: function () {
              show.forEach(function (c) { gsap.set(c, { clearProps: 'all' }); });
              ScrollTrigger.refresh(); busy = false;
            }
          });
        };
        if (!hide.length) { finishIn(); return; }
        gsap.to(hide, {
          opacity: 0, scale: .97, duration: .3, ease: 'power2.in', stagger: .015,
          onComplete: function () {
            hide.forEach(function (c) { c.classList.add('hidden'); gsap.set(c, { clearProps: 'all' }); });
            finishIn();
          }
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
          if (anim) gsap.fromTo(msg, { x: -7 }, { x: 0, duration: .5, ease: 'elastic.out(1, .35)' });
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
                gsap.set(path, { strokeDasharray: L, strokeDashoffset: L });
                gsap.to(path, { strokeDashoffset: 0, duration: .6, delay: .25, ease: 'power2.out' });
                gsap.fromTo(circle, { strokeDasharray: 151, strokeDashoffset: 151 }, { strokeDashoffset: 0, duration: .8, ease: 'power2.inOut' });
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
      if (anim && !instant) gsap.fromTo(panelCol, { opacity: 0, y: 9 }, { opacity: 1, y: 0, duration: .34, ease: 'power2.out', overwrite: true, clearProps: 'opacity,transform' });
    }
    setPanel(0, true);

    var closeTimer = null;
    function openMenu() {
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      drop.classList.add('open');
      link.setAttribute('aria-expanded', 'true');
      if (anim) gsap.fromTo(listCol.children, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .4, stagger: .035, ease: 'power2.out', overwrite: true, clearProps: 'all' });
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
      if (anim) {
        var extras = $$('.mega-item.extra', listCol);
        if (expanded) gsap.fromTo(extras, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: .35, stagger: .05, ease: 'power2.out', clearProps: 'all' });
      }
      if (hasGsap) ScrollTrigger.refresh();
    });
  }

  /* ---------- Soft page transitions ---------- */
  function setupPageExit() {
    if (!anim) return;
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
      gsap.to('body', {
        opacity: 0, duration: .26, ease: 'power1.in',
        onComplete: function () { window.location.href = href; }
      });
      setTimeout(function () { window.location.href = href; }, 700); // safety
    });
  }

  /* ---------- Preloader → intro sequence ---------- */
  function runBoot() {
    var pre = $('.preloader');
    docEl.classList.add('is-loading');
    var finish = function () {
      docEl.classList.remove('is-loading');
      if (lenis) lenis.start();
      heroIntro();
      if (useIO) startIOReveals();          /* v4.21: mobile reveals start after the preloader */
      if (useST) { ScrollTrigger.refresh(); }
    };
    if (!pre) { finish(); return; }
    if (!anim) {
      pre.classList.add('out');
      setTimeout(function () { pre.style.display = 'none'; finish(); }, reduced ? 120 : 450);
      return;
    }
    var line = $('.preline span'), logo = $('.preloader img');
    if (line) line.style.animation = 'none';
    gsap.set(logo, { opacity: 0, scale: .94 });
    var introDone = false, pageLoaded = (document.readyState === 'complete'), outStarted = false;
    var maybeOut = function () {
      if (!introDone || !pageLoaded || outStarted) return;
      outStarted = true;
      gsap.timeline({
        onComplete: function () {
          pre.style.display = 'none';
          finish();
        }
      })
        .to('.preloader-inner', { opacity: 0, y: -26, duration: .32, ease: 'power2.in' })
        .to(pre, { yPercent: -100, duration: .62, ease: 'power4.inOut' }, '-=.1');
    };
    window.addEventListener('load', function () { pageLoaded = true; maybeOut(); });
    setTimeout(function () { pageLoaded = true; maybeOut(); }, 1400); // safety — never stuck (v4.12: faster boot)
    gsap.timeline({ onComplete: function () { introDone = true; maybeOut(); } })
      .to(logo, { opacity: .95, scale: 1, duration: .5, ease: 'power2.out' })
      .fromTo(line, { scaleX: 0, transformOrigin: '50% 50%' }, { scaleX: 1, duration: .62, ease: 'power2.inOut' }, '-=.18');
  }

  /* ---------- Hidden admin access: 4 quick taps on the ARNO logo ---------- */
  var ASSET_BASE = (function () {
    var s = $('script[src$="site.js"]');
    return s ? s.src.replace(/js\/site\.js.*$/, '') : '';
  })();
  window.__arnoEnsureAdmin = function (cb) {
    if (window.__arnoAdminBooted) { if (cb) cb(); return; }
    if (!document.getElementById('arno-admin-css')) {
      var l = document.createElement('link');
      l.id = 'arno-admin-css'; l.rel = 'stylesheet'; l.href = ASSET_BASE + 'css/admin.css';
      document.head.appendChild(l);
    }
    var s = document.createElement('script');
    s.src = ASSET_BASE + 'js/admin.js';
    s.defer = true;
    s.addEventListener('load', function () { if (cb) cb(); });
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

  /* ---------- Boot ---------- */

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
      if (lenis) { try { lenis.stop(); } catch (e) {} }
      try {
        if (window.gsap && anim) {
          gsap.fromTo(sheet.querySelectorAll('.dock-svc'), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: .38, stagger: .045, delay: .16, ease: 'power2.out', overwrite: true });
        }
      } catch (e) {}
    }
    function closeSheet() {
      if (!opened) return;
      opened = false;
      sheet.classList.remove('show');
      if (lenis && !document.body.classList.contains('menu-open')) { try { lenis.start(); } catch (e) {} }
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
            img.setAttribute('src', a.cover || '../assets/images/article-01.webp?v=421');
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

  try {
    primeHeroStates();
    if (!anim) docEl.classList.add('no-anim');
    if (anim) {
      setupReveals();
      guardRevealImages();
      setupParallax();
      setupPageHero();
      setupCta();
    } else {
      showAllInstantly();
    }
    setupInsightsToggle();
    setupGallery();
    setupFilters();
    setupForms();
    setupApiLists();
    setupMega();
    setupDock();
    setupPageExit();
    runBoot();
    if (document.fonts && document.fonts.ready && useST) {
      document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
    }
    window.addEventListener('load', function () { if (useST) ScrollTrigger.refresh(); });
  } catch (err) {
    // absolute safety: reveal everything, kill preloader
    docEl.classList.add('no-gsap');
    docEl.classList.add('no-anim');
    showAllInstantly();
    var pre = $('.preloader');
    if (pre) { pre.classList.add('out'); setTimeout(function () { pre.style.display = 'none'; }, 500); }
    docEl.classList.remove('is-loading');
  }
})();
