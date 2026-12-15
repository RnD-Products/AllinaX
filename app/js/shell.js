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
   customers, brand, growth, business-page, settings, help).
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
   In the collapsed state every nav item gets a tooltip on the right (Tooltip / Sidebar). */
(function () {
  var KEY = "allinax.sidebar", html = document.documentElement;
  try { if (localStorage.getItem(KEY) === "collapsed") html.classList.add("sb-collapsed", "sb-instant"); } catch (e) { /* storage blocked */ }

  function sync() {
    var collapsed = html.classList.contains("sb-collapsed");
    var items = document.querySelectorAll(".sidebar .nav-item, .sidebar [data-sidebar-tip]");
    for (var i = 0; i < items.length; i++) {
      var el = items[i], label = el.getAttribute("data-sidebar-tip") || el.textContent.trim();
      if (collapsed) { el.setAttribute("data-tooltip", label); el.setAttribute("data-tooltip-pos", "right"); }
      else { el.removeAttribute("data-tooltip"); el.removeAttribute("data-tooltip-pos"); }
    }
    var toggles = document.querySelectorAll("[data-sidebar-toggle]");
    for (var j = 0; j < toggles.length; j++) {
      var t = toggles[j], text = collapsed ? "Expand sidebar" : "Collapse sidebar";
      t.setAttribute("aria-label", text); t.setAttribute("data-tooltip", text);
      t.setAttribute("aria-expanded", collapsed ? "false" : "true");
      if (collapsed) t.setAttribute("data-tooltip-pos", "right"); else t.removeAttribute("data-tooltip-pos");
    }
  }
  function toggle() {
    var collapsed = !html.classList.contains("sb-collapsed");
    html.classList.remove("sb-instant");
    html.classList.toggle("sb-collapsed", collapsed);
    try { localStorage.setItem(KEY, collapsed ? "collapsed" : "expanded"); } catch (e) { /* storage blocked */ }
    var tip = document.getElementById("app-tooltip"); if (tip) tip.classList.remove("is-visible");
    sync();
    // Layout-dependent page scripts (chart widths) can listen for this
    setTimeout(function () { window.dispatchEvent(new Event("resize")); document.dispatchEvent(new CustomEvent("sidebar:toggle", { detail: { collapsed: collapsed } })); }, 320);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-sidebar-toggle]");
    if (t) { e.preventDefault(); toggle(); }
  });
  // Run after the shells below have rendered (this file is loaded at the end of <body>)
  window.AllinaxSidebar = { sync: sync, toggle: toggle };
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
      { key: "customers", label: "Customers", icon: "i-users", href: "cu-01-customers.html" } // 536:92180
    ],
    grow: [
      { key: "brand", label: "Brand", icon: "i-palette", href: "br-01-brand.html" },          // 536:99505
      { key: "growth", label: "Growth", icon: "i-trending-up", href: "gr-01-seo.html" },      // 536:87405
      // No prototype link in Figma for Business page; no dedicated frame exists
      { key: "business-page", label: "Business page", icon: "i-globe icon--flip-y", href: null }
    ],
    footer: [
      { key: "settings", label: "Settings", icon: "i-settings", href: "se-01-profile.html" }, // 536:100102
      { key: "help", label: "Help and support", icon: "i-help-circle", href: "au-10-help.html" }
    ]
  };

  // AU-08 rows. type -> filter chip tag; icon -> .i-* class; href -> detail screen
  var NOTIFICATIONS = [
    { type: "booking", icon: "i-calendar-20", title: "New booking from Sofia Lindqvist", meta: "Signature facial \u00b7 Wed 2 Dec at 10:30", time: "2m", unread: true, href: "bk-03-booking.html" },
    { type: "order", icon: "i-package-20 icon--flip-y", title: "Order #1042 needs shipping", meta: "Face oil 30 ml and Gift set \u00b7 paid", time: "1h", unread: true, href: "st-04-order.html" },
    { type: "payment", icon: "i-wallet-20", title: "Payment received $640.00", meta: "Invoice INV-2041 marked as paid", time: "3h", unread: true, href: "mn-06-invoice.html" },
    { type: "review", icon: "i-star-20", title: "New 5-star review", meta: "\u201cLovely treatment and a very calm space.\u201d", time: "Yesterday", unread: false, href: "gr-06-reviews.html" },
    { type: "order", icon: "i-message-20", title: "Reply from Sofia Lindqvist", meta: "Order #1042 \u00b7 delivery question", time: "Yesterday", unread: false, href: "st-04-order.html" },
    { type: "customer", icon: "i-user-20", title: "New customer added", meta: "Jonas Weber joined from your booking page", time: "Mon", unread: false, href: "cu-02-customer.html" }
  ];

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function renderNotifications() {
    var rows = NOTIFICATIONS.map(function (n) {
      return '<a class="notification' + (n.unread ? " is-unread" : "") + '" href="' + n.href + '" data-tags="' + n.type + '">' +
        '<span class="notification__icon"><span class="icon icon--20 ' + n.icon + '" aria-hidden="true"></span></span>' +
        '<span class="notification__text"><span class="notification__title">' + esc(n.title) + '</span><span class="notification__meta">' + esc(n.meta) + "</span></span>" +
        '<span class="notification__time">' + esc(n.time) + "</span>" +
        '<span class="notification__dot" aria-label="Unread"></span></a>';
    }).join("");
    var unread = NOTIFICATIONS.filter(function (n) { return n.unread; }).length;
    // "All 8" is the Figma count (more items exist than the 6 visible rows)
    var wrap = document.createElement("div");
    wrap.innerHTML =
      '<div class="panel-scrim" data-panel-scrim="notifications"></div>' +
      '<section class="panel" id="notifications" role="dialog" aria-modal="true" aria-labelledby="notifications-title" data-notifications>' +
        '<div class="panel__header">' +
          '<h2 class="panel__title t-title-m" id="notifications-title">Notifications</h2>' +
          '<span class="badge badge--info" data-unread-hide><span data-unread-count data-format="{n} new">' + unread + " new</span></span>" +
          '<button class="btn btn--glass btn--md btn--icon-left" type="button" data-mark-read><span class="icon i-check" aria-hidden="true"></span>Mark all read</button>' +
        "</div>" +
        '<div class="panel__filters" data-filter-group="#notifications-list" role="group" aria-label="Filter notifications">' +
          '<button class="chip chip--white" type="button" data-filter="all" aria-pressed="true">All<span class="chip__count">8</span></button>' +
          '<button class="chip chip--white" type="button" data-filter="unread" aria-pressed="false">Unread<span class="chip__count" data-unread-count>' + unread + "</span></button>" +
          '<button class="chip chip--white chip--no-count" type="button" data-filter="booking" aria-pressed="false">Bookings</button>' +
          '<button class="chip chip--white chip--no-count" type="button" data-filter="order" aria-pressed="false">Orders</button>' +
        "</div>" +
        '<div class="panel__body" id="notifications-list" data-filter-value="all">' + rows +
          '<p class="filter-empty" data-filter-empty hidden>You are all caught up.</p>' +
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
          '<button class="profile-chip" type="button" data-dropdown-trigger aria-haspopup="menu" aria-expanded="false" aria-label="Maya Chen, Owner">' +
            '<img class="avatar avatar--36" src="assets/img/avatar-maya.png" alt="">' +
            '<span class="profile-chip__name"><span class="t-body-s-medium c-ink">Maya Chen</span><span class="c-muted">Owner</span></span>' +
            '<span class="icon icon--14 i-chevron-down-14 c-body" aria-hidden="true"></span>' +
          "</button>" +
          '<div class="dropdown__menu dropdown__menu--up dropdown__menu--left w-full" role="menu">' +
            '<button class="dropdown__item" role="menuitem" type="button" data-panel-open="notifications">Notifications<span class="badge badge--info badge--no-dot ml-auto" data-unread-hide><span data-unread-count>3</span></span></button>' +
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
  if (targets.length) { renderNotifications(); renderSearchDialog(); }
  if (window.AllinaxSidebar) window.AllinaxSidebar.sync();
})();
