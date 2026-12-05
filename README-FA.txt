ARNO WEBSITE — v5.0 (PHP BACKEND EDITION)
==========================================
- Full PHP backend in /backend for shared Linux hosting (cPanel, no packages):
  contact form -> MySQL inbox, admin login (PIN) -> HMAC token, articles &
  projects publish to server (live pages via backend/view.php), image uploads,
  settings sync across devices, dashboard stats, rate limiting, sanitization,
  CORS. 9 API endpoints + schema.sql for phpMyAdmin (tables also auto-install).
- Frontend connects automatically: contact form posts to API when reachable,
  otherwise falls back to local storage (v4.9 behavior). Published server
  content is injected into Insights/Projects listings automatically.
- Admin panel (4 taps on logo): server status chip, server inbox, publish
  buttons, media upload, API address field. Offline mode still works 100%.
- Setup guide (Persian): backend/README-FA.md — 7 steps + phpMyAdmin manual
  data entry examples + troubleshooting.

ARNO WEBSITE — v4.9 RELEASE NOTES (previous round, English quick view)
=======================================================

SITE (fa/en, 82 pages + language gate)
- Luxury dark + gold static site, GSAP + ScrollTrigger + Lenis, fully local assets.
- Mobile: new compact themed hamburger menu (glass panel, gold border/glow),
  floating bottom dock (services / about / home / projects / insights) with the
  services slide-up sheet, ~5px page frame padding, fixed article boxes
  (intro + checklist now keep all four borders on phones), cleaned-up footer,
  lazy-loaded images, faster preloader.

ADMIN PANEL (hidden: 4 quick taps on the ARNO logo, PIN 1234)
- Dark + gold panel with 8 sections: Dashboard, Site content, 82-page registry,
  Articles, Projects, Messages, Appearance, Settings.
- Article & Project builders: full-page forms mirroring a real page structure,
  expandable SEO side menu (meta title/description, keywords + hashtags,
  OG image, slug), live preview, one-click HTML export, drafts in localStorage.
- All form submissions are kept for the Messages section.

NOTES
- Everything runs client-side; no backend is required to test.
- Live preview: https://mahdiabareshi.github.io/arno-web/
