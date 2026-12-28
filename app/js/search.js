/* ==========================================================================
   search.js: Search results (AU-09). Loaded after store-data.js, app.js and bookings-data.js.
   The sample search "facial" shows the rows designed in Figma (in the HTML). Any other
   search looks through the real lists: bookings, customers, store orders and products,
   and the pages of the dashboard. Filter chips, counts and "Show more" use the same rows.
   ========================================================================== */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var S = App.store, BK = window.BK, PAGE = 10, LIMIT = 60, shownN = PAGE, filter = "all", timer;
  var input = $("#search-input"), box = $("#results > .stack"), sample = Array.prototype.slice.call(box.querySelectorAll(".result-row")), rows = sample;
  var REAL = !!(window.AllinaxAccount && AllinaxAccount.real); if (REAL) { box.textContent = ""; sample = rows = []; input.value = ""; }
  var chips = Array.prototype.slice.call(document.querySelectorAll("#search-chips .chip"));
  var PAGES = [
    ["Home", "Your day at a glance", "hm-01-home.html"], ["Calendar", "Bookings → Calendar", "bk-01-calendar.html"], ["All bookings", "Bookings → List", "bk-02-bookings.html"], ["New booking", "Bookings → New booking", "bk-04-new.html"],
    ["Services", "Bookings → Services", "bk-05-services.html"], ["Availability", "Bookings → Opening hours and days off", "bk-07-availability.html"], ["Booking policies", "Bookings → Deposits and cancellations", "bk-08-policies.html"], ["Booking widget", "Bookings → Widget for your site", "bk-09-widget.html"], ["Packages and memberships", "Bookings → Packages", "bk-13-packages.html"],
    ["Products", "Store → Products", "st-01-products.html"], ["Orders", "Store → Orders", "st-03-orders.html"], ["Inventory", "Store → Stock levels", "st-05-inventory.html"], ["Shipping", "Store → Zones, rates and couriers", "st-06-shipping.html"], ["Discounts", "Store → Discount codes", "st-07-discounts.html"],
    ["Money", "Money → Overview", "mn-01-money.html"], ["Invoices", "Money → Invoices", "mn-04-invoices.html"], ["Payouts", "Money → Payouts", "mn-09-payouts.html"], ["Reports", "Money → Reports", "mn-16-reports.html"],
    ["Customers", "Customers → List", "cu-01-customers.html"], ["Messages", "Messages with customers", "ms-01-messages.html"], ["Brand kit", "Brand → Logo, colours and fonts", "br-01-brand.html"], ["SEO", "Growth → Search visibility", "gr-01-seo.html"], ["Reviews", "Growth → Reviews", "gr-06-reviews.html"], ["Blog", "Growth → Blog posts", "gr-08-blog.html"],
    ["Business page", "Business page → Overview", "bp-01-overview.html"], ["Business page sections", "Business page → Sections", "bp-03-sections.html"], ["Domain", "Business page → Domain", "bp-04-domain.html"],
    ["Profile", "Settings → Profile", "se-01-profile.html"], ["Business details", "Settings → Business", "se-02-business.html"], ["Team", "Settings → Team", "se-03-team.html"], ["Payments", "Settings → Payments", "se-04-payments.html"], ["Notification settings", "Settings → Notifications", "se-06-notifications.html"], ["Plan and billing", "Settings → Plan", "se-08-plan.html"], ["Data and privacy", "Settings → Export and delete data", "se-10-data.html"], ["Help and support", "Guides and contact", "au-10-help.html"]
  ];
  var BADGE = { upnext: ["Up next", "success"], confirmed: ["Confirmed", "success"], pending: ["Deposit pending", "warning"], completed: ["Completed", "neutral"], cancelled: ["Cancelled", "danger"], noshow: ["No-show", "danger"] };
  var ICON = { bookings: "i-calendar-20", orders: "i-shopping-bag-20", pages: "i-file-20" }, TYPE = { bookings: "Booking", customers: "Customer", orders: "Order", pages: "Page" };

  function row(r) {
    var e = S.esc, el = document.createElement("div"); el.className = "result-row au9-row"; el.setAttribute("data-tags", r.tag);
    el.innerHTML = (r.tag === "customers" ? '<span class="avatar avatar--initials" aria-hidden="true">' + e(S.initials(r.title)) + "</span>" : '<span class="result-row__icon"><span class="icon icon--20 ' + (r.icon || ICON[r.tag]) + '" aria-hidden="true"></span></span>') +
      '<span class="result-row__text"><span class="result-row__title">' + e(r.title) + '</span><span class="result-row__meta">' + e(r.meta) + '</span></span><span class="au9-row__type">' + (r.type || TYPE[r.tag]) + '</span><span class="au9-row__status">' + (r.badge ? '<span class="badge badge--' + r.badge[1] + '">' + e(r.badge[0]) + "</span>" : "") + '</span><a class="btn btn--white btn--md" href="' + e(r.href) + '" aria-label="Open ' + e(r.title) + '">Open</a>';
    return el;
  }
  function allBookings() {
    if (REAL) { var l = BK.all(), t = BK.TODAY; return l.filter(function (b) { return b.date >= t; }).concat(l.filter(function (b) { return b.date < t; }).reverse()); }                                           // nearest first: today and later, then the past
    var out = [], i, d; for (i = 0; i <= 60; i++) out = out.concat(BK.onDay(BK.addDays(BK.TODAY, i)));
    for (i = 1; i <= 60; i++) { d = BK.onDay(BK.addDays(BK.TODAY, -i)); out = out.concat(d); }
    return out;
  }
  function look(q) {
    var words = q.toLowerCase().split(/\s+/), hit = function () { var hay = Array.prototype.join.call(arguments, " ").toLowerCase(); return words.every(function (w) { return hay.indexOf(w) > -1; }); };
    var cut = function (l) { return l.slice(0, LIMIT); }, enc = encodeURIComponent;
    var cu = cut(BK.customers().filter(function (c) { return hit(c.name, c.email, c.phone, c.id); })).map(function (c) { var n = BK.history(c).length; return { tag: "customers", title: c.name, meta: (c.email || "No email yet") + " · " + n + (n === 1 ? " booking" : " bookings"), href: "cu-02-customer.html?id=" + enc(c.id) }; });
    var bk = cut(allBookings().filter(function (b) { return hit(b.name, b.service, b.id, BK.dayText(b.date)); })).map(function (b) { return { tag: "bookings", title: b.service, meta: S.day(b.date) + " · " + b.start + " · " + b.name, badge: BADGE[b.status], href: "bk-03-booking.html?id=" + enc(b.id) }; });
    var or = cut(S.orders().filter(function (o) { return hit("#" + o.id, "order", o.name, o.items.map(function (i) { return i.name; }).join(" ")); })).map(function (o) { return { tag: "orders", title: "Order #" + String(o.id).replace("#", ""), meta: o.items.map(function (i) { return i.name; }).join(", ") + " · " + o.name, badge: [o.ful, /Not/.test(o.ful) ? "warning" : /Return|Cancel/.test(o.ful) ? "neutral" : "success"], href: "st-04-order.html?id=" + enc(String(o.id).replace("#", "")) }; });
    var pr = cut(S.products().filter(function (p) { return hit(p.name, p.sku, p.category); })).map(function (p) { return { tag: "pages", type: "Product", icon: "i-package-20 icon--flip-y", title: p.name, meta: p.sku + " · " + S.usd(p.price) + " · " + p.onhand + " in stock", badge: [p.status, p.status === "Active" ? "success" : "neutral"], href: "st-02-product.html?id=" + enc(p.id) }; });
    var pg = PAGES.filter(function (p) { return hit(p[0], p[1]); }).map(function (p) { return { tag: "pages", title: p[0], meta: p[1], href: p[2] }; });
    var lists = [cu, pg, bk, or, pr], out = [], i = 0, more = true;   // mix the kinds so each is visible on top
    while (more) { more = false; lists.forEach(function (l) { [0, 1].forEach(function (k) { if (l[i * 2 + k]) { out.push(l[i * 2 + k]); more = true; } }); }); i++; }
    return out.map(row);
  }
  function of(tag) { return rows.filter(function (r) { return tag === "all" || r.getAttribute("data-tags") === tag; }); }
  function find() {
    var q = input.value.trim();
    rows = !q ? [] : !REAL && q.toLowerCase() === "facial" ? sample : look(q);
    box.textContent = ""; rows.forEach(function (r) { box.appendChild(r); });
    draw();
  }
  function draw() {
    chips.forEach(function (c) { var tag = c.getAttribute("data-type"); c.setAttribute("aria-pressed", String(tag === filter)); c.querySelector(".chip__count").textContent = of(tag).length; });
    var q = input.value.trim(), list = of(filter), shown = list.slice(0, shownN), left = list.length - shown.length;
    rows.forEach(function (r) { r.hidden = shown.indexOf(r) < 0; r.classList.toggle("is-last", r === shown[shown.length - 1]); });
    if (REAL) $("#search-chips").hidden = !rows.length; if (REAL) $("[data-results-empty] .empty-state__text").textContent = q ? "Try another word, or check the spelling." : "Search covers bookings, customers, orders and pages.";
    $("[data-results-empty]").hidden = !!list.length;
    $("[data-results-empty] .t-title-s").textContent = q ? "No matching results" : "Search your business";
    $("[data-results-head]").style.display = $("[data-results-foot]").style.display = list.length ? "" : "none";
    $("[data-results-note]").textContent = "Showing " + shown.length + " of " + list.length + " · best matches first";
    $("[data-show-more]").hidden = !left; $("[data-show-more] span:last-child").textContent = "Show " + Math.min(left, PAGE) + " more";
    $("#search-summary").textContent = q ? rows.length + (rows.length === 1 ? " result" : " results") + " for “" + q + "” across your business." : "Type to search across your business.";
  }
  chips.forEach(function (c) { c.addEventListener("click", function () { filter = c.getAttribute("data-type"); shownN = PAGE; draw(); }); });
  input.addEventListener("input", function () { shownN = PAGE; clearTimeout(timer); timer = setTimeout(find, 120); });
  $("#search-form").addEventListener("submit", function (e) { e.preventDefault(); clearTimeout(timer); shownN = PAGE; find(); var q = input.value.trim(); history.replaceState(null, "", "au-09-search.html" + (q ? "?q=" + encodeURIComponent(q) : "")); });
  $("[data-show-more]").addEventListener("click", function () { var was = shownN; shownN += PAGE; draw(); var next = of(filter)[was]; if (next) next.querySelector("a").focus(); });
  var q0 = new URLSearchParams(location.search).get("q"); if (q0 !== null) input.value = q0;
  find();
})();
