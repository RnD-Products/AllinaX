/* ==========================================================================
   Customers module (loads after app.js)
   - Bulk "Export" on CU-01: [data-bulk-do="export"][data-bulk-file] downloads the
     picked rows as a CSV.
   - Customer history (CU-02b / CU-02c): [data-history] renders ITEMS with chips
     ([data-history-type]), search, period, sort, month groups and pages of 8.
     The Orders tab has its own page: the address switches between
     cu-02b-history.html and cu-02c-history-orders.html as the chip changes;
     other chips use ?type=bookings.
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---- CU-01 bulk export ---- */
  document.addEventListener("click", function (e) {
    var b = e.target.closest('[data-bulk-do="export"]');
    if (!b) return;
    var rows = App.pickedRows(b.closest("[data-select-scope]"));
    if (!rows.length) return;
    App.downloadCSV(b.getAttribute("data-bulk-file"), [["ID", "Name", "Email", "Phone", "Segment", "Type", "Last visit", "Spend"]].concat(rows.map(function (r) {
      function t(s) { var el = $(s, r); return el ? el.textContent.trim() : ""; }
      return [r.getAttribute("data-id"), r.getAttribute("data-name"), r.getAttribute("data-email"), r.getAttribute("data-phone"), t("[data-status]"), t("[data-type]"), t("td:nth-child(4) .t-medium"), r.getAttribute("data-sort-spend")];
    })));
  }, true); // capture: runs before the generic handler clears the selection

  /* ---- CU-02b / 02c history ---- */
  var root = $("[data-history]");
  if (!root) return;

  var TODAY = "2026-12-02"; // the sample data is written around this date
  var PAGE = 8;
  var URLS = { all: "cu-02b-history.html", orders: "cu-02c-history-orders.html" };
  var IMG = "assets/img/store/";
  function booking(id, name, date, time, mins, amount) {
    return { type: "bookings", title: name, sub: id + " · " + mins + " min", date: date, time: time, status: ["Completed", "neutral"], amount: amount };
  }
  /* 21 items: 2 coming up, 14 past bookings ($1,680), 3 orders ($540), 2 paid invoices ($260) */
  var ITEMS = [
    { type: "upcoming", kind: "bookings", title: "Deep tissue massage", sub: "BK-1102 · 60 min · booked online", date: "2026-12-04", time: "10:30 – 11:30", status: ["Up next", "attention"], amount: 120 },
    { type: "upcoming", kind: "invoices", title: "Invoice INV-2046", sub: "10-session massage package · sent, not opened yet", date: "2026-12-19", prefix: "Due ", time: "Sent Tue 1 Dec", status: ["Due", "warning"], amount: 1160 },
    { type: "orders", title: "Order #1042", products: "Hydra glow serum, Vitamin C brightening serum", photos: ["p-hydra-glow.jpg", "p-vitamin-c.jpg"], date: "2026-11-25", time: "10:42 · Store", status: ["Not shipped", "attention"], amount: 88.97 },
    booking("BK-1081", "Signature facial", "2026-11-21", "11:00 – 12:00", 60, 140),
    booking("BK-1063", "Deep tissue massage", "2026-11-07", "10:30 – 11:30", 60, 120),
    { type: "invoices", title: "Invoice INV-1988", sub: "Extra massage time · 2 sessions · paid by card", date: "2026-10-19", time: "14:05", status: ["Paid", "success"], amount: 130 },
    booking("BK-1017", "Brow lamination", "2026-10-17", "10:00 – 10:45", 45, 65),
    { type: "orders", title: "Order #0987", products: "Gentle foaming cleanser, SPF 50 daily sunscreen, Silk sleep mask", photos: ["p-cleanser.jpg", "p-spf.jpg", "p-silk-mask.jpg"], date: "2026-10-08", time: "16:20 · Store", status: ["Delivered", "success"], amount: 212.4 },
    booking("BK-0978", "Deep tissue massage", "2026-09-12", "10:30 – 11:30", 60, 120),
    booking("BK-0921", "Hydrafacial", "2026-07-18", "09:30 – 10:30", 60, 150),
    booking("BK-0866", "Deep tissue massage", "2026-05-16", "10:00 – 11:00", 60, 120),
    booking("BK-0795", "Signature facial", "2026-02-21", "11:00 – 12:00", 60, 140),
    booking("BK-0741", "Deep tissue massage", "2025-12-13", "10:30 – 11:30", 60, 120),
    booking("BK-0688", "Hydrafacial", "2025-10-04", "09:00 – 10:00", 60, 150),
    booking("BK-0612", "Deep tissue massage", "2025-07-12", "10:30 – 11:30", 60, 120),
    { type: "invoices", title: "Invoice INV-1604", sub: "Extra massage time · 2 sessions · paid by card", date: "2025-06-16", time: "11:20", status: ["Paid", "success"], amount: 130 },
    booking("BK-0508", "Swedish massage", "2025-03-15", "10:00 – 11:00", 60, 110),
    booking("BK-0431", "Brow lamination", "2024-11-16", "09:30 – 10:15", 45, 65),
    booking("BK-0362", "Deep tissue massage", "2024-08-17", "10:30 – 11:30", 60, 120),
    { type: "orders", title: "Order #0931", products: "Rose quartz gua sha set, Gift card", photos: ["p-gua-sha.jpg", "p-gift-card.jpg"], date: "2024-04-13", time: "12:05 · Store", status: ["Delivered", "success"], amount: 238.63 },
    booking("BK-0214", "Signature facial", "2024-03-09", "11:00 – 12:00", 60, 140)
  ];
  var KIND = {
    bookings: { icon: "i-calendar-18", href: "bk-03-booking.html" },
    invoices: { icon: "i-file-text-18", href: "mn-06-invoice.html" },
    orders: { icon: "i-shopping-bag-18", href: "st-04-order.html" }
  };
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function day(iso) { var p = iso.split("-"); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2])); }
  function dateText(it) {
    var d = day(it.date), y = d.getUTCFullYear();
    return (it.prefix || "") + DAYS[d.getUTCDay()] + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()].slice(0, 3) + (y === 2026 ? "" : " " + y);
  }
  function money(n) { return "$" + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function kindOf(it) { return it.kind || it.type; }
  function subText(it, orders) { return it.products ? (orders ? it.photos.length + " items · " : "") + it.products : it.sub; }

  var body = $("[data-history-rows]", root), table = body.closest("table");
  var search = $("[data-history-search]", root), period = $("[data-history-period]", root), sort = $("[data-history-sort]", root);
  var info = $("[data-history-info]", root), pages = $("[data-history-pages]", root);
  var chips = $$("[data-history-type]", root);
  var asked = new URLSearchParams(window.location.search).get("type");
  var state = { type: document.body.getAttribute("data-state") === "orders" ? "orders" : "all", page: 1 };
  if (chips.some(function (c) { return c.getAttribute("data-history-type") === asked; })) state.type = asked;

  function inPeriod(it) {
    var v = period.value;
    if (v === "all") return true;
    if (/^\d{4}$/.test(v)) return it.date.slice(0, 4) === v;
    var diff = (day(TODAY) - day(it.date)) / 864e5;
    return diff >= 0 && diff <= parseInt(v, 10);
  }
  function current() {
    var q = search.value.trim().toLowerCase();
    var list = ITEMS.filter(function (it) {
      if (state.type !== "all" && it.type !== state.type) return false;
      return inPeriod(it) && (!q || [it.title, subText(it, true), dateText(it), it.time, it.status[0], money(it.amount)].join(" ").toLowerCase().indexOf(q) > -1);
    });
    var by = sort.value;
    return list.sort(function (a, b) {
      if (by === "amount") return b.amount - a.amount;
      // "Coming up" stays together: next first at the top, or last when the oldest item leads
      var ua = a.type === "upcoming", ub = b.type === "upcoming";
      if (ua !== ub) return (ua ? -1 : 1) * (by === "old" ? -1 : 1);
      var c = a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
      return ua || by === "old" ? c : -c;
    });
  }
  function groupOf(it) { var d = day(it.date); return it.type === "upcoming" ? "Coming up" : MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear(); }

  function rowHTML(it, orders) {
    var k = KIND[kindOf(it)];
    var lead = orders && it.photos
      ? '<span class="history-photos">' + it.photos.map(function (p) { return '<img src="' + IMG + p + '" alt="">'; }).join("") + "</span>"
      : '<span class="history-tile"><span class="icon icon--18 ' + k.icon + '" aria-hidden="true"></span></span>';
    return '<tr><td><div class="history-item">' + lead + '<div class="history-item__text"><a class="history-item__link" href="' + k.href + '">' + it.title + '</a><span class="table__sub">' + subText(it, orders) + "</span></div></div></td>" +
      '<td><span class="t-medium">' + dateText(it) + '</span><span class="table__sub">' + it.time + "</span></td>" +
      '<td><span class="badge badge--' + it.status[1] + '">' + it.status[0] + "</span></td>" +
      '<td class="t-medium">' + money(it.amount) + "</td>" +
      '<td><span class="history-open"><span class="icon icon--18 i-chevron-right-18" aria-hidden="true"></span></span></td></tr>';
  }
  function pageBtn(label, page, opts) {
    return '<button class="btn btn--white btn--md' + (opts.current ? " is-current" : "") + '" type="button" data-page="' + page + '" data-key="' + (opts.key || label) + '"' +
      (opts.current ? ' aria-current="page"' : "") + (opts.off ? ' aria-disabled="true" tabindex="-1"' : "") + ' aria-label="' + (opts.key ? label + " page" : "Page " + label) + '">' + label + "</button>";
  }
  function render() {
    var list = current(), orders = state.type === "orders";
    var count = Math.max(1, Math.ceil(list.length / PAGE));
    state.page = Math.min(Math.max(1, state.page), count);
    var from = (state.page - 1) * PAGE, shown = list.slice(from, from + PAGE), last = null;
    table.classList.toggle("is-orders", orders);
    chips.forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-history-type") === state.type ? "true" : "false"); });
    body.innerHTML = shown.map(function (it) {
      var g = groupOf(it), head = "";
      if (sort.value !== "amount" && g !== last) { head = '<tr class="history-group"><td colspan="5" class="t-overline">' + g + "</td></tr>"; last = g; }
      return head + rowHTML(it, orders);
    }).join("") || '<tr class="history-group"><td colspan="5"><p class="filter-empty">Nothing in this history matches. Try another word or period.</p></td></tr>';
    var total = list.reduce(function (s, it) { return s + it.amount; }, 0);
    info.textContent = !list.length ? "No items to show"
      : orders ? list.length + " order" + (list.length === 1 ? "" : "s") + " · " + money(total) + " in total"
      : "Showing " + (from + 1) + " – " + (from + shown.length) + " of " + list.length;
    var active = document.activeElement, key = active && pages.contains(active) ? active.getAttribute("data-key") : null, html = "";
    if (count > 1) {
      html += pageBtn("Previous", state.page - 1, { key: "prev", off: state.page === 1 });
      for (var i = 1; i <= count; i++) html += pageBtn(String(i), i, { current: i === state.page });
      html += pageBtn("Next", state.page + 1, { key: "next", off: state.page === count });
    }
    pages.innerHTML = html;
    pages.hidden = count < 2;
    if (key) { var again = $('[data-key="' + key + '"]:not([aria-disabled])', pages) || $("[aria-current]", pages); if (again) again.focus(); }
  }
  function setType(type) {
    state.type = type; state.page = 1;
    history.replaceState(null, "", type === "all" || type === "orders" ? URLS[type] : URLS.all + "?type=" + type);
    render();
  }
  chips.forEach(function (c) { c.addEventListener("click", function () { setType(c.getAttribute("data-history-type")); }); });
  [[search, "input"], [period, "change"], [sort, "change"]].forEach(function (p) { p[0].addEventListener(p[1], function () { state.page = 1; render(); }); });
  pages.addEventListener("click", function (e) {
    var b = e.target.closest("[data-page]");
    if (!b || b.hasAttribute("aria-disabled")) return;
    state.page = +b.getAttribute("data-page"); render();
  });
  $("[data-history-export]").addEventListener("click", function () {
    var list = current();
    if (!list.length) { App.toast("Nothing to export. Clear the filters first."); return; }
    App.downloadCSV("daniel-okafor-history.csv", [["Type", "Item", "Details", "Date", "Time", "Status", "Amount"]].concat(list.map(function (it) {
      return [{ bookings: "Booking", orders: "Order", invoices: "Invoice" }[kindOf(it)], it.title, subText(it, false), it.date, it.time, it.status[0], it.amount.toFixed(2)];
    })));
    App.toast(list.length + " item" + (list.length === 1 ? "" : "s") + " exported to daniel-okafor-history.csv");
  });
  render();
})();
