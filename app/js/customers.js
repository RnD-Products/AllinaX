/* ==========================================================================
   Customers module (loads after app.js and bookings-data.js, which holds the
   214 sample customers and their bookings). Saved as "ax-customers" in this browser.
   - CU-01/03/04: the 8 designed rows stay as drawn, the other 206 are added here.
     Whatever changes the rows (add, edit, import, delete, segment, Undo) is saved.
     cu-03-add.html?state=add&then=booking goes back to New booking with the new customer.
   - CU-02 profile and CU-02b/02c history: ?id=CU-1041 opens that customer.
     Without ?id they show Daniel Okafor, the designed customer.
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
  var App = window.App, BK = window.BK, esc = BK.esc, REAL = BK.REAL, ACC = window.AllinaxAccount;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  if (REAL) (function () {   // nothing can be sent yet, and nothing names a sample customer
    var m = $("#message-dialog"); $(".dialog__desc", m).textContent = "Saved with your messages. " + BK.MAIL; $('[type="submit"]', m).textContent = "Save message"; $('[data-fill="first"]', m).textContent = "customer"; m.removeAttribute("data-default-row");
    var d = $("#customer-dialog"); if (!d) return;
    d.removeAttribute("data-default-row"); $('[data-fill="first"]', d).textContent = "their"; $("[data-customer-photo]", d).removeAttribute("src"); $("[data-customer-photo]", d).hidden = true; $("[data-import-sample]").remove();
    $$("input:not([type=checkbox])", d).forEach(function (i) { i.setAttribute("value", ""); i.value = ""; }); $("textarea", d).defaultValue = $("textarea", d).value = "";
    if (d.open && document.body.getAttribute("data-state") === "edit" && BK.param("state") !== "add") d.close();
  })();

  /* ---- CU-01 rows ---- */
  var list = $("#customer-rows"), FIELDS = ["first", "last", "email", "phone", "birthday", "source", "notes"];
  if (list) {
    var end = $("[data-filter-empty]", list), base = {}, drawn = {};
    var segOf = function (r) { return (r.getAttribute("data-tags") || "").replace(/\bc\b/, "").trim().split(" ")[0] || "new"; };
    var fields = function (r) { var o = {}; FIELDS.forEach(function (k) { o[k] = r.getAttribute("data-" + k) || ""; }); o.subscribed = r.getAttribute("data-subscribed") === "yes"; o.seg = segOf(r); return o; };
    var rowHTML = function (c) {
      var seg = BK.SEG[c.seg] || BK.SEG["new"], n = esc(c.name), url = "cu-02-customer.html?id=" + c.id, sum = c.nb + c.no, days = c.visit ? BK.gap(c.visit, BK.TODAY) : null;
      var kind = c.nb && c.no ? ["Both", "success"] : c.nb ? ["Booked", "info"] : c.no ? ["Purchased", "warning"] : ["None yet", "neutral"];
      var sub = [c.nb ? BK.plural(c.nb, "booking") : "", c.no ? BK.plural(c.no, "order") : ""].filter(Boolean).join(" · ");
      var face = c.photo ? '<img class="avatar" src="' + esc(c.photo) + '" alt="" data-avatar>' : '<span class="avatar avatar--initials avatar--' + esc(c.color || "lilac") + '" data-avatar>' + esc(BK.initials(c.name)) + "</span>";
      var attr = { "data-tags": "c " + (BK.SEG[c.seg] ? c.seg : "new"), "data-range": days === null ? "none" : days <= 7 ? "7d|30d" : days <= 30 ? "30d" : "old", "data-id": c.id, "data-name": c.name, "data-sort-id": c.id, "data-sort-name": c.name, "data-sort-visit": c.visit || "0000", "data-sort-spend": Math.round(c.spend * 100) / 100, "data-subscribed": c.subscribed ? "yes" : "no" };
      FIELDS.forEach(function (k) { attr["data-" + k] = c[k] || ""; });
      return "<tr id=\"row-" + c.id.toLowerCase() + '" data-row' + Object.keys(attr).map(function (k) { return " " + k + '="' + esc(attr[k]) + '"'; }).join("") + ">" +
        '<td><input class="checkbox checkbox--ink" type="checkbox" data-select-row aria-label="Select ' + n + '"></td><td><span class="t-medium">' + c.id + '</span><span class="table__sub">Since ' + BK.monthText(c.since + "-01") + "</span></td>" +
        '<td><a class="cell-customer" href="' + url + '">' + face + '<div><span data-cell="name">' + n + '</span><span class="table__sub" data-cell="email">' + esc(c.email || c.phone || "No email") + "</span></div></a></td>" +
        '<td><span class="t-medium">' + (c.visit ? BK.dayText(c.visit) : "No visits yet") + '</span><span class="table__sub">' + (sub || esc(c.source || "Added manually")) + "</span></td>" +
        '<td><span class="badge badge--' + seg[1] + '" data-status>' + seg[0] + '</span></td><td><span class="badge badge--' + kind[1] + '" data-type>' + kind[0] + '</span></td><td class="t-medium">' + BK.money(c.spend) + "</td>" +
        '<td class="text-right"><div class="dropdown" data-dropdown><button class="icon-btn icon-btn--32 icon-btn--surface" type="button" data-dropdown-trigger aria-label="Actions for ' + n + '"><span class="icon i-more" aria-hidden="true"></span></button><div class="dropdown__menu" role="menu"><a class="dropdown__item" role="menuitem" href="' + url + '">View profile</a><button class="dropdown__item" role="menuitem" type="button" data-row-dialog="customer-dialog">Edit details</button><button class="dropdown__item" role="menuitem" type="button" data-row-dialog="message-dialog">Send message</button><div class="dropdown__divider" role="separator"></div><button class="dropdown__item c-red" role="menuitem" type="button" data-row-delete="{name} deleted">Delete customer</button></div></div></td></tr>';
    };
    var make = function (c) { var t = document.createElement("tbody"); t.innerHTML = rowHTML(c); return t.firstElementChild; };
    $$("[data-row]", list).forEach(function (r) { drawn[r.getAttribute("data-id")] = r; base[r.getAttribute("data-id")] = fields(r); });
    var known = {}, last = 1000, fresh = 0;
    if (REAL) {
      Object.keys(drawn).forEach(function (id) { drawn[id].remove(); }); drawn = {}; base = {};
      (BK.read("ax-customers", {}).added || []).forEach(function (c) { known[c.id] = c; last = Math.max(last, +c.id.slice(3)); }); last = Math.max(last, +BK.read("ax-customers", {}).last || 0);
    }
    var saved = REAL ? null : BK.read("ax-customers", null), first = list.firstElementChild;
    BK.customers().forEach(function (c) {
      var r = drawn[c.id];
      if (r && !c.edited) { list.insertBefore(r, end); return; }
      var n = make(c); n._seg = c.seg; if (r) r.remove(); list.insertBefore(n, end);
      if (!c.own && !c.edited) base[c.id] = fields(n);
    });
    App.init(list);   // menus and checkboxes in the added rows
    if (saved) {
      BK.customers().forEach(function (c) { if (c.edited && !base[c.id]) base[c.id] = null; });          // compared with the sample below
      (saved.removed || []).forEach(function (id) { if (drawn[id]) drawn[id].remove(); });
      // The chips add up changes to the number printed here
      $$("[data-tag-count]").forEach(function (el) { var t = " " + el.getAttribute("data-tag-count") + " "; el.textContent = $$("[data-row]", list).filter(function (r) { return (" " + r.getAttribute("data-tags") + " ").indexOf(t) > -1; }).length; });
      var joined = $(".stat-card__caption"), news = BK.customers().filter(function (c) { return c.since === "2026-11"; }).length; if (joined && /new this month/.test(joined.textContent)) joined.textContent = news + " new this month";
    }
    var seedOf = function (id) { if (!base[id]) { var c = BK.seedCustomer(id), o = {}; FIELDS.forEach(function (k) { o[k] = c[k] || ""; }); o.subscribed = c.subscribed; o.seg = c.seg; base[id] = o; } return base[id]; };
    var ids = BK.seedIds();
    /* A real account: every row is a saved customer, and all figures are worked out from them */
    var figures = function () {
      var all = BK.customers(), n = all.length, rows = $$("[data-row]", list), came = all.filter(function (c) { return c.nb + c.no; }), again = came.filter(function (c) { return c.nb + c.no > 1; }).length, cards = $$(".stat-card"), ym = BK.TODAY.slice(0, 7);
      $$("[data-tag-count]").forEach(function (el) { var t = " " + el.getAttribute("data-tag-count") + " ", k = rows.filter(function (r) { return (" " + r.getAttribute("data-tags") + " ").indexOf(t) > -1; }).length; el.textContent = k; el._base = el._start = k; });
      [null, came.length ? Math.round(again / came.length * 100) + "%" : "0%", null, BK.money(n ? all.reduce(function (t, c) { return t + c.spend; }, 0) / n : 0)].forEach(function (v, i) { if (v) $(".t-num-l", cards[i]).textContent = v; });
      [all.filter(function (c) { return c.since === ym; }).length + " new this month", came.length ? again + " of " + came.length + " came back" : "No visits yet", "No visit in 60+ days", "Per customer"].forEach(function (v, i) { $(".stat-card__caption", cards[i]).textContent = v; });
      BK.whenEmpty(!rows.length, { icon: "i-user-26", size: 26, title: "No customers yet", text: "Add your first customer, or import a list from your old tool.", actions: [{ label: "Add customer", attrs: "data-customer-add", primary: true, icon: "i-plus" }, { label: "Import", attrs: 'data-dialog-open="import-dialog"' }] });
    };
    if (REAL) {
      $$(".stat-graphic").forEach(function (g) { g.remove(); });
      figures(); document.addEventListener("DOMContentLoaded", figures);
      App.addCustomer = function (d) {
        var c = Object.assign({ id: "CU-" + (++last), since: BK.TODAY.slice(0, 7), joined: BK.TODAY, seg: "new", color: "lilac", nb: 0, no: 0, spend: 0, visit: "" }, d); c.name = (c.first + " " + (c.last || "")).trim();
        known[c.id] = { id: c.id, since: c.since, joined: c.joined, color: c.color };
        var r = make(c); r._seg = "new"; list.insertBefore(r, list.firstElementChild); App.init(r);
        if (!fresh) fresh = setTimeout(function () { fresh = 0; App.refreshList(list); App.recount(); }, 0);
        return r;
      };
    }
    var keepReal = function () {
      var old = BK.read("ax-customers", {}), now = {}; (old.added || []).forEach(function (c) { now[c.id] = c; });
      var added = $$("[data-row]", list).map(function (r) {
        var id = r.getAttribute("data-id"), f = fields(r); if (f.seg !== r._seg) { f.segSet = r._seg = f.seg; }
        return (known[id] = Object.assign({}, known[id], now[id], f, { id: id, name: r.getAttribute("data-name") }));
      }).sort(function (a, b) { return +b.id.slice(3) - a.id.slice(3); });
      if (!BK.write("ax-customers", Object.assign({}, old, { added: added, edited: {}, removed: [], last: Math.max(last, +old.last || 0) }))) App.toast("This browser can't save the change. Check its storage settings.", { duration: 6000 });
      figures();
    };
    var keep = REAL ? keepReal : function () {
      var old = BK.read("ax-customers", {}), here = {}, next = { added: [], edited: {}, removed: [] }, mine = {}; (old.added || []).forEach(function (c) { mine[c.id] = c; });
      $$("[data-row]", list).forEach(function (r) {
        var id = r.getAttribute("data-id"), f = fields(r); here[id] = 1;
        if (ids.indexOf(id) < 0) { next.added.push(Object.assign({ id: id, since: "2026-11" }, mine[id] || {}, f, { name: r.getAttribute("data-name") })); return; }
        var b = seedOf(id), d = {}, prev = (old.edited || {})[id] || {}; Object.keys(f).forEach(function (k) { if (f[k] !== b[k]) d[k] = f[k]; });
        if (prev.address) d.address = prev.address;
        if ("first" in d || "last" in d) { d.first = f.first; d.last = f.last; d.name = r.getAttribute("data-name"); }
        if (Object.keys(d).length) next.edited[id] = d;
      });
      next.added.sort(function (a, b) { return +b.id.slice(3) - a.id.slice(3); });
      ids.forEach(function (id) { if (!here[id]) next.removed.push(id); });
      var empty = !next.added.length && !next.removed.length && !Object.keys(next.edited).length;
      BK.write("ax-customers", empty ? null : next);
    };
    var wait = 0;
    new MutationObserver(function (l) {
      if (wait || !l.some(function (m) { return m.type === "childList" ? m.target === list : m.target.parentNode === list || !m.target.parentNode; })) return;
      wait = setTimeout(function () { wait = 0; keep(); }, 0);
    }).observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-tags", "data-first", "data-last", "data-email", "data-phone", "data-birthday", "data-source", "data-notes", "data-subscribed"] });
    window.addEventListener("pagehide", function () { if (wait) { clearTimeout(wait); wait = 0; keep(); } });
    // Sorting starts again at page 1
    document.addEventListener("click", function (e) { if (e.target.closest(".th-sort[data-sort]")) App.repage(list, 1); });
    App.customerAdded = function (row) {
      App.init(row); App.repage(list, 1);
      if (BK.param("then") !== "booking") return false;
      keep(); BK.go("bk-04-new.html?customer=" + row.getAttribute("data-id"), row.getAttribute("data-name") + " added"); return true;
    };
  }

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

  /* ---- Which customer (CU-02, CU-02b, CU-02c) ---- */
  if (list) return;
  var DANIEL = REAL ? "" : "CU-1039", who = BK.customer(BK.param("id") || DANIEL);
  if (REAL && !who) {
    BK.emptyPage({ icon: "i-user-26", size: 26, title: BK.param("id") ? "Customer not found" : "Pick a customer", text: BK.param("id") ? "They are no longer in your list." : "Open someone from your list to see their profile and history.", actions: [{ label: "Open customers", href: "cu-01-customers.html", primary: true }] });
    $(".main .tabs").remove(); return;
  }
  if (!who) { window.location.replace("cu-01-customers.html"); return; }
  var daniel = who.id === DANIEL, q = "?id=" + who.id, root = $("[data-history]"), msg = $("#message-dialog");
  function link(url) { return url + (BK.param("id") ? (url.indexOf("?") > -1 ? "&id=" + who.id : q) : ""); }
  $$('a[href^="cu-02"]').forEach(function (a) { a.setAttribute("href", link(a.getAttribute("href"))); });
  $$('.page-header__actions a[href^="bk-04-new.html"]').forEach(function (a) { a.setAttribute("href", "bk-04-new.html?customer=" + who.id); });
  msg.setAttribute("data-to", who.name);
  if (!daniel || who.edited) {
    $('[data-fill="first"]', msg).textContent = who.first;
    document.title = who.name + " · " + document.title;
    var box = root ? $(".cust-summary__person") : $(".row", $('section[aria-label="Contact"]')), lines = $$("span", $(".stack", box));
    $(".avatar", box).outerHTML = BK.avatar(who, "avatar--44"); lines[0].textContent = who.name; lines[1].textContent = who.email || "No email"; lines[2].textContent = who.phone || "No phone number";
  }
  /* A sample order or invoice has no page of its own yet, so it opens as a summary */
  function summary(it, opener) {
    var l = it.lines || (it.products ? it.products.split(", ").map(function (p) { return [p]; }) : [[it.sub.split(" · ")[0]]]);
    var sum = l.reduce(function (n, p) { return n + (p[1] || 0); }, 0), rest = Math.round((it.amount - sum) * 100) / 100;
    if (sum && rest) l = l.concat([[rest > 0 ? "Other items and delivery" : "Discount", rest]]);
    BK.dialog({ title: it.title, desc: (it.prefix || "") + BK.dayText(it.date, true) + ", " + it.time, cancel: "Close",
      body: '<div class="stack gap-5">' + l.map(function (p) { return '<div class="line"><span>' + esc(p[0]) + '</span><span class="t-medium">' + (p[1] ? (p[1] < 0 ? "–" : "") + BK.money(Math.abs(p[1])) : "") + "</span></div>"; }).join("") + '<div class="line line--total"><span>Total · ' + it.status[0].toLowerCase() + '</span><span class="t-medium">' + BK.money(it.amount) + "</span></div></div>" }, opener);
  }
  var log = daniel ? null : BK.history(who), DONE = { Completed: 1, "No-show": 1 };
  function pick(t) { return log.filter(function (x) { return x.type === t; }); }
  function total(l) { if (REAL) return Math.round(l.reduce(function (n, x) { return n + (x.booking ? BK.received(x.booking) : x.kept || 0); }, 0) * 100) / 100; return l.reduce(function (n, x) { return n + (x.booking && !DONE[x.status[0]] ? 0 : x.amount); }, 0); }

  /* Real accounts: money taken, invoices included */
  function bills() { return log.filter(function (x) { return x.kind === "invoices"; }); }
  function due() { return bills().reduce(function (t, x) { return t + x.left; }, 0); }
  function visits() { return log.filter(function (x) { return x.booking; }); }

  /* ---- CU-02 profile ---- */
  if (!root) {
    var part = function (l) { return $('section[aria-label="' + l + '"]'); };
    var paint = function () {
      var seg = BK.SEG[who.seg] || BK.SEG["new"], b1 = $("[data-profile-segment]"), b2 = $("[data-profile-seg-badge]"), m1 = $("[data-profile-mkt]"), m2 = $("[data-profile-mkt-badge]");
      b1.className = "badge badge--" + seg[1] + " badge--button"; b2.className = "badge badge--" + seg[1]; b1.textContent = b2.textContent = seg[0]; b1.setAttribute("aria-label", "Segment: " + seg[0] + ". Change segment");
      m1.setAttribute("aria-pressed", String(!!who.subscribed)); m1.className = "badge badge--" + (who.subscribed ? "success" : "neutral") + " badge--button"; m2.className = "badge badge--" + (who.subscribed ? "success" : "neutral"); m1.textContent = m2.textContent = who.subscribed ? "Subscribed" : "Unsubscribed";
    };
    App.customerChanged = function (patch, text, redo, plain) {
      var before = BK.read("ax-customers", null); if (!BK.editCustomer(who.id, patch)) return;
      Object.assign(who, patch); var back = BK.putBack("ax-customers", before);
      App.toast(plain || who.first + text, redo ? { action: "Undo", onAction: function () { if (back()) redo(); who = BK.customer(who.id); } } : patch.seg ? { action: "Undo", onAction: function () { back(); who = BK.customer(who.id); paint(); } } : {});
    };
    var del = $("#delete-customer-dialog"); $("a", del).setAttribute("href", "cu-01-customers.html?removed=row-" + who.id.toLowerCase());
    if (!daniel || who.edited) {
      $("#delc-title").textContent = "Delete " + who.name + "?"; $(".dialog__desc", del).textContent = "Their profile and notes are removed. Past bookings, orders and invoices keep their record. You can undo this for a few seconds.";
      paint(); $("#p-note").value = who.notes || "";
      $$(".address span")[0].textContent = who.name;
      var bio = $$(".line .t-medium", part("Billing address")); bio[0].textContent = who.source || "Added manually"; bio[1].textContent = who.birthday || "Not set";
    }
    if (daniel) return;
    var books = pick("bookings"), orders = pick("orders"), next = pick("upcoming").filter(function (x) { return x.booking; })[0], done = books.filter(function (x) { return DONE[x.status[0]]; }), seen = done.concat(orders).sort(function (a, b) { return b.date.localeCompare(a.date); }), life = REAL ? total(log) : total(books) + total(orders);
    var ord = part("Active orders"), box2 = $(".stack", ord), all = $("a.link", ord);
    ord.setAttribute("aria-label", "Orders"); $("h2", ord).textContent = "Orders";
    $(".card-head__sub", ord).textContent = orders.length ? BK.plural(orders.length, "order") + " · last on " + BK.dayText(orders[0].date) : "Nothing bought in the store yet";
    box2.innerHTML = orders.slice(0, 1).map(function (o) { return o.lines.map(function (p, i) { return '<div class="order-item">' + (REAL && !p[2] ? '<span class="history-tile"><span class="icon icon--18 i-shopping-bag-18" aria-hidden="true"></span></span>' : '<img class="thumb thumb--52" src="' + (REAL ? esc(p[2]) : "assets/img/store/" + p[2]) + '" alt="">') + '<div class="order-item__text"><span class="t-body-m-medium">' + esc(p[0]) + '</span><span class="t-body-s c-muted">' + o.title + " · " + BK.dayText(o.date) + '</span></div><span class="order-item__qty">' + (REAL ? "" : "× 1") + '</span><span class="order-item__price">' + BK.money(p[1]) + "</span></div>"; }).join(""); }).join("");
    if (!orders.length) { box2.remove(); all.remove(); } else all.textContent = "View " + (orders.length === 1 ? "the order" : "all " + orders.length + " orders");
    var sums = $$(".line", ord), row = function (i, k, v) { $("span", sums[i]).textContent = k; sums[i].lastElementChild.textContent = BK.money(v); };
    row(0, "Bookings · " + done.length, REAL ? total(visits()) : total(books)); row(1, "Store orders · " + orders.length, total(orders)); row(2, "Invoices paid · " + (REAL ? pick("invoices").length : 0), REAL ? total(bills()) : 0); row(3, "Lifetime value", life);
    var step = function (cls, title, sub, end) { return '<div class="fulfil__step ' + cls + '"><span class="fulfil__dot"><span class="icon i-check" aria-hidden="true"></span></span><div class="fulfil__text"><span class="t-body-m-medium">' + esc(title) + '</span><span class="t-body-s c-muted">' + esc(sub) + "</span></div>" + (end || "") + "</div>"; };
    var act = part("Activity"), joinedBy = { "Booking page": "via booking page", "Online store": "via the online store", "Walk-in": "walked in", Referral: "by referral", Imported: "from an import" }[who.source] || "added by your team", lastOne = seen[0];
    $(".badge", act).textContent = next ? "Next: booking" : "Nothing booked";
    $(".fulfil", act).innerHTML = step("is-done", "Joined as a customer", BK.monthText(who.since + "-01") + " · " + joinedBy) +
      (lastOne ? step("is-done", lastOne.booking ? lastOne.title + (lastOne.status[0] === "No-show" ? ", missed" : "") : lastOne.title + (lastOne.status[0] === "Unpaid" ? " placed" : " paid"), BK.dayText(lastOne.date) + " · " + lastOne.time.split(" ")[0] + " · " + BK.money(lastOne.amount)) : "") +
      (next ? step("is-next", "Next booking", BK.dayText(next.date) + " · " + next.booking.start + " · " + next.title + " · " + next.booking.mins + " min", '<a class="btn btn--dark btn--md" href="' + next.href + '">View booking</a>') : step("is-next", "No upcoming booking", "Book their next visit", '<a class="btn btn--dark btn--md" href="bk-04-new.html?customer=' + who.id + '">Book</a>')) +
      step("is-goal", "High value segment", life >= 2000 ? "Reached after $2,000 lifetime spend" : BK.money(2000 - life) + " more to reach $2,000 lifetime spend");
    var hist = $("a.link", act); hist.textContent = log.length ? "See full history · " + BK.plural(log.length, "item") : "See full history";
    $(".address").innerHTML = "<span>" + esc(who.name) + "</span><span>No billing address saved</span>";
    var sp = $$(".line .t-medium", part("Spending")); sp[0].textContent = orders.length ? BK.money(total(orders) / orders.length) : "$0.00"; sp[1].textContent = lastOne ? BK.dayText(lastOne.date) : "None yet"; sp[2].textContent = "$0.00";
    if (REAL) {
      var days = visits().filter(function (x) { return BK.paidFor(x.booking); }).map(function (x) { return String(x.booking.paidAt || x.booking.created || x.date).slice(0, 10); }).concat(orders.filter(function (x) { return x.status[0] !== "Unpaid"; }).map(function (x) { return x.date; }), pick("invoices").map(function (x) { return x.date; })).sort();
      sp[1].textContent = days.length ? BK.dayText(days.pop()) : "None yet"; sp[2].textContent = BK.money(due());
      ord.setAttribute("aria-label", "Purchases"); if (!log.length) $("a.link", act).remove();
    }
    return;
  }

  /* ---- CU-02b / 02c history ---- */

  var TODAY = REAL ? BK.TODAY : "2026-12-02"; // the sample data is written around this date
  var PAGE = 8;
  var URLS = { all: "cu-02b-history.html", orders: "cu-02c-history-orders.html" };
  var IMG = REAL ? "" : "assets/img/store/";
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
  if (daniel) {   // bookings made or changed since then
    ITEMS.forEach(function (it, i) {
      var id = /^BK-\d+/.exec(it.sub || ""), b = id && BK.store().changed[id[0]] && BK.get(id[0]); if (!b) return;
      BK.history(who).forEach(function (x) { if (x.booking && x.booking.id === b.id) ITEMS[i] = x; });
      if (ITEMS[i] === it) ITEMS[i] = { type: /upcoming/.test(BK.STATUS[b.status][2]) ? "upcoming" : "bookings", kind: "bookings", title: b.service, sub: b.id + " · " + b.mins + " min", date: b.date, time: BK.timeText(b), status: [BK.STATUS[b.status][0], BK.STATUS[b.status][1] || "neutral"], amount: +b.amount };
    });
    ITEMS = BK.history(who).filter(function (x) { return x.booking && x.booking.created; }).concat(ITEMS);
  } else {
    ITEMS = log;
    var done = log.filter(function (x) { return x.type === "bookings"; }), orders2 = pick("orders"), ups = pick("upcoming"), st = $$(".cust-stat");
    [[done.length, BK.money(total(done)) + (ups.length ? " · " + ups.length + " up next" : "")], [orders2.length, BK.money(total(orders2))], [0, "$0.00"], ["$0.00", "Nothing due"], [BK.money(total(done) + total(orders2)), "Since " + BK.monthText(who.since + "-01")]].forEach(function (v, i) { var d = $$("dd", st[i]); d[0].textContent = v[0]; d[1].textContent = v[1]; });
    if (REAL) (function () {
      var n = ups.filter(function (x) { return x.booking; }).length, open = ups.length - n, put = function (i, a, b) { var d = $$("dd", st[i]); d[0].textContent = a; d[1].textContent = b; };
      put(0, visits().length, BK.money(total(visits())) + (n ? " · " + n + " up next" : "")); put(2, pick("invoices").length, BK.money(total(bills()))); put(3, BK.money(due()), open ? BK.plural(open, "invoice") + " due" : "Nothing due"); put(4, BK.money(total(log)), "Since " + BK.monthText(who.since + "-01"));
      var years = {}, sel = $("[data-history-period]"); years[BK.TODAY.slice(0, 4)] = 1; log.forEach(function (x) { years[x.date.slice(0, 4)] = 1; });
      $$("option", sel).slice(3).forEach(function (o) { o.remove(); }); Object.keys(years).sort().reverse().forEach(function (y) { sel.add(new Option(y, y)); });
      if (log.length) return;
      $("[data-history-export]").hidden = true; $$(":scope > *", root).forEach(function (x) { x.hidden = true; });
      root.insertAdjacentHTML("beforeend", ACC.emptyCard({ title: "Nothing here yet", text: "Bookings, orders and invoices for " + who.first + " show up here.", actions: [{ label: "New booking", href: "bk-04-new.html?customer=" + who.id, primary: true, icon: "i-plus" }] }));
    })();
  }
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
    return (it.prefix || "") + DAYS[d.getUTCDay()] + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()].slice(0, 3) + (y === (REAL ? +TODAY.slice(0, 4) : 2026) ? "" : " " + y);
  }
  function money(n) { return "$" + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function kindOf(it) { return it.kind || it.type; }
  function subText(it, orders) { return it.products ? (orders ? (REAL ? BK.plural(it.lines.length, "item") : it.photos.length + " items") + " · " : "") + it.products : it.sub; }

  var body = $("[data-history-rows]", root), table = body.closest("table");
  var search = $("[data-history-search]", root), period = $("[data-history-period]", root), sort = $("[data-history-sort]", root);
  var info = $("[data-history-info]", root), pages = $("[data-history-pages]", root);
  var chips = $$("[data-history-type]", root), FILE = BK.slug(who.name) + "-history.csv";
  chips.forEach(function (c) { var t = c.getAttribute("data-history-type"); $(".chip__count", c).textContent = ITEMS.filter(function (it) { return t === "all" || it.type === t; }).length; });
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

  function hasPage(it) { return REAL || kindOf(it) === "bookings" || daniel && (it.title === "Order #1042" || it.title === "Invoice INV-2046"); }
  function hrefOf(it, k) { var id = /^BK-\d+/.exec(it.sub || ""); return !hasPage(it) ? "#" : it.href || k.href + (id ? "?id=" + id[0] : ""); }
  body.addEventListener("click", function (e) { var a = e.target.closest("[data-history-item]"); if (a) { e.preventDefault(); summary(ITEMS[+a.getAttribute("data-history-item")], a); } });
  function rowHTML(it, orders) {
    var k = KIND[kindOf(it)];
    var lead = orders && it.photos && (!REAL || it.photos.length)
      ? '<span class="history-photos">' + it.photos.map(function (p) { return '<img src="' + (REAL ? esc(p) : IMG + p) + '" alt="">'; }).join("") + "</span>"
      : '<span class="history-tile"><span class="icon icon--18 ' + k.icon + '" aria-hidden="true"></span></span>';
    return '<tr><td><div class="history-item">' + lead + '<div class="history-item__text"><a class="history-item__link" href="' + esc(hrefOf(it, k)) + '"' + (hasPage(it) ? "" : ' data-history-item="' + ITEMS.indexOf(it) + '"') + ">" + esc(it.title) + '</a><span class="table__sub">' + esc(subText(it, orders)) + "</span></div></div></td>" +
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
    history.replaceState(null, "", link(type === "all" || type === "orders" ? URLS[type] : URLS.all + "?type=" + type));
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
    App.downloadCSV(FILE, [["Type", "Item", "Details", "Date", "Time", "Status", "Amount"]].concat(list.map(function (it) {
      return [{ bookings: "Booking", orders: "Order", invoices: "Invoice" }[kindOf(it)], it.title, subText(it, false), it.date, it.time, it.status[0], it.amount.toFixed(2)];
    })));
    App.toast(list.length + " item" + (list.length === 1 ? "" : "s") + " exported to " + FILE);
  });
  render();
})();
