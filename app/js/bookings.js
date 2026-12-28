/* ==========================================================================
   Bookings module (loads after bookings-data.js)
   - BK-02 list: the 9 drawn rows plus the rest of the month from BK. October, December and
     January rows are added when that month is picked. Row links open bk-03-booking.html?id=BK-….
     Bulk bar: [data-bookings-bulk="confirm|remind|reschedule|complete|cancel"]; Confirm,
     Reschedule and Cancel ask first in <dialog id="…-bulk-dialog">, [data-bookings-apply] does it.
     Every change is saved and has Undo. [data-bulk-n] = "3 bookings", [data-bulk-names] = names.
     [data-bookings-export] downloads the rows that match the filters (all pages).
   - BK-03 / 16 / 17 detail: ?id=BK-…; without it the page shows BK-2418 as drawn.
   - A real account (BK.REAL) has no drawn rows: every row, option, count and fact comes from BK.
     Detail pages without a valid ?id= ask for a booking. Payments also save paid, paidAt,
     refundDue, refunded and refundedAt, which Money reads through BK.received().
   - BK-04 / 18 new booking, draft and Block time. ?customer=CU-… &service= &date= pre-fill it.
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, BK = window.BK, REAL = BK.REAL, ACC = window.AllinaxAccount, $ = BK.$, $$ = BK.$$, esc = BK.esc;
  function text(el) { return el ? el.textContent.trim() : ""; }
  function node(html) { var t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; }
  function badge(v, label) { return '<span class="badge' + (v ? " badge--" + v : "") + '">' + esc(label) + "</span>"; }
  function undo(before, then) { var back = BK.putBack("ax-bookings", before); return { action: "Undo", duration: 6000, onAction: function () { back(); then(); } }; }
  function amountText(b) { return +b.amount ? BK.money(b.amount) : "Free"; }
  function biz() { return ACC.me().business || "Your business"; }
  var NEW = { label: "New booking", href: "bk-04-new.html", primary: true, icon: "i-plus" };
  function isUp(b) { return /upcoming/.test(BK.STATUS[b.status][2]); }

  /* ---- BK-02 list ---- */
  var list = $("#booking-rows");
  if (list && REAL && !BK.all().length) BK.emptyPage({ icon: "i-calendar-20", title: "No bookings yet", text: "Add your first booking and it shows up here and on your calendar.", actions: [NEW, { label: "Open calendar", href: "bk-01-calendar.html" }] });
  else if (list) (function () {
    var scope = list.closest("[data-select-scope]"), month = $('[data-filter-attr="month"]'), months = { "2026-11": 1 }, people = {};
    if (REAL) (function () {
      var all = BK.all(), here = BK.TODAY.slice(0, 7), opts = {}, svc = $('[data-filter-attr="service"]'), names = {};
      BK.customers().forEach(function (c) { people[c.id] = c; });
      $$("tr[data-tags]", list).forEach(function (x) { x.remove(); });
      for (var i = -2; i < 3; i++) opts[BK.addMonths(here, i)] = 1;
      all.forEach(function (b) { opts[b.date.slice(0, 7)] = 1; names[b.service] = 1; });
      month.innerHTML = ""; Object.keys(opts).sort().forEach(function (ym) { var end = BK.addDays(BK.addMonths(ym, 1) + "-01", -1); month.add(new Option("1 – " + BK.shortDate(end) + " " + ym.slice(0, 4), ym)); months[ym] = 1; });
      var has = function (f) { return all.filter(f)[0]; }, first = has(function (b) { return b.date.slice(0, 7) === here; }) || has(function (b) { return b.date >= BK.TODAY; }) || all[all.length - 1];
      month.value = first.date.slice(0, 7);
      BK.services().forEach(function (s) { names[s.name] = 1; });
      $$("option", svc).slice(1).forEach(function (o) { o.remove(); }); Object.keys(names).sort().forEach(function (n) { svc.add(new Option(n, n)); });
      var day = $("#bulk-date"); day.innerHTML = ""; BK.openDays(BK.TODAY).slice(0, 60).forEach(function (d) { day.add(new Option(BK.dayText(d), d)); });
    })();
    var make = function (b) {
      var st = BK.STATUS[b.status], p = BK.PAY[b.pay], url = "bk-03-booking.html?id=" + esc(b.id), n = esc(b.name);
      return node('<tr data-id="' + esc(b.id) + '" data-tags="b ' + st[2] + '" data-month="' + b.date.slice(0, 7) + '" data-service="' + esc(b.service) + '">' +
        '<td><input class="checkbox checkbox--ink" type="checkbox" data-select-row aria-label="Select ' + n + '"></td>' +
        '<td><a class="cell-person" href="' + url + '">' + BK.avatar((REAL ? people[b.cu] : BK.customerCache(b.name)) || { name: b.name, color: "lilac" }) + "<div><span>" + n + '</span><span class="table__sub">' + esc(b.email || b.phone || "No email") + "</span></div></a></td>" +
        '<td class="t-regular">' + esc(b.service) + '<span class="table__sub">' + b.mins + " min</span></td>" +
        '<td class="t-regular">' + BK.dayText(b.date) + '<span class="table__sub">' + BK.timeText(b) + "</span></td>" +
        '<td><span class="badge' + (st[1] ? " badge--" + st[1] : "") + '" data-status>' + st[0] + "</span></td><td>" + badge(p[1], p[0]) + '</td><td class="text-right">' + amountText(b) + "</td>" +
        '<td class="text-right"><div class="dropdown" data-dropdown><button class="icon-btn icon-btn--32 icon-btn--surface" type="button" data-dropdown-trigger aria-label="Actions for ' + n + '"><span class="icon i-more" aria-hidden="true"></span></button><div class="dropdown__menu" role="menu"><a class="dropdown__item" role="menuitem" href="' + url + '">View booking</a>' +
        (isUp(b) ? '<a class="dropdown__item" role="menuitem" href="' + url + '&amp;state=reschedule">Reschedule</a><div class="dropdown__divider" role="separator"></div><a class="dropdown__item c-red" role="menuitem" href="' + url + '&amp;state=cancel">Cancel booking</a>' : "") + "</div></div>" + '<span hidden>' + esc(b.id) + "</span></td></tr>");
    };
    var end = $("[data-filter-empty]", list), order = {}, seedMonth = REAL ? BK.all() : BK.NOV;
    var add = function (b) { var r = make(b); list.insertBefore(r, end); App.init(r); return r; };
    var rowOf = function (id) { return $$("tr[data-id]", list).filter(function (r) { return r.getAttribute("data-id") === id; })[0]; };
    // Draws one booking again after a change
    var paint = function (id) {
      var old = rowOf(id), b = BK.get(id), s = BK.store(); if (!old) return;
      if (!b) { old.remove(); return; }
      var r = old._drawn && !s.changed[id] && !b.renamed ? old._drawn : make(b), was = $("[data-select-row]", old).checked;
      if (r === old) return;
      r._drawn = old._drawn; $("[data-select-row]", r).checked = was; old.replaceWith(r); App.init(r);
    };
    // The drawn rows
    var have = {};
    $$("tr[data-tags]", list).forEach(function (r) {
      var name = text($(".cell-person > div > span", r)), when = r.cells[3].firstChild.nodeValue.trim(), start = text($(".table__sub", r.cells[3])).slice(0, 5);
      var b = BK.NOV.filter(function (x) { return x.name === name && BK.dayText(x.date) === when && x.start === start; })[0];
      r.setAttribute("data-id", b.id); r._drawn = r; have[b.id] = 1;
      $$('a[href]', r).forEach(function (a) { a.href = "bk-03-booking.html?id=" + b.id + (/bk-17/.test(a.href) ? "&state=reschedule" : /bk-16/.test(a.href) ? "&state=cancel" : ""); });
      r.cells[7].appendChild(node("<span hidden>" + b.id + "</span>"));
    });
    var store = BK.store();
    // New bookings first, then the drawn rows, then upcoming (soonest first), then the past (latest first)
    var top = list.firstElementChild;
    if (!REAL) store.added.slice().reverse().forEach(function (b) { b = BK.get(b.id); var r = make(b); list.insertBefore(r, top); App.init(r); });
    seedMonth.filter(function (b) { return !have[b.id] && isUp(b); }).concat(seedMonth.filter(function (b) { return !have[b.id] && !isUp(b); }).reverse()).forEach(function (b) { add(BK.get(b.id)); });
    Object.keys(have).forEach(function (id) { if (BK.get(id).renamed) paint(id); });
    if (!REAL) Object.keys(store.changed).forEach(function (id) { if (have[id]) paint(id); else if (!rowOf(id)) { var b = BK.get(id); if (b && b.date.slice(0, 7) === "2026-11") add(b); } });
    // Other months come in when they are picked
    if (!REAL) month.add(new Option("1 – 31 Jan 2027", "2027-01"));
    var bring = function (ym) {
      if (months[ym]) return; months[ym] = 1;
      BK.inMonth(ym).forEach(function (b) { if (!rowOf(b.id)) add(b); });
    };
    document.addEventListener("change", function (e) { if (e.target === month) { bring(month.value); setTimeout(App.recount, 0); } }, true);

    // Chip counts and the stat cards follow the month that is showing
    var count = App.recount, stats = $$(".stat-row .stat-card");
    var seedN = function (f) { return seedMonth.filter(f).length; };
    var realStats = function () {
      var all = BK.all().filter(function (b) { return b.status !== "cancelled"; }), on = function (d) { return all.filter(function (b) { return b.date === d; }).length; };
      var put = function (i, n, cap) { $(".t-num-l", stats[i]).textContent = n; $(".stat-card__caption", stats[i]).textContent = cap; };
      var t = on(BK.TODAY), y = on(BK.addDays(BK.TODAY, -1)), week = [0, 1, 2, 3, 4, 5, 6].map(function (i) { var d = BK.addDays(BK.TODAY, i); return all.filter(function (b) { return b.date === d && isUp(b); }).length; }), most = Math.max.apply(null, week);
      put(0, t, !t || !y ? "On your calendar" : t === y ? "Same as yesterday" : Math.abs(t - y) + (t > y ? " more" : " fewer") + " than yesterday");
      put(1, week.reduce(function (a, b) { return a + b; }, 0), "Next 7 days");
      $$(".capsule", stats[1]).forEach(function (c, i) { c.classList.toggle("is-current", !i); $(".capsule__fill", c).style.height = (most ? week[i] / most * 48 : 0) + "px"; $(".t-mono-s", c).textContent = BK.dayText(BK.addDays(BK.TODAY, i)).charAt(0); });
      var dep = all.filter(function (b) { return b.status === "pending"; }), ym = BK.TODAY.slice(0, 7), mon = all.filter(function (b) { return b.date.slice(0, 7) === ym; }), no = mon.filter(function (b) { return b.status === "noshow"; }).length;
      put(2, dep.length, BK.money(dep.reduce(function (s, b) { return s + (+b.dep || 0); }, 0)) + " outstanding");
      put(3, no, "This month" + (mon.length ? " · " + (no / mon.length * 100).toFixed(1) + "%" : ""));
    };
    if (REAL) [0, 2, 3].forEach(function (i) { $(".stat-card__text", stats[i]).nextElementSibling.remove(); });   // drawn from sample numbers
    var paintStats = function () {
      if (REAL) return realStats();
      var now = BK.inMonth("2026-11"), live = function (b) { return b.status !== "cancelled"; }, on = function (b) { return b.date === BK.TODAY && live(b); };
      var d = [[on], [isUp], [function (b) { return b.status === "pending"; }], [function (b) { return b.status === "noshow"; }]];
      d.forEach(function (x, i) { var el = $(".t-num-l", stats[i]); if (el._base == null) el._base = +el.textContent; el.textContent = Math.max(0, el._base + now.filter(x[0]).length - seedN(x[0])); });
      var dep = function (l) { return l.filter(d[2][0]).reduce(function (t, b) { return t + (+b.dep || 0); }, 0); }, owed = 60 + dep(now) - dep(seedMonth);
      $(".stat-card__caption", stats[2]).textContent = "$" + Math.max(0, owed) + " outstanding";
      var no = now.filter(d[3][0]).length; $(".stat-card__caption", stats[3]).textContent = "This month · " + (no / (now.length || 1) * 100).toFixed(1) + "%";
    };
    App.recount = function () {
      count();
      $$('[data-tag-count][data-of="#booking-rows"]').forEach(function (el) {
        var t = el.getAttribute("data-tag-count");
        el.textContent = $$("tr[data-tags]", list).filter(function (r) { return r.getAttribute("data-month") === month.value && (" " + r.getAttribute("data-tags") + " ").indexOf(" " + t + " ") > -1; }).length;
      });
    };
    document.addEventListener("DOMContentLoaded", function () { App.recount(); if (REAL || Object.keys(BK.store().changed).length || BK.store().added.length) paintStats(); });

    var name = function (r) { return text($(".cell-person > div > span", r)); };
    var names = function (rows) {
      var f = rows.map(function (r) { return BK.first(name(r)); }), n = f.length;
      return n === 1 ? f[0] : n > 3 ? f.slice(0, 2).join(", ") + " and " + (n - 2) + " more" : f.slice(0, -1).join(", ") + " and " + f[n - 1];
    };
    var book = function (r) { return BK.get(r.getAttribute("data-id")); };
    var refresh = function () { App.refreshList(list); App.recount(); paintStats(); };
    var clearPicks = function () { $$("[data-select-row]", scope).forEach(function (c) { c.checked = false; }); App.updateSelection(scope); };
    // Saves patch(booking) for the picked rows, then offers Undo
    var apply = function (rows, patch, log, msg) {
      var before = BK.read("ax-bookings", null), ids = rows.map(function (r) { return r.getAttribute("data-id"); }), done = 0;
      ids.forEach(function (id) { var p = patch(BK.get(id)); if (p) { BK.change(id, p, log); done++; } });
      ids.forEach(paint); clearPicks(); refresh();
      if (!done) { App.toast(msg(0)); return; }
      App.toast(msg(done), undo(before, function () { ids.forEach(paint); refresh(); }));
    };
    scope.addEventListener("click", function (e) {
      var b = e.target.closest("[data-bookings-bulk]"); if (!b) return;
      var rows = App.pickedRows(scope), what = b.getAttribute("data-bookings-bulk"); if (!rows.length) return;
      if (what === "remind") {
        var next = rows.filter(function (r) { return isUp(book(r)); });
        if (!next.length) { App.toast("Reminders only go to upcoming bookings"); return; }
        apply(next, function () { return { remind: true }; }, "Reminder queued", function (n) { return "Reminder queued for " + names(next) + ". " + (n > 1 ? "They send" : "It sends") + " once email is connected."; });
      } else if (what === "complete") {
        apply(rows, function () { return { status: "completed" }; }, "Marked completed", function (n) { return BK.plural(n, "booking") + " marked completed"; });
      } else {
        var dlg = document.getElementById(what + "-bulk-dialog"), n = rows.length;
        $$("[data-bulk-n]", dlg).forEach(function (el) { el.textContent = BK.plural(n, "booking"); });
        $$("[data-bulk-names]", dlg).forEach(function (el) { el.textContent = names(rows); });
        var desc = $("[data-confirm-desc]", dlg);
        if (desc) desc.textContent = n === 1 ? "The selected booking moves to Confirmed and the slot stays reserved on your calendar. The email with the time and place sends once email is connected."
          : "The " + n + " selected bookings move to Confirmed and the slots stay reserved on your calendar. The emails with the time and place send once email is connected.";
        App.openDialog(dlg.id, b);
      }
    });
    var mail = function (dlg) { var t = $(".toggle", dlg); return t && t.checked ? " Emails send once email is connected." : ""; };
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-bookings-apply]"); if (!b) return;
      var dlg = b.closest("dialog"), rows = App.pickedRows(scope), what = b.getAttribute("data-bookings-apply");
      App.closeDialog(dlg); if (!rows.length) return;
      if (what === "confirm") apply(rows, function (x) { return isUp(x) ? { status: "confirmed" } : null; }, "Confirmed", function (n) { return n ? BK.plural(n, "booking") + " confirmed" + (rows.length > n ? " · " + (rows.length - n) + " past skipped" : "") + "." + mail(dlg) : "Those bookings are in the past or cancelled, so nothing changed."; });
      if (what === "cancel") apply(rows, function (x) { return isUp(x) ? cancelPatch(x) : null; }, "Cancelled", function (n) { return n ? BK.plural(n, "booking") + " cancelled" + (rows.length > n ? " · " + (rows.length - n) + " past skipped" : "") + "." + mail(dlg) : "Only upcoming bookings can be cancelled"; });
      if (what === "reschedule") {
        var day = $("#bulk-date").value, iso = REAL ? day : "2026-11-" + day.replace(/\D/g, ""); if (REAL) day = BK.dayText(iso);
        apply(rows, function (x) { return isUp(x) && !BK.clash({ date: iso, start: x.start, mins: x.mins, staff: x.staff, skip: x.id }) ? { date: iso, status: x.status === "pending" ? "pending" : "confirmed" } : null; }, "Moved to " + day, function (n) {
          var no = rows.length - n;
          return n ? BK.plural(n, "booking") + " moved to " + day + (no ? " · " + no + " kept (past, or the time is taken)" : "") + "." + mail(dlg) : "Nothing moved. Those times are taken on " + day + ", or the bookings are in the past.";
        });
      }
    });
    var exp = $("[data-bookings-export]");
    if (exp) exp.addEventListener("click", function () {
      var rows = $$("tr[data-tags]", list).filter(function (r) { return !r.hidden; });
      if (!rows.length) { App.toast("Nothing to export. Clear the filters first."); return; }
      App.downloadCSV("bookings.csv", [["Booking", "Customer", "Email", "Service", "Length", "Date", "Time", "Staff", "Status", "Payment", "Amount"]].concat(rows.map(function (r) {
        var b = book(r); return [b.id, b.name, b.email, b.service, b.mins + " min", b.date, BK.timeText(b), b.staff, BK.STATUS[b.status][0], BK.PAY[b.pay][0], (+b.amount || 0).toFixed(2)];
      })));
      App.toast(BK.plural(rows.length, "booking") + " exported to bookings.csv");
    });
  })();
  function cancelPatch(b, keep) {
    var p = oldCancel(b, keep); if (REAL && p.pay === "refund") { p.paid = paidSoFar(b); p.refundDue = p.paid; } return p;
  }
  function oldCancel(b, keep) { return { status: "cancelled", pay: b.pay === "paid" || b.pay === "part" ? (keep ? b.pay : "refund") : +b.amount ? "refunded" === b.pay ? "refunded" : "free" : "free" }; }
  function paidSoFar(b) { return b.pay === "paid" ? +b.amount : b.pay === "part" ? +b.dep || 0 : b.pay === "fee" ? +b.amount : 0; }

  /* ---- BK-03 / BK-16 / BK-17 detail ---- */
  if ($("#appt-status")) (function () {
    var id = BK.param("id") || (REAL ? "" : "BK-2418"), drawn = id === "BK-2418", card = $('[aria-label="Appointment"]'), b = BK.get(id);
    var items = $$(".info-item", card), cust = $('.card[aria-label="Customer"]'), pay = $('.card[aria-label="Payment"]'), noteForm = $("[data-bk-note]");
    var headActs = $(".page-header__actions"), back = $("a", headActs), move = $("button", headActs), check = $("[data-bk-checkin]");
    var payHTML = pay.innerHTML, line = $(".timeline"), lineHTML = line.innerHTML, menu = $(".dropdown__menu", card);
    if (REAL && !b) { document.body.removeAttribute("data-state"); BK.emptyPage({ icon: "i-calendar-20", title: BK.param("id") ? "Booking not found" : "Pick a booking", text: BK.param("id") ? "There is no booking " + BK.param("id") + ". It may have been deleted." : "Open a booking from your list to see its details.", actions: [{ label: "Open bookings list", href: "bk-02-bookings.html", primary: true }] }); return; }
    if (REAL) { drawn = false; payHTML = lineHTML = ""; }
    if (!b) {   // a wrong or deleted ID
      $(".split").innerHTML = '<section class="card card--p24 gap-6"><h2 class="t-title-m">Booking not found</h2><p class="t-body-m c-muted">There is no booking ' + esc(id) + ' in this browser.</p><div class="row"><a class="btn btn--dark" href="bk-02-bookings.html">Open the bookings list</a></div></section>';
      move.remove(); check.remove(); $$("dialog").forEach(function (d) { if (d.open) App.closeDialog(d); }); return;
    }
    var set = function (i, v, s) { var it = items[i]; if (v != null) $(".info-item__value", it).innerHTML = v; var x = $(".info-item__sub", it); if (x && s != null) x.textContent = s; };
    var client = function () { return REAL ? BK.customer(b.cu) : BK.customerByName(b.name) || BK.customer(b.cu); };
    var created = function () { return b.created ? BK.stamp(b.created) : BK.shortDate(BK.addDays(b.date > BK.TODAY ? BK.TODAY : b.date, -(3 + BK.hash(b.id) % 12))) + ", " + BK.pad(9 + BK.hash(b.id) % 11) + ":" + BK.pad(BK.hash(b.id + "m") % 60); };

    function show() {   // facts that never change for this booking
      if (drawn) { var c0 = client(); if (c0) $("a.btn", cust).href = "cu-02-customer.html?id=" + c0.id; return; }
      document.title = b.name + " · " + b.id + " · Bookings · AllinaX";
      var c = client();
      set(4, esc(b.via), "Created " + created());
      set(5, b.remind === false ? "Off" : b.date < BK.TODAY && !b.created ? "Email sent" : "On", b.remind === false ? "No reminder for this one" : b.date < BK.TODAY && !b.created ? "24 h before" : "24 h before, once email is connected");
      set(7, esc(b.id), c ? "Customer since " + BK.monthText(c.since + "-01") : "No customer profile");
      var a = $("a.btn", cust); if (c) a.href = "cu-02-customer.html?id=" + c.id; else a.hidden = true;
      var row = $(".row.gap-8", cust); $(".avatar", row).outerHTML = BK.avatar(c || { name: b.name }, "avatar--56");
      $(".t-body-l", row).textContent = b.name; $(".t-body-m", row).textContent = [b.email, b.phone].filter(Boolean).join(" · ") || "No contact details";
      var call = $("[data-copy]", row); call.setAttribute("data-copy", b.phone || ""); call.hidden = !b.phone;
      var h = c ? BK.history(c) : [], v = h.filter(function (x) { return x.type === "bookings" && x.booking && x.booking.status === "completed"; }), no = h.filter(function (x) { return x.booking && x.booking.status === "noshow"; }).length, t = $$(".stat-tile", cust);
      var tile = function (i, n, s) { $(".t-body-l", t[i]).textContent = n; $(".t-body-s", t[i]).textContent = s; };
      tile(0, c ? c.nb : 0, v[0] ? "Last: " + BK.dayText(v[0].date).slice(4) : "First visit");
      spendTile(c, t[1]);
      tile(2, no, no ? "Last: " + h.filter(function (x) { return x.booking && x.booking.status === "noshow"; }).map(function (x) { return BK.shortDate(x.date); })[0] : "Never missed");
      tile(3, c && c.subscribed ? "Subscribed" : "Not subscribed", c && c.subscribed ? "Email only" : "No offers by email");
      var q = $('.card[aria-label="Intake answers"]'), massage = /massage/i.test(b.service), n = BK.hash(b.id);
      var answers = b.created ? (b.note ? [["Note from your team", b.note]] : []) : massage ? [["Preferred pressure", ["Light", "Medium", "Medium to firm", "Firm"][n % 4]], ["Any areas to avoid?", ["None", "Lower back is a little sore.", "Please skip the feet."][n % 3]], ["First time with us?", c && c.nb > 1 ? "No, returning customer" : "Yes"]]
        : [["Skin type and allergies", ["Combination, no allergies", "Sensitive, no fragrance please", "Dry, no allergies", "Normal, mild nut allergy"][n % 4]], ["First time with us?", c && c.nb > 1 ? "No, returning customer" : "Yes"]];
      $(".badge", q).textContent = BK.plural(answers.length, "answer");
      $(".stack", q).innerHTML = answers.map(function (x) { return '<div class="answer-row"><span>' + esc(x[0]) + "</span><span>" + esc(x[1]) + "</span></div>"; }).join("") || '<p class="t-body-m c-muted">No answers yet. Customers fill these in when they book online.</p>';
    }
    function spendTile(c, t) {
      var spent = c ? Math.round(c.spend) : 0, n = c ? c.nb + c.no : 0; if (!t) return;
      $(".t-body-l", t).textContent = BK.price(spent).replace("Free", "$0"); $(".t-body-s", t).textContent = n ? "Avg $" + Math.round(c.spend / n) : spent ? "Paid so far" : "No payments yet";
    }
    function draw() {   // everything that can change
      b = BK.get(id);
      if (REAL) spendTile(client(), $$(".stat-tile", cust)[1]);
      var st = BK.STATUS[b.status], changed = BK.store().changed[id] || b.renamed, c = client(), m = BK.member(b.staff), up = isUp(b);
      var s = $("#appt-status"); s.className = "badge" + (st[1] ? " badge--" + st[1] : ""); s.textContent = st[0];
      if (!drawn || changed) {
        set(0, esc(b.service), b.mins + " min · " + (+b.amount ? BK.money(b.status === "noshow" && !REAL ? BK.info(b.service).price : b.amount) : "Free"));
        $("#appt-date").textContent = BK.dayText(b.date); $("#appt-time").textContent = BK.timeText(b);
        set(2, (m ? BK.staffAvatar(m, 28) : "") + esc(b.staff)); set(3, esc(b.room), REAL ? biz() : null);
        var late = BK.addDays(b.date, -1); set(6, b.status === "cancelled" ? "Cancelled" : late > BK.TODAY || late === BK.TODAY && b.start > BK.NOW ? "Free until " + BK.shortDate(late) : up ? "Late fee applies" : "Closed", "Policy: 24 h notice");
      } else { s.className = "badge badge--attention"; }
      // header and menu
      var past = !up;
      check.hidden = past; check.disabled = b.date > BK.TODAY; check.title = b.date > BK.TODAY ? "Opens on " + BK.dayText(b.date) : "";
      check.lastChild.nodeValue = b.status === "checkedin" ? "Mark completed" : "Check in";
      if (move.tagName === "BUTTON") move.hidden = past;
      var again = $("[data-bk-again]"); if (past && !again) { again = node('<a class="btn btn--primary btn--icon-left" data-bk-again><span class="icon i-plus" aria-hidden="true"></span>Book again</a>'); headActs.appendChild(again); }
      if (again) { again.hidden = !past; again.href = "bk-04-new.html?" + (c ? "customer=" + c.id + "&" : "") + "service=" + encodeURIComponent(b.service); }
      menu.innerHTML = (up ? '<button class="dropdown__item" role="menuitem" type="button" data-dialog-open="reschedule-dialog">Reschedule</button><button class="dropdown__item" role="menuitem" type="button" data-bk-set="completed">Mark completed</button><button class="dropdown__item" role="menuitem" type="button" data-bk-set="noshow">Mark as no-show</button>' : "") +
        '<button class="dropdown__item" role="menuitem" type="button" data-bk-ics>Download calendar file</button>' + (REAL && b.status === "completed" ? '<button class="dropdown__item" role="menuitem" type="button" data-bk-set="noshow">Mark as no-show</button>' : "") + (REAL && !up ? '<div class="dropdown__divider" role="separator"></div>' : "") + (up ? '<div class="dropdown__divider" role="separator"></div><button class="dropdown__item" role="menuitem" type="button" data-dialog-open="cancel-dialog">Cancel booking</button>' : "") + (REAL ? '<button class="dropdown__item c-red" role="menuitem" type="button" data-bk-delete>Delete booking</button>' : "");
      drawPay(changed); drawLine(changed); drawNotes();
      if (!drawn || changed) fillDialogs();
    }
    function drawPay(changed) {
      if (drawn && !changed) { pay.innerHTML = payHTML; return; }
      var p = BK.PAY[b.pay], got = paidSoFar(b), price = REAL ? +b.amount : +BK.info(b.service).price, full = b.status === "noshow" || b.status === "cancelled" ? +b.amount : +b.amount, last = 1000 + BK.hash(b.name) % 9000;
      var extra = b.addon ? '<div class="line c-muted"><span>' + esc(b.addon) + "</span><span>" + BK.money(b.addonPrice) + "</span></div>" : "", paidBy = drawn ? "Card ending 4417" : b.created ? "Taken by your team" : "Card ending " + last;
      var total = { paid: ["Total paid", b.amount], part: ["Due at the appointment", b.amount - got], due: ["Total due", b.amount], free: [b.status === "cancelled" ? "Nothing due" : "Total", 0], refunded: ["Refunded", b.refunded || b.amount], fee: ["No-show fee", b.amount], refund: ["To refund", b.refundDue || b.dep || b.amount] }[b.pay];
      var how = { paid: [paidBy, "Paid in full"], part: [paidBy, "Deposit of " + BK.money(got) + " paid"], due: ["No payment yet", b.status === "pending" ? "Deposit of " + BK.money(b.dep) + " requested" : "Take it at the appointment"], free: ["Nothing to pay", b.status === "cancelled" ? "The booking was cancelled" : REAL && b.status === "noshow" ? "No fee was charged" : "This service is free"], refunded: [paidBy, "Refunded"], fee: [paidBy, "Charged under your no-show policy"], refund: [paidBy, "Refund waiting. Send it from your payment provider."] }[b.pay];
      var acts = (got ? '<button class="btn btn--secondary btn--icon-left" type="button" data-bk-receipt><span class="icon i-file-text" aria-hidden="true"></span>' + (drawn ? "Send receipt" : "Download receipt") + "</button>" : "") +
        (b.pay === "due" || b.pay === "part" ? '<button class="btn btn--secondary" type="button" data-bk-pay="paid">Mark as paid</button>' : "") + (REAL && b.pay === "due" && isUp(b) && +b.dep > 0 && +b.dep < +b.amount ? '<button class="btn btn--secondary" type="button" data-bk-pay="part">Mark deposit as paid</button>' : "") + (b.pay === "refund" ? '<button class="btn btn--secondary" type="button" data-bk-pay="refunded">Mark as refunded</button>' : "") +
        (got && b.pay !== "fee" ? drawn ? '<a class="btn btn--secondary" href="mn-10-refund.html">Refund</a>' : '<button class="btn btn--secondary" type="button" data-bk-refund>Refund</button>' : "");
      pay.innerHTML = '<div class="card-head"><div class="card-head__text"><h2 class="t-title-m">Payment</h2></div>' + badge(p[1], p[0]) + '</div><div class="stack gap-9"><div class="line line--ink"><span>' + esc(b.service) + " · " + b.mins + " min</span><span>" + BK.money(b.status === "noshow" ? price : b.amount - (b.addonPrice || 0)) + "</span></div>" + extra + '<div class="line c-muted"><span>Tax</span><span>$0.00</span></div><div class="line c-muted"><span>Discount</span><span>$0.00</span></div></div><div class="divider"></div>' +
        '<div class="line line--total"><span>' + total[0] + '</span><span class="t-body-l">' + BK.money(total[1]) + '</span></div><div class="inset-box"><span class="icon-circle"><span class="icon i-wallet-18 icon--18" aria-hidden="true"></span></span><div class="stack gap-1"><span class="t-body-m-medium">' + how[0] + '</span><span class="t-body-s c-muted">' + how[1] + "</span></div></div>" + (acts ? '<div class="row gap-4"' + (REAL ? ' style="flex-wrap:wrap"' : "") + '>' + acts + "</div>" : "");
    }
    function step(title, sub, dot) { return '<div class="timeline__item"><span class="timeline__rail"><span class="timeline__dot' + (dot ? " timeline__dot--" + dot : "") + '"></span><span class="timeline__line"></span></span><div class="stack gap-1"><span class="t-body-m-medium">' + esc(title) + '</span><span class="t-body-s c-muted">' + esc(sub) + "</span></div></div>"; }
    function drawLine() {
      var log = (b.log || []).slice().reverse().map(function (x) { return step(x.t, BK.stamp(x.at), /ancel|no-show/i.test(x.t) ? "" : /paid|Check|ompleted/.test(x.t) ? "green" : "lilac"); }).join("");
      if (drawn) { line.innerHTML = log + lineHTML; return; }
      var seed = byDay(), at = created(), got = paidSoFar(seed);
      line.innerHTML = log + (seed.status === "completed" && !b.created ? step("Visit completed", BK.shortDate(seed.date) + ", " + BK.end(seed), "green") : seed.status === "noshow" ? step("Marked as no-show", BK.shortDate(seed.date) + ", " + BK.end(seed)) : seed.status === "cancelled" ? step("Booking cancelled", BK.shortDate(BK.addDays(seed.date, -2)) + ", 16:20") : "") +
        (got && !b.created ? step((seed.pay === "part" ? "Deposit received · " : "Payment received · ") + BK.money(got), at, "green") : "") + step("Booking created" + (b.created ? " by your team" : " via " + b.via.toLowerCase()), at, "yellow");
    }
    function byDay() { return BK.store().added.filter(function (x) { return x.id === id; })[0] || BK.seedDay(b.date).filter(function (x) { return x.id === id; })[0] || BK.seedById(id) || b; }
    function drawNotes() {
      var old = $("[data-bk-notes]", noteForm); if (old) old.remove();
      if (!b.notes || !b.notes.length) return;
      noteForm.insertBefore(node('<div class="stack gap-2" data-bk-notes>' + b.notes.map(function (n, i) { return '<div class="answer-row" style="align-items:center"><span style="width:auto;flex:1 1 0;min-width:0;color:var(--color-ink);overflow-wrap:anywhere">' + esc(n.t) + '<span class="table__sub">' + BK.stamp(n.at) + '</span></span><button class="icon-btn icon-btn--32 icon-btn--surface" type="button" data-bk-note-del="' + i + '" aria-label="Delete this note"><span class="icon i-trash" aria-hidden="true"></span></button></div>'; }).join("") + "</div>"), $(".field", noteForm));
    }
    /* The two dialogs */
    var cd = $("#cancel-dialog"), rd = $("#reschedule-dialog"), rDate = $("#rs-date"), rStaff = $("#rs-staff"), rTime = $("#rs-time"), rRow = $(".slot-row", rd);
    function fillDialogs() {
      var f = BK.first(b.name), got = paidSoFar(b), dep = drawn && got ? 40 : b.pay === "paid" ? +b.amount : got, late = !(BK.addDays(b.date, -1) > BK.TODAY || BK.addDays(b.date, -1) === BK.TODAY && b.start > BK.NOW), t = $$(".toggle-row", cd);
      $(".dialog__desc", cd).textContent = b.name + " · " + b.service + " · " + BK.dayText(b.date) + ", " + BK.timeText(b);
      $(".inset-box", cd).innerHTML = badge(late ? "warning" : "success", late ? "Late" : "Free window") + '<span class="t-body-s c-body">' + (late ? "Less than 24 h before the start. Your policy allows a fee." : "Cancelled 24 h before the start, so no fee applies.") + "</span>";
      var what = "Refund the " + BK.money(dep) + (drawn || b.pay === "part" ? " deposit" : "");
      t[0].hidden = !dep; $(".toggle-row__title", t[0]).textContent = what; $("input", t[0]).setAttribute("aria-label", what); $(".toggle-row__sub", t[0]).textContent = "Marks the refund as due on this booking";
      $(".toggle-row__title", t[1]).textContent = "Email " + f + " about the cancellation"; $("input", t[1]).setAttribute("aria-label", "Email " + f + " about the cancellation");
      $(".dialog__desc", rd).textContent = b.name + " · " + b.service + " · " + b.mins + " min";
      var box = $(".inset-box", rd), st = BK.STATUS[b.status]; $(".t-body-m-medium", box).textContent = BK.dayText(b.date) + " · " + BK.timeText(b); $(".badge", box).outerHTML = badge(st[1], st[0]);
      var n = $(".toggle-row", rd); $(".toggle-row__title", n).textContent = "Notify " + f + " by email"; $(".toggle-row__sub", n).textContent = "Has the new time and a calendar invite"; $("input", n).setAttribute("aria-label", "Notify " + f + " by email");
      BK.pick(rStaff, b.staff);
      rDate.value = dateOpt(BK.openDays(BK.TODAY).filter(function (d) { return BK.slots({ date: d, mins: b.mins, staff: b.staff, skip: id }).length && d > b.date; })[0] || rIso());
      slots();
    }
    function dateOpt(iso) { if (REAL) return BK.dayText(iso); return BK.dayText(iso) + (iso.slice(0, 4) === "2026" ? " 2026" : ""); }
    if (REAL) { rDate.innerHTML = ""; rStaff.innerHTML = ""; rTime.value = ""; }
    var days = {}; BK.openDays(BK.TODAY).forEach(function (iso) { var t = dateOpt(iso); days[t] = iso; if (!$$("option", rDate).some(function (o) { return o.value === t; })) rDate.add(new Option(t, t)); });
    [].slice.call(rDate.options).sort(function (x, y) { return days[x.value] < days[y.value] ? -1 : 1; }).forEach(function (o) { var on = o.selected; rDate.appendChild(o); if (on) o.selected = true; });
    BK.staff().forEach(function (m) { if (m.status === "active" && !$$("option", rStaff).some(function (o) { return o.value === m.name; })) rStaff.add(new Option(m.name, m.name)); });
    function rIso() { return days[rDate.value]; }
    function slots() { BK.drawSlots(rRow, rTime, { date: rIso(), mins: b.mins, staff: rStaff.value, skip: id }, rTime.value); note(""); }
    var warn = node('<p class="cat-note t-body-s" role="alert"></p>'); rd.insertBefore(warn, $(".dialog__actions", rd));
    function note(t) { warn.textContent = t; }
    rDate.addEventListener("change", slots); rStaff.addEventListener("change", slots);

    function save(patch, log, msg) { var u = BK.change(id, patch, log); if (!u) return; draw(); App.toast(msg, undo(u.data, draw)); }
    document.addEventListener("click", function (e) {
      var x = function (s) { return e.target.closest(s); }, f = BK.first(b.name), k;
      if (x("[data-cancel-confirm]")) {
        var t = $$(".toggle", cd), give = paidSoFar(b) > 0 && t[0].checked;
        App.closeDialog(cd);
        var p = cancelPatch(b, !give); if (give) p.refundDue = drawn ? 40 : b.pay === "part" ? +b.dep : +b.amount;
        p.reason = $("#cancel-reason").value;
        save(p, "Booking cancelled · " + p.reason, "Booking cancelled." + (give ? " The " + BK.money(p.refundDue) + " refund is marked as due." : "") + (t[1].checked ? " " + BK.MAIL.replace("It sends", "The email sends") : ""));
      } else if (x("[data-reschedule-confirm]")) {
        if (!rTime.value) { note("Pick a time first."); return; }
        var o = { date: rIso(), start: rTime.value, mins: b.mins, staff: rStaff.value, skip: id }, no = BK.clash(o);
        if (no) { slots(); note(no + " Pick another time."); return; }
        App.closeDialog(rd);
        save({ date: o.date, start: o.start, staff: o.staff, room: REAL ? b.room : { "Maya Chen": "Studio 2", "Jonas Weber": "Studio 1", "Amira Khan": "Studio 3" }[o.staff] || b.room, status: b.status === "pending" ? "pending" : "confirmed" }, "Moved to " + BK.dayText(o.date) + ", " + o.start,
          "Moved to " + BK.dayText(o.date) + ", " + o.start + "." + ($(".toggle", rd).checked ? " The email sends once email is connected." : ""));
      } else if (x("[data-bk-checkin]")) {
        if (b.status === "checkedin") save({ status: "completed" }, "Visit completed", "Visit marked completed"); else save({ status: "checkedin" }, "Checked in", f + " checked in");
      } else if ((k = x("[data-bk-set]"))) {
        k = k.getAttribute("data-bk-set");
        save(k === "noshow" ? REAL && b.pay === "due" ? { status: "noshow", pay: "free" } : { status: "noshow" } : { status: k }, k === "noshow" ? "Marked as no-show" : "Visit completed", k === "noshow" ? "Marked as no-show. No fee was charged." : "Visit marked completed");
      } else if ((k = x("[data-bk-pay]"))) {
        k = k.getAttribute("data-bk-pay");
        if (k === "part") save({ pay: "part", status: b.status === "pending" ? "confirmed" : b.status, paid: +b.dep, paidAt: BK.now() }, "Deposit paid · " + BK.money(b.dep), "Deposit marked as paid");
        else if (REAL) save(k === "paid" ? { pay: "paid", status: b.status === "pending" ? "confirmed" : b.status, paid: +b.amount, paidAt: BK.now() } : { pay: "refunded", refunded: b.refundDue, refundedAt: BK.now() }, k === "paid" ? "Marked as paid · " + BK.money(b.amount) : "Marked as refunded · " + BK.money(b.refundDue), k === "paid" ? "Marked as paid" : "Marked as refunded");
        else save(k === "paid" ? { pay: "paid", status: b.status === "pending" ? "confirmed" : b.status } : { pay: "refunded", refunded: b.refundDue || b.dep || b.amount }, k === "paid" ? "Marked as paid · " + BK.money(b.amount) : "Marked as refunded", k === "paid" ? "Marked as paid" : "Marked as refunded");
      } else if ((k = x("[data-bk-refund]"))) {
        var max = paidSoFar(b);
        BK.dialog({ title: "Refund " + f, desc: "Records the refund on this booking. The money goes back once payments are connected.", wide: false, submit: "Record refund", body: BK.field("Amount, up to " + BK.money(max), "amount", '<input class="input" inputmode="decimal" value="' + max.toFixed(2) + '">'),
          onSubmit: function (form) { var n = parseFloat(form.amount.value.replace(/[^\d.]/g, "")); if (!(n > 0)) return BK.bad(form.amount, "Enter an amount, like $20.00."); if (n > max) return BK.bad(form.amount, "You can refund up to " + BK.money(max) + "."); save(REAL ? { pay: "refund", refundDue: n, paid: max } : { pay: "refund", refundDue: n }, "Refund recorded · " + BK.money(n), BK.money(n) + " refund marked as due"); } }, k);
      } else if ((k = x("[data-bk-message]"))) {
        BK.dialog({ title: "Message " + f, desc: b.email ? "Goes to " + b.email + " once email is connected. Until then it is kept as a draft." : "Kept as a draft. Add an email address to send it.", submit: "Save message", body: BK.field("Message", "body", '<textarea class="input" rows="4" style="height:120px" placeholder="Hi ' + esc(f) + ', about your visit on ' + BK.dayText(b.date) + '…"></textarea>'),
          onSubmit: function (form) { var v = form.body.value.trim(); if (!v) return BK.bad(form.body, "Write a message first."); if (BK.saveMessage(b.name, v)) { BK.change(id, {}, "Message saved: “" + (v.length > 60 ? v.slice(0, 60) + "…" : v) + "”"); draw(); App.toast("Message saved. " + BK.MAIL); } } }, k);
      } else if (x("[data-bk-receipt]")) {
        var got = paidSoFar(b);
        App.downloadPDF("receipt-" + b.id + ".pdf", { title: "Receipt", subtitle: "Booking " + b.id, from: REAL ? biz() : "Bloom Studio", meta: [["Customer", b.name], ["Email", b.email || "–"], ["Appointment", BK.dayText(b.date, 1) + ", " + BK.timeText(b)], ["Staff", b.staff + " · " + b.room]], columns: ["Item", "Length", "Amount"],
          rows: [[b.pay === "fee" ? "No-show fee · " + b.service : b.service, b.mins + " min", BK.money(b.amount - (b.addonPrice || 0))]].concat(b.addon ? [[b.addon, "", BK.money(b.addonPrice)]] : []), totals: [["Tax", "$0.00"], ["Total", BK.money(b.amount)], ["Paid", BK.money(got)]].concat(got < b.amount ? [["Still due", BK.money(b.amount - got)]] : []), notes: ["Thank you for visiting " + (REAL ? biz() : "Bloom Studio, Austin, TX") + "."] });
        App.toast("Receipt downloaded. It can go out by email once email is connected.");
      } else if (x("[data-bk-ics]")) {
        App.downloadICS(b.id + ".ics", { uid: b.id, title: b.service + " · " + b.name, place: REAL ? biz() + ", " + b.room : "Bloom Studio, " + b.room + ", Austin, TX", notes: "Booking " + b.id + " with " + b.staff, date: b.date, start: b.start, end: BK.end(b) });
        App.toast("Calendar file downloaded");
      } else if (x("[data-bk-delete]")) {
        BK.dialog({ title: "Delete this booking?", desc: b.name + " · " + b.service + " · " + BK.dayText(b.date) + ", " + BK.timeText(b) + ". It leaves your calendar, lists and totals. To keep a record, cancel it instead.", wide: false, cancel: "Keep booking", submit: "Delete booking",
          onSubmit: function () { var u = BK.removeBooking(id); if (u) BK.go("bk-02-bookings.html", "Booking deleted", [u.key, u.data]); } });
      } else if ((k = x("[data-bk-note-del]"))) {
        var notes = b.notes.slice(); notes.splice(+k.getAttribute("data-bk-note-del"), 1); save({ notes: notes }, "", "Note deleted");
      }
    });
    noteForm.addEventListener("app:submit", function (e) {
      e.preventDefault(); var i = $("input", noteForm);
      if (BK.change(id, { notes: (b.notes || []).concat([{ t: i.value.trim(), at: BK.now() }]) })) { noteForm.reset(); noteForm._tried = false; draw(); App.toast("Note saved"); }
    });
    show(); draw();
  })();

  /* ---- BK-04 / BK-18 new booking ---- */
  var form = $("#new-booking");
  if (form) (function () {
    var F = function (k) { return $("#nb-" + k); }, picker = $("[data-customer-picker]"), search = $("[data-customer-search]"), results = $("[data-customer-results]"), cardBox = $("[data-customer-selected]"), hidden = $("[data-customer-value]");
    var row = $(".slot-row", form), outside = BK.label(form, "Allow outside working hours"), email = BK.label(form, "Send confirmation email"), remind = BK.label(form, "Send reminder 24 hours before");
    var sum = $('.card[aria-label="Summary"]'), sumLines = $$(".line", sum), who = REAL ? null : BK.customerByName("Priya Nair"), touched = REAL, svcs = {};
    if (REAL) blank();
    function blank() {
      document.body.removeAttribute("data-state"); $("#created-dialog").removeAttribute("data-state-open"); if ($("#created-dialog").open) $("#created-dialog").close();
      $$("#created-dialog .kv > :last-child").forEach(function (v) { v.textContent = ""; });
      ["service", "staff", "location", "deposit"].forEach(function (k) { F(k).innerHTML = ""; }); F("service").add(new Option("", "")); F("time").value = "";
      if (BK.CREW.length > 1) F("staff").add(new Option("First available", "First available"));
      ["Main location", "Customer’s address", "Online"].forEach(function (t) { F("location").add(new Option(t, t)); });
      F("addons").closest(".field").remove();
      cardBox.hidden = true; hidden.value = ""; search.disabled = false; results.innerHTML = "";
      $$("[data-customer-name]").forEach(function (n) { n.textContent = ""; }); $("[data-customer-name]", sum).textContent = "No customer yet"; $(".t-body-s", $("[data-customer-name]", sum).parentNode).textContent = "Pick or add one";
      $(".toggle-row__sub", email.closest(".toggle-row")).textContent = "Sends the details and a calendar invite";
      var add = $('a[href^="cu-03-add"]', picker), had = BK.customers().length, at = add.getAttribute("href");
      if (!had) { $(".card-head__sub", picker).textContent = "Add the person this booking is for"; search.closest(".row").hidden = true; search.closest(".row").insertAdjacentHTML("afterend", ACC.emptyCard({ title: "No customers yet", text: "Add your first customer, then come back here to finish the booking.", actions: [{ label: "Add a customer", href: at, primary: true, icon: "i-plus" }] })); }
      if (!BK.services().length) {
        var c = $('.card[aria-label="Service and staff"]'); $$(".form-row", c).forEach(function (x) { x.hidden = true; });
        c.insertAdjacentHTML("beforeend", ACC.emptyCard({ title: "No services yet", text: "Add what you offer first: a name, how long it takes and the price.", actions: [{ label: "Add a service", href: "bk-06-service.html?new=1&then=booking" + (BK.param("customer") ? "&customer=" + encodeURIComponent(BK.param("customer")) : ""), primary: true, icon: "i-plus" }] }));
        ["Date and time", "Payment and notifications", "Summary"].forEach(function (l) { $('.card[aria-label="' + l + '"]').hidden = true; }); $('[form="new-booking"]').remove();
      }
      // Leaving to add a customer keeps what is already filled in
      picker.addEventListener("click", function (e) { if (e.target.closest('a[href^="cu-03-add"]') && svc()) keepDraft(); });
    }
    var ADD = { "None": 0, "LED mask · +$25": 25, "Scalp massage · +$20": 20 };
    // More choices than the drawn ones, in the same format
    BK.services().forEach(function (s) {
      var t = s.name + " · " + s.mins + " min · " + (+s.price ? BK.money(s.price) : "Free"), sel = F("service");
      $$("option", sel).forEach(function (o) { if (o.value.split(" · ")[0] === s.name && o.value !== t) { var on = o.selected; o.textContent = t; if (on) o.selected = true; } });
      if (!$$("option", sel).some(function (o) { return o.value === t; })) sel.add(new Option(t, t));
      svcs[t] = s;
    });
    $$("option", F("service")).forEach(function (o) { if (o.value && !svcs[o.value]) o.remove(); });
    BK.staff().forEach(function (m) { if (m.status === "active" && !$$("option", F("staff")).some(function (o) { return o.value === m.name; })) F("staff").insertBefore(new Option(m.name, m.name), REAL && BK.CREW.length < 2 ? null : F("staff").lastElementChild); });
    if (REAL) F("staff").selectedIndex = 0;
    ["30 min", "75 min", "120 min"].forEach(function (d) { F("duration").add(new Option(d, d)); });
    var days = {}, fillDays = function () {
      var keep = F("date").value; F("date").innerHTML = ""; days = {};
      var all = []; for (var i = 0; i <= BK.AHEAD; i++) all.push(BK.addDays(BK.TODAY, i));
      (outside.checked ? all : BK.openDays(BK.TODAY)).forEach(function (d) { var t = BK.dayText(d) + (!REAL && d.slice(0, 4) === "2026" ? " 2026" : ""); days[t] = d; F("date").add(new Option(t, t)); });
      if (!F("date").options.length) { outside.checked = true; return fillDays(); }   // closed every day
      F("date").value = days[keep] ? keep : F("date").options[0].value;
    };
    var pickDay = function (iso) { for (var t in days) if (days[t] === iso) F("date").value = t; };
    fillDays();
    var svc = function () { return svcs[F("service").value] || null; }, mins = function () { return parseInt(F("duration").value, 10) || 60; };
    var price = function () { return (svc() ? +svc().price : 0) + (REAL ? 0 : ADD[F("addons").value]); };
    var staffName = function () { return F("staff").value; };
    function slots() {
      var o = { date: days[F("date").value], mins: mins(), outside: outside.checked }, want = F("time").value, any = staffName() === "First available";
      if (!any) { o.staff = staffName(); BK.drawSlots(row, F("time"), o, want); }
      else {
        var all = {}; BK.CREW.forEach(function (n) { BK.slots(Object.assign({ staff: n }, o)).forEach(function (t) { all[t] = 1; }); });
        var l = Object.keys(all).sort(); F("time").value = all[want] ? want : "";
        row.innerHTML = l.map(function (t) { return '<button class="chip chip--slot" type="button" aria-pressed="' + (t === want) + '">' + t + "</button>"; }).join("") || '<p class="t-body-s c-muted">No free times that day. Try another date.</p>';
      }
      $(".card-head__sub", row.closest(".card")).textContent = any ? "Open slots for anyone on your team" : "Only open slots for " + staffName() + " are shown";
      summary();
    }
    function deposits() {
      var s = svc(), p = s ? +s.price : 0, l = p ? [BK.money(s.dep || p * 0.25) + " · " + Math.round((s.dep || p * 0.25) / p * 100) + "%", BK.money(p / 2) + " · 50%", "No deposit"] : ["No deposit"];
      F("deposit").innerHTML = l.map(function (x) { return "<option>" + x + "</option>"; }).join("");
      if (s && !s.dep) F("deposit").value = "No deposit";
    }
    function payHow() { if (REAL && svc()) F("payment").value = +svc().price && +svc().dep ? "Collect deposit now" : "Pay at the appointment"; }
    function dep() { if (REAL && !svc()) return 0; var v = F("payment").value; return v === "Pay in full now" ? price() : v === "Pay at the appointment" ? 0 : parseFloat(F("deposit").value.replace(/^\$|,/g, "")) || 0; }
    function range() { var t = F("time").value; return t ? t + " – " + BK.clock(BK.mins(t) + mins()) : "Pick a time"; }
    function summary() {
      $("#sum-service").textContent = svc() ? svc().name : REAL ? "Not picked" : "—"; $("#sum-date").textContent = F("date").value.replace(" 2026", ""); $("#sum-time").textContent = range();
      sumLines[3].lastElementChild.innerHTML = '<span id="sum-staff">' + esc(staffName()) + "</span> · " + esc(F("location").value);
      sumLines[4].lastElementChild.textContent = BK.money(price()); $("#sum-deposit").textContent = BK.money(dep()); $(".t-num-l", sum).textContent = BK.money(price());
    }
    function setCustomer(c) {
      who = c; if (!c) return;
      cardBox.hidden = false; hidden.value = c.name; search.value = ""; search.disabled = true; results.hidden = true; App.fieldError(search, "");
      $$("[data-customer-name]").forEach(function (n) { n.textContent = c.name; });
      $(".avatar", cardBox).outerHTML = BK.avatar(c, "avatar--48"); $(".t-body-s", cardBox).textContent = [c.email, c.phone].filter(Boolean).join(" · ");
      var b = $(".badge", cardBox); b.className = "badge badge--" + (c.nb ? "info" : "success"); b.textContent = c.nb ? "Returning · " + BK.plural(c.nb, "visit") : "New customer";
      $(".t-body-s", $("[data-customer-name]", sum).parentNode).textContent = c.nb ? "Returning customer" : "New customer"; $(".avatar", sum).outerHTML = BK.avatar(c);
      $(".toggle-row__sub", email.closest(".toggle-row")).textContent = BK.first(c.name) + " gets the details and a calendar invite";
    }
    var find = function () {
      var q = search.value.trim().toLowerCase(), l = BK.customers().filter(function (c) { return !q || (c.name + " " + c.email + " " + c.phone).toLowerCase().indexOf(q) > -1; }).slice(0, 6);
      results.innerHTML = l.map(function (c) { return '<button class="dropdown__item" type="button" data-nb-customer="' + esc(c.id) + '">' + esc(c.name + " · " + (c.email || c.phone)) + "</button>"; }).join("") || '<p class="t-body-s c-muted" style="padding:10px 12px">No customer found. Use New customer to add one.</p>';
      results.hidden = false;
    };
    search.addEventListener("input", function (e) { e.stopPropagation(); find(); });
    picker.addEventListener("click", function (e) {
      if (e.target.closest("[data-customer-change]")) { who = null; $(".avatar", sum).outerHTML = '<span class="avatar" aria-hidden="true"></span>'; $(".t-body-s", $("[data-customer-name]", sum).parentNode).textContent = "Pick a customer"; setTimeout(find, 0); }
      var o = e.target.closest("[data-nb-customer]"); if (o) setCustomer(BK.customer(o.getAttribute("data-nb-customer")));
    });
    form.addEventListener("change", function (e) {
      var t = e.target; touched = true;
      if (t === F("service") && svc()) { BK.pick(F("duration"), svc().mins + " min"); deposits(); payHow(); }
      if (t === outside) fillDays();
      if ([F("service"), F("staff"), F("date"), F("duration"), outside].indexOf(t) > -1) slots(); else summary();
    });
    document.addEventListener("input", function (e) { if (e.target === F("time")) summary(); });

    /* Draft */
    var KEYS = ["service", "staff", "location", "addons", "date", "duration", "time", "payment", "deposit", "note"].filter(F);
    function restore(d) {
      setCustomer(BK.customer(d.customer)); outside.checked = !!d.outside; fillDays();
      F("service").value = d.service; deposits(); KEYS.forEach(function (k) { if (k === "duration") BK.pick(F(k), d[k]); else if (k !== "time") F(k).value = d[k]; });
      F("time").value = d.time; email.checked = d.email; remind.checked = d.remind; slots();
    }
    function keepDraft() {
      var d = { customer: who ? who.id : "", outside: outside.checked, email: email.checked, remind: remind.checked }; KEYS.forEach(function (k) { d[k] = F(k).value; });
      return BK.write("ax-booking-draft", d);
    }
    $("[data-nb-draft]").addEventListener("click", function () { if (keepDraft()) App.toast("Draft saved. It opens here next time."); });
    var qc = BK.param("customer"), qs = BK.param("service"), qd = BK.param("date"), qt = BK.param("time"), draft = BK.read("ax-booking-draft", null);
    if (REAL && draft && (!svcs[draft.service] && draft.service)) draft = null;   // that service has changed since
    if (REAL && draft && qc && !qs && !qd && !qt) { draft.customer = qc; restore(draft); }   // back from adding a customer
    else if (qc || qs || qd || qt) {
      if (qc && BK.customer(qc)) setCustomer(BK.customer(qc));
      if (qs) for (var t in svcs) if (svcs[t].name === qs || REAL && svcs[t].id === qs) { F("service").value = t; BK.pick(F("duration"), svcs[t].mins + " min"); deposits(); payHow(); }
      if (qd) pickDay(qd);
      if (qt) F("time").value = qt;
      slots();
    } else if (REAL && !draft) { deposits(); slots(); }
    else if (draft && !document.body.getAttribute("data-state")) {
      restore(draft);
      document.addEventListener("DOMContentLoaded", function () { App.toast("Your draft is open", { action: "Start fresh", duration: 6000, onAction: function () { BK.write("ax-booking-draft", null); window.location.reload(); } }); });
    }

    /* Create */
    form.addEventListener("app:submit", function (e) {
      e.preventDefault();
      if (!who) { BK.bad(search, "Pick a customer or add a new one."); return; }
      var s = svc(), o = { date: days[F("date").value], start: F("time").value, mins: mins(), staff: staffName() };
      var said = function (m) { slots(); var h = $("[data-nb-warn]"); if (!h) { h = node('<p class="cat-note t-body-s" role="alert" data-nb-warn></p>'); row.after(h); } h.textContent = m; row.scrollIntoView({ block: "center" }); var c = $("button", row); if (c) c.focus(); };
      var w = $("[data-nb-warn]"); if (w) w.textContent = "";
      if (!o.start) { said("Pick a time slot."); return; }
      if (o.staff === "First available") { o.staff = BK.freeStaff(Object.assign({ outside: outside.checked }, o)); if (!o.staff) { said("Nobody is free then. Pick another time."); return; } }
      var no = BK.clash(o); if (no) { said(no + " Pick another time."); return; }
      if (!outside.checked && touched && BK.slots(o).indexOf(o.start) < 0) { said("That time is outside your opening hours."); return; }
      var d = dep(), a = REAL ? 0 : ADD[F("addons").value];
      var b = BK.addBooking({ name: who.name, cu: who.id, email: who.email, phone: who.phone, service: s.name, mins: o.mins, date: o.date, start: o.start, status: d ? "pending" : "confirmed", pay: price() ? "due" : "free", amount: price(), dep: d, addon: a ? F("addons").value.split(" · ")[0] : "", addonPrice: a, staff: o.staff, room: F("location").value, via: "Added by your team", remind: remind.checked, note: F("note").value.trim() });
      if (!b) return;
      BK.write("ax-booking-draft", null);
      var dlg = $("#created-dialog"), kv = $$(".kv > :last-child", dlg);
      $(".dialog__desc", dlg).textContent = b.name + " is on your calendar." + (email.checked ? " The confirmation email sends once email is connected." : "");
      [b.id, b.service + " · " + b.mins + " min", BK.dayText(b.date) + ", " + BK.timeText(b), b.staff + " · " + b.room, d ? BK.money(d) + " to collect" : "None"].forEach(function (v, i) { kv[i].textContent = v; });
      $(".btn--primary", dlg).href = "bk-03-booking.html?id=" + b.id;
      App.openDialog("created-dialog");
      dlg.addEventListener("close", function () { window.location.href = "bk-03-booking.html?id=" + b.id; }, { once: true });
    });

    /* Block time */
    var B = function (k) { return $("#bt-" + k); }, save = $("[data-bt-save]"), bdays = {};
    B("date").innerHTML = ""; BK.openDays(BK.TODAY).forEach(function (d) { var t = BK.dayText(d); bdays[t] = d; B("date").add(new Option(t, t)); });
    B("date").value = qd && bdays[BK.dayText(qd)] ? BK.dayText(qd) : REAL ? (B("date").options[0] || {}).value : BK.dayText("2026-11-26");
    if (REAL) B("staff").innerHTML = "";
    BK.staff().forEach(function (m) { if (m.status === "active" && !$$("option", B("staff")).some(function (o) { return o.value === m.name; })) B("staff").add(new Option(m.name, m.name)); });
    ["from", "to"].forEach(function (k) { var v = B(k).value; B(k).innerHTML = BK.options(k === "from" ? BK.times("08:00", "19:30") : BK.times("08:30", "20:00"), v); });
    save.addEventListener("click", function () {
      var k = { id: "B" + Date.now(), reason: B("reason").value.replace(" break", ""), date: bdays[B("date").value], staff: B("staff").value, start: B("from").value, end: B("to").value, repeat: BK.label($("#block"), "Repeat every weekday").checked };
      if (REAL) { k.sid = (BK.member(k.staff) || {}).id || ""; if (!k.date) return BK.bad(B("date"), "Open a day in Availability first."); }
      if (k.end <= k.start) return BK.bad(B("to"), "Pick an end after " + k.start + ".");
      App.fieldError(B("to"), "");
      var no = BK.clash({ date: k.date, start: k.start, mins: BK.mins(k.end) - BK.mins(k.start), staff: k.staff });
      if (no) return BK.bad(B("from"), no + " Move that first."); App.fieldError(B("from"), "");
      var before = BK.read("ax-bookings", null), s = BK.store(); s.blocks.push(k);
      if (BK.write("ax-bookings", s)) BK.go("bk-01-calendar.html" + (k.date === BK.TODAY ? "" : "?date=" + k.date), BK.first(k.staff) + "’s time is blocked, " + BK.dayText(k.date) + ", " + k.start + " – " + k.end, ["ax-bookings", before]);
    });
  })();
})();
