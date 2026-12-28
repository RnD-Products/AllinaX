/* ==========================================================================
   Customer portal (CP-01 .. CP-16) · module behaviours
   Loaded after js/shell.js and js/app.js. Renders the portal sidebar
   ("Sidebar / Customer") into <aside data-shell="portal"> using
   body[data-active], draws the CP-02 stat graphics and wires the portal flows.

   Hooks
   - [data-shell="portal"]            portal sidebar (active item = body[data-active])
   - [data-cp-graphic="eq|steps|radial"]  CP-02 stat graphics (SVG generated)
   - localStorage "ax-portal"         saved changes (see "Records and saved changes"); ?id= opens a booking, order or invoice
   - [data-cp-receipt|-invoice-pdf|-ics|-data-file|-book]  receipt / invoice PDF, calendar file, data copy, booking request
   - [data-portal-email]              text = email kept in sessionStorage (never in URL)
   - form[data-cp-find]               CP-01 email-or-phone lookup -> CP-01b
   - [data-cp-cancel-confirm]         CP-04b confirm -> CP-03, where it sits under Cancelled
   - [data-cp-reschedule]             CP-05 day/time chips, live summary, confirm -> CP-05b
   - [data-cp-rescheduled]            CP-05b fills the chosen day/time
   - form[data-cp-refund]             CP-15 refund request (validation + toast)
   - [data-cp-pay]                    CP-09 demo pay: confirm step, then CP-09b (no money moves)
   - form[data-cp-card]               CP-10b demo card form: format checks only, stores
                                      nothing but a masked label ("•••• 4242")
   - [data-cp-cards]                  CP-10 saved cards: make default / remove (+ Undo)
   - [data-cp-messages]               CP-11/12 messages: list, thread, details, new message ([data-cpm-*])
   - [data-cp-photo]                  CP-13 profile photo, kept in this browser
   - form[data-cp-profile]            CP-13 save (validation + toast); [data-cp-pref] toggles
   - [data-cp-delete-input]           CP-14b "Type DELETE" gate for [data-cp-delete-confirm]
   - form[data-cp-review]             CP-16 star rating + text validation
   - [data-cp-signout]                clears the portal session, goes to CP-01
   ========================================================================== */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY_EMAIL = "allinax.portal.email";
  var DEFAULT_EMAIL = "sofia.lindqvist@mail.com";
  function sget(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function sdel(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function toast(msg, opts) { if (window.App && App.toast) return App.toast(msg, opts); }
  function fieldError(ctrl, msg) { if (window.App && App.fieldError) App.fieldError(ctrl, msg); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---- Records and saved changes -------------------------------------------------
     Sample records below are the Figma texts. What the customer changes is kept in this
     browser (localStorage "ax-portal", versioned) and laid over them on every portal page.
     Never stored: card numbers, CVC, passwords. Saved cards keep a masked label only. */
  var KEY_STORE = "ax-portal", STUDIO = "Maya Chen’s Studio";
  var EMPTY = { v: 1, bookings: {}, requests: [], refunds: {}, paid: {}, reviews: {}, profile: {}, prefs: {}, cards: null, messages: null };
  function readStore() {
    var s = null; try { s = JSON.parse(localStorage.getItem(KEY_STORE) || "null"); } catch (e) { s = null; }
    if (!s || s.v !== 1) s = {};
    Object.keys(EMPTY).forEach(function (k) { if (s[k] == null) s[k] = JSON.parse(JSON.stringify(EMPTY[k])); });
    return s;
  }
  var store = readStore();
  function persist() { try { localStorage.setItem(KEY_STORE, JSON.stringify(store)); return true; } catch (e) { toast("This browser is not letting us save. Check private mode or free some space"); return false; } }

  /* Service: minutes, price, who */
  var SERVICES = {
    "Signature facial": [60, 120, "Maya Chen"], "Brow lamination": [45, 70, "Amira Khan"], "Deep tissue massage": [60, 95, "Jonas Weber"],
    "Gel manicure": [45, 45, "Priya Nair"], "Brow shaping": [30, 35, "Maya Chen"], "Hot stone massage": [75, 110, "Jonas Weber"]
  };
  var PLACE = "214 Willow Street, Austin";
  function bk(id, service, date, time, status, more) {
    var s = SERVICES[service], b = { id: id, service: service, date: date, time: time, status: status, min: s[0], price: s[1], who: s[2], paid: 0, place: PLACE };
    Object.keys(more || {}).forEach(function (k) { b[k] = more[k]; });
    return b;
  }
  var BOOKINGS = [
    bk("BK-1088", "Signature facial", "2026-12-02", "10:30", "confirmed", { paid: 30, place: "12 Orchard Lane, Studio 3", answers: [["Skin type", "Combination"], ["Allergies", "None"], ["Notes", "First facial"]] }),
    bk("BK-1090", "Brow shaping", "2026-12-04", "15:00", "confirmed"),
    bk("BK-1092", "Hot stone massage", "2026-12-05", "11:00", "deposit", { paid: 25 }),
    bk("BK-1093", "Gel manicure", "2026-12-05", "14:30", "confirmed"),
    bk("BK-1095", "Deep tissue massage", "2026-12-12", "14:00", "deposit", { paid: 25 }),
    bk("BK-1097", "Deep tissue massage", "2026-12-14", "14:00", "deposit", { paid: 25, place: "Studio 1 · " + PLACE }),
    bk("BK-1061", "Brow lamination", "2026-11-20", "12:00", "completed", { paid: 70 }),
    bk("BK-1048", "Signature facial", "2026-11-06", "10:30", "completed", { paid: 120 }),
    bk("BK-1066", "Gel manicure", "2026-11-28", "14:30", "cancelled")
  ];
  var ORDERS = [
    { id: "1042", status: ["warning", "Shipped"], date: "Wed 25 Nov", total: 86, items: [["Face oil 30 ml", 1, 48, "item-face-oil.jpg"], ["Gift set", 1, 38, "item-gift-set.jpg"]],
      track: [["Order placed", "Wed 25 Nov · 09:12", 1], ["Packed", "Thu 26 Nov · 11:40", 1], ["Shipped", "Fri 27 Nov · 16:05", 1], ["Out for delivery", "Expected Thu 3 Dec"], ["Delivered", "Expected by Thu 3 Dec"]] },
    { id: "1031", status: ["success", "Delivered"], date: "Sat 7 Nov", total: 34, items: [["Cleansing balm", 1, 34]], track: [["Order placed", "Sat 7 Nov", 1], ["Packed", "", 1], ["Shipped", "", 1], ["Out for delivery", "", 1], ["Delivered", "", 1]] },
    { id: "1009", status: ["success", "Delivered"], date: "Tue 13 Oct", total: 22, items: [["Sheet mask set", 1, 22]], track: [["Order placed", "Tue 13 Oct", 1], ["Packed", "", 1], ["Shipped", "", 1], ["Out for delivery", "", 1], ["Delivered", "", 1]] }
  ];
  var INVOICES = [
    { id: "INV-2041", title: "Treatment package", issued: "Mon 30 Nov", due: "Fri 12 Dec", total: 640, lines: [["Signature facial × 3", 360], ["Deep tissue massage × 2", 190], ["Skin care kit", 120], ["Tax", 30]] },
    { id: "INV-2036", title: "Signature facial", paid: "Fri 6 Nov", total: 120, lines: [["Signature facial", 120]] },
    { id: "INV-2029", title: "Brow lamination", paid: "Fri 20 Nov", total: 70, lines: [["Brow lamination", 70]] },
    { id: "INV-2017", title: "Deep tissue massage", paid: "Tue 20 Oct", total: 95, lines: [["Deep tissue massage", 95]] }
  ];
  var B_BADGE = { confirmed: ["success", "Confirmed"], deposit: ["info", "Deposit paid"], completed: ["inset", "Completed"], cancelled: ["danger", "Cancelled"], requested: ["info", "Requested"] };
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function toDate(iso) { var p = iso.split("-"); return new Date(+p[0], p[1] - 1, +p[2]); }
  function toIso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function dayText(iso) { var d = toDate(iso); return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()]; }
  function whenText(b) { return dayText(b.date) + " · " + b.time; }
  function money(n) { return "$" + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function record(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function param(n) { return new URLSearchParams(window.location.search).get(n); }
  function booking(id) {
    var base = record(BOOKINGS, id), c = store.bookings[id], b;
    if (!base) return record(store.requests, id) || null;
    b = Object.assign({}, base, c || {}); b.orig = base; b.changed = !!c;
    return b;
  }
  function allBookings() { return BOOKINGS.map(function (b) { return booking(b.id); }).concat(store.requests); }
  function upcoming() { return allBookings().filter(function (b) { return /confirmed|deposit/.test(b.status); }).sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); }); }
  function invoice(id) { var i = record(INVOICES, id); if (!i) return null; var p = store.paid[id]; return Object.assign({}, i, p ? { paid: p.date, method: p.method, demo: true } : {}); }
  function profile() {
    var p = store.profile, n = p.name || "Sofia Lindqvist";
    return { name: n, first: n.split(/\s+/)[0], email: p.email || DEFAULT_EMAIL, phone: p.phone == null ? "+1 503 555 0142" : p.phone, photo: p.photo || "" };
  }
  function badgeHtml(b) { return '<span class="badge badge--' + b[0] + '">' + esc(b[1]) + "</span>"; }
  function setBadge(el, b) { if (el) { el.className = "badge badge--" + b[0]; el.textContent = b[1]; } }
  function txt(sel, v, root) { $$(sel, root).forEach(function (el) { el.textContent = v; }); }
  /* A detail tile / card found by its own heading, so the pages keep their Figma markup */
  function tile(label, v, root) { $$(".cp-tile", root).forEach(function (t) { if ($(".cp-tile__label", t).textContent === label) $(".cp-tile__value", t).textContent = v; }); }
  function card(title) { return $$(".cp-card").filter(function (c) { var h = $("h2", c); return h && h.textContent === title; })[0]; }
  function onReady(fn) { if (document.readyState === "complete" || (window.App && App.toast && document.readyState !== "loading")) fn(); else document.addEventListener("DOMContentLoaded", fn); }
  function flash(msg) { sset("allinax.portal.flash", msg); }
  var pending = sget("allinax.portal.flash");
  if (pending) { sdel("allinax.portal.flash"); onReady(function () { toast(pending, { duration: 5200 }); }); }
  function depositOf(b) { return b.paid ? money(b.paid) + " deposit" : "Nothing yet"; }

  /* Files */
  function icsFor(b) {
    var s = b.time.split(":"), e = +s[0] * 60 + +s[1] + b.min;
    App.downloadICS(b.id + ".ics", { uid: b.id, title: b.service + " · " + STUDIO, place: b.place, notes: "Booking #" + b.id + " with " + b.who, date: b.date, start: b.time, end: ("0" + Math.floor(e / 60)).slice(-2) + ":" + ("0" + e % 60).slice(-2) });
    toast("Calendar file downloaded (" + b.id + ".ics)");
  }
  function invoicePdf(i, receipt) {
    var p = profile(), meta = [["Billed to", p.name], ["Email", p.email]];
    if (i.issued) meta.push(["Issued", i.issued + " 2026"]);
    if (i.due) meta.push(["Due", i.due + " 2026"]);
    if (i.paid) meta.push(["Paid", i.paid + " 2026"]);
    if (i.method) meta.push(["Method", i.method]);
    App.downloadPDF((receipt ? "Receipt-" : "") + i.id + ".pdf", {
      title: (receipt ? "Receipt " : "Invoice ") + i.id, subtitle: i.title, from: "Maya Chen's Studio", meta: meta,
      columns: ["Description", "Amount"], rows: i.lines.map(function (l) { return [l[0].replace("×", "x"), money(l[1])]; }),
      totals: [[i.paid ? "Total paid" : "Total due", money(i.total)]],
      notes: [i.demo ? "Demo payment. No money moved and no card was charged." : receipt ? "Thank you for your visit." : i.paid ? "Paid in full." : "Pay by " + i.due + " to keep your reserved times."]
    });
    toast((receipt ? "Receipt " : "") + i.id + ".pdf downloaded");
  }
  document.addEventListener("click", function (e) {
    var r = e.target.closest("[data-cp-receipt]"), c = e.target.closest("[data-cp-ics]"), d = e.target.closest("[data-cp-invoice-pdf]"), g = e.target.closest("[data-cp-book]");
    if (r) invoicePdf(invoice(r.getAttribute("data-cp-receipt")), true);
    if (d) invoicePdf(invoice(param("id") || "INV-2041") || invoice("INV-2041"));
    if (c) icsFor(booking(param("id") || "BK-1088") || booking("BK-1088"));
    if (g) { e.preventDefault(); openBook(g.getAttribute("data-cp-book"), g); }
    if (e.target.closest("[data-cp-data-file]")) dataFile();
  });
  function dataFile() {
    var p = profile(), cards = store.cards || CARDS;
    App.downloadFile("my-portal-data.json", JSON.stringify({
      studio: STUDIO, exported: new Date().toISOString(), profile: { name: p.name, email: p.email, phone: p.phone },
      bookings: allBookings().map(function (b) { return { id: b.id, service: b.service, date: b.date, time: b.time, with: b.who, minutes: b.min, price: b.price, status: (B_BADGE[b.status] || ["", b.status])[1], note: b.note }; }),
      orders: ORDERS.map(function (o) { return { id: "#" + o.id, ordered: o.date + " 2026", status: o.status[1], total: o.total, items: o.items.map(function (i) { return { name: i[0], qty: i[1], price: i[2] }; }), refundRequest: store.refunds[o.id] || null }; }),
      invoices: INVOICES.map(function (x) { var i = invoice(x.id); return { id: i.id, title: i.title, total: i.total, status: i.paid ? "Paid" : "Unpaid", paid: i.paid ? i.paid + " 2026" : null, demoPayment: !!i.demo }; }),
      savedCards: cards.map(function (c) { return { label: c.brand + " ending " + c.last4, expires: c.expires }; }),
      reviews: store.reviews, messages: (store.messages || CONVERSATIONS).map(function (c) { return { title: c.title, status: c.state, messages: c.thread.filter(function (m) { return m[0] !== "day"; }).map(function (m) { return { from: m[0] === "you" ? "You" : "Studio", text: m[1] }; }) }; })
    }, null, 2), "application/json");
    toast("my-portal-data.json downloaded");
  }

  /* ---- Book again / Book a service: saves a request ------------------------------- */
  function openBook(service, opener) {
    var dlg = $("#cp-book-dialog"), form;
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.className = "dialog dialog--wide cp-dialog"; dlg.id = "cp-book-dialog"; dlg.setAttribute("aria-labelledby", "cp-book-title");
      dlg.innerHTML = '<form class="stack gap-16" data-validate novalidate data-cp-book-form>' +
        '<div class="cp-dialog__head"><h2 class="t-title-s" id="cp-book-title">Book a service</h2><p class="t-body-s c-muted">With ' + STUDIO + "</p></div>" +
        '<div class="field"><label class="field__label" for="cpb-service">Service</label><select class="input select" id="cpb-service">' + Object.keys(SERVICES).map(function (s) { var x = SERVICES[s]; return '<option value="' + s + '">' + s + " · " + x[0] + " min" + (x[1] ? " · $" + x[1] : "") + "</option>"; }).join("") + "</select></div>" +
        '<div class="cp-two"><div class="field"><label class="field__label" for="cpb-date">Day</label><input class="input" type="date" id="cpb-date" required data-label="Day" data-msg-required="Choose a day."></div>' +
        '<div class="field"><label class="field__label" for="cpb-time">Time</label><select class="input select" id="cpb-time">' + ["09:00", "10:30", "11:00", "13:30", "15:00", "16:30"].map(function (t) { return "<option>" + t + "</option>"; }).join("") + "</select></div></div>" +
        '<div class="field"><label class="field__label" for="cpb-note">Note (optional)</label><textarea class="input" id="cpb-note" rows="2" maxlength="300" placeholder="Anything the studio should know"></textarea></div>' +
        '<p class="cp-note">This is a request. The studio confirms the time before you pay anything.</p>' +
        '<div class="dialog__actions"><button class="btn btn--white" type="button" data-dialog-close>Cancel</button><button class="btn btn--primary" type="submit">Request booking</button></div></form>';
      document.body.appendChild(dlg);
      if (App.init) App.init(dlg);
    }
    form = $("form", dlg); form.reset(); form._tried = false; fieldError($("#cpb-date", dlg), "");
    if (SERVICES[service]) $("#cpb-service", dlg).value = service;
    $("#cpb-date", dlg).min = "2026-12-02"; $("#cpb-date", dlg).max = "2027-06-30";
    App.openDialog("cp-book-dialog", opener);
  }
  document.addEventListener("app:submit", function (e) {
    var f = e.target; if (!(f.matches && f.matches("[data-cp-book-form]"))) return;
    e.preventDefault();
    var d = $("#cpb-date", f), sv = $("#cpb-service", f).value, id = "RQ-" + (101 + store.requests.length), n = 101;
    if (d.value < d.min || d.value > d.max) { fieldError(d, "Choose a day between 2 Dec 2026 and 30 Jun 2027."); d.focus(); return; }
    if (toDate(d.value).getDay() === 0) { fieldError(d, "The studio is closed on Sundays."); d.focus(); return; }
    while (record(store.requests, id)) id = "RQ-" + ++n;
    store.requests.push(bk(id, sv, d.value, $("#cpb-time", f).value, "requested", { note: $("#cpb-note", f).value.trim() }));
    if (!persist()) return;
    App.closeDialog(f.closest("dialog"));
    flash("Request saved for " + whenText(record(store.requests, id)) + ". It reaches the studio once booking is connected.");
    window.location.href = "cp-03-my.html";
  });

  /* ---- Portal shell -------------------------------------------------------- */
  var NAV = [
    { group: "Menu", items: [
      ["home", "Home", "cp-02-portal.html", "i-home"],
      ["bookings", "Bookings", "cp-03-my.html", "i-calendar"],
      ["orders", "Orders", "cp-06-my.html", "i-package icon--flip-y"],
      ["invoices", "Invoices", "cp-08-invoices.html", "i-invoice"],
      ["messages", "Messages", "cp-11-messages.html", "i-message"]
    ] },
    { group: "Account", items: [
      ["profile", "Profile", "cp-13-profile.html", "i-user"],
      ["payments", "Payment methods", "cp-10-saved.html", "i-credit-card"],
      ["privacy", "Privacy and data", "cp-14-privacy.html", "i-lock"],
      ["help", "Help and support", "cp-17-help.html", "i-help-circle"]
    ] }
  ];
  function renderShell(el) {
    var active = document.body.getAttribute("data-active");
    el.classList.add("sidebar", "sidebar--portal");
    el.setAttribute("aria-label", "Customer portal");
    var groups = NAV.map(function (g) {
      return '<div class="nav-group"><p class="nav-group__label t-overline">' + g.group + '</p>' +
        '<span class="nav-group__dots icon icon--18 i-more" aria-hidden="true"></span><div class="nav-group__items">' +
        g.items.map(function (it) {
          var on = it[0] === active;
          var inner = '<span class="icon ' + it[3] + '" aria-hidden="true"></span><span class="nav-item__label">' + it[1] + "</span>";
          return '<a class="nav-item' + (on ? " is-active" : "") + '" href="' + it[2] + '" data-nav="' + it[0] + '"' + (on ? ' aria-current="page"' : "") + ">" + inner + "</a>";
        }).join("") + "</div></div>";
    }).join("");
    el.innerHTML =
      '<div class="sidebar__top">' +
        '<div class="sidebar__header">' +
          '<a class="portal-logo" href="cp-02-portal.html" aria-label="SirioN customer portal"><img src="assets/img/portal/logo-sirion.svg" alt=""><span>SirioN</span></a>' +
          '<button class="sidebar__collapse" type="button" data-sidebar-toggle data-tooltip="Collapse sidebar" aria-label="Collapse sidebar" aria-expanded="true"><span class="icon i-sidebar" aria-hidden="true"></span></button>' +
        "</div>" +
        '<nav class="sidebar__groups" aria-label="Portal">' + groups + "</nav>" +
      "</div>" +
      '<a class="profile-chip" href="cp-13-profile.html" aria-label="Sofia Lindqvist, Customer" data-sidebar-tip="Sofia Lindqvist">' +
        '<span class="avatar--crop profile-chip__avatar"><img src="assets/img/portal/avatar-sofia-portal.png" alt=""></span>' +
        '<span class="profile-chip__name"><span class="t-body-s-medium c-ink">Sofia Lindqvist</span><span class="c-muted">Customer</span></span>' +
      "</a>";
  }
  $$('[data-shell="portal"]').forEach(renderShell);
  if (window.AllinaxSidebar) window.AllinaxSidebar.sync();

  /* ---- Saved changes laid over the pages ---------------------------------------- */
  var me = profile();
  if (store.profile.name) {
    txt(".profile-chip__name .c-ink", me.name); $$(".profile-chip").forEach(function (c) { c.setAttribute("aria-label", me.name + ", Customer"); c.setAttribute("data-sidebar-tip", me.name); });
    $$(".page-title h1").forEach(function (h) { if (/^Hi /.test(h.textContent)) h.textContent = "Hi " + me.first; });
    $$(".cp-done h1").forEach(function (h) { if (/^Thank you/.test(h.textContent)) h.textContent = "Thank you, " + me.first; });
  }
  function showPhoto(url) { $$("[data-cp-avatar], .profile-chip__avatar").forEach(function (a) { a.classList.toggle("is-custom", !!url); $("img", a).src = url || "assets/img/portal/avatar-sofia-portal.png"; }); }
  if (me.photo) showPhoto(me.photo);

  function syncRow(row, b) {
    var sub = $(".cp-item__sub", row), date = $(".cp-date", row);
    if (b.changed && b.date + b.time !== b.orig.date + b.orig.time) {
      sub.textContent = sub.textContent.replace(/^\w{3} \d+ \w{3} · \d\d:\d\d/, whenText(b));
      $(".cp-date__month", date).textContent = MONTHS[toDate(b.date).getMonth()].toUpperCase(); $(".cp-date__day", date).textContent = toDate(b.date).getDate();
    }
    if (b.changed) setBadge($(".badge", row), B_BADGE[b.status]);
  }
  function requestRow(b) { /* a row the page does not list yet: a request, or a visit changed from Home */
    var d = document.createElement("div"); d.className = "cp-item"; d.setAttribute("data-booking", b.id);
    d.innerHTML = '<span class="cp-date cp-date--white"><span class="cp-date__month">' + MONTHS[toDate(b.date).getMonth()].toUpperCase() + '</span><span class="cp-date__day">' + toDate(b.date).getDate() + '</span></span><div class="cp-item__text"><span class="cp-item__title">' + esc(b.service) + '</span><span class="cp-item__sub">' + whenText(b) + " · with " + esc(b.who) + (b.price ? " · $" + b.price : "") + '</span><span class="cp-item__sub">' + esc(b.status === "requested" ? "Waiting for the studio to confirm" : "In person at " + b.place) + "</span></div>" + badgeHtml(B_BADGE[b.status]) + '<a class="btn btn--white btn--md" href="cp-04-booking.html?id=' + b.id + '">View details</a>';
    return d;
  }
  /* CP-03 / CP-16 lists */
  (function () {
    var box = $("#booking-cards"); if (!box) return;
    var lists = $$(".cp-list", box), up = lists[0], gone = lists[2], base = { up: 2, gone: 1 };
    $$("[data-booking]", box).forEach(function (row) {
      var b = booking(row.getAttribute("data-booking")); if (!b) return;
      syncRow(row, b);
      if (b.status === "cancelled" && b.orig.status !== "cancelled") { gone.insertBefore(row, gone.firstChild); base.up--; base.gone++; }
    });
    Object.keys(store.bookings).forEach(function (id) {
      var b = booking(id); if (!b || $('[data-booking="' + id + '"]', box)) return;
      if (b.status === "cancelled") { gone.insertBefore(requestRow(b), gone.firstChild); base.gone++; } else { up.appendChild(requestRow(b)); base.up++; }
    });
    store.requests.forEach(function (r) { up.appendChild(requestRow(r)); base.up++; });
    if (!Object.keys(store.bookings).length && !store.requests.length) return;
    $$(".cp-item", up).sort(function (a, b) { var x = booking(a.getAttribute("data-booking")), y = booking(b.getAttribute("data-booking")); return (x.date + x.time).localeCompare(y.date + y.time); }).forEach(function (r) { up.appendChild(r); });
    if (!base.up) up.innerHTML = '<p class="cp-note">No upcoming visits. <button class="link" type="button" data-cp-book="">Book a service</button></p>';
    var v = function (n) { return n + (n === 1 ? " visit" : " visits"); };
    txt('[data-filter="upcoming"] .chip__count', base.up); txt('[data-filter="cancelled"] .chip__count', base.gone);
    txt(".card-head__sub", v(base.up), up.closest(".cp-card")); txt(".card-head__sub", v(base.gone), gone.closest(".cp-card"));
  })();
  Object.keys(store.reviews).forEach(function (id) { $$('[data-booking="' + id + '"] [data-review-open]').forEach(function (b) { b.outerHTML = '<span class="badge badge--success">Reviewed</span>'; }); });

  /* CP-02 home */
  (function () {
    var stats = $$(".cp-stats .cp-stat"); if (!stats.length) return;
    var list = $(".cp-list[data-cp-home]"), cancelled = 0;
    $$("[data-booking]", list).forEach(function (row) { var b = booking(row.getAttribute("data-booking")); syncRow(row, b); if (b.status === "cancelled") row.remove(); });
    BOOKINGS.forEach(function (b) { if (b.status !== "cancelled" && booking(b.id).status === "cancelled") cancelled++; });
    if (Object.keys(store.bookings).length) {
      $$(".cp-item", list).sort(function (a, b) { var x = booking(a.getAttribute("data-booking")), y = booking(b.getAttribute("data-booking")); return (x.date + x.time).localeCompare(y.date + y.time); }).forEach(function (r) { list.appendChild(r); });
      txt(".t-num-l", 16 - cancelled, stats[0]);
      var next = upcoming()[0];
      txt(".cp-stat__sub", next ? "Next: " + dayText(next.date) + " at " + next.time : "Nothing booked", stats[0]);
    }
    if (store.paid["INV-2041"]) {
      txt(".t-num-l", "$0.00", stats[2]); txt(".cp-stat__sub", "Nothing to pay", stats[2]);
      $("[data-cp-graphic]", stats[2]).setAttribute("data-value", "$0");
      var c = card("Unpaid invoice"), i = invoice("INV-2041");
      $("h2", c).textContent = "Latest invoice"; txt(".card-head__sub", i.id + " · paid " + i.paid, c); setBadge($(".badge", c), ["success", "Paid"]);
      $("a.btn", c).className = "btn btn--white btn--md cp-self-start"; $("a.btn", c).textContent = "View invoice";
    }
  })();

  /* CP-04 booking detail: ?id= opens that record */
  (function () {
    if (!$("[data-booking-status]")) return;
    var id = param("id"), b = booking(id || "BK-1088") || booking("BK-1088"), custom = b.id !== "BK-1088";
    var act = $$("[data-manage-action]"), sub = $("[data-manage-sub]"), bal = card("Balance");
    if (custom) {
      $("h1").textContent = b.service; document.title = b.service + " · Customer portal · AllinaX";
      txt(".card-head__sub", (b.status === "requested" ? "Request #" : "Booking #") + b.id, card("Appointment"));
      tile("Duration", b.min + " min"); tile("With", b.who); tile("Where", b.place); tile("Price", money(b.price));
      var ans = card("Your answers");
      if (b.note) { $("h2", ans).textContent = "Your note"; txt(".card-head__sub", "Shared with the studio before your visit", ans); $(".cp-meta", ans).outerHTML = '<p class="t-body-m c-body">' + esc(b.note) + "</p>"; } else ans.hidden = true;
      txt("#cancel-dialog .cp-dialog__head p", b.service + " · " + dayText(b.date) + ", " + b.time);
      $$("[data-manage-action][href]").forEach(function (a) { a.href = "cp-05-reschedule.html?id=" + b.id; });
    }
    if (custom || b.changed) {
      tile("When", whenText(b)); tile("Paid", b.status === "completed" ? money(b.paid) : depositOf(b));
      setBadge($("[data-booking-status]"), B_BADGE[b.status]);
      txt("#cancel-dialog .cp-dialog__head p", b.service + " · " + dayText(b.date) + ", " + b.time);
      var free = toDate(b.date); free.setDate(free.getDate() - 1);
      sub.textContent = "Free changes until " + dayText(toIso(free)) + ", " + b.time;
      txt(".t-num-l", money(Math.max(0, b.price - b.paid)), bal);
    }
    if (custom) $("#cancel-dialog .cp-dialog__text").textContent = b.status === "requested" ? "The studio has not confirmed this request yet, so nothing was paid." : b.paid ? "You are cancelling more than 24 hours ahead, so your " + money(b.paid) + " deposit is refunded to the card you paid with." : "You are cancelling more than 24 hours ahead, so there is no fee.";
    if (/cancelled|completed/.test(b.status)) {
      act.forEach(function (a) { a.hidden = true; });
      $("[data-cp-ics]").hidden = true;
      sub.textContent = b.status === "cancelled" ? "This booking is cancelled" : "This visit is done";
      var again = document.createElement("button"); again.type = "button"; again.className = "btn btn--primary btn--icon-left"; again.setAttribute("data-cp-book", b.service);
      again.innerHTML = '<span class="icon i-calendar" aria-hidden="true"></span>Book again'; act[0].parentNode.appendChild(again);
      txt(".card-head__sub", b.status === "cancelled" ? "Nothing to pay" : "Paid in full", bal); txt(".t-num-l", "$0.00", bal); $(".cp-note", bal).hidden = true;
    }
    if (b.status === "requested") { act[0].hidden = true; sub.textContent = "Waiting for the studio to confirm"; $("[data-cp-ics]").hidden = true; txt(".card-head__sub", "Due after the studio confirms", bal); }
  })();

  /* CP-07 / CP-15 order detail: ?id= opens that record */
  (function () {
    if (!$(".cp-track")) return;
    var o = record(ORDERS, param("id") || "1042") || ORDERS[0], total = money(o.total);
    if (o.id !== "1042") {
      $("h1").textContent = "Order #" + o.id; document.title = "Order #" + o.id + " · Customer portal · AllinaX"; setBadge($(".cp-heading .badge"), o.status);
      txt(".card-head__sub", "Ordered " + o.date, card("Tracking"));
      $(".cp-track").innerHTML = o.track.map(function (t) { return '<li class="cp-track__step' + (t[2] ? " is-done" : "") + '"><span class="cp-track__dot" aria-hidden="true"></span><div class="cp-item__text"><span class="cp-item__title">' + t[0] + "</span>" + (t[1] ? '<span class="cp-item__sub">' + t[1] + "</span>" : "") + '</div><span class="visually-hidden">' + (t[2] ? "Done" : "Pending") + "</span></li>"; }).join("");
      var it = card("Items"); txt(".card-head__sub", o.items.length + (o.items.length === 1 ? " product" : " products"), it);
      $(".stack", it).innerHTML = o.items.map(function (i) { return '<div class="cp-item cp-item--box"><span class="cp-thumb"><span class="icon i-package-24 icon--24 icon--flip-y" aria-hidden="true"></span></span><div class="cp-item__text"><span class="cp-item__title">' + i[0] + '</span><span class="cp-item__sub">Qty ' + i[1] + '</span></div><span class="t-body-m-medium">' + money(i[2]) + "</span></div>"; }).join("");
      $$(".line", card("Summary")).forEach(function (l, n) { l.lastElementChild.textContent = n === 1 ? "$0.00" : total; });
      txt("#refund-dialog .cp-dialog__head p", "Order #" + o.id + " · " + total);
      $$('.main a[href^="cp-1"]').forEach(function (a) { if (/message/i.test(a.textContent)) a.href = o.id === "1031" ? "cp-12-conversation.html?c=order-1031" : "cp-11-messages.html?new=1"; });
    }
    if (store.refunds[o.id]) $$("[data-refund-open]").forEach(function (b) { b.disabled = true; $("[data-label]", b).textContent = "Refund requested"; });
    document.body.setAttribute("data-order", o.id);
  })();
  $$("#order-list [data-order-row]").forEach(function (r) { if (store.refunds[r.getAttribute("data-order-row")]) { var s = $(".cp-item__sub", r); s.textContent += " · Refund requested"; } });

  /* CP-08 invoices */
  if ($("#invoice-cards") && store.paid["INV-2041"]) (function () {
    var cards = $$("#invoice-cards > .cp-card"), i = invoice("INV-2041"), row = document.createElement("div");
    row.className = "cp-item";
    row.innerHTML = '<div class="cp-item__text"><a class="cp-item__title" href="cp-09-invoice.html?id=INV-2041">INV-2041 · Treatment package</a><span class="cp-item__sub">Paid ' + esc(i.paid) + " · " + money(i.total) + " · demo payment</span></div>" + badgeHtml(["success", "Paid"]) + '<button class="btn btn--white btn--md btn--icon-left" type="button" data-cp-receipt="INV-2041"><span class="icon i-download" aria-hidden="true"></span>Receipt</button>';
    var l = $(".cp-list", cards[1]); l.insertBefore(row, l.firstChild);
    txt(".card-head__sub", "Nothing to pay", cards[0]); $(".card-head .badge", cards[0]).remove();
    $(".cp-item", cards[0]).outerHTML = '<p class="cp-note">You have no unpaid invoices.</p>';
    txt('[data-filter="unpaid"] .chip__count', 0); txt('[data-filter="paid"] .chip__count', 4);
  })();

  /* CP-09 invoice detail: ?id= opens that record; paid ones show the receipt */
  (function () {
    if (!$("[data-cp-pay]")) return;
    var i = invoice(param("id") || "INV-2041") || invoice("INV-2041"), li = card("Line items"), pay = card("Pay invoice");
    if (i.id !== "INV-2041") {
      $("h1").textContent = i.id; document.title = i.id + " · Customer portal · AllinaX";
      txt(".card-head__sub", i.title, li); $$(".line", li).forEach(function (l) { l.remove(); });
      li.insertAdjacentHTML("beforeend", i.lines.map(function (l) { return '<div class="line"><span class="c-body">' + l[0] + "</span><span>" + money(l[1]) + "</span></div>"; }).join("") + '<div class="line line--total"><span>Total paid</span><span class="t-body-m-medium">' + money(i.total) + "</span></div>");
      card("Notes from the studio").hidden = true;
    }
    if (!i.paid) return;
    setBadge($(".cp-heading .badge"), ["success", "Paid"]);
    txt(".line--total > span:first-child", "Total paid", li);
    pay.innerHTML = '<div class="card-head"><div class="card-head__text"><h2 class="t-title-s">Paid</h2><p class="card-head__sub">' + esc(i.paid + (i.method ? " · " + i.method : "")) + '</p></div></div><span class="t-num-l">' + money(i.total) + '</span><button class="btn btn--primary btn--block btn--icon-left" type="button" data-cp-receipt="' + i.id + '"><span class="icon i-download" aria-hidden="true"></span>Download receipt</button>' +
      (i.demo ? '<p class="cp-note">Demo payment. No money moved and no card was charged.</p><button class="btn btn--white btn--block" type="button" data-cp-unpay>Undo demo payment</button>' : "");
  })();
  document.addEventListener("click", function (e) { if (e.target.closest("[data-cp-unpay]")) { delete store.paid["INV-2041"]; persist(); flash("Demo payment undone. INV-2041 is unpaid again."); window.location.href = "cp-09-invoice.html"; } });

  /* CP-17 quick links follow the saved changes */
  $$("[data-cp-next]").forEach(function (a) {
    if (!Object.keys(store.bookings).length) return;
    var n = upcoming()[0]; if (!n) { a.hidden = true; return; }
    a.href = "cp-05-reschedule.html?id=" + n.id; txt(".cp-item__sub", n.service + " · " + dayText(n.date) + ", " + n.time, a);
  });
  if (store.paid["INV-2041"]) $$("[data-cp-quickpay]").forEach(function (a) { txt(".cp-item__title", "See your invoice", a); txt(".cp-item__sub", "INV-2041 · Paid", a); });

  /* ---- CP-02 graphics ------------------------------------------------------ */
  var NS = "http://www.w3.org/2000/svg";
  function svg(w, h, body) { return '<svg xmlns="' + NS + '" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true">' + body + "</svg>"; }
  var GRAPHICS = {
    // Hairline equaliser: 28 bars, 2px wide every 5px; 11 ink (next visits) + 17 inset.
    eq: function (el) {
      var ink = [[36, 10], [10, 23], [36, 10], [54, 0], [30, 13], [24, 16], [20, 18], [16, 20], [10, 23], [10, 23], [36, 10]];
      var b = "";
      for (var i = 0; i < 28; i++) {
        var hv = ink[i] || [10, 23];
        b += '<rect x="' + i * 5 + '" y="' + hv[1] + '" width="2" height="' + hv[0] + '" rx="1" fill="var(--color-' + (ink[i] ? "ink" : "inset") + ')"/>';
      }
      el.innerHTML = svg(137, 54, b) + '<span class="cp-graphic__label" style="left:0;top:62px">2 Dec</span><span class="cp-graphic__label" style="right:0;top:62px">29 Dec</span>';
    },
    // Stepped tracker: Ordered -> Delivered, 4 steps (2 done, current, upcoming)
    steps: function (el) {
      var lefts = [0, 35.67, 71.34, 107.01], hs = [14, 26, 38, 50], caps = ["ink", "ink", "yellow", "inset"], b = "";
      for (var i = 0; i < 4; i++) {
        var top = 48 - hs[i];
        b += '<g' + (i === 3 ? ' opacity="0.55"' : "") + '><rect x="' + lefts[i] + '" y="' + top + '" width="29" height="' + hs[i] + '" rx="2" fill="var(--color-inset)"/>' +
          '<rect x="' + lefts[i] + '" y="' + top + '" width="29" height="3" rx="1.5" fill="var(--color-' + caps[i] + ')"/></g>';
      }
      el.innerHTML = svg(136, 48, b) + '<span class="cp-graphic__label" style="left:0;top:50px">Ordered</span><span class="cp-graphic__label" style="left:84px;top:50px">Delivered</span>';
    },
    // Radial spokes: 72 spokes, inset tracks r19..50, lilac value spokes (spoke 2 ink)
    radial: function (el) {
      var v = [17, 31, 21.552, 25, 27.586, 31.034, 26.724, 25.862, 25.862, 29.31, 31.034, 24.138, 25, 22.414, 26.724, 18.966, 25, 23.276, 15, 14.655, 16.379, 21.552, 11.207, 15.517, 9.483, 12.069, 10.345, 12.931, 8.621, 7.759, 11.207, 11.207, 12.931, 10.345, 8.621, 7.759, 14, 8.621, 10.345, 7.759, 11.207, 8.621, 12.069, 9.483, 7.759, 7.759, 9.483, 11.207, 7.759, 9.483, 8.621, 9.483, 10.345, 11.207, 11, 8.621, 9.483, 8.621, 13.793, 8.621, 8.621, 8.621, 13.793, 11.207, 17.241, 12.069, 15.517, 21.552, 24.138, 21.552, 18.966, 23.276];
      var c = 60, b = "";
      function line(a, r1, r2, color, w) {
        var rad = (a - 90) * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
        return '<line x1="' + (c + r1 * cs).toFixed(2) + '" y1="' + (c + r1 * sn).toFixed(2) + '" x2="' + (c + r2 * cs).toFixed(2) + '" y2="' + (c + r2 * sn).toFixed(2) + '" stroke="var(--color-' + color + ')" stroke-width="' + w + '" stroke-linecap="round"/>';
      }
      for (var i = 0; i < 72; i++) b += line(i * 5, 19, 50, "inset", 0.86);
      for (var j = 0; j < 72; j++) b += line(j * 5, 19, 19 + v[j], j === 1 ? "ink" : "lilac", j % 18 === 0 ? 2 : 1.72);
      el.innerHTML = svg(120, 120, b) + '<span class="cp-radial__value">' + esc(el.getAttribute("data-value") || "") + "</span>";
    }
  };
  $$("[data-cp-graphic]").forEach(function (el) { var f = GRAPHICS[el.getAttribute("data-cp-graphic")]; if (f) f(el); });

  /* ---- Session email ------------------------------------------------------- */
  $$("[data-portal-email]").forEach(function (el) { el.textContent = sget(KEY_EMAIL) || profile().email; });
  /* Reached from the lookup form: nothing was emailed yet, so say what really happens */
  if ($("[data-cp-resend]") && sget(KEY_EMAIL)) {
    $("h1").textContent = "Your link is ready";
    $(".auth__heading p").innerHTML = "Links go to <span data-portal-email>" + esc(sget(KEY_EMAIL)) + "</span> once email is connected. Until then, choose Open my email to go straight to your bookings, orders and invoices.";
  }

  /* ---- CP-01 lookup ---------------------------------------------------------- */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE_RE = /^\+?[\d\s().-]{7,20}$/;
  document.addEventListener("app:submit", function (e) {
    var f = e.target;
    if (f.matches && f.matches("[data-cp-find]")) {
      var inp = $("[data-cp-contact]", f), v = inp.value.trim();
      var digits = v.replace(/\D/g, "");
      var ok = EMAIL_RE.test(v) || (PHONE_RE.test(v) && digits.length >= 7);
      if (!ok) { e.preventDefault(); fieldError(inp, "Enter an email like name@mail.com or a phone number with at least 7 digits."); inp.focus(); return; }
      sset(KEY_EMAIL, v); // kept in sessionStorage only, never in the URL
    }
  });
  $$("[data-cp-resend]").forEach(function (b) {
    b.addEventListener("click", function () { toast("Links are sent once email is connected. For now, choose Open my email", { duration: 5200 }); });
  });

  /* ---- CP-04b cancel booking: kept, then CP-03 shows it under Cancelled ------------ */
  $$("[data-cp-cancel-confirm]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var b = booking(param("id") || "BK-1088") || booking("BK-1088");
      if (b.status === "requested") { store.requests = store.requests.filter(function (r) { return r.id !== b.id; }); flash("Booking request withdrawn."); }
      else {
        store.bookings[b.id] = { date: b.date, time: b.time, status: "cancelled", reason: $("#cancel-reason").value };
        flash("Booking cancelled." + (b.paid ? " Your " + money(b.paid) + " refund starts once payments are connected." : ""));
      }
      if (persist()) window.location.href = "cp-03-my.html";
    });
  });

  /* ---- CP-05 reschedule ---------------------------------------------------- */
  $$("[data-cp-reschedule]").forEach(function (root) {
    var days = $("[data-rs-days]", root), times = $("[data-rs-times]", root);
    var out = $("[data-rs-new]", root), timeSub = $("[data-rs-time-sub]", root), confirm = $("[data-rs-confirm]", root);
    var b = booking(param("id") || "BK-1088") || booking("BK-1088");
    if (!/confirmed|deposit/.test(b.status)) { window.location.replace("cp-04-booking.html?id=" + b.id); return; }
    var current = whenText(b), isos = {};
    /* six working days from the visit's first date (Figma: Wed 2 to Wed 9 Dec) */
    var d0 = toDate(b.orig.date), chips = $$(".chip", days);
    chips.forEach(function (c) {
      while (!d0.getDay() || d0.getDay() === 6) d0.setDate(d0.getDate() + 1);
      var iso = toIso(d0); isos[dayText(iso)] = iso;
      c.setAttribute("data-value", dayText(iso)); c.textContent = DAYS[d0.getDay()] + " " + d0.getDate();
      d0.setDate(d0.getDate() + 1);
    });
    if (b.id !== "BK-1088" || b.changed) {
      txt(".page-title p", "Pick a new time for " + b.service + " with " + b.who + ".");
      tile("Current", current, root);
      var fr = toDate(b.date); fr.setDate(fr.getDate() - 1);
      txt(".card-head__sub", "Free until " + dayText(toIso(fr)) + ", " + b.time, card("Your change"));
      $$('a[href="cp-04-booking.html"]').forEach(function (a) { a.href = "cp-04-booking.html?id=" + b.id; });
    }
    function picked(group) { var c = $('.chip[aria-pressed="true"]', group); return c ? c.getAttribute("data-value") : ""; }
    function update() {
      var d = picked(days), t = picked(times);
      out.textContent = d + " · " + t;
      timeSub.textContent = d + " · times in your local time";
      var same = (d + " · " + t) === current;
      confirm.setAttribute("aria-disabled", same ? "true" : "false");
    }
    root.addEventListener("click", function (e) { if (e.target.closest(".chip")) setTimeout(update, 0); });
    confirm.addEventListener("click", function () {
      if (confirm.getAttribute("aria-disabled") === "true") { toast("Pick a different day or time"); return; }
      var iso = isos[picked(days)], t = picked(times);
      var clash = upcoming().filter(function (x) { return x.id !== b.id && x.date === iso && x.time === t; })[0];
      if (clash) { toast("You already have " + clash.service + " at that time. Pick another"); return; }
      store.bookings[b.id] = { date: iso, time: t, status: b.status };
      if (persist()) window.location.href = "cp-05b-rescheduled.html?id=" + b.id;
    });
    update();
  });
  $$("[data-cp-rescheduled]").forEach(function (root) {
    var b = booking(param("id") || "BK-1088"); if (!b || !b.changed) return;
    txt("[data-rs-day]", dayText(b.date), root); txt("[data-rs-time]", b.time, root);
    $(".cp-done__text", root).textContent = b.service + " with " + b.who + " at " + b.time + ". A confirmation goes to " + profile().email + " once email is connected.";
    $(".cp-tile__value", root).textContent = whenText(b) + " · " + b.min + " min";
  });

  /* ---- CP-15 refund request ------------------------------------------------ */
  document.addEventListener("app:submit", function (e) {
    var f = e.target;
    if (!(f.matches && f.matches("[data-cp-refund]"))) return;
    e.preventDefault();
    var reason = $("[data-refund-reason]", f), details = $("[data-refund-details]", f);
    if (reason.value === "Other" && !details.value.trim()) { fieldError(details, "Tell the studio what happened so they can review it."); details.focus(); return; }
    fieldError(details, "");
    var oid = document.body.getAttribute("data-order") || "1042";
    store.refunds[oid] = { reason: reason.value, details: details.value.trim() };
    if (!persist()) return;
    App.closeDialog(f.closest("dialog"));
    $$("[data-refund-open]").forEach(function (b) { b.disabled = true; var l = $("[data-label]", b); if (l) l.textContent = "Refund requested"; });
    toast("Refund request saved for order #" + oid + ". It reaches the studio once messaging is connected.", { duration: 6000, action: "Undo", onAction: function () {
      delete store.refunds[oid]; persist();
      $$("[data-refund-open]").forEach(function (b) { b.disabled = false; var l = $("[data-label]", b); if (l) l.textContent = "Request a refund"; });
    } });
  });

  /* ---- CP-09 pay (demo): a clear confirm step, then the invoice is marked paid here --- */
  $$("[data-cp-pay]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var sel = $(btn.getAttribute("data-cp-pay")), opt = sel && sel.options[sel.selectedIndex], dlg = $("#cp-pay-dialog");
      if (!opt || !opt.value) { window.location.href = "cp-10b-add.html"; return; }
      if (!dlg) {
        dlg = document.createElement("dialog"); dlg.className = "dialog dialog--wide cp-dialog"; dlg.id = "cp-pay-dialog"; dlg.setAttribute("aria-labelledby", "cp-pay-title");
        dlg.innerHTML = '<div class="cp-dialog__head"><h2 class="t-title-s" id="cp-pay-title">Mark INV-2041 as paid?</h2><p class="t-body-s c-muted" data-pay-line></p></div><p class="cp-dialog__text">Payments are not connected yet. This is a demo: no money moves and your card is not charged. The invoice is only marked as paid in this browser.</p><div class="dialog__actions"><button class="btn btn--white" type="button" data-dialog-close>Cancel</button><button class="btn btn--primary" type="button" data-pay-go>Mark as paid</button></div>';
        document.body.appendChild(dlg); if (App.init) App.init(dlg);
        $("[data-pay-go]", dlg).addEventListener("click", function () {
          var o = sel.options[sel.selectedIndex];
          store.paid["INV-2041"] = { method: o.getAttribute("data-short") || o.value, date: "Mon 7 Dec" };
          if (persist()) window.location.href = "cp-09b-payment.html";
        });
      }
      $("[data-pay-line]", dlg).textContent = "$640.00 · " + opt.textContent;
      App.openDialog("cp-pay-dialog", btn);
    });
  });
  $$("[data-cp-paid-with]").forEach(function (el) {
    var p = store.paid["INV-2041"]; if (!p) return;
    el.textContent = p.method;
    $(".badge").textContent = "Demo payment"; $(".cp-done__text").textContent = "INV-2041 is marked as paid in this browser. No money moved and no card was charged. Receipts are emailed once payments are connected.";
  });

  /* ---- CP-10b add a card (DEMO ONLY) -------------------------------------------
     Format checks run in the browser only. Nothing is sent anywhere and the card
     number / CVC are never stored: only a masked label such as "•••• 4242". */
  function luhn(num) {
    var sum = 0, alt = false;
    for (var i = num.length - 1; i >= 0; i--) { var n = +num.charAt(i); if (alt) { n *= 2; if (n > 9) n -= 9; } sum += n; alt = !alt; }
    return sum % 10 === 0;
  }
  function brand(num) { return /^4/.test(num) ? "Visa" : /^(5[1-5]|2[2-7])/.test(num) ? "Mastercard" : /^3[47]/.test(num) ? "Amex" : "Card"; }
  $$("form[data-cp-card]").forEach(function (f) {
    var num = $("[data-card-number]", f), exp = $("[data-card-expiry]", f), cvc = $("[data-card-cvc]", f);
    num.addEventListener("input", function () { num.value = num.value.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 "); });
    exp.addEventListener("input", function () {
      var d = exp.value.replace(/\D/g, "").slice(0, 4);
      exp.value = d.length > 2 ? d.slice(0, 2) + " / " + d.slice(2) : d;
    });
    cvc.addEventListener("input", function () { cvc.value = cvc.value.replace(/\D/g, "").slice(0, 4); });
    f.closest("dialog").addEventListener("close", function () { f.reset(); f._tried = false; $$(".field--error", f).forEach(function (x) { x.classList.remove("field--error"); }); });
  });
  document.addEventListener("app:submit", function (e) {
    var f = e.target;
    if (!(f.matches && f.matches("[data-cp-card]"))) return;
    e.preventDefault();
    var num = $("[data-card-number]", f), exp = $("[data-card-expiry]", f), cvc = $("[data-card-cvc]", f);
    var digits = num.value.replace(/\D/g, ""), bad = null;
    if (digits.length < 13 || !luhn(digits)) { fieldError(num, "Enter a valid card number."); bad = bad || num; } else fieldError(num, "");
    var m = exp.value.replace(/\s/g, "").match(/^(\d{2})\/(\d{2})$/), expOk = false;
    if (m) { var mm = +m[1], yy = 2000 + +m[2], now = new Date(); expOk = mm >= 1 && mm <= 12 && (yy > now.getFullYear() || (yy === now.getFullYear() && mm >= now.getMonth() + 1)); }
    if (!expOk) { fieldError(exp, "Use MM / YY, not in the past."); bad = bad || exp; } else fieldError(exp, "");
    if (!/^\d{3,4}$/.test(cvc.value)) { fieldError(cvc, "3 or 4 digits."); bad = bad || cvc; } else fieldError(cvc, "");
    if (bad) { bad.focus(); return; }
    var card = { brand: brand(digits), last4: digits.slice(-4), expires: m[1] + "/" + m[2] };
    if ((store.cards || CARDS).some(function (c) { return c.brand === card.brand && c.last4 === card.last4; })) { digits = ""; fieldError(num, "This card is already saved."); num.focus(); return; }
    digits = ""; // drop the number; only the masked label below is kept in page state
    num.value = ""; cvc.value = "";
    App.closeDialog(f.closest("dialog"));
    document.dispatchEvent(new CustomEvent("cp:cardadded", { detail: card }));
    toast(card.brand + " •••• " + card.last4 + " saved. We kept only the last four digits");
  });

  /* ---- CP-10 saved cards / CP-09 pay-with select ------------------------------ */
  var CARDS = [{ brand: "Visa", last4: "4242", expires: "08/28", main: true }, { brand: "Mastercard", last4: "1881", expires: "02/27" }];
  function cardRow(c) {
    var row = document.createElement("div");
    row.className = "cp-item";
    row.setAttribute("data-card", "");
    row.setAttribute("data-name", c.brand + " ending " + c.last4);
    row.innerHTML = '<span class="cp-thumb cp-thumb--inset"><span class="icon icon--24 i-credit-card-24" aria-hidden="true"></span></span>' +
      '<div class="cp-item__text"><span class="cp-item__title">' + esc(c.brand) + " ending " + esc(c.last4) + '</span><span class="cp-item__sub">Expires ' + esc(c.expires) + "</span></div>" +
      '<span class="cp-card-actions"></span>';
    return row;
  }
  function renderCardActions(list) {
    $$("[data-card]", list).forEach(function (row) {
      var isDefault = row.hasAttribute("data-default");
      $(".cp-card-actions", row).outerHTML = '<span class="cp-card-actions row gap-8">' + (isDefault
        ? '<span class="badge badge--info">Default</span><button class="btn btn--md btn--icon-left btn--danger-tint" type="button" data-card-remove><span class="icon i-trash" aria-hidden="true"></span>Remove</button>'
        : '<button class="btn btn--md btn--icon-left btn--white" type="button" data-card-default><span class="icon i-check" aria-hidden="true"></span>Make default</button>') + "</span>";
    });
    var n = $$("[data-card]", list).length;
    $$("[data-card-count]").forEach(function (el) { el.textContent = n + (n === 1 ? " card" : " cards"); });
  }
  function saveCards(list) {
    store.cards = $$("[data-card]", list).map(function (r) { var m = r.getAttribute("data-name").split(" ending "); return { brand: m[0], last4: m[1], expires: $(".cp-item__sub", r).textContent.replace("Expires ", ""), main: r.hasAttribute("data-default") }; });
    persist();
  }
  $$("[data-cp-cards]").forEach(function (list) {
    if (store.cards) { list.innerHTML = ""; store.cards.forEach(function (c) { var r = cardRow(c); if (c.main) r.setAttribute("data-default", ""); list.appendChild(r); }); }
    renderCardActions(list);
    var draw = renderCardActions;
    function renderAndSave(l) { draw(l); saveCards(l); }
    list.addEventListener("click", function (e) {
      var row = e.target.closest("[data-card]");
      if (!row) return;
      if (e.target.closest("[data-card-default]")) {
        var old = $("[data-card][data-default]", list);
        if (old) old.removeAttribute("data-default");
        row.setAttribute("data-default", "");
        list.insertBefore(row, list.firstChild);
        renderAndSave(list);
        toast(row.getAttribute("data-name") + " is now your default card", { action: "Undo", onAction: function () {
          row.removeAttribute("data-default"); if (old) { old.setAttribute("data-default", ""); list.insertBefore(old, list.firstChild); } renderAndSave(list);
        } });
      }
      if (e.target.closest("[data-card-remove]")) {
        var next = row.nextSibling, wasDefault = row.hasAttribute("data-default");
        row.remove();
        var heir = wasDefault ? $("[data-card]", list) : null;
        if (heir) heir.setAttribute("data-default", "");
        renderAndSave(list);
        toast(row.getAttribute("data-name") + " removed", { action: "Undo", onAction: function () {
          if (heir) heir.removeAttribute("data-default");
          list.insertBefore(row, next && next.parentNode === list ? next : null);
          if (wasDefault) list.insertBefore(row, list.firstChild);
          renderAndSave(list);
        } });
      }
    });
    document.addEventListener("cp:cardadded", function (e) { var r = cardRow(e.detail); if (!$("[data-card]", list)) r.setAttribute("data-default", ""); list.appendChild(r); renderAndSave(list); });
  });
  $$("[data-cp-payselect]").forEach(function (sel) {
    if (store.cards) sel.innerHTML = store.cards.map(function (c) { var t = esc(c.brand + " ending " + c.last4); return '<option data-short="' + esc(c.brand + " " + c.last4) + '"' + (c.main ? " selected" : "") + ">" + t + "</option>"; }).join("") || '<option value="">No saved cards. Add one first</option>';
    document.addEventListener("cp:cardadded", function (e) {
      var c = e.detail, o = document.createElement("option");
      o.textContent = c.brand + " ending " + c.last4; o.setAttribute("data-short", c.brand + " " + c.last4);
      sel.appendChild(o); sel.value = o.textContent;
    });
  });

  function hhmm() { var d = new Date(); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  /* ---- CP-11 / CP-12 messages --------------------------------------------------
     One screen, two addresses: cp-11-messages.html (nothing selected) and
     cp-12-conversation.html?c=<id> (default: data-open). Rows, thread and details are
     drawn from CONVERSATIONS. Changes are kept in this browser and
     cleared by delete my data. Nothing is sent anywhere.
     Titles, previews, times and badges are the Figma texts. Only the #1042 thread and
     details are drawn in Figma; the other threads are short sample texts around the preview. */
  var MAX_FILE = 10 * 1024 * 1024;
  var CONVERSATIONS = [
    { id: "booking-1088", type: "booking", title: "Booking #BK-1088", time: "Mon", state: "open", badge: "Replied",
      sub: "Booking #BK-1088 · extra treatment", about: "About booking #BK-1088", aboutSub: "Signature facial · Wed 2 Dec · 10:30", itemBadge: ["success", "Confirmed"],
      thread: [["day", "Mon"], ["you", "Hi! Could I add a scalp massage to my facial?"], ["studio", "Happy to add the scalp massage to your booking."]],
      link: ["cp-04-booking.html", "View booking"],
      props: [["calendar", "Booking", "#BK-1088"], ["check-circle", "Status", "Confirmed", "success"], ["shopping-bag", "Service", "Signature facial"], ["clock", "When", "Wed 2 Dec · 10:30"], ["wallet", "Price", "$120.00"]] },
    { id: "order-1042", type: "order", title: "Order #1042 · delivery", time: "10:06", state: "open", unread: true, badge: "New reply",
      preview: "Studio: Good news, it’s out for delivery and will arrive on Thursday.",
      sub: "Order #1042 · delivery question", about: "About order #1042", aboutSub: "Face oil 30 ml + Gift set · ordered Wed 25 Nov", itemBadge: ["warning", "Shipped"], pinLabel: "Track order",
      thread: [["day", "Tue 1 Dec, 09:20"], ["you", "Hi! Could you tell me when order #1042 will arrive?", "09:20 · Read"], ["studio", "Hi Sofia, it shipped on Friday and should reach you by Thursday 3 Dec.", "10:05"], ["studio", "We’ll message you as soon as it’s out for delivery.", "10:06"]],
      link: ["cp-07-order.html", "View order"], refund: true,
      props: [["package", "Order", "#1042"], ["check-circle", "Status", "Shipped", "warning"], ["shopping-bag", "Items", "Face oil 30 ml + Gift set"], ["calendar", "Ordered", "Wed 25 Nov"], ["wallet", "Total", "$86.00"], ["clock", "Arriving", "by Thu 3 Dec"]] },
    { id: "booking-1074", type: "booking", title: "Booking #BK-1074", time: "Sun", state: "open", badge: "Replied",
      sub: "Booking #BK-1074 · change of time", about: "About booking #BK-1074", aboutSub: "Change of time",
      thread: [["day", "Sun"], ["you", "Could I move my Friday appointment to the afternoon?"]],
      link: ["cp-03-my.html", "View my bookings"], props: [["calendar", "Booking", "#BK-1074"], ["clock", "Topic", "Change of time"]] },
    { id: "booking-1052", type: "booking", title: "Booking #BK-1052", time: "Wed", state: "closed", badge: "Closed",
      sub: "Booking #BK-1052 · confirmation", about: "About booking #BK-1052", aboutSub: "Confirmation",
      thread: [["day", "Wed"], ["studio", "Hi Sofia, your appointment is confirmed for Wednesday."], ["you", "Thanks, see you on Wednesday!"]],
      link: ["cp-03-my.html", "View my bookings"], props: [["calendar", "Booking", "#BK-1052"], ["clock", "Topic", "Confirmation"]] },
    { id: "order-1031", type: "order", title: "Order #1031 · refund", time: "Fri", state: "closed", badge: "Closed",
      sub: "Order #1031 · refund", about: "About order #1031", aboutSub: "Cleansing balm · ordered Sat 7 Nov", itemBadge: ["inset", "Refunded"],
      thread: [["day", "Fri"], ["you", "Hi, could I get a refund for order #1031?"], ["studio", "Your refund has been sent to your original payment method."]],
      link: ["cp-07-order.html?id=1031", "View order"], props: [["package", "Order", "#1031"], ["check-circle", "Status", "Refunded", "inset"], ["shopping-bag", "Items", "Cleansing balm"], ["calendar", "Ordered", "Sat 7 Nov"], ["wallet", "Total", "$34.00"]] },
    { id: "invoice-2041", type: "invoice", title: "Invoice INV-2041", time: "Nov 28", state: "closed", badge: "Closed",
      sub: "Invoice INV-2041 · payment link", about: "About invoice INV-2041", aboutSub: "Treatment package · due Fri 12 Dec", itemBadge: ["warning", "Unpaid"],
      thread: [["day", "Nov 28"], ["you", "Hi, how can I pay invoice INV-2041 online?"], ["studio", "Payment link sent. You’ll find it under Invoices."]],
      link: ["cp-09-invoice.html", "View invoice"], props: [["file-text", "Invoice", "INV-2041"], ["check-circle", "Status", "Unpaid", "warning"], ["shopping-bag", "For", "Treatment package"], ["wallet", "Total", "$640.00"], ["clock", "Due", "Fri 12 Dec"]] },
    { id: "booking-1079", type: "booking", title: "Booking #BK-1079", time: "Nov 29", state: "open", badge: "Replied",
      sub: "Booking #BK-1079 · change of time", about: "About booking #BK-1079", aboutSub: "Change of time",
      thread: [["day", "Nov 29"], ["you", "Could I move my Friday appointment to the afternoon?"]],
      link: ["cp-03-my.html", "View my bookings"], props: [["calendar", "Booking", "#BK-1079"], ["clock", "Topic", "Change of time"]] },
    { id: "order-1056", type: "order", title: "Order #1056 · gift note", time: "Nov 27", state: "open", badge: "Replied",
      sub: "Order #1056 · gift note", about: "About order #1056", aboutSub: "Gift note",
      thread: [["day", "Nov 27"], ["you", "Could you add a handwritten gift note to my order?"]],
      link: ["cp-06-my.html", "View my orders"], props: [["package", "Order", "#1056"], ["shopping-bag", "Topic", "Gift note"]] },
    { id: "invoice-2033", type: "invoice", title: "Invoice INV-2033", time: "Nov 22", state: "closed", badge: "Closed",
      sub: "Invoice INV-2033 · receipt", about: "About invoice INV-2033", aboutSub: "November facial package", itemBadge: ["success", "Paid"],
      thread: [["day", "Nov 22"], ["you", "Hi, could you send me the receipt for my package?"], ["studio", "Here’s your receipt for the November facial package."]],
      link: ["cp-08-invoices.html", "View my invoices"], props: [["file-text", "Invoice", "INV-2033"], ["check-circle", "Status", "Paid", "success"], ["shopping-bag", "For", "November facial package"]] }
  ];
  var CPM_ICON = { booking: "i-calendar-18", order: "i-package-18", invoice: "i-file-text-18", other: "i-message-18" };
  var CPM_BADGE = { "Replied": "success", "New reply": "info", "Closed": "inset", "Saved": "info" };
  var CPM_HELP = {
    order: ["Could you tell me when my order will arrive?", "Could I change the delivery address?", "Something in my order is not right. Could you help?"],
    booking: ["Could I move my appointment to another time?", "Is there anything I should do before my visit?", "Could I add another treatment to my visit?"],
    invoice: ["Could you explain a line on this invoice?", "Could you send me the receipt?", "Could I pay in two parts?"],
    other: ["What are your opening hours?", "Do you have gift cards?", "Could you recommend a treatment for me?"]
  };
  $$("[data-cp-messages]").forEach(function (root) {
    var saved = null;
    saved = store.messages;
    var list = Array.isArray(saved) && saved.length ? saved : JSON.parse(JSON.stringify(CONVERSATIONS));
    /* linked records show their current state, not the state when the message was saved */
    list.forEach(function (c) {
      var base = record(CONVERSATIONS, c.id); if (!base) return;
      ["about", "aboutSub", "itemBadge", "pinLabel", "link", "props", "refund"].forEach(function (k) { c[k] = base[k] && JSON.parse(JSON.stringify(base[k])); });
      function prop(n, v, kind) { (c.props || []).forEach(function (p) { if (p[1] === n) { p[2] = v; if (kind) p[3] = kind; } }); }
      if (c.id === "booking-1088" && store.bookings["BK-1088"]) { var b = booking("BK-1088"), k = B_BADGE[b.status]; c.itemBadge = k.slice(); c.aboutSub = b.service + " · " + whenText(b); prop("Status", k[1], k[0]); prop("When", whenText(b)); }
      if (c.id === "invoice-2041" && store.paid["INV-2041"]) { c.itemBadge = ["success", "Paid"]; prop("Status", "Paid", "success"); }
      if (store.refunds[c.id.replace("order-", "")]) prop("Status", "Refund requested", "info");
    });
    var tab = "all", filter = "", query = "", current = null, attached = [], hits = [], hit = 0;
    var el = function (n) { return $("[data-cpm-" + n + "]", root); };
    var input = el("input"), body = el("body"), composer = el("composer"), newForm = $("[data-cpm-new]");
    function icon(n, cls) { return '<span class="icon ' + n + (cls ? " " + cls : "") + '" aria-hidden="true"></span>'; }
    function save() { store.messages = list; persist(); }
    function byId(id) { return list.filter(function (c) { return c.id === id; })[0]; }
    function urlOf(c) { return "cp-12-conversation.html?c=" + encodeURIComponent(c.id); }
    function msgText(m) { return m[1] || (m[3] || []).map(function (a) { return a.label; }).join(", "); }
    function preview(c) {
      if (c.preview) return c.preview;
      var m = c.thread[c.thread.length - 1];
      return (m[0] === "you" ? "You: " : "Studio: ") + msgText(m);
    }
    function badge(kind, text) { return '<span class="badge badge--' + kind + '">' + esc(text) + "</span>"; }
    function topic(type) { return '<span class="cpm-topic cpm-topic--' + type + '">' + icon(CPM_ICON[type], "icon--18") + "</span>"; }
    function inTab(c) { return tab === "all" || c.type === tab; }
    function inFilter(c, f) { return !f || (f === "unread" ? !!c.unread : c.state === f); }
    function menu(name) { return $('[data-cpm-menu="' + name + '"]', root); }
    function item(label, attr, cls) { return '<button class="dropdown__item ' + (cls || "") + '" type="button" role="menuitem" ' + attr + ">" + esc(label) + "</button>"; }

    /* List */
    function renderList() {
      $$("[data-cpm-tab]", root).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-cpm-tab") === tab)); });
      $$("[data-cpm-filter]", root).forEach(function (b) {
        var f = b.getAttribute("data-cpm-filter");
        b.setAttribute("aria-pressed", String(f === filter));
        $("[data-cpm-count]", b).textContent = list.filter(function (c) { return inTab(c) && inFilter(c, f); }).length;
      });
      var q = query.trim().toLowerCase();
      var shown = list.filter(function (c) {
        /* the open conversation stays listed under Unread after it is read */
        var ok = inTab(c) && (inFilter(c, filter) || (filter === "unread" && c.id === current));
        return ok && (!q || (c.title + " " + preview(c) + " " + c.thread.map(msgText).join(" ")).toLowerCase().indexOf(q) > -1);
      });
      el("rows").innerHTML = shown.map(function (c) {
        return '<a class="cpm-row" href="' + urlOf(c) + '" data-cpm-open="' + esc(c.id) + '"' + (c.id === current ? ' aria-current="true"' : "") + ">" + topic(c.type) +
          '<span class="cpm-row__text"><span class="cpm-row__line"><span class="cpm-row__title">' + esc(c.title) + '</span><span class="cpm-row__time">' + esc(c.time) + "</span></span>" +
          '<span class="cpm-row__line"><span class="cpm-row__preview">' + esc(preview(c)) + "</span>" + badge(CPM_BADGE[c.badge] || "neutral", c.badge) + "</span></span></a>";
      }).join("") || '<p class="cpm-none">' + (q ? "No conversations match your search." : "No conversations here.") + "</p>";
    }

    /* Thread */
    function attachment(a) {
      var inner = topic(a.type) + "<span>" + esc(a.label) + "</span>";
      return a.href ? '<a class="cpm-card" href="' + esc(a.href) + '">' + inner + "</a>" : '<span class="cpm-card">' + inner + "</span>";
    }
    function renderThread(c) {
      var out = "", i = 0, t = c.thread;
      if (c.about) {
        out += '<div class="cpm-pin">' + topic(c.type) + '<div class="cpm-pin__text"><span class="cpm-pin__title">' + esc(c.about) + '</span><span class="t-body-s c-muted">' + esc(c.aboutSub) + "</span></div>" +
          (c.itemBadge ? badge(c.itemBadge[0], c.itemBadge[1]) : "") + '<a class="btn btn--primary btn--md" href="' + c.link[0] + '">' + esc(c.pinLabel || c.link[1]) + "</a></div>";
      }
      while (i < t.length) {
        if (t[i][0] === "day") { out += '<p class="cpm-day">' + esc(t[i][1]) + "</p>"; i++; continue; }
        var who = t[i][0], run = [];
        while (i < t.length && t[i][0] === who) run.push(t[i++]);
        var ava = who === "you"
          ? '<span class="avatar--crop cpm-msg__avatar' + (profile().photo ? " is-custom" : "") + '"><img src="' + esc(profile().photo || "assets/img/portal/avatar-sofia-portal.png") + '" alt=""></span>'
          : '<img class="cpm-msg__avatar" src="assets/img/portal/avatar-maya-studio.jpg" alt="">';
        out += '<div class="cpm-group' + (who === "you" ? " cpm-group--you" : "") + '"><span class="cpm-label">' + (who === "you" ? "You" : "Maya Chen’s Studio") + "</span>" + run.map(function (m, k) {
          var cards = (m[3] || []).map(attachment), parts = (m[1] ? ['<div class="cpm-bubble" data-cpm-text>' + esc(m[1]) + "</div>"] : []).concat(cards);
          return parts.map(function (p, n) {
            var last = k === run.length - 1 && n === parts.length - 1;
            return '<div class="cpm-msg">' + (who === "you" ? p + (last ? ava : "") : (last ? ava : "") + p) + "</div>";
          }).join("") + (m[2] ? '<span class="cpm-meta">' + esc(m[2]) + "</span>" : "");
        }).join("") + "</div>";
      }
      body.innerHTML = out;
    }
    function renderDetails(c) {
      var others = list.filter(function (x) { return x !== c; });
      el("others").textContent = others.length + " other conversation" + (others.length === 1 ? "" : "s");
      menu("others").innerHTML = others.map(function (x) { return item(x.title, 'data-cpm-open="' + esc(x.id) + '"'); }).join("");
      el("linked").innerHTML = c.props ? '<h3 class="t-overline c-muted">Linked ' + c.type + "</h3><dl>" + c.props.map(function (p) {
        return '<div class="cpm-prop">' + icon("i-" + p[0], p[0] === "package" ? "icon--flip-y" : "") + "<dt>" + esc(p[1]) + "</dt><dd>" + (p[3] ? badge(p[3], p[2]) : esc(p[2])) + "</dd></div>";
      }).join("") + '</dl><a class="cpm-linked__link" href="' + c.link[0] + '">' + icon("i-arrow-up-right-16") + esc(c.link[1]) + "</a>" : "";
      var chev = icon("i-chevron-right-16"), rows = "";
      function help(ic, label, href) {
        return href ? '<a class="cpm-help__row" href="' + href + '">' + icon(ic, "icon--18") + "<span>" + label + "</span>" + chev + "</a>"
          : '<button class="cpm-help__row" type="button" data-cpm-focus>' + icon(ic, "icon--18") + "<span>" + label + "</span>" + chev + "</button>";
      }
      if (c.refund) rows += help("i-wallet-18", "Request a refund", "cp-15-request.html");
      if (c.id === "booking-1088" && booking("BK-1088").status !== "cancelled") rows += help("i-calendar-18", "Reschedule this booking", "cp-05-reschedule.html");
      if (c.id === "invoice-2041" && !store.paid["INV-2041"]) rows += help("i-wallet-18", "Pay this invoice", "cp-09-invoice.html");
      el("help").innerHTML = rows + help("i-message-18", "Message the studio");
    }
    function renderHead(c) {
      el("sub").textContent = c.sub;
      var a = el("item-link"), l = c.pinLabel || (c.link && c.link[1]);
      a.hidden = !c.link;
      if (c.link) {
        a.href = c.link[0]; a.setAttribute("aria-label", l); a.setAttribute("data-tooltip", l);
        a.innerHTML = icon({ order: "i-package-20", booking: "i-calendar-20", invoice: "i-file-20" }[c.type], "icon--20" + (c.type === "order" ? " icon--flip-y" : ""));
      }
      var done = c.state === "closed", r = el("resolve"), rl = done ? "Reopen conversation" : "Mark as resolved";
      r.setAttribute("aria-label", rl); r.setAttribute("data-tooltip", rl); r.setAttribute("aria-pressed", String(done));
      menu("thread").innerHTML = item("Conversation details", "data-cpm-details-toggle", "cpm-details-item") +
        (c.link ? '<a class="dropdown__item cpm-phone-item" role="menuitem" href="' + c.link[0] + '">' + esc(l) + "</a>" : "") +
        item("Search in conversation", "data-cpm-find-toggle", "cpm-phone-item") +
        item(c.unread ? "Mark as read" : "Mark as unread", "data-cpm-unread") + item("Copy conversation link", "data-cpm-copy") + item(rl, "data-cpm-resolve");
      menu("profile").innerHTML = item("Start a new message", "data-cpm-new-open") + '<a class="dropdown__item" role="menuitem" href="cp-13-profile.html#notifications">Notification settings</a>' + item("Copy studio email", 'data-copy-email');
      menu("write").innerHTML = CPM_HELP[c.type].map(function (s) { return item(s, "data-cpm-suggest"); }).join("");
    }
    function shareMenu(type) {
      menu("share-" + type).innerHTML = CONVERSATIONS.filter(function (c) { return c.type === type; }).map(function (c) {
        return item(c.title.split(" · ")[0], 'data-cpm-share="' + c.id + '"');
      }).join("");
    }
    shareMenu("order"); shareMenu("booking");
    function renderAttached() {
      var box = el("attach");
      box.hidden = !attached.length;
      box.innerHTML = attached.map(function (a, i) { return '<span class="cpm-attach__chip">' + esc(a.label) + '<button type="button" aria-label="Remove ' + esc(a.label) + '" data-cpm-detach="' + i + '">' + icon("i-x-9") + "</button></span>"; }).join("");
    }
    function grow() { input.style.height = "22px"; input.style.height = Math.min(132, Math.max(22, input.scrollHeight)) + "px"; }
    function clearError() { composer.classList.remove("is-error"); input.removeAttribute("aria-invalid"); input.placeholder = "Write a message…"; }

    /* Search in conversation */
    function find(q, step) {
      var bubbles = $$("[data-cpm-text]", body);
      if (step == null) {
        hits = []; hit = 0;
        bubbles.forEach(function (b) {
          var t = b.textContent, low = t.toLowerCase(), k = q.trim().toLowerCase(), from = 0, at, html = "";
          if (k && low.length === t.length) while ((at = low.indexOf(k, from)) > -1) { html += esc(t.slice(from, at)) + "<mark>" + esc(t.slice(at, at + k.length)) + "</mark>"; from = at + k.length; }
          b.innerHTML = html + esc(t.slice(from));
        });
        hits = $$("mark", body);
      } else if (hits.length) hit = (hit + step + hits.length) % hits.length;
      if (hits[hit]) hits[hit].scrollIntoView({ block: "nearest" });
      el("find-count").textContent = !q.trim() ? "" : hits.length ? (hit + 1) + " of " + hits.length : "No matches";
    }
    function toggleFind(on) {
      el("find").hidden = !on;
      $("button[data-cpm-find-toggle][aria-expanded]", root).setAttribute("aria-expanded", String(on));
      if (on) el("find-input").focus(); else { el("find-input").value = ""; find(""); }
    }

    /* Selecting: opts.push adds a history entry, opts.keep leaves the unread mark */
    function select(id, opts) {
      opts = opts || {};
      var c = id && byId(id);
      if (current !== (c ? c.id : null)) { input.value = ""; attached = []; renderAttached(); grow(); clearError(); toggleFindSilently(); }
      current = c ? c.id : null;
      if (c && c.unread && !opts.keep) { c.unread = false; if (c.badge === "New reply") c.badge = "Replied"; save(); }
      root.classList.toggle("is-open", !!c);
      root.classList.remove("is-details");
      el("empty").hidden = !!c; el("thread").hidden = !c; el("details").hidden = !c;
      renderList();
      if (c) { renderHead(c); renderThread(c); renderDetails(c); body.scrollTop = body.scrollHeight; }
      document.title = (c ? c.title : "Messages") + " · Customer portal · AllinaX";
      if (opts.push) history.pushState({ cpm: current }, "", c ? urlOf(c) : "cp-11-messages.html");
      if (opts.focus) (c ? el("back") : $("[data-cpm-tab]", root)).focus({ preventScroll: true });
    }
    function toggleFindSilently() { el("find").hidden = true; el("find-input").value = ""; $("button[data-cpm-find-toggle][aria-expanded]", root).setAttribute("aria-expanded", "false"); hits = []; el("find-count").textContent = ""; }
    function fromUrl() {
      if (/cp-11-/.test(window.location.pathname)) return null;
      var id = new URLSearchParams(window.location.search).get("c") || "order-1042";
      return byId(id) ? id : null;
    }
    window.addEventListener("popstate", function () { select(fromUrl()); });

    /* Sending */
    function send(c, text, files) {
      var now = hhmm(), last = c.thread[c.thread.length - 1];
      if (!c.sentToday) { c.thread.push(["day", "Today, " + now]); c.sentToday = true; }
      else if (last && last[0] === "day") c.thread.pop();
      c.thread.push(["you", text, now + " · Saved", files || []]);
      c.time = now; c.preview = null; c.unread = false; c.state = "open"; c.badge = c.created ? "Saved" : "Replied";
      list = [c].concat(list.filter(function (x) { return x !== c; }));
      save();
    }
    composer.addEventListener("submit", function (e) {
      e.preventDefault();
      var c = byId(current), text = input.value.trim();
      if (!c) return;
      if (!text && !attached.length) { composer.classList.add("is-error"); input.setAttribute("aria-invalid", "true"); input.placeholder = "Write a message before sending"; input.focus(); return; }
      var wasClosed = c.state === "closed";
      send(c, text, attached);
      attached = []; renderAttached(); input.value = ""; grow(); clearError(); toggleFindSilently();
      renderList(); renderHead(c); renderThread(c); renderDetails(c);
      body.scrollTop = body.scrollHeight;
      input.focus();
      if (wasClosed) toast("Conversation reopened");
      else if (!sget("allinax.portal.told")) { sset("allinax.portal.told", "1"); toast("Message saved. It reaches the studio once messaging is connected.", { duration: 5200 }); }
    });
    input.addEventListener("input", function () { grow(); clearError(); });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); composer.requestSubmit(); } });
    el("file").addEventListener("change", function () {
      var f = this.files && this.files[0]; this.value = "";
      if (!f) return;
      if (f.size > MAX_FILE) { toast("That file is over 10 MB. Choose a smaller one"); return; }
      attached.push({ type: "invoice", label: f.name }); renderAttached(); clearError(); input.focus();
    });

    /* New message */
    var about = $("[data-cpm-about]"), subject = $("[data-cpm-subject]"), subjectField = $("[data-cpm-subject-field]"), newText = $("[data-cpm-newtext]");
    function openNew(btn) {
      newForm.reset(); newForm._tried = false;
      $$(".field--error", newForm).forEach(function (x) { x.classList.remove("field--error"); });
      [about, subject, newText].forEach(function (x) { fieldError(x, ""); });
      about.innerHTML = '<option value="">Choose a topic</option>' + list.filter(function (c) { return !c.created; }).map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.title.split(" · ")[0]) + "</option>"; }).join("") + '<option value="other">Something else</option>';
      subjectField.hidden = true;
      App.openDialog("new-message-dialog", btn);
    }
    about.addEventListener("change", function () { subjectField.hidden = about.value !== "other"; });
    document.addEventListener("app:submit", function (e) {
      if (e.target !== newForm) return;
      e.preventDefault();
      if (!newText.value.trim()) { fieldError(newText, "Write a message before sending."); newText.focus(); return; }
      var c = byId(about.value);
      if (!c) {
        var s = subject.value.trim();
        if (!s) { fieldError(subject, "Add a short subject."); subject.focus(); return; }
        c = { id: "new-" + Date.now(), type: "other", title: s, sub: s, created: true, thread: [] };
      }
      send(c, newText.value.trim(), []);
      App.closeDialog(newForm.closest("dialog"));
      tab = "all"; filter = ""; query = ""; el("search-input").value = "";
      select(c.id, { push: true });
      toast("Message saved. It reaches the studio once messaging is connected.", { duration: 5200 });
    });

    /* Clicks */
    root.addEventListener("click", function (e) {
      var t = e.target.closest("button, a"); if (!t || !root.contains(t)) return;
      var has = function (n) { return t.hasAttribute("data-cpm-" + n); }, get = function (n) { return t.getAttribute("data-cpm-" + n); };
      var c = byId(current);
      if (has("open") || has("back")) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        if (has("open") && get("open") === current) return;
        select(has("open") ? get("open") : null, { push: true, focus: true });
      }
      else if (has("tab")) { tab = get("tab"); renderList(); }
      else if (has("filter")) { filter = filter === get("filter") ? "" : get("filter"); renderList(); }
      else if (has("search-toggle")) {
        var s = el("search"), on = s.hidden;
        s.hidden = !on; t.setAttribute("aria-expanded", String(on));
        if (on) el("search-input").focus(); else { query = ""; el("search-input").value = ""; renderList(); }
      }
      else if (has("new-open")) openNew(t);
      else if (has("find-toggle")) toggleFind(el("find").hidden);
      else if (has("find-close")) { toggleFind(false); }
      else if (has("details-toggle")) root.classList.toggle("is-details");
      else if (has("focus")) { root.classList.remove("is-details"); input.focus(); }
      else if (has("file-pick")) el("file").click();
      else if (has("detach")) { attached.splice(+get("detach"), 1); renderAttached(); input.focus(); }
      else if (has("suggest")) { input.value = (input.value.trim() ? input.value.trim() + " " : "") + t.textContent; grow(); clearError(); setTimeout(function () { input.focus(); }, 0); }
      else if (has("share")) {
        var x = CONVERSATIONS.filter(function (y) { return y.id === get("share"); })[0], label = x.title.split(" · ")[0];
        if (!attached.some(function (a) { return a.label === label; })) attached.push({ type: x.type, label: label, href: x.link[0] });
        renderAttached(); clearError(); setTimeout(function () { input.focus(); }, 0);
      }
      else if (has("resolve") && c) {
        var before = { state: c.state, badge: c.badge, unread: c.unread }, closing = c.state !== "closed";
        var refresh = function () { save(); renderList(); if (byId(current)) renderHead(byId(current)); };
        c.state = closing ? "closed" : "open"; c.badge = closing ? "Closed" : "Replied"; c.unread = false; refresh();
        toast(closing ? "Conversation marked as resolved" : "Conversation reopened", { action: "Undo", onAction: function () { c.state = before.state; c.badge = before.badge; c.unread = before.unread; refresh(); } });
      }
      else if (has("unread") && c) { c.unread = !c.unread; if (c.state !== "closed") c.badge = c.unread ? "New reply" : "Replied"; save(); renderList(); renderHead(c); }
      else if (has("copy") || t.hasAttribute("data-copy-email")) {
        var mail = t.hasAttribute("data-copy-email"), text = mail ? "maya@allinax.studio" : new URL(urlOf(c), window.location.href).href;
        var ok = function () { toast(mail ? "Studio email copied" : "Conversation link copied"); }, no = function () { toast("Couldn’t copy. Copy it by hand: " + text); };
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, no); else no();
      }
    });
    el("search-input").addEventListener("input", function () { query = this.value; renderList(); });
    el("find-input").addEventListener("input", function () { find(this.value); });
    el("find-input").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); find(this.value, e.shiftKey ? -1 : 1); } });
    root.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || $(".dropdown.is-open", root)) return;
      if (e.target === el("find-input")) { toggleFind(false); $("button[data-cpm-find-toggle][aria-expanded]", root).focus(); }
      else if (e.target === el("search-input")) { var b = el("search-toggle"); b.click(); b.focus(); }
      else if (root.classList.contains("is-details")) root.classList.remove("is-details");
    });
    /* A plain cp-12 address shows the Figma frame (the new reply still marked); a link to one conversation reads it */
    select(fromUrl(), { keep: !/[?&]c=/.test(window.location.search) });
    /* ?new=1 (from CP-17 Help and support) opens the New message dialog once */
    if (/[?&]new=1/.test(window.location.search)) {
      history.replaceState(history.state, "", window.location.pathname);
      var openFromHelp = function () { openNew($("[data-cpm-new-open]", root)); };
      if (window.App && App.openDialog) openFromHelp(); else document.addEventListener("DOMContentLoaded", openFromHelp);
    }
    /* web fonts change the line breaks: keep the newest message in view */
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { body.scrollTop = body.scrollHeight; });
  });

  /* ---- CP-13 profile photo: scaled down and kept in this browser, not uploaded ---- */
  $$("[data-cp-photo]").forEach(function (inp) {
    $("[data-cp-photo-pick]").addEventListener("click", function () { inp.click(); });
    inp.addEventListener("change", function () {
      var f = inp.files && inp.files[0]; inp.value = "";
      if (!f) return;
      if (!/^image\/(png|jpeg)$/.test(f.type)) { toast("Choose a JPG or PNG photo"); return; }
      var url = URL.createObjectURL(f), img = new Image();
      img.onerror = function () { URL.revokeObjectURL(url); toast("That photo can’t be opened. Choose another one"); };
      img.onload = function () {
        if (img.naturalWidth < 400 || img.naturalHeight < 400) { URL.revokeObjectURL(url); toast("That photo is too small. Use at least 400 × 400 px"); return; }
        var side = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement("canvas"), before = store.profile.photo || "";
        cv.width = cv.height = 256;
        cv.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
        URL.revokeObjectURL(url);
        store.profile.photo = cv.toDataURL("image/jpeg", 0.85);
        if (!persist()) { store.profile.photo = before; return; }
        showPhoto(store.profile.photo);
        toast("Photo saved in this browser", { action: "Undo", onAction: function () { store.profile.photo = before; persist(); showPhoto(before); } });
      };
      img.src = url;
    });
  });

  /* ---- CP-13 profile ---------------------------------------------------------- */
  document.addEventListener("app:submit", function (e) {
    var f = e.target;
    if (!(f.matches && f.matches("[data-cp-profile]"))) return;
    e.preventDefault();
    var phone = $("[data-cp-phone]", f);
    var d = phone.value.replace(/\D/g, "");
    if (phone.value.trim() && (!PHONE_RE.test(phone.value.trim()) || d.length < 7)) { fieldError(phone, "Enter a phone number with at least 7 digits."); phone.focus(); return; }
    var email = $('input[type="email"]', f);
    store.profile.name = $("#p-name", f).value.trim(); store.profile.email = email.value.trim(); store.profile.phone = phone.value.trim();
    if (!persist()) return;
    sset(KEY_EMAIL, store.profile.email);
    txt(".profile-chip__name .c-ink", store.profile.name);
    toast("Profile saved");
  });
  var pf = $("form[data-cp-profile]");
  if (pf && store.profile.name) { $("#p-name", pf).value = me.name; $("#p-email", pf).value = me.email; $("#p-phone", pf).value = me.phone; }
  function prefKey(t) { return t.getAttribute("data-cp-pref").replace("Offers from the studio", "Offers and news"); }
  $$("[data-cp-pref]").forEach(function (t) {
    if (prefKey(t) in store.prefs) t.checked = store.prefs[prefKey(t)];
    t.addEventListener("change", function () { store.prefs[prefKey(t)] = t.checked; if (persist()) toast(t.getAttribute("data-cp-pref") + (t.checked ? " on" : " off")); });
  });

  /* ---- CP-14b delete my data -------------------------------------------------- */
  $$("[data-cp-delete-input]").forEach(function (inp) {
    var btn = $("[data-cp-delete-confirm]", inp.closest("dialog"));
    function sync() { btn.disabled = inp.value.trim() !== "DELETE"; }
    inp.addEventListener("input", sync); sync();
    btn.addEventListener("click", function () {
      if (inp.value.trim() !== "DELETE") { fieldError(inp, "Type DELETE in capitals to confirm."); return; }
      sdel(KEY_EMAIL);
      try { localStorage.removeItem(KEY_STORE); } catch (e) { /* nothing stored */ }
      flash("Your changes are removed from this browser. The studio deletes its copy once the portal is connected.");
      window.location.href = "cp-01-find.html";
    });
    inp.closest("dialog").addEventListener("close", function () { inp.value = ""; fieldError(inp, ""); sync(); });
  });

  /* ---- CP-16 review ------------------------------------------------------------- */
  $$("form[data-cp-review]").forEach(function (f) {
    var group = $("[data-rating]", f);
    group.addEventListener("click", function (e) {
      var c = e.target.closest(".chip"); if (!c) return;
      $$(".chip", group).forEach(function (x) { x.setAttribute("aria-checked", x === c ? "true" : "false"); x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
      group.classList.remove("is-error"); var h = $("[data-rating-hint]", f); if (h) h.hidden = true;
    });
  });
  document.addEventListener("app:submit", function (e) {
    var f = e.target;
    if (!(f.matches && f.matches("[data-cp-review]"))) return;
    e.preventDefault();
    var group = $("[data-rating]", f), chosen = $('.chip[aria-pressed="true"]', group), text = $("[data-review-text]", f);
    var bad = false;
    if (!chosen) { group.classList.add("is-error"); var h = $("[data-rating-hint]", f); if (h) h.hidden = false; bad = true; }
    if (text.value.trim().length < 10) { fieldError(text, "Write at least 10 characters about your visit."); if (!bad) text.focus(); bad = true; }
    if (bad) return;
    store.reviews["BK-1061"] = { stars: +chosen.getAttribute("data-value"), text: text.value.trim() };
    if (!persist()) return;
    App.closeDialog(f.closest("dialog"));
    $$("[data-review-open]").forEach(function (b) { b.outerHTML = '<span class="badge badge--success">Reviewed</span>'; });
    toast("Thanks, " + profile().first + ". Your " + chosen.getAttribute("data-value") + "-star review is saved. It goes public once reviews are connected.", { duration: 5200 });
  });

  /* ---- Sign out ---------------------------------------------------------------- */
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-cp-signout]")) return;
    sdel(KEY_EMAIL);
  });
})();
