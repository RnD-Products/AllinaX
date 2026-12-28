/* ==========================================================================
   shell.js: renders the shared "Sidebar / Owner" (Figma 536:100146)
   Usage on any owner page:
     <body data-active="home">
       <div class="app">
         <aside class="sidebar" data-shell="owner"></aside>
         <main class="main">...</main>
       </div>
       <script src="js/shell.js"></script>   (before app.js)
       <script src="js/app.js" defer></script>
   data-active = one of the NAV keys below (home, bookings, store, money,
   customers, messages, brand, growth, business-page, settings, help).
   Link targets follow the Figma prototype (NAVIGATE_TO) destinations.

   Also rendered once per owner page (Module 2):
   - Notifications panel (AU-08, Figma 536:100687): <section class="panel"
     id="notifications">, opened by any [data-panel-open="notifications"]
     (profile menu item, or add your own trigger). Edit NOTIFICATIONS below.
   - Global search dialog (derived, no Figma frame): <dialog id="search-dialog">,
     opened by Cmd/Ctrl+K, "/" or the profile menu; submits to au-09-search.html?q=
   ========================================================================== */

/* Chart motion (js/motion.js, loaded by app.js) starts each chart from an empty state.
   shell.js runs before the first paint, so it hides the charts for that first frame;
   motion.js shows them again as soon as their start state is set. Safety net: the class
   is removed after 2.5 s whatever happens. Skipped for reduced motion and ?motion=off. */
(function () {
  try {
    if (!("animate" in Element.prototype) || !window.IntersectionObserver) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]motion=off\b/.test(location.search)) return;
    var html = document.documentElement, css = document.createElement("style");
    css.id = "mo-pending";
    css.textContent = "html.mo-pending :is(.bars, .dot-chart, .meter, .gauge, .stat-graphic, .rev-plot, .plot, .capsules, .lollipop, .donut, .donut-chart, .line-chart__plot, .cp-graphic, .progress__fill, .usage__fill, .hbar__fill, .bar__fill, .level__fill, .cat-bar__fill, .score-bar__fill, .guide-page__bar, img[src$='stat-dot-matrix.svg'], .stat-card .t-num-l, .cp-stat .t-num-l, .card .t-num-2xl, .card .t-num-xl) { visibility: hidden !important; }";
    document.head.appendChild(css);
    html.classList.add("mo-pending");
    setTimeout(function () { html.classList.remove("mo-pending"); }, 2500);
  } catch (e) { /* motion is optional */ }
})();

/* Collapsed sidebar (Figma 699:72628, "Sidebar / Owner / Collapsed" 710:1568).
   The state is kept in localStorage and put on <html> before the first paint, so a page
   opens the way the owner left it. Clicking .sidebar__collapse ([data-sidebar-toggle])
   switches it; the content column reflows as the sidebar animates 240px <-> 72px.
   In the collapsed state every nav item gets a tooltip on the right (Tooltip / Sidebar).

   Responsive modes (css/responsive.css), decided by the viewport width:
   - 1280px and up ("full"): the saved preference, exactly as before.
   - 1024 to 1279px ("rail"): always opens collapsed (html.sb-auto). The toggle still
     expands it for the current page, but never overwrites the saved preference.
   - below 1024px ("drawer"): the full sidebar is an off-canvas drawer opened from the top
     bar (see the drawer block at the end of this file); it always shows expanded. */
(function () {
  var KEY = "allinax.sidebar", html = document.documentElement;
  var mqRail = window.matchMedia("(min-width: 1024px) and (max-width: 1279.98px)");
  var mqDrawer = window.matchMedia("(max-width: 1023.98px)");
  function saved() { try { return localStorage.getItem(KEY) === "collapsed"; } catch (e) { return false; } }
  function mode() { return mqDrawer.matches ? "drawer" : mqRail.matches ? "rail" : "full"; }
  function apply() {
    var m = mode();
    html.classList.toggle("sb-auto", m === "rail");
    html.classList.toggle("sb-collapsed", m === "rail" ? true : m === "drawer" ? false : saved());
  }
  html.classList.add("sb-instant");
  apply();

  function sync() {
    var collapsed = html.classList.contains("sb-collapsed");
    var items = document.querySelectorAll(".sidebar .nav-item, .sidebar [data-sidebar-tip]");
    for (var i = 0; i < items.length; i++) {
      var el = items[i], label = el.getAttribute("data-sidebar-tip") || el.textContent.trim();
      if (collapsed) { el.setAttribute("data-tooltip", label); el.setAttribute("data-tooltip-pos", "right"); }
      else { el.removeAttribute("data-tooltip"); el.removeAttribute("data-tooltip-pos"); }
    }
    var drawer = mode() === "drawer";
    var toggles = document.querySelectorAll("[data-sidebar-toggle]");
    for (var j = 0; j < toggles.length; j++) {
      var t = toggles[j], text = drawer ? "Close menu" : collapsed ? "Expand sidebar" : "Collapse sidebar";
      t.setAttribute("aria-label", text);
      if (drawer) { t.removeAttribute("data-tooltip"); t.removeAttribute("aria-expanded"); t.removeAttribute("data-tooltip-pos"); continue; }
      t.setAttribute("data-tooltip", text);
      t.setAttribute("aria-expanded", collapsed ? "false" : "true");
      if (collapsed) t.setAttribute("data-tooltip-pos", "right"); else t.removeAttribute("data-tooltip-pos");
    }
  }
  function toggle() {
    if (mode() === "drawer") { if (window.AllinaxDrawer) window.AllinaxDrawer.close(); return; }
    var collapsed = !html.classList.contains("sb-collapsed");
    html.classList.remove("sb-instant");
    html.classList.toggle("sb-collapsed", collapsed);
    // In the rail range the sidebar collapses automatically: do not store that choice
    if (mode() === "full") { try { localStorage.setItem(KEY, collapsed ? "collapsed" : "expanded"); } catch (e) { /* storage blocked */ } }
    var tip = document.getElementById("app-tooltip"); if (tip) tip.classList.remove("is-visible");
    sync();
    // Layout-dependent page scripts (chart widths) can listen for this
    setTimeout(function () { window.dispatchEvent(new Event("resize")); document.dispatchEvent(new CustomEvent("sidebar:toggle", { detail: { collapsed: collapsed } })); }, 320);
  }
  function onModeChange() {
    html.classList.add("sb-instant");
    if (mode() !== "drawer" && window.AllinaxDrawer) window.AllinaxDrawer.close(true);
    apply(); sync();
    setTimeout(function () { html.classList.remove("sb-instant"); }, 50);
  }
  [mqRail, mqDrawer].forEach(function (mq) {
    if (mq.addEventListener) mq.addEventListener("change", onModeChange); else if (mq.addListener) mq.addListener(onModeChange);
  });
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-sidebar-toggle]");
    if (t) { e.preventDefault(); toggle(); }
  });
  // Run after the shells below have rendered (this file is loaded at the end of <body>)
  window.AllinaxSidebar = { sync: sync, toggle: toggle, mode: mode };
  setTimeout(function () { sync(); html.classList.remove("sb-instant"); }, 0);
})();

(function () {
  "use strict";

  var NAV = {
    menu: [
      { key: "home", label: "Home", icon: "i-home", href: "hm-01-home.html" },              // 536:100145
      { key: "bookings", label: "Bookings", icon: "i-calendar", href: "bk-01-calendar.html" }, // 536:97422
      { key: "store", label: "Store", icon: "i-shopping-bag", href: "st-01-products.html" },  // 536:95166
      { key: "money", label: "Money", icon: "i-wallet", href: "mn-01-money.html" },           // 536:91227
      { key: "customers", label: "Customers", icon: "i-users", href: "cu-01-customers.html" }, // 1088:111115
      { key: "messages", label: "Messages", icon: "i-message", href: "ms-01-messages.html" }     // 1197:81590
    ],
    grow: [
      { key: "brand", label: "Brand", icon: "i-palette", href: "br-01-brand.html" },          // 536:99505
      { key: "growth", label: "Growth", icon: "i-trending-up", href: "gr-01-seo.html" },      // 536:87405
      { key: "business-page", label: "Business page", icon: "i-globe icon--flip-y", href: "bp-01-overview.html" } // 822:34616
    ],
    footer: [
      { key: "settings", label: "Settings", icon: "i-settings", href: "se-01-profile.html" }, // 536:100102
      { key: "help", label: "Help and support", icon: "i-help-circle", href: "au-10-help.html" }
    ]
  };

  // A real account (js/sync.js) starts with no notifications; the rows below belong to the sample business
  var ACC = window.AllinaxAccount, REAL = !!(ACC && ACC.real), ME = ACC && ACC.me ? ACC.me().full : "Maya Chen";
  // AU-08 rows. type -> filter chip tag; icon -> .i-* class; href -> detail screen
  var NOTIFICATIONS = REAL ? [] : [
    { type: "booking", icon: "i-calendar-20", title: "New booking from Sofia Lindqvist", meta: "Signature facial \u00b7 Wed 2 Dec at 10:30", time: "2m", unread: true, href: "bk-03-booking.html" },
    { type: "order", icon: "i-package-20 icon--flip-y", title: "Order #1042 needs shipping", meta: "Face oil 30 ml and Gift set \u00b7 paid", time: "1h", unread: true, href: "st-04-order.html" },
    { type: "payment", icon: "i-wallet-20", title: "Payment received $640.00", meta: "Invoice INV-2041 marked as paid", time: "3h", unread: true, href: "mn-06-invoice.html" },
    { type: "review", icon: "i-star-20", title: "New 5-star review", meta: "\u201cLovely treatment and a very calm space.\u201d", time: "Yesterday", unread: false, href: "gr-06-reviews.html" },
    { type: "order", icon: "i-message-20", title: "Reply from Sofia Lindqvist", meta: "Order #1042 \u00b7 delivery question", time: "Yesterday", unread: false, href: "ms-02-conversation.html?c=sofia" },
    { type: "customer", icon: "i-user-20", title: "New customer added", meta: "Jonas Weber joined from your booking page", time: "Mon", unread: false, href: "cu-01-customers.html" }
  ];

  // Read rows are kept in localStorage "ax-notifications" { v: 1, read: [row titles] }, so they stay read on every page
  var NKEY = "ax-notifications", nread = [];
  try { var nsaved = JSON.parse(localStorage.getItem(NKEY)); if (nsaved && nsaved.v === 1) nread = nsaved.read || []; } catch (e) { nread = []; }
  NOTIFICATIONS.forEach(function (n) { if (nread.indexOf(n.title) > -1) n.unread = false; });
  function keepRead(e) {
    if (!e.target.closest) return;
    var all = e.target.closest("[data-mark-read]"), row = e.target.closest("#notifications .notification");
    if (!all && !row) return;
    NOTIFICATIONS.forEach(function (n) { if (n.unread && (all || row.querySelector(".notification__title").textContent === n.title)) { n.unread = false; nread.push(n.title); } });
    try { localStorage.setItem(NKEY, JSON.stringify({ v: 1, read: nread })); } catch (err) { /* storage off: this page only */ }
  }

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function renderNotifications() {
    var rows = NOTIFICATIONS.map(function (n) {
      return '<a class="notification' + (n.unread ? " is-unread" : "") + '" href="' + n.href + '" data-tags="' + n.type + '">' +
        '<span class="notification__icon"><span class="icon icon--20 ' + n.icon + '" aria-hidden="true"></span></span>' +
        '<span class="notification__text"><span class="notification__title">' + esc(n.title) + '</span><span class="notification__meta">' + esc(n.meta) + "</span></span>" +
        '<span class="notification__time">' + esc(n.time) + "</span>" +
        '<span class="notification__dot" aria-label="Unread"></span></a>';
    }).join("");
    if (!rows) rows = '<div class="empty-card" data-notifications-empty><p class="t-body-m-medium">No notifications yet</p><p class="t-body-s c-muted">New bookings, orders, payments and messages will show up here.</p></div>';
    var unread = NOTIFICATIONS.filter(function (n) { return n.unread; }).length;
    // "All 8" is the Figma count (more items exist than the 6 visible rows)
    var wrap = document.createElement("div");
    wrap.innerHTML =
      '<div class="panel-scrim" data-panel-scrim="notifications"></div>' +
      '<section class="panel" id="notifications" role="dialog" aria-modal="true" aria-labelledby="notifications-title" data-notifications>' +
        '<div class="panel__header">' +
          '<h2 class="panel__title t-title-m" id="notifications-title">Notifications</h2>' +
          '<span class="badge badge--info" data-unread-hide' + (unread ? "" : " hidden") + '><span data-unread-count data-format="{n} new">' + unread + " new</span></span>" +
          '<button class="btn btn--glass btn--md btn--icon-left" type="button" data-mark-read' + (NOTIFICATIONS.length ? "" : " hidden") + '><span class="icon i-check" aria-hidden="true"></span>Mark all read</button>' +
        "</div>" +
        '<div class="panel__filters" data-filter-group="#notifications-list" role="group" aria-label="Filter notifications"' + (NOTIFICATIONS.length ? "" : " hidden") + '>' +
          '<button class="chip chip--white" type="button" data-filter="all" aria-pressed="true">All<span class="chip__count">8</span></button>' +
          '<button class="chip chip--white chip--no-count" type="button" data-filter="unread" aria-pressed="false">Unread</button>' +
          '<button class="chip chip--white chip--no-count" type="button" data-filter="booking" aria-pressed="false">Bookings</button>' +
          '<button class="chip chip--white chip--no-count" type="button" data-filter="order" aria-pressed="false">Orders</button>' +
        "</div>" +
        '<div class="panel__body" id="notifications-list" data-filter-value="all">' + rows +
          (NOTIFICATIONS.length ? '<p class="filter-empty" data-filter-empty hidden>You are all caught up.</p>' : "") +
        "</div>" +
        // Figma prototype points this button at 536:100102 (SE-01 Profile); the label means SE-06
        '<a class="btn btn--white btn--block btn--icon-left" href="se-06-notifications.html"><span class="icon i-more-16" aria-hidden="true"></span>Notification settings</a>' +
      "</section>";
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
  }

  function renderSearchDialog() {
    var d = document.createElement("dialog");
    d.className = "dialog dialog--search";
    d.id = "search-dialog";
    d.setAttribute("aria-label", "Search");
    d.innerHTML =
      '<form action="au-09-search.html" method="get" role="search">' +
        '<label class="input"><span class="icon i-search icon--flip-x" aria-hidden="true"></span>' +
        '<input class="input__control" type="search" name="q" placeholder="Search bookings, customers, orders and pages" autocomplete="off" autofocus aria-label="Search">' +
        '<span class="kbd">Esc</span></label>' +
      "</form>" +
      '<p class="t-body-s c-muted">Press Enter to see all results. Shortcut: <span class="kbd">/</span> or <span class="kbd">Ctrl K</span></p>';
    document.body.appendChild(d);
  }

  function navItem(item, active) {
    var isActive = item.key === active;
    var attrs = 'class="nav-item' + (isActive ? " is-active" : "") + '"' +
      (isActive ? ' aria-current="page"' : "") +
      (item.href ? ' href="' + item.href + '"' : ' role="link" aria-disabled="true"');
    return '<a ' + attrs + ' data-nav="' + item.key + '">' +
      '<span class="icon ' + item.icon + '" aria-hidden="true"></span>' +
      '<span class="nav-item__label">' + item.label + "</span></a>";
  }

  function group(label, items, active) {
    return '<div class="nav-group">' +
      '<p class="nav-group__label t-overline">' + label + "</p>" +
      // Collapsed sidebar shows the section as three dots (Figma 710:1587 "Section dots")
      '<span class="nav-group__dots icon icon--18 i-more" aria-hidden="true"></span>' +
      '<div class="nav-group__items">' + items.map(function (i) { return navItem(i, active); }).join("") + "</div>" +
      "</div>";
  }

  function render(el) {
    var active = el.getAttribute("data-active") || document.body.getAttribute("data-active") || "";
    el.setAttribute("aria-label", "Main navigation");
    el.innerHTML =
      '<div class="sidebar__top">' +
        '<div class="sidebar__header">' +
          '<a class="sidebar__logo" href="hm-01-home.html" aria-label="AllinaX home">' +
            '<img class="sidebar__wordmark" src="assets/img/logo-allinax.svg" alt="AllinaX">' +
            '<img class="sidebar__mark" src="assets/img/logo-mark-collapsed.svg" alt="">' +
          "</a>" +
          '<button class="sidebar__collapse" type="button" data-sidebar-toggle data-tooltip="Collapse sidebar" aria-label="Collapse sidebar" aria-expanded="true">' +
            '<span class="icon i-sidebar" aria-hidden="true"></span>' +
          "</button>" +
        "</div>" +
        '<nav class="sidebar__groups">' +
          group("Menu", NAV.menu, active) +
          group("Grow", NAV.grow, active) +
        "</nav>" +
      "</div>" +
      '<div class="sidebar__bottom">' +
        '<div class="stack gap-6">' +
          '<div class="sidebar__links">' + NAV.footer.map(function (i) { return navItem(i, active); }).join("") + "</div>" +
          '<div class="plan-card">' +
            '<div class="plan-card__title">' +
              '<span class="icon i-sparkles icon--flip-y" aria-hidden="true"></span>' +
              '<span class="t-body-m-medium">Free plan</span>' +
            "</div>" +
            '<p class="t-body-s c-muted">Unlock the store, money tools and AI growth insights.</p>' +
            '<a class="btn btn--dark btn--block" style="height:40px;padding:0 18px;gap:6px" href="se-09-compare.html">' +
              '<span class="icon i-hot-price icon--flip-y" aria-hidden="true"></span>See plans' +
            "</a>" +
          "</div>" +
          // Collapsed sidebar: the plan card becomes a 40px dark button (Figma 710:1715)
          '<a class="sidebar__plan-btn" href="se-09-compare.html" aria-label="Free plan: see plans" data-sidebar-tip="See plans">' +
            '<span class="icon icon--18 i-hot-price-18 icon--flip-y" aria-hidden="true"></span>' +
          "</a>" +
        "</div>" +
        '<div class="dropdown w-full" data-dropdown>' +
          '<button class="profile-chip" type="button" data-dropdown-trigger aria-haspopup="menu" aria-expanded="false" aria-label="' + esc(ME) + ', Owner">' +
            (REAL ? ACC.avatar("avatar--36") : '<img class="avatar avatar--36" src="assets/img/avatar-maya.png" alt="">') +
            '<span class="profile-chip__name"><span class="t-body-s-medium c-ink">' + esc(ME) + '</span><span class="c-muted">Owner</span></span>' +
            '<span class="icon icon--14 i-chevron-down-14 c-body" aria-hidden="true"></span>' +
          "</button>" +
          '<div class="dropdown__menu dropdown__menu--up dropdown__menu--left w-full" role="menu">' +
            '<button class="dropdown__item" role="menuitem" type="button" data-panel-open="notifications">Notifications<span class="badge badge--info badge--no-dot ml-auto" data-unread-hide' + (NOTIFICATIONS.length ? "" : " hidden") + '><span data-unread-count>' + NOTIFICATIONS.filter(function (n) { return n.unread; }).length + '</span></span></button>' +
            '<button class="dropdown__item" role="menuitem" type="button" data-dialog-open="search-dialog">Search<span class="kbd ml-auto">/</span></button>' +
            '<div class="dropdown__divider" role="separator"></div>' +
            '<a class="dropdown__item" role="menuitem" href="se-01-profile.html">Profile</a>' +
            '<a class="dropdown__item" role="menuitem" href="se-02-business.html">Business details</a>' +
            '<a class="dropdown__item" role="menuitem" href="se-08-plan.html">Plan and billing</a>' +
            '<div class="dropdown__divider" role="separator"></div>' +
            '<a class="dropdown__item" role="menuitem" href="au-01-sign-in.html">Sign out</a>' +
          "</div>" +
        "</div>" +
      "</div>";
  }

  var targets = document.querySelectorAll('[data-shell="owner"]');
  for (var i = 0; i < targets.length; i++) render(targets[i]);
  if (targets.length) { document.addEventListener("click", keepRead, true); renderNotifications(); renderSearchDialog(); }
  if (window.AllinaxSidebar) window.AllinaxSidebar.sync();
})();

/* Mobile and tablet shell (below 1024px, css/responsive.css "Shell: drawer").
   Adds a slim sticky top bar (menu button, logo, search and profile) to every page with a
   sidebar shell, and turns the sidebar into an off-canvas drawer with a scrim.
   Esc, a scrim tap or choosing a link closes it; focus is trapped while it is open and
   goes back to the menu button. At 1024px and up the bar is hidden and nothing changes. */
(function () {
  "use strict";
  var html = document.documentElement;
  var apps = document.querySelectorAll(".app");
  var app = null, aside = null;
  for (var i = 0; i < apps.length && !app; i++) {
    var a = apps[i].querySelector(":scope > [data-shell], :scope > .sidebar");
    if (a) { app = apps[i]; aside = a; }
  }
  if (!app) return;
  var portal = aside.getAttribute("data-shell") === "portal";
  if (!aside.id) aside.id = "app-sidebar";
  // The portal sidebar is filled by portal.js later; give it its class now so the drawer
  // styles apply from the first paint (no slide-out flash)
  aside.classList.add("sidebar");

  var MENU_SVG = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3 5.5h14M3 10h14M3 14.5h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var bar = document.createElement("header");
  bar.className = "topbar";
  bar.innerHTML =
    '<button class="topbar__btn topbar__menu" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="' + aside.id + '">' + MENU_SVG + "</button>" +
    (portal
      ? '<a class="topbar__logo portal-logo" href="cp-02-portal.html" aria-label="SirioN customer portal"><img src="assets/img/portal/logo-sirion.svg" alt=""><span>SirioN</span></a>'
      : '<a class="topbar__logo" href="hm-01-home.html" aria-label="AllinaX home"><img src="assets/img/logo-allinax.svg" alt="AllinaX"></a>') +
    '<span class="topbar__spacer"></span>' +
    (portal ? "" : '<button class="topbar__btn" type="button" data-dialog-open="search-dialog" aria-label="Search"><span class="icon i-search icon--flip-x" aria-hidden="true"></span></button>') +
    (portal
      ? '<a class="topbar__avatar" href="cp-13-profile.html" aria-label="Profile: Sofia Lindqvist"><span class="avatar--crop profile-chip__avatar"><img src="assets/img/portal/avatar-sofia-portal.png" alt=""></span></a>'
      : '<a class="topbar__avatar" href="se-01-profile.html" aria-label="Profile">' + (window.AllinaxAccount && AllinaxAccount.real ? AllinaxAccount.avatar("avatar--36") : '<img class="avatar avatar--36" src="assets/img/avatar-maya.png" alt="">') + "</a>");
  app.insertBefore(bar, app.firstChild);
  // Name and photo saved in Settings > Profile (js/settings.js) show in the sidebar and top bar
  if (!portal) try {
    var me = JSON.parse(localStorage.getItem("ax-settings") || "{}"), mf = me.fields || {};
    var real = window.AllinaxAccount && AllinaxAccount.real, full = real ? AllinaxAccount.me().full : ((mf["first-name"] == null ? "Maya" : mf["first-name"]) + " " + (mf["last-name"] == null ? "Chen" : mf["last-name"])).trim();
    if (!real && full === "Maya Chen") bar.querySelector(".topbar__avatar").setAttribute("aria-label", "Profile: Maya Chen");
    else {
      aside.querySelectorAll(".profile-chip").forEach(function (c) { c.setAttribute("aria-label", full + ", Owner"); c.querySelector(".profile-chip__name .c-ink").textContent = full; });
      bar.querySelector(".topbar__avatar").setAttribute("aria-label", "Profile: " + full);
    }
    if (!real && /^data:image\//.test(me.photo || "")) app.querySelectorAll(".profile-chip img.avatar, .topbar__avatar img").forEach(function (i) { i.src = me.photo; });
  } catch (e) { /* no saved profile */ }
  var scrim = document.createElement("div");
  scrim.className = "drawer-scrim";
  scrim.setAttribute("aria-hidden", "true");
  app.insertBefore(scrim, aside.nextSibling);

  var menuBtn = bar.querySelector(".topbar__menu");
  var isOpen = false;
  function drawerMode() { return window.AllinaxSidebar ? window.AllinaxSidebar.mode() === "drawer" : window.innerWidth < 1024; }
  function focusables() {
    return Array.prototype.filter.call(
      aside.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      function (el) { return el.offsetParent !== null || el === document.activeElement; }
    );
  }
  function open() {
    if (isOpen || !drawerMode()) return;
    isOpen = true;
    html.classList.add("sb-drawer-open");
    aside.setAttribute("role", "dialog");
    aside.setAttribute("aria-modal", "true");
    menuBtn.setAttribute("aria-expanded", "true");
    var f = aside.querySelector(".nav-item.is-active, .nav-item[aria-current]") || focusables()[0];
    setTimeout(function () { if (f) f.focus(); }, 30);
  }
  function close(silent) {
    if (!isOpen) return;
    isOpen = false;
    html.classList.remove("sb-drawer-open");
    aside.removeAttribute("role");
    aside.removeAttribute("aria-modal");
    menuBtn.setAttribute("aria-expanded", "false");
    var dd = aside.querySelector("[data-dropdown].is-open");
    if (dd) { dd.classList.remove("is-open"); var tr = dd.querySelector("[data-dropdown-trigger]"); if (tr) tr.setAttribute("aria-expanded", "false"); }
    if (!silent) menuBtn.focus();
  }
  menuBtn.addEventListener("click", function () { if (isOpen) close(); else open(); });
  scrim.addEventListener("click", function () { close(); });
  aside.addEventListener("click", function (e) {
    if (!isOpen) return;
    var link = e.target.closest("a[href], [data-panel-open], [data-dialog-open]");
    if (link) close(true);
  });
  document.addEventListener("keydown", function (e) {
    if (!isOpen) return;
    if (e.key === "Escape") {
      var dd = aside.querySelector("[data-dropdown].is-open");
      if (dd) return; // app.js closes the open menu first
      e.preventDefault(); close(); return;
    }
    if (e.key !== "Tab") return;
    var f = focusables(); if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (!aside.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  window.AllinaxDrawer = { open: open, close: close, isOpen: function () { return isOpen; } };
})();

/* Wide content on narrow screens: wrap each data table (.table), fixed-size plot (.rev-plot,
   .plot, .bc-grid) and calendar (.cal-head + .cal-grid, .cal-month__days + .cal-month) in a
   wrapper that scrolls sideways inside its card below 1024px, instead of widening the page.
   At 1024px and up the wrappers are display: contents (css/responsive.css), so the desktop
   layout is untouched. */
(function () {
  function wrap(first, cls, withNext) {
    if (!first || !first.parentNode || first.parentNode.classList.contains(cls)) return;
    var next = withNext ? first.nextElementSibling : null;
    var w = document.createElement("div");
    w.className = cls;
    first.parentNode.insertBefore(w, first);
    w.appendChild(first);
    while (next && next.matches(withNext)) { var n = next.nextElementSibling; w.appendChild(next); next = n; }
  }
  var i, list;
  list = document.querySelectorAll("table.table");
  for (i = 0; i < list.length; i++) wrap(list[i], "table-scroll");
  list = document.querySelectorAll(".rev-plot, .plot, .bc-grid");
  for (i = 0; i < list.length; i++) wrap(list[i], "chart-scroll");
  list = document.querySelectorAll(".cal-head");
  for (i = 0; i < list.length; i++) wrap(list[i], "cal-scroll", ".cal-grid");
  list = document.querySelectorAll(".mini-table__head");
  for (i = 0; i < list.length; i++) wrap(list[i], "chart-scroll", ".mini-table__row");
  list = document.querySelectorAll(".cal-month__days");
  for (i = 0; i < list.length; i++) wrap(list[i], "cal-scroll", ".cal-month");
})();
