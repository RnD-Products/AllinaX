/* ==========================================================================
   Bookings and Customers data (window.BK). Loads after app.js, before the page
   modules (calendar.js, bookings.js, services.js, booking-settings.js, customers.js).

   There is no server yet, so this file holds:
   - the sample records: services, staff, 214 customers, the 86 November bookings
     and repeatable bookings for every other day (the same day always gives the same
     bookings; nothing further out than 60 days)
   - the owner's changes, kept in this browser with localStorage as { v: 1, d: data }:
       ax-bookings    { added: [booking], changed: { id: patch }, blocks: [block] }
       ax-services    { id: patch or whole service }      ax-staff  { id: patch or member }
       ax-customers   { added: [], edited: {}, removed: [] }
       ax-availability, ax-policies, ax-booking-page, ax-packages, ax-classes,
       ax-service-categories, ax-booking-draft, ax-message-drafts
     No card numbers or passwords are ever stored.
   The sample business date is Wed 25 Nov 2026, as drawn in Figma.

   A real account (BK.REAL, see js/sync.js) has none of the sample records: only what the owner
   saved, the real date, and the owner as the first staff member. Differences there:
   - BK.all() is every saved booking; a confirmed booking counts as completed once it has ended,
     and the next one today is "Up next". Both are worked out here, not saved.
   - Bookings, blocks and services also keep IDs (cu, svc, sid, sids), so a new name shows everywhere.
   - Payment on a booking: pay, plus paid (money taken), paidAt, refundDue, refunded, refundedAt.
     BK.received(b) is what the business has kept.
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, BK = (window.BK = {});
  var ACC = window.AllinaxAccount || {}, REAL = (BK.REAL = ACC.real === true);
  BK.TODAY = "2026-11-25"; BK.NOW = "10:12"; BK.AHEAD = 60;
  if (REAL) { BK.TODAY = ACC.today(); Object.defineProperty(BK, "NOW", { enumerable: true, get: ACC.time }); }

  /* ---- Small helpers ---- */
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], LONGDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  BK.DAYS = DAYS; BK.LONGDAYS = LONGDAYS; BK.MONTHS = MONTHS;
  BK.$ = function (s, r) { return (r || document).querySelector(s); };
  BK.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  BK.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  BK.pad = function (n) { return (n < 10 ? "0" : "") + n; };
  BK.mins = function (t) { var p = String(t).split(":"); return +p[0] * 60 + +p[1]; };
  BK.clock = function (m) { return BK.pad(Math.floor(m / 60)) + ":" + BK.pad(m % 60); };
  BK.date = function (iso) { var p = iso.split("-"); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2])); };
  BK.iso = function (d) { return d.toISOString().slice(0, 10); };
  BK.addDays = function (iso, n) { var d = BK.date(iso); d.setUTCDate(d.getUTCDate() + n); return BK.iso(d); };
  BK.dow = function (iso) { return BK.date(iso).getUTCDay(); };
  BK.gap = function (a, b) { return Math.round((BK.date(b) - BK.date(a)) / 864e5); };
  BK.monday = function (iso) { return BK.addDays(iso, -((BK.dow(iso) + 6) % 7)); };
  BK.dayText = function (iso, year) { var d = BK.date(iso); return DAYS[d.getUTCDay()] + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()].slice(0, 3) + (year || iso.slice(0, 4) !== BK.TODAY.slice(0, 4) ? " " + iso.slice(0, 4) : ""); };
  BK.shortDate = function (iso) { var d = BK.date(iso); return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()].slice(0, 3); };
  BK.addMonths = function (ym, n) { var m = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n; return Math.floor(m / 12) + "-" + BK.pad(m % 12 + 1); };   // "2026-11", 2 -> "2027-01"
  BK.monthText = function (iso) { return MONTHS[+iso.slice(5, 7) - 1].slice(0, 3) + " " + iso.slice(0, 4); };
  BK.isDate = function (s) { return /^\d{4}-\d\d-\d\d$/.test(s || "") && !isNaN(BK.date(s)) && BK.iso(BK.date(s)) === s; };
  BK.money = function (n) { return App.fmtMoney(+n || 0); };
  BK.now = function () { if (REAL) return ACC.today() + "T" + ACC.time(); var d = new Date(); return BK.TODAY + "T" + BK.pad(d.getHours()) + ":" + BK.pad(d.getMinutes()); };   // the sample day with the real time
  BK.price = function (n) { return +n ? "$" + (+n % 1 ? (+n).toFixed(2) : String(+n).replace(/\B(?=(\d{3})+$)/g, ",")) : "Free"; };
  BK.plural = function (n, w) { return n + " " + w + (n === 1 ? "" : "s"); };
  BK.first = function (name) { return String(name).split(" ")[0]; };
  BK.initials = function (name) { var p = String(name).trim().split(/\s+/); return ((p[0] || "?").charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : "")).toUpperCase(); };
  BK.param = function (k) { return new URLSearchParams(window.location.search).get(k); };
  BK.slug = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item"; };
  BK.copy = function (o) { return JSON.parse(JSON.stringify(o)); };
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed); return function (n) { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; var v = ((t ^ (t >>> 14)) >>> 0) / 4294967296; return n ? Math.floor(v * n) : v; }; }

  /* ---- Saved changes ---- */
  BK.read = function (key, fallback) { try { var s = JSON.parse(localStorage.getItem(key)); return s && s.v === 1 && s.d != null ? s.d : fallback; } catch (e) { return fallback; } };
  BK.write = function (key, data) {
    try { if (data == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify({ v: 1, d: data })); return true; }
    catch (e) { App.toast("This browser can't save changes. Check its storage settings."); return false; }
  };
  /* For Undo: puts one area back as it was. In a real account an older Undo never wipes what was saved after it. */
  BK.putBack = function (key, before) {
    var mark = localStorage.getItem(key);
    return function () { if (REAL && localStorage.getItem(key) !== mark) { App.toast("This changed again since, so it can't be undone here."); return false; } return BK.write(key, before); };
  };
  /* A message shown after moving to another page. undo = [key, previous data] puts that key back. */
  BK.go = function (url, msg, undo) {
    try { sessionStorage.setItem("ax-bk-flash", JSON.stringify({ m: msg, u: undo || null })); } catch (e) { /* no message then */ }
    window.location.href = url;
  };
  document.addEventListener("DOMContentLoaded", function () {
    var f = null;
    try { f = JSON.parse(sessionStorage.getItem("ax-bk-flash")); sessionStorage.removeItem("ax-bk-flash"); } catch (e) { return; }
    var back = f && f.u && BK.putBack(f.u[0], f.u[1]);
    if (f && f.m) App.toast(f.m, f.u ? { action: "Undo", duration: 6000, onAction: function () { if (back()) window.location.reload(); } } : null);
  });

  /* ---- Dialogs made in JS (same markup as the ones in the pages) ----
     BK.dialog({ title, desc, body, submit, cancel, wide, onSubmit(form, dlg) }) */
  var dlgN = 0;
  BK.dialog = function (o, opener) {
    var id = "bk-dlg-" + (++dlgN), dlg = document.createElement("dialog");
    dlg.className = "dialog" + (o.wide === false ? "" : " dialog--wide"); dlg.id = id; dlg.setAttribute("aria-labelledby", id + "-t");
    dlg.innerHTML = '<form class="stack dialog__form" novalidate><div class="dialog__text"><h2 class="t-title-m" id="' + id + '-t">' + BK.esc(o.title) + "</h2>" + (o.desc ? '<p class="dialog__desc">' + BK.esc(o.desc) + "</p>" : "") + "</div>" + (o.body || "") +
      '<p class="cat-note t-body-s" data-note role="alert"></p><div class="dialog__actions">' + (o.extra || "") + '<button class="btn btn--secondary" type="button" data-dialog-close>' + BK.esc(o.cancel || "Cancel") + "</button>" + (o.submit ? '<button class="btn btn--dark" type="submit">' + BK.esc(o.submit) + "</button>" : "") + "</div></form>";
    document.body.appendChild(dlg);
    App.init(dlg);
    var form = BK.$("form", dlg);
    dlg.note = function (t) { BK.$("[data-note]", dlg).textContent = t || ""; };
    form.addEventListener("input", function (e) { dlg.note(""); if (e.target.closest(".field")) App.fieldError(e.target, ""); });
    form.addEventListener("submit", function (e) { e.preventDefault(); if (o.onSubmit && o.onSubmit(form, dlg) !== false) App.closeDialog(dlg); });
    dlg.addEventListener("close", function () { setTimeout(function () { dlg.remove(); }, 0); });
    App.openDialog(id, opener);
    return dlg;
  };
  BK.bad = function (ctrl, msg) { App.fieldError(ctrl, msg); ctrl.focus(); return false; };
  BK.field = function (label, name, control) { var id = "bkf-" + name + "-" + dlgN; return '<div class="field"><label class="field__label" for="' + id + '">' + label + "</label>" + control.replace(/^<(\w+)/, '<$1 id="' + id + '" name="' + name + '"') + "</div>"; };
  BK.options = function (list, value) { return list.map(function (o) { var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<option value="' + BK.esc(v) + '"' + (String(v) === String(value) ? " selected" : "") + ">" + BK.esc(t) + "</option>"; }).join(""); };
  BK.times = function (from, to, step) { var out = []; for (var m = BK.mins(from); m <= BK.mins(to); m += step || 30) out.push(BK.clock(m)); return out; };
  /* Adds a choice that a <select> does not list yet, then picks it */
  BK.pick = function (sel, v) { if (!sel || v == null) return; if (!BK.$$("option", sel).some(function (o) { return o.value === String(v); })) sel.add(new Option(v, v)); sel.value = v; };
  /* Every named control in a page, for settings pages: { "po-free": "24 hours before", "Show prices": true } */
  function controls(root) { return BK.$$("input, select, textarea", root).filter(function (c) { return (c.id || c.getAttribute("aria-label")) && c.type !== "file" && !c.closest("dialog, [data-row], [data-no-save]"); }); }
  BK.snapshot = function (root) { var o = {}; controls(root).forEach(function (c) { o[c.id || c.getAttribute("aria-label")] = c.type === "checkbox" ? c.checked : c.value; }); return o; };
  BK.restore = function (root, o) {
    controls(root).forEach(function (c) {
      var k = c.id || c.getAttribute("aria-label"), box = c.type === "checkbox"; if (!o || !(k in o) || (box ? c.checked : c.value) === o[k]) return;
      if (box) c.checked = o[k]; else if (c.tagName === "SELECT") BK.pick(c, o[k]); else c.value = o[k];
      c.dispatchEvent(new Event("input", { bubbles: true })); c.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };
  /* "2 archived services  Show archived": lists them with Restore */
  BK.archived = function (after, items, word, restore) {
    var old = BK.$("[data-archived]"); if (old) old.remove();
    if (!items.length) return;
    var p = document.createElement("p"); p.className = "row gap-5 t-body-m c-muted"; p.setAttribute("data-archived", "");
    p.innerHTML = "<span>" + BK.plural(items.length, "archived " + word) + '</span><button class="btn btn--ghost btn--md" type="button">Show archived</button>';
    after.after(p);
    BK.$("button", p).addEventListener("click", function (e) {
      var d = BK.dialog({ title: "Archived " + word + "s", desc: "Restore one to put it back in your list.", cancel: "Close",
        body: '<div class="ro-list">' + items.map(function (s) { return '<div class="ro-row"><div class="ro-row__text"><span class="t-body-m-medium">' + BK.esc(s.name) + '</span><span class="t-body-s c-muted">' + BK.esc(s.sub) + '</span></div><button class="btn btn--white btn--md" type="button" data-restore="' + BK.esc(s.id) + '" aria-label="Restore ' + BK.esc(s.name) + '">Restore</button></div>'; }).join("") + "</div>" }, e.currentTarget);
      d.addEventListener("click", function (ev) { var b = ev.target.closest("[data-restore]"); if (b) { App.closeDialog(d); restore(b.getAttribute("data-restore")); } });
    });
  };
  BK.label = function (root, name) { return BK.$('[aria-label="' + name + '"]', root); };

  /* ---- Services ---- */
  var CATS = REAL ? [{ id: "general", name: "General", tone: "info" }] : [{ id: "facials", name: "Facials", tone: "attention" }, { id: "massage", name: "Massage", tone: "info" }, { id: "brows", name: "Brows & lashes", tone: "warning" }, { id: "nails", name: "Nails", tone: "success" }];
  function svc(id, name, cat, mins, price, dep, staff, month, desc, online) {
    return { id: id, name: name, cat: cat, mins: mins, buf: 10, price: price, depType: dep ? "Fixed amount" : "No deposit", dep: dep, bal: "At the appointment", staff: staff, notice: "4 hours", ahead: "60 days ahead", online: online !== false, approval: false, addons: true, feature: false, month: month, desc: desc, questions: ["Skin type and allergies"] };
  }
  var SERVICES = REAL ? [] : [
    svc("signature-facial", "Signature facial", "facials", 60, 120, 30, ["Maya Chen", "Nina Brooks"], 41, "Deep cleanse, exfoliation and a hydrating mask for glowing skin."),
    svc("hydrafacial", "Hydrafacial", "facials", 60, 150, 40, ["Maya Chen", "Nina Brooks"], 33, "Three-step cleanse, extract and hydrate with a soothing serum finish."),
    svc("skin-consultation", "Skin consultation", "facials", 30, 0, 0, ["Maya Chen"], 18, "A short chat and skin check to build a plan that suits you."),
    svc("deep-tissue-massage", "Deep tissue massage", "massage", 90, 140, 40, ["Tom Alvarez"], 27, "Slow, firm pressure to release deep tension in back, neck and shoulders."),
    svc("swedish-massage", "Swedish massage", "massage", 60, 110, 30, ["Tom Alvarez"], 22, "Relaxing full-body massage with long, flowing strokes."),
    svc("brow-lamination", "Brow lamination", "brows", 45, 65, 20, ["Nina Brooks"], 19, "Brows brushed up and set for a fuller, tidy shape that lasts weeks."),
    svc("lash-lift", "Lash lift", "brows", 60, 85, 25, ["Nina Brooks"], 0, "Natural curl and lift for your own lashes, with tint included.", false),
    svc("gel-manicure", "Gel manicure", "nails", 45, 55, 15, ["Nina Brooks"], 12, "Shape, cuticle care and long-wear gel polish in your colour.")
  ];
  if (!REAL) SERVICES[1].long = "Three-step cleanse, extract and hydrate with a soothing serum finish. Suitable for all skin types.";
  if (REAL) Object.defineProperty(BK, "serviceStaff", { get: function () { return BK.staff().map(function (m) { return [m.name, m.title || m.role]; }); } });
  else BK.serviceStaff = [["Maya Chen", "Owner · Esthetician"], ["Nina Brooks", "Esthetician"], ["Tom Alvarez", "Massage therapist"]];
  BK.cats = function () { var s = BK.read("ax-service-categories", null); return s && s.length ? s : BK.copy(CATS); };
  BK.cat = function (id) { var c = BK.cats(); return c.filter(function (x) { return x.id === id; })[0] || c[0]; };
  BK.services = function (all) {
    var saved = BK.read("ax-services", {});
    var list = SERVICES.map(function (s) { return Object.assign({}, s, saved[s.id] || {}, saved[s.id] ? { changed: true } : {}); });
    Object.keys(saved).forEach(function (id) { if (saved[id].own || REAL && saved[id].name) list.push(Object.assign({ changed: true }, saved[id])); });
    if (REAL) list.forEach(realService);
    return all ? list : list.filter(function (s) { return !s.archived; });
  };
  BK.service = function (key) { return BK.services(true).filter(function (s) { return s.id === key || s.name === key; })[0] || null; };
  BK.saveService = function (id, patch) { if (REAL && patch.staff) patch.sids = patch.staff.map(staffId).filter(Boolean); var s = BK.read("ax-services", {}); s[id] = Object.assign({}, s[id] || {}, patch); return BK.write("ax-services", s); };
  BK.newServiceId = function (name) { var base = BK.slug(name), id = base, n = 2; while (BK.service(id)) id = base + "-" + n++; return id; };
  BK.duplicateService = function (s) {
    var name = s.name + " (copy)", n = 2; while (BK.service(name)) name = s.name + " (copy " + n++ + ")";
    var c = Object.assign(BK.copy(s), { id: BK.newServiceId(name), name: name, own: true, online: false, feature: false, month: 0 }); delete c.changed;
    return BK.saveService(c.id, c) ? c : null;
  };
  /* ---- Policies and intake questions (BK-08) ---- */
  BK.QUESTIONS = (REAL ? [["First time with us?", "Yes / No", false], ["Anything else we should know?", "Long answer", false]] : [["Preferred pressure", "Multiple choice", true, ["Light", "Medium", "Firm"]], ["Any areas to avoid?", "Long answer", false], ["First time with us?", "Yes / No", true], ["Allergies or skin sensitivities", "Short answer", true], ["Anything else we should know?", "Long answer", false]])
    .map(function (q) { return { q: q[0], type: q[1], req: q[2], choices: q[3] || [] }; });
  BK.policies = function () { return Object.assign({ questions: BK.copy(BK.QUESTIONS) }, BK.read("ax-policies", {})); };
  function info(name) { return SERVICES.filter(function (s) { return s.name === name; })[0] || BK.service(name) || (REAL ? { mins: 60, price: 0, dep: 0, cat: BK.cats()[0].id } : null) || { mins: 60, price: 110, dep: 30, cat: "massage" }; }
  BK.info = info;

  /* ---- Opening hours (BK-07) ---- */
  BK.HOURS = [["10:00", "15:00", false, []]].concat([1, 2, 3, 4, 5, 6].map(function (d) { return d === 4 ? ["10:00", "19:00", true, [["12:30", "13:30"]]] : d === 6 ? ["10:00", "15:00", true, []] : ["09:00", "17:30", true, [["12:30", "13:30"]]]; }));
  BK.OVERRIDES = REAL ? [] : [
    { date: "2026-11-26", text: "Thu 26 Nov", why: "Thanksgiving", type: "closed", sample: true }, { date: "2026-12-24", text: "Wed 24 Dec", why: "Christmas Eve", type: "early", to: "14:00" },
    { date: "2026-12-26", text: "Fri 26 Dec", why: "Boxing Day", type: "closed" }, { date: "2027-01-03", text: "Sat 3 Jan", why: "Extra Saturday", type: "open", from: "10:00", to: "16:00" }];
  BK.availability = function () { return Object.assign({ hours: BK.HOURS, overrides: BK.OVERRIDES }, BK.read("ax-availability", {})); };
  /* { open, close, breaks } for a date, or null when closed */
  BK.hoursOn = function (iso) {
    var a = BK.availability(), h = a.hours[BK.dow(iso)], o = a.overrides.filter(function (x) { return x.date === iso && !x.sample; })[0];
    if (o && o.type === "closed") return null;
    if (o && o.type === "open") return { open: o.from, close: o.to, breaks: [] };
    if (!h[2]) return null;
    return { open: h[0], close: o && o.type === "early" ? o.to : h[1], breaks: h[3] || [] };
  };

  /* ---- Staff (BK-10, BK-11) ---- */
  function member(id, name, title, sub, color, services, next, extra) {
    return Object.assign({ id: id, name: name, title: title, sub: sub, color: color, role: "Staff", status: "active", services: services, next: next, email: name.toLowerCase().replace(" ", ".") + "@bloomstudio.site",
      can: { "Manage own calendar": true, "See customer contact details": false, "Take payments": true, "Edit services and prices": false }, off: [] }, extra);
  }
  var STAFF = REAL ? [] : [
    member("maya", "Maya Chen", "Owner", "Owner · Studio 2", "yellow", SERVICES.map(function (s) { return s.name; }), "Today 10:30", { role: "Owner", photo: "assets/img/avatar-maya.png", phone: "+1 512 555 0190", since: "Mar 2024", stats: [46, 4.9, 0], bio: "Founder of Bloom Studio. Plans every facial around your skin, not a menu.",
      can: { "Manage own calendar": true, "See customer contact details": true, "Take payments": true, "Edit services and prices": true } }),
    member("jonas", "Jonas Weber", "Massage therapist", "Massage therapist", "lilac", ["Deep tissue massage", "Swedish massage", "Skin consultation"], "Today 12:00", { phone: "+1 512 555 0191", since: "Sep 2025", stats: [34, 4.8, 1], bio: "Sports and deep tissue specialist. Firm hands, calm room." }),
    member("amira", "Amira Khan", "Esthetician", "Esthetician", "orange", ["Signature facial", "Hydrafacial", "Skin consultation", "Brow lamination"], "Today 14:00", { phone: "+1 512 555 0192", since: "Mar 2026", stats: [38, 4.9, 1], crop: true, bio: "Ten years of experience in advanced facials and skin analysis. Loves helping first-time clients feel at ease.",
      hours: { 3: ["09:00", "17:30", false], 0: ["09:00", "17:30", false] }, off: [{ from: "2026-12-24", to: "2026-12-26", why: "Holiday" }, { from: "2027-02-14", to: "2027-02-14", why: "Appointment" }] }),
    member("tessa", "Tessa Brooks", "Lash and brow artist", "Lash and brow artist", "green", ["Brow lamination", "Lash lift", "Gel manicure"], "Tomorrow 09:00", { phone: "+1 512 555 0193", since: "May 2026", stats: [21, 4.7, 0], bio: "Lifts, tints and shapes with a light, natural finish." }),
    member("ravi", "Ravi Patel", "Nail technician", "Nail technician", "yellow", ["Gel manicure", "Skin consultation"], "Not started", { status: "invited", phone: "", since: "", stats: [0, 0, 0], bio: "" })
  ];
  BK.staff = function (all) {
    if (REAL) return realStaff(all);
    var saved = BK.read("ax-staff", {});
    var list = STAFF.map(function (s) { return Object.assign({}, s, saved[s.id] || {}, saved[s.id] ? { changed: true } : {}); });
    Object.keys(saved).forEach(function (id) { if (saved[id].own) list.push(Object.assign({ changed: true }, saved[id])); });
    return all ? list : list.filter(function (s) { return !s.removed; });
  };
  BK.member = function (key) {
    var l = BK.staff(true), hit = function (k) { return l.filter(function (s) { return s.id === k || s.name === k; })[0]; }, was;
    return hit(key) || ((was = STAFF.filter(function (s) { return s.name === key; })[0]) && hit(was.id)) || null;   // also by the name before a rename
  };
  BK.saveStaff = function (id, patch) {
    if (REAL && patch.services) {   // who does what is kept with the services, in one place
      var pick = patch.services, l = BK.read("ax-services", {}), hit = false; patch = Object.assign({}, patch); delete patch.services;
      BK.services(true).forEach(function (v) {
        var now = v.sids || [], on = pick.indexOf(v.name) > -1; if (v.archived || on === now.indexOf(id) > -1) return;
        l[v.id] = Object.assign({}, l[v.id], { sids: on ? now.concat([id]) : now.filter(function (x) { return x !== id; }) }); hit = true;
      });
      if (hit && !BK.write("ax-services", l)) return false;
    }
    var s = BK.read("ax-staff", {}); s[id] = Object.assign({}, s[id] || {}, patch); return BK.write("ax-staff", s);
  };
  BK.staffHours = function (m, dow) { var h = (m.hours || {})[dow], b = BK.availability().hours[dow]; return h ? h.slice() : [b[0], b[1], b[2]]; };
  BK.staffAvatar = function (m, size) {
    var c = "avatar avatar--" + (size || 36);
    return m.photo ? '<img class="' + c + '" src="' + BK.esc(m.photo) + '" alt="">' : '<span class="' + c + " avatar--initials avatar--" + (m.color || "lilac") + '">' + BK.esc(BK.initials(m.name)) + "</span>";
  };
  /* Real accounts: one empty screen in place of the page under the tabs (o as in AllinaxAccount.emptyPage).
     The page's own dialogs go too, so none can open with a sample record. */
  BK.emptyPage = function (o) {
    var c = BK.$(".main .content"), t = BK.$(".tabs", c); BK.$$(".main .page-header__actions > *").forEach(function (x) { if (!o.keep || !x.matches(o.keep)) x.remove(); });
    BK.$$(":scope > *", c).forEach(function (x) { if (x !== t) x.remove(); });
    c.insertAdjacentHTML("beforeend", ACC.emptyPage(o)); BK.$$("dialog").forEach(function (d) { if (!o.dialogs || !d.matches(o.dialogs)) d.remove(); });
  };
  /* The same, for a page that fills up without a reload: hides what is under the tabs while there is nothing to list */
  BK.whenEmpty = function (empty, o) {
    var c = BK.$(".main .content"), t = BK.$(".tabs", c), old = BK.$("[data-empty-page]", c);
    BK.$$(":scope > *", c).forEach(function (x) { if (x !== t && x !== old) x.hidden = empty; });
    BK.$$(".main .page-header__actions > *").forEach(function (x) { if (!o.keep || !x.matches(o.keep)) x.hidden = empty; });
    if (empty && !old) { var d = document.createElement("div"); d.setAttribute("data-empty-page", ""); d.innerHTML = ACC.emptyPage(o); if (t) t.after(d); else c.prepend(d); } else if (!empty && old) old.remove();
  };
  /* The three people who have a column in the day calendar */
  if (REAL) Object.defineProperty(BK, "CREW", { get: function () { return BK.staff().filter(function (m) { return m.status === "active"; }).map(function (m) { return m.name; }); } });
  else BK.CREW = ["Maya Chen", "Jonas Weber", "Amira Khan"];

  /* ---- Customers: 8 drawn in Figma, 8 who appear in the bookings, 198 more ---- */
  var SEG = { "high-value": ["High value", "info"], repeat: ["Repeat", "neutral"], "new": ["New", "success"], "at-risk": ["At risk", "danger"] };
  BK.SEG = SEG;
  var IMG = "assets/img/";
  function cust(n, name, seg, since, visit, nb, no, spend, source, phone, bday, extra) {
    var p = name.split(" ");
    return Object.assign({ id: "CU-" + n, name: name, first: p[0], last: p.slice(1).join(" "), email: name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ /g, ".") + "@mail.com", phone: "+1 512 555 0" + phone, birthday: bday || "", source: source, notes: "", subscribed: true, seg: seg, since: since, visit: visit, nb: nb, no: no, spend: spend, color: "lilac" }, extra);
  }
  var DRAWN = [
    cust(1042, "Tomás Ruiz", "high-value", "2024-03", "2026-11-25", 14, 3, 2480, "Booking page", 142, "3 Feb"),
    cust(1041, "Hana Sato", "repeat", "2024-06", "2026-11-24", 9, 5, 1190, "Online store", 117, "22 Jun", { photo: IMG + "customers/hana.jpg" }),
    cust(1040, "Priya Nair", "new", "2026-11", "2026-11-23", 1, 0, 85, "Booking page", 163, "", { photo: IMG + "customers/priya.jpg" }),
    cust(1039, "Daniel Okafor", "high-value", "2025-01", "2026-11-21", 21, 2, 3640, "Booking page", 184, "14 Aug", { photo: IMG + "customers/daniel.jpg", notes: "Prefers morning appointments. Use unscented products only — sensitive to lavender." }),
    cust(1038, "Amina Rahman", "repeat", "2025-08", "2026-11-19", 6, 0, 720, "Referral", 129, "9 Mar", { photo: IMG + "customers/amina.jpg", email: "amina.r@mail.com" }),
    cust(1037, "Sofia Lindqvist", "new", "2026-10", "2026-11-18", 2, 1, 210, "Online store", 108, "", { photo: IMG + "customers/sofia.jpg", email: "sofia.l@mail.com" }),
    cust(1036, "Marcus Bell", "at-risk", "2025-02", "2026-09-04", 5, 0, 640, "Walk-in", 151, "27 Nov", { color: "green" }),
    cust(1035, "Lucas Meyer", "at-risk", "2025-04", "2026-08-31", 0, 3, 380, "Imported", 196, "", { photo: IMG + "customers/lucas.jpg", email: "lucas.m@mail.com", subscribed: false })
  ];
  DRAWN.forEach(function (c) { c.drawn = true; });
  var REGULARS = [["Lena Fischer", "client-lena.jpg", "", "2025-02"], ["Sofia Marino", "client-sofia.jpg", "", "2024-09"], ["Aisha Rahman", "", "orange", "2026-01"], ["Emma Rossi", "", "lilac", "2025-06"], ["Noah Patel", "", "yellow", "2025-10"], ["Marcus Webb", "client-marcus.jpg", "", "2026-05"], ["Grace Liu", "", "green", "2025-04"], ["Tom Becker", "", "green", "2025-11"]]
    .map(function (r, i) { return cust(1034 - i, r[0], "repeat", r[3], "", 4 + (i * 3) % 5, i % 3, 0, ["Booking page", "Referral", "Walk-in"][i % 3], 201 + i, "", { photo: r[1] ? IMG + r[1] : "", color: r[2] || "lilac" }); });
  var FIRST = "Olivia Liam Ava Ethan Mia Elena Noor Kai Zoe Omar Ivy Mateo Ruby Felix Nadia Hugo Clara Theo Leila Oscar Nora Samuel Yara Leo Freya Anton Maya Idris Alice Jonah Carmen Victor Ines Dylan Rosa Kofi Hazel Adrian Lucia Simon Petra Julian Selma Isaac Greta Malik Esme Rafael Anya Caleb Bianca Wesley Farah Gavin Thea Emil Dalia Peter Willa Arjun Celine".split(" ");
  var LAST = "Bennett Alvarez Kim Novak Osei Schmidt Haddad Rivera Clarke Moreau Tanaka Dubois Walsh Ibrahim Santos Larsen Brooks Costa Nguyen Hughes Petrov Morgan Silva Weiss Khan Foster Romano Park Ellis Mensah Fischer Gupta Reyes Olsen Carter Vega Lang Shah Murphy Bauer Ortiz Young Kaur Holm Price Diaz Stone Ferrari Chen Doyle Marsh Popov Hart Suarez Berg Cole Aziz Flynn Moss Yilmaz Grant Lopez Wright Nakamura Bishop Quinn Abbott Fuentes Sharma Keller Dunn".split(" ");
  var MORE = [];
  if (!REAL) (function () {
    var tags = [], r = rng("ax-customers"), i, k;
    [["high-value", 10], ["at-risk", 7], ["new", 38], ["repeat", 143]].forEach(function (t) { for (i = 0; i < t[1]; i++) tags.push(t[0]); });
    for (i = tags.length - 1; i > 0; i--) { k = r(i + 1); var x = tags[i]; tags[i] = tags[k]; tags[k] = x; }
    var newNov = 17;
    tags.forEach(function (seg, n) {
      var since, visit, nb, no;
      if (seg === "new") { since = newNov-- > 0 ? "2026-11" : "2026-10"; nb = r(3); no = nb ? r(2) : r(4) ? 0 : 1; visit = nb + no ? BK.addDays(since + "-02", r(since === "2026-11" ? 22 : 44)) : ""; }
      else {
        since = (2024 + r(2)) + "-" + BK.pad(1 + r(12)); if (since < "2024-03") since = "2024-03"; if (r(5) === 0) since = "2026-0" + (1 + r(7));
        nb = seg === "high-value" ? 17 + r(3) : 2 + r(6); no = seg === "high-value" ? 3 + r(3) : r(3);
        visit = seg === "at-risk" ? BK.addDays("2026-08-03", r(48)) : BK.addDays("2026-09-28", r(57));
      }
      if (visit && BK.dow(visit) === 0) visit = BK.addDays(visit, -1);
      MORE.push(cust(1026 - n, FIRST[n % FIRST.length] + " " + LAST[(n * 7 + 3) % LAST.length], seg, since, visit, nb, no, 0, ["Booking page", "Booking page", "Online store", "Walk-in", "Referral", "Imported"][r(6)], 210 + n, r(3) ? "" : (1 + r(28)) + " " + MONTHS[r(12)].slice(0, 3), { color: ["lilac", "orange", "green", "yellow"][r(4)], subscribed: r(4) > 0 }));
    });
  })();
  var SEEDS = REAL ? [] : DRAWN.concat(REGULARS, MORE), POOL = REGULARS.concat(MORE.filter(function (c) { return c.seg === "repeat" || c.seg === "high-value"; }));
  function seedByName(name) { return SEEDS.filter(function (c) { return c.name === name; })[0]; }

  /* ---- Bookings ---- */
  BK.STATUS = { upnext: ["Up next", "attention", "upcoming"], confirmed: ["Confirmed", "success", "upcoming"], pending: ["Deposit pending", "warning", "overdue upcoming"], checkedin: ["Checked in", "info", "upcoming"], completed: ["Completed", "", "completed"], cancelled: ["Cancelled", "", "cancelled"], noshow: ["No-show", "danger", "noshow"] };
  BK.PAY = { paid: ["Paid", "success"], part: ["Part paid", "info"], due: ["Due", "warning"], free: ["No charge", ""], refunded: ["Refunded", ""], fee: ["No-show fee", "info"], refund: ["Refund due", "warning"] };
  function rec(id, name, service, date, start, status, staff, o) {
    var s = info(service), c = seedByName(name), pay = !s.price ? "free" : { completed: "paid", pending: "due", cancelled: "refunded", noshow: "fee" }[status] || (hash(name + date) % 3 ? "part" : "paid");
    var b = { id: id, name: name, cu: c ? c.id : "", email: c ? c.email : "", phone: c ? c.phone : "", service: service, mins: s.mins, date: date, start: start, status: status, pay: pay, amount: status === "noshow" ? 40 : s.price, dep: s.dep, staff: staff, room: { "Maya Chen": "Studio 2", "Jonas Weber": "Studio 1", "Amira Khan": "Studio 3" }[staff] || "Studio 1", via: "Booking page" };
    return Object.assign(b, o);
  }
  var WHO = { Priya: ["Priya Nair", "Brow lamination", "Amira Khan"], Sofia: ["Sofia Marino", "Signature facial", "Maya Chen"], Noah: ["Noah Patel", "Deep tissue massage", "Jonas Weber"], Grace: ["Grace Liu", "Hydrafacial", "Amira Khan"], Lena: ["Lena Fischer", "Hydrafacial", "Maya Chen"], Aisha: ["Aisha Rahman", "Signature facial", "Maya Chen"], Emma: ["Emma Rossi", "Lash lift", "Amira Khan"], Daniel: ["Daniel Okafor", "Deep tissue massage", "Jonas Weber"], Marcus: ["Marcus Webb", "Skin consultation", "Amira Khan"], Tom: ["Tom Becker", "Swedish massage", "Jonas Weber"] };
  var BY_STAFF = { "Maya Chen": ["Signature facial", "Hydrafacial", "Skin consultation"], "Jonas Weber": ["Deep tissue massage", "Swedish massage", "Swedish massage"], "Amira Khan": ["Brow lamination", "Lash lift", "Signature facial", "Hydrafacial"] };
  var NOV = [], byId = {};
  if (!REAL) (function () {
    // The month view (BK-14), 2 to 21 November
    var CELLS = "2 9:00 Priya|3 10:00 Sofia|3 13:00 Noah|4 11:00 Grace|5 9:30 Lena|5 14:00 Aisha|6 10:00 Emma|7 10:00 Priya|7 12:00 Daniel|9 9:00 Marcus|10 10:30 Sofia|10 15:00 Tom|11 11:00 Noah|12 9:00 Grace|12 13:00 Lena|13 10:00 Aisha|14 10:00 Emma|14 11:30 Priya|16 9:00 Daniel|17 10:00 Sofia|17 14:00 Marcus|18 11:00 Tom|19 9:30 Grace|19 13:00 Noah|20 10:00 Lena|21 10:00 Aisha|21 12:00 Emma".split("|");
    function on(d) { return "2026-11-" + BK.pad(d); }
    function t(s) { return BK.clock(BK.mins(s)); }
    CELLS.forEach(function (c) { var p = c.split(" "), w = WHO[p[2]]; NOV.push(rec("", w[0], w[1], on(+p[0]), t(p[1]), "completed", w[2])); });
    // 28 more, so every open day has three (four on the 20th): 20 completed, 7 cancelled, 1 no-show
    var extra = [];
    [2, 4, 6, 9, 11, 13, 16, 18, 20].forEach(function (d) { extra.push([d, "13:30"], [d, "15:30"]); });
    [[3, "15:30"], [5, "15:30"], [7, "13:30"], [10, "13:00"], [12, "15:30"], [14, "13:30"], [17, "15:30"], [19, "15:30"], [21, "13:30"], [20, "11:30"]].forEach(function (x) { extra.push(x); });
    extra.forEach(function (x, i) {
      var staff = BK.CREW[i % 3], list = BY_STAFF[staff], c = POOL[8 + (i * 5) % (POOL.length - 8)];
      NOV.push(rec("", c.name, list[i % list.length], on(x[0]), x[1], [2, 6, 9, 13, 17, 21, 25].indexOf(i) > -1 ? "cancelled" : i === 11 ? "noshow" : "completed", staff));
    });
    // The week and day views (BK-01, BK-15) and the list (BK-02)
    [["Priya Nair", "Brow lamination", 23, "9:00", "completed", "Maya Chen"], ["Marcus Webb", "Skin consultation", 23, "11:00", "completed", "Amira Khan"], ["Grace Liu", "Hydrafacial", 23, "14:00", "cancelled", "Amira Khan"],
      ["Sofia Marino", "Signature facial", 24, "10:00", "completed", "Maya Chen"], ["Noah Patel", "Deep tissue massage", 24, "13:00", "noshow", "Jonas Weber"], ["Emma Rossi", "Lash lift", 24, "16:00", "completed", "Amira Khan"],
      ["Sofia Marino", "Signature facial", 25, "9:00", "completed", "Maya Chen"], ["Daniel Okafor", "Deep tissue massage", 25, "10:30", "upnext", "Maya Chen", { pay: "paid" }], ["Priya Nair", "Brow lamination", 25, "12:00", "pending", "Maya Chen"],
      ["Lena Fischer", "Hydrafacial", 25, "14:00", "confirmed", "Maya Chen", { pay: "part" }], ["Marcus Webb", "Skin consultation", 25, "16:30", "confirmed", "Amira Khan"],
      ["Noah Patel", "Deep tissue massage", 25, "9:30", "confirmed", "Jonas Weber"], ["Grace Liu", "Swedish massage", 25, "13:30", "confirmed", "Jonas Weber"], ["Tom Becker", "Swedish massage", 25, "16:00", "confirmed", "Jonas Weber"],
      ["Aisha Rahman", "Signature facial", 25, "10:00", "pending", "Amira Khan"], ["Emma Rossi", "Lash lift", 25, "11:30", "confirmed", "Amira Khan"],
      ["Grace Liu", "Hydrafacial", 26, "9:30", "confirmed", "Amira Khan"], ["Noah Patel", "Deep tissue massage", 26, "11:00", "confirmed", "Jonas Weber"], ["Aisha Rahman", "Signature facial", 26, "15:00", "pending", "Maya Chen"], ["Tom Becker", "Brow lamination", 26, "16:00", "confirmed", "Jonas Weber"],
      ["Lena Fischer", "Signature facial", 27, "10:00", "confirmed", "Maya Chen"], ["Emma Rossi", "Lash lift", 27, "14:30", "confirmed", "Amira Khan"],
      ["Priya Nair", "Brow lamination", 28, "10:00", "confirmed", "Maya Chen"], ["Daniel Okafor", "Relaxation massage", 28, "11:30", "confirmed", "Jonas Weber", { mins: 60, amount: 110 }], ["Aisha Rahman", "Deep tissue massage", 28, "13:00", "confirmed", "Jonas Weber"],
      ["Emma Rossi", "Lash lift", 30, "9:00", "confirmed", "Amira Khan"], ["Hana Sato", "Signature facial", 30, "10:30", "confirmed", "Maya Chen"], ["Tomás Ruiz", "Deep tissue massage", 30, "11:30", "confirmed", "Jonas Weber"], ["Amina Rahman", "Hydrafacial", 30, "13:30", "confirmed", "Maya Chen"], ["Grace Liu", "Swedish massage", 30, "15:00", "confirmed", "Jonas Weber"], ["Lena Fischer", "Hydrafacial", 30, "16:15", "confirmed", "Maya Chen"]
    ].forEach(function (x) { NOV.push(rec("", x[0], x[1], on(x[2]), t(x[3]), x[4], x[5], x[6])); });
    function past(b) { return b.status === "completed" || b.status === "cancelled" || b.status === "noshow" ? 0 : 1; }
    NOV.sort(function (a, b) { return past(a) - past(b) || (a.date + a.start).localeCompare(b.date + b.start); });
    NOV.forEach(function (b, i) { b.id = "BK-" + (2345 + i); });
    var dan = NOV.filter(function (b) { return b.name === "Daniel Okafor" && b.status === "upnext"; })[0], other = NOV.filter(function (b) { return b.id === "BK-2418"; })[0];
    other.id = dan.id; dan.id = "BK-2418"; dan.phone = "+1 512 555 0148";
    NOV.forEach(function (b) { byId[b.id] = b; });
  })();
  /* Bookings that other screens name (customer history, messages) */
  var NAMED = (REAL ? [] : [["BK-1102", "Daniel Okafor", "Deep tissue massage", "2026-12-04", "10:30", 60, 120], ["BK-1088", "Priya Nair", "Hydrafacial", "2026-12-05", "11:00", 60, 150], ["BK-1074", "Amina Rahman", "Signature facial", "2026-12-04", "15:00", 60, 120], ["BK-1052", "Lucas Meyer", "Deep tissue massage", "2026-12-02", "13:00", 90, 140],
    ["BK-1081", "Daniel Okafor", "Signature facial", "2026-11-21", "11:00", 60, 140], ["BK-1063", "Daniel Okafor", "Deep tissue massage", "2026-11-07", "10:30", 60, 120], ["BK-1017", "Daniel Okafor", "Brow lamination", "2026-10-17", "10:00", 45, 65], ["BK-0978", "Daniel Okafor", "Deep tissue massage", "2026-09-12", "10:30", 60, 120], ["BK-0921", "Daniel Okafor", "Hydrafacial", "2026-07-18", "09:30", 60, 150], ["BK-0866", "Daniel Okafor", "Deep tissue massage", "2026-05-16", "10:00", 60, 120], ["BK-0795", "Daniel Okafor", "Signature facial", "2026-02-21", "11:00", 60, 140], ["BK-0741", "Daniel Okafor", "Deep tissue massage", "2025-12-13", "10:30", 60, 120], ["BK-0688", "Daniel Okafor", "Hydrafacial", "2025-10-04", "09:00", 60, 150], ["BK-0612", "Daniel Okafor", "Deep tissue massage", "2025-07-12", "10:30", 60, 120], ["BK-0508", "Daniel Okafor", "Swedish massage", "2025-03-15", "10:00", 60, 110], ["BK-0431", "Daniel Okafor", "Brow lamination", "2024-11-16", "09:30", 45, 65], ["BK-0362", "Daniel Okafor", "Deep tissue massage", "2024-08-17", "10:30", 60, 120], ["BK-0214", "Daniel Okafor", "Signature facial", "2024-03-09", "11:00", 60, 140]
  ]).map(function (x) { return rec(x[0], x[1], x[2], x[3], x[4], x[3] > BK.TODAY ? "confirmed" : "completed", /massage/.test(x[2]) ? "Jonas Weber" : "Maya Chen", { mins: x[5], amount: x[6] }); });
  NAMED.forEach(function (b) { byId[b.id] = b; });
  function overlap(a, b) { return BK.mins(a.start) < BK.mins(b.start) + b.mins && BK.mins(b.start) < BK.mins(a.start) + a.mins; }

  /* Repeatable sample bookings for any other day. The number in the ID holds the day. */
  var FIRST_DAY = -359, made = {};
  function sampleDay(iso) {
    if (made[iso]) return made[iso];
    var off = BK.gap(BK.TODAY, iso), dow = BK.dow(iso), out = [], fixed = NAMED.filter(function (b) { return b.date === iso; });
    if (iso === "2026-12-01") fixed.push(rec("BK-2901", "Tom Becker", "Swedish massage", iso, "10:00", "confirmed", "Jonas Weber"));
    if (iso === "2026-12-02") fixed.push(rec("BK-2902", "Sofia Marino", "Signature facial", iso, "11:00", "confirmed", "Maya Chen"));
    fixed.forEach(function (b) { byId[b.id] = b; });
    if (dow !== 0 && off >= FIRST_DAY && off <= BK.AHEAD && iso !== "2026-12-26" && iso !== "2026-12-25" && iso !== "2027-01-01") {
      var r = rng("day" + iso), t = dow === 6 || dow === 4 ? 600 : 540, close = iso === "2026-12-24" ? 840 : dow === 6 ? 900 : dow === 4 ? 1140 : 1050, i = 0;
      t += 30 * r(3);
      while (i < 6 && t < close) {
        var staff = BK.CREW[r(3)], list = BY_STAFF[staff], c = POOL[r(3) ? r(POOL.length) : r(8)], roll = r();
        var b = rec("BK-" + (3000 + (off + 400) * 6 + i), c.name, list[r(list.length)], iso, BK.clock(t), off > 0 ? "confirmed" : roll < 0.05 ? "cancelled" : roll < 0.07 ? "noshow" : "completed", staff);
        if (t + b.mins > close) break;
        i++;
        if ((off <= 0 || r() > off / 75) && !fixed.concat(out).some(function (o) { return overlap(o, b); })) out.push(b);
        t += Math.ceil(b.mins / 30) * 30 + 30 * r(4);
      }
    }
    return (made[iso] = fixed.concat(out));
  }
  function seedDay(iso) { return REAL ? [] : iso.slice(0, 7) === "2026-11" ? NOV.filter(function (b) { return b.date === iso; }) : sampleDay(iso); }

  BK.seedDay = seedDay; BK.overlap = overlap; BK.hash = hash; BK.NOV = NOV; BK.seedById = seedById;
  BK.store = function () {
    var s = Object.assign({ added: [], changed: {}, blocks: [] }, BK.read("ax-bookings", {}));
    if (REAL && s.blocks.length) { var n = names(); s.blocks.forEach(function (b) { if (n[b.sid]) b.staff = n[b.sid]; }); }
    return s;
  };
  /* A customer's new name, email or phone also shows on their bookings */
  var custRaw = null, custEdits = {};
  function edits() { var raw = null; try { raw = localStorage.getItem("ax-customers"); } catch (e) { /* none */ } if (raw !== custRaw) { custRaw = raw; custEdits = BK.read("ax-customers", {}).edited || {}; } return custEdits; }
  function withPatch(b, s) {
    var p = s.changed[b.id], e = b.cu && edits()[b.cu]; if (p) b = Object.assign({}, b, p, { moved: true });
    if (e && (e.first !== undefined || e.email !== undefined || e.phone !== undefined)) b = Object.assign({}, b, { renamed: true, name: e.name || b.name, email: e.email !== undefined ? e.email : b.email, phone: e.phone !== undefined ? e.phone : b.phone });
    return b;
  }
  function seedById(id) {
    if (REAL) return null;
    if (byId[id]) return byId[id];
    var n = parseInt(String(id).replace(/^BK-/, ""), 10);
    if (n === 2901 || n === 2902) return sampleDay("2026-12-0" + (n - 2900)).filter(function (b) { return b.id === id; })[0] || null;
    if (n >= 3000 && n < 6000) { var d = BK.addDays(BK.TODAY, Math.floor((n - 3000) / 6) - 400); return d.slice(0, 7) === "2026-11" ? null : sampleDay(d).filter(function (b) { return b.id === id; })[0] || null; }
    if (n >= 6000 && n < 12000) { var c = SEEDS.filter(function (x) { return x.id === "CU-" + (829 + Math.floor((n - 6000) / 24)); })[0]; return c && BK.history(BK.customer(c.id) || c).map(function (x) { return x.booking; }).filter(function (b) { return b && b.id === id; })[0] || null; }
    return null;
  }
  BK.get = function (id) {
    if (REAL) { var hit = now().byId[id]; return hit ? Object.assign({}, hit) : null; }
    var s = BK.store(), own = s.added.filter(function (b) { return b.id === id; })[0], b = own || seedById(id);
    return b ? withPatch(b, s) : null;
  };
  /* Every booking on a day, with the saved changes applied, earliest first */
  BK.onDay = function (iso) {
    if (REAL) return (now().days[iso] || []).map(function (b) { return Object.assign({}, b); });
    var s = BK.store(), list = seedDay(iso).concat(s.added.filter(function (b) { return b.date === iso; })).map(function (b) { return withPatch(b, s); }).filter(function (b) { return b.date === iso; });
    Object.keys(s.changed).forEach(function (id) { if (s.changed[id].date === iso && !list.some(function (b) { return b.id === id; })) { var b = BK.get(id); if (b) list.push(b); } });
    return list.sort(function (a, b) { return a.start.localeCompare(b.start); });
  };
  BK.inMonth = function (ym) { var out = [], d = ym + "-01"; while (d.slice(0, 7) === ym) { out = out.concat(BK.onDay(d)); d = BK.addDays(d, 1); } return out; };
  BK.end = function (b) { return BK.clock(BK.mins(b.start) + +b.mins); };
  BK.timeText = function (b) { return b.start + " – " + BK.end(b); };
  /* Saves a change to one booking and adds a line to its activity. Returns the data before, for Undo. */
  BK.change = function (id, patch, log) {
    var before = BK.read("ax-bookings", null), s = BK.store(), old = BK.get(id), next = Object.assign({}, s.changed[id] || {}, patch);
    if (REAL && patch.staff) next.sid = staffId(patch.staff);
    if (log) next.log = (old.log || []).concat([{ t: log, at: BK.now() }]);
    s.changed[id] = next;
    return BK.write("ax-bookings", s) ? { key: "ax-bookings", data: before } : null;
  };
  BK.addBooking = function (b) {
    if (REAL) {
      var r = BK.store(), v = BK.service(b.service), top = r.added.reduce(function (m, x) { return Math.max(m, +String(x.id).slice(3) || 0); }, Math.max(1000, +r.last || 0)) + 1;
      b.id = "BK-" + top; b.created = BK.now(); b.sid = staffId(b.staff); if (v) b.svc = v.id; r.last = top; r.added.push(b);
      return BK.write("ax-bookings", r) ? b : null;
    }
    var s = BK.store(), n = 2431; while (s.added.some(function (x) { return x.id === "BK-" + n; })) n++;
    if (n > 2899) { App.toast("This browser holds 400 sample bookings. Clear some first."); return null; }
    b.id = "BK-" + n; b.created = BK.now(); s.added.push(b);
    return BK.write("ax-bookings", s) ? b : null;
  };
  /* Real accounts only: takes a booking out for good. Returns the data before, for Undo. */
  BK.removeBooking = function (id) {
    var before = BK.read("ax-bookings", null), s = BK.store(); s.added = s.added.filter(function (b) { return b.id !== id; }); delete s.changed[id];
    s.last = Math.max(+s.last || 0, +id.slice(3) || 0);
    return BK.write("ax-bookings", s) ? { key: "ax-bookings", data: before } : null;
  };
  BK.stamp = function (at) { return BK.shortDate(at.slice(0, 10)) + ", " + at.slice(11, 16); };

  /* ---- Blocked time and free slots ---- */
  BK.LUNCH = REAL ? { date: "" } : { id: "lunch", date: "2026-11-27", start: "12:00", end: "13:00", staff: "Maya Chen", reason: "Lunch", drawn: true };
  BK.blocksOn = function (iso) {
    var d = BK.dow(iso), open = REAL && BK.hoursOn(iso) || { open: "08:00", close: "18:00" }, list = BK.store().blocks.filter(function (b) { return b.date === iso || (b.repeat && iso > b.date && d > 0 && d < 6); });
    BK.staff().forEach(function (m) { (m.off || []).forEach(function (o, i) { if (o.from <= iso && o.to >= iso && m.changed) list.push({ id: "off", start: REAL && open.open < "08:00" ? open.open : "08:00", end: REAL && open.close > "18:00" ? open.close : "18:00", staff: m.name, reason: o.why, off: m.id }); }); });
    return (iso === BK.LUNCH.date ? [BK.LUNCH] : []).concat(list);
  };
  /* Fills a slot row (chips) with the free times. Returns the picked time ("" = none free). */
  BK.drawSlots = function (row, hidden, o, want) {
    var free = BK.slots(o), pick = free.indexOf(want) > -1 ? want : "";
    row.innerHTML = free.map(function (t) { return '<button class="chip chip--slot" type="button" aria-pressed="' + (t === pick) + '">' + t + "</button>"; }).join("") || '<p class="t-body-s c-muted">No free times that day. Try another date or person.</p>';
    hidden.value = pick;
    return pick;
  };
  /* What stands in the way of a booking, as text ("" = free) */
  BK.clash = function (o) {
    var a = { start: o.start, mins: +o.mins };
    var b = BK.onDay(o.date).filter(function (x) { return x.id !== o.skip && x.staff === o.staff && x.status !== "cancelled" && x.status !== "noshow" && overlap(x, a); })[0];
    if (b) return BK.first(o.staff) + " is with " + b.name + ", " + BK.timeText(b) + ".";
    var k = BK.blocksOn(o.date).filter(function (x) { return x.staff === o.staff && overlap({ start: x.start, mins: BK.mins(x.end) - BK.mins(x.start) }, a); })[0];
    return k ? BK.first(o.staff) + "’s calendar is blocked, " + k.start + " – " + k.end + "." : "";
  };
  BK.slots = function (o) {
    var h = BK.hoursOn(o.date), m = BK.member(o.staff), out = [];
    if (o.outside) h = { open: "07:00", close: "21:00", breaks: [] };
    else if (h && m && m.hours) { var own = BK.staffHours(m, BK.dow(o.date)); h = own[2] ? { open: own[0] > h.open ? own[0] : h.open, close: own[1] < h.close ? own[1] : h.close, breaks: h.breaks } : null; }
    if (!h) return out;
    var step = parseInt(String(BK.read("ax-availability", {}).interval || "30").replace(/\D+/g, ""), 10) || 30;
    for (var t = BK.mins(h.open); t + +o.mins <= BK.mins(h.close); t += step) {
      if (o.date === BK.TODAY && t <= BK.mins(BK.NOW)) continue;
      var a = { start: BK.clock(t), mins: +o.mins };
      if (h.breaks.some(function (b) { return overlap({ start: b[0], mins: BK.mins(b[1]) - BK.mins(b[0]) }, a); })) continue;
      if (!BK.clash({ date: o.date, start: a.start, mins: o.mins, staff: o.staff, skip: o.skip })) out.push(a.start);
    }
    return out;
  };
  /* Open days from a date, up to the booking window */
  BK.openDays = function (from) {
    var out = [], ahead = parseInt(BK.read("ax-availability", {}).ahead, 10) || BK.AHEAD;
    for (var i = 0; i <= ahead; i++) { var d = BK.addDays(BK.TODAY, i); if (d >= from && BK.hoursOn(d)) out.push(d); }
    return out;
  };
  /* "First available" picks the first person who is free */
  BK.freeStaff = function (o) { return BK.CREW.filter(function (n) { return BK.member(n) && !BK.member(n).removed && BK.slots(Object.assign({}, o, { staff: n })).indexOf(o.start) > -1; })[0] || null; };

  /* ---- Customers with their history ---- */
  var index = null;
  function realBookings(name) {
    if (!index) { index = {}; for (var d = "2026-10-01"; d <= BK.addDays(BK.TODAY, BK.AHEAD); d = BK.addDays(d, 1)) seedDay(d).forEach(function (b) { (index[b.name] = index[b.name] || []).push(b); }); }
    return index[name] || [];
  }
  /* n service prices that add up to total, or null */
  function pricesFor(n, total) {
    var P = [140, 120, 150, 110, 65, 85, 55], seen = {};
    return (function go(k, left) { if (!k) return left === 0 ? [] : null; if (left < 55 * k || left > 150 * k || seen[k + "|" + left]) return null; for (var i = 0; i < P.length; i++) { var r = go(k - 1, left - P[(i + k) % P.length]); if (r) return [P[(i + k) % P.length]].concat(r); } seen[k + "|" + left] = 1; return null; })(n, total);
  }
  var PRODUCTS = [["Hydra glow serum", 38, "p-hydra-glow.jpg"], ["Vitamin C brightening serum", 44, "p-vitamin-c.jpg"], ["Gentle foaming cleanser", 24, "p-cleanser.jpg"], ["SPF 50 daily sunscreen", 28, "p-spf.jpg"], ["Silk sleep mask", 32, "p-silk-mask.jpg"], ["Rose quartz gua sha set", 36, "p-gua-sha.jpg"]];
  function buildPast(c) {
    var r = rng(c.id), items = [], nb = c.nb, no = c.no, real = c.drawn ? [] : realBookings(c.name).filter(function (b) { return b.status === "completed"; });
    if (real.length > nb) nb = real.length;
    var orderSum = 0, prices = null, orders = [], last = c.visit || c.since + "-15";
    real.forEach(function (b) { if (b.date > last) last = b.date; });
    for (var i = 0; i < no; i++) { var k = r(PRODUCTS.length), two = r(2), ps = [PRODUCTS[k]].concat(two ? [PRODUCTS[(k + 2) % PRODUCTS.length]] : []); orders.push({ ps: ps, amount: ps.reduce(function (s, p) { return s + p[1]; }, 0) }); }
    if (c.drawn) {   // the total is given, so the parts are fitted to it
      if (nb) { var left = no ? Math.max(55 * nb, Math.round((c.spend - 60 * no) / 5) * 5) : c.spend; while (!(prices = pricesFor(nb, left)) && left > 0) left -= 5; prices = prices || []; }
      orderSum = c.spend - (prices || []).reduce(function (s, p) { return s + p; }, 0);
      orders.forEach(function (o, n) { o.amount = n === orders.length - 1 ? orderSum - Math.round(orderSum / no * 100) / 100 * (no - 1) : Math.round(orderSum / no * 100) / 100; });
    }
    var span = Math.max(1, BK.gap(c.since + "-05", last)), day = last;
    var dates = []; for (i = 0; i < nb - real.length; i++) { if (i || real.length) day = BK.addDays(last, -Math.round(span * (i + (real.length ? 1 : 0)) / Math.max(1, nb - real.length + 1)) - r(4)); if (day < c.since + "-01") day = c.since + "-0" + (2 + r(7)); if (BK.dow(day) === 0) day = BK.addDays(day, 1); dates.push(day); }
    dates.forEach(function (d, n) {
      var price = prices ? prices[n] : 0, s = SERVICES.filter(function (x) { return prices ? x.price === price : x.price >= (c.seg === "high-value" ? 120 : 1); }); s = s[prices ? 0 : r(s.length)];
      var b = rec("BK-" + (6000 + (+c.id.slice(3) - 829) * 24 + n), c.name, s.name, d, BK.clock(600 + 30 * r(8)), "completed", BK.CREW.filter(function (x) { return BY_STAFF[x].indexOf(s.name) > -1; })[0] || "Amira Khan", { pay: "paid", cu: c.id, email: c.email, phone: c.phone });
      items.push({ type: "bookings", booking: b, date: b.date });
    });
    real.forEach(function (b) { items.push({ type: "bookings", booking: b, date: b.date }); });
    orders.forEach(function (o, n) {
      var d = !nb && !n ? last : BK.addDays(last, -Math.round(span * (n + 1) / (no + 1)));
      items.push({ type: "orders", title: "Order #" + (1030 - Math.round(BK.gap(d, BK.TODAY) * 0.9)), products: o.ps.map(function (p) { return p[0]; }).join(", "), lines: o.ps, photos: o.ps.map(function (p) { return p[2]; }), date: d, time: BK.clock(560 + r(500)) + " · Store", status: ["Delivered", "success"], amount: o.amount });
    });
    return items.sort(function (a, b) { return b.date.localeCompare(a.date); });
  }
  var pastOf = {};
  function past(c) { return pastOf[c.id] || (pastOf[c.id] = c.own ? [] : buildPast(c)); }
  function bookingItem(b, up) {
    var st = BK.STATUS[b.status];
    return { type: up ? "upcoming" : "bookings", kind: "bookings", booking: b, title: b.service, sub: b.id + " · " + b.mins + " min", date: b.date, time: BK.timeText(b), status: [st[0], st[1] || "neutral"], amount: +b.amount, href: "bk-03-booking.html?id=" + b.id };
  }
  /* Everything a customer has done, newest first; "upcoming" items first */
  BK.history = function (c) {
    if (REAL) return realHistory(c);
    var s = BK.store(), seen = {}, out = [];
    function put(b) { if (seen[b.id]) return; seen[b.id] = 1; b = withPatch(b, s); out.push(bookingItem(b, / ?upcoming/.test(BK.STATUS[b.status][2]))); }
    past(c).forEach(function (x) { if (x.type === "orders") out.push(x); else put(x.booking); });
    realBookings(c.was || c.name).forEach(function (b) { if (!c.drawn || b.status !== "completed" || s.changed[b.id]) put(b); });
    s.added.forEach(function (b) { if (b.cu === c.id) put(b); });
    return out.sort(function (a, b) { return (b.type === "upcoming") - (a.type === "upcoming") || b.date.localeCompare(a.date); });
  };
  var stats = {};
  function withStats(c) {   // visits, orders and spend come from the history itself
    if (c.drawn || c.own) return c;
    if (!stats[c.id]) {
      var h = past(c), last = h[0];
      stats[c.id] = { nb: h.filter(function (x) { return x.type === "bookings"; }).length, no: h.filter(function (x) { return x.type === "orders"; }).length, spend: h.reduce(function (t, x) { return t + (x.booking ? +x.booking.amount : x.amount); }, 0), visit: last ? last.date : "" };
    }
    return Object.assign({}, c, stats[c.id]);
  }
  BK.customers = function () {
    if (REAL) return realCustomers().map(function (c) { return Object.assign({}, c); });
    var s = Object.assign({ added: [], edited: {}, removed: [] }, BK.read("ax-customers", {}));
    return s.added.map(function (c) { return Object.assign({ own: true, nb: 0, no: 0, spend: 0, visit: "", color: "lilac" }, c); }).concat(SEEDS.map(withStats)).filter(function (c) { return s.removed.indexOf(c.id) < 0; }).map(function (c) { var e = s.edited[c.id]; return e ? Object.assign({}, c, e, { edited: true, was: c.name }) : c; });
  };
  BK.seedIds = function () { return SEEDS.map(function (c) { return c.id; }); };
  BK.seedCustomer = function (id) { return SEEDS.filter(function (c) { return c.id === id; })[0] || null; };
  BK.editCustomer = function (id, patch) {
    var s = Object.assign({ added: [], edited: {}, removed: [] }, BK.read("ax-customers", {})), own = s.added.filter(function (c) { return c.id === id; })[0];
    if (REAL && patch.seg) patch = Object.assign({ segSet: patch.seg }, patch);
    if (own) { Object.assign(own, patch); if (REAL) own.name = (own.first + " " + (own.last || "")).trim(); } else s.edited[id] = Object.assign({}, s.edited[id] || {}, patch);
    return BK.write("ax-customers", s);
  };
  BK.customer = function (id) { return BK.customers().filter(function (c) { return c.id === id; })[0] || null; };
  BK.customerByName = function (n) { return BK.customers().filter(function (c) { return c.name === n; })[0] || null; };
  var byName = null;   // same as customerByName, for long lists
  BK.customerCache = function (n) { if (!byName) { byName = {}; BK.customers().reverse().forEach(function (c) { byName[c.name] = c; }); } return byName[n] || null; };
  BK.addCustomer = function (d) {
    if (REAL) d = Object.assign({ since: BK.TODAY.slice(0, 7), joined: BK.TODAY }, d);
    var s = Object.assign({ added: [], edited: {}, removed: [] }, BK.read("ax-customers", {})), max = s.added.reduce(function (m, c) { return Math.max(m, +c.id.slice(3)); }, REAL ? Math.max(1000, +s.last || 0) : 1042);
    if (REAL) s.last = max + 1;
    var c = Object.assign({ id: "CU-" + (max + 1), seg: "new", since: "2026-11", source: "Added manually", birthday: "", notes: "", subscribed: false }, d);
    c.name = (c.first + " " + (c.last || "")).trim(); s.added.unshift(c);
    return BK.write("ax-customers", s) ? c : null;
  };
  BK.avatar = function (c, cls) {
    c = c || { name: "?" }; cls = cls ? " " + cls : "";
    return c.photo ? '<img class="avatar' + cls + '" src="' + BK.esc(c.photo) + '" style="object-position:center top" alt="">' : '<span class="avatar' + cls + " avatar--initials avatar--" + (c.color || "lilac") + '">' + BK.esc(BK.initials(c.name)) + "</span>";
  };

  /* ---- A real account: everything below reads only what the owner saved ----
     now() is worked out once and kept until one of these areas, or the minute, changes. */
  var AREAS = ["ax-bookings", "ax-customers", "ax-staff", "ax-services", "ax-settings", "ax-store", "ax-money"], kept = null;
  function names() { var n = {}, s = BK.read("ax-staff", {}); Object.keys(s).forEach(function (id) { if (s[id].name) n[id] = s[id].name; }); n.owner = ACC.me().full; return n; }
  function staffId(name) { var n = names(), s = BK.read("ax-staff", {}), l = Object.keys(n).filter(function (id) { return n[id] === name; }); return l.filter(function (id) { return !(s[id] && s[id].removed); })[0] || l[0] || ""; }
  function now() {
    var raw = AREAS.map(function (k) { return localStorage.getItem(k); }).concat([BK.NOW, !!(App.store && App.store.orders), !!(window.Money && window.Money.list)]);
    if (kept && raw.every(function (v, i) { return v === kept.raw[i]; })) return kept;
    var s = BK.store(), n = names(), sv = BK.read("ax-services", {}), cu = {}, at = ACC.today() + "T" + BK.NOW, day = at.slice(0, 10), k = { raw: raw, byId: {}, days: {}, byCu: {} };
    (BK.read("ax-customers", {}).added || []).forEach(function (c) { cu[c.id] = c; });
    k.all = s.added.map(function (b) {
      var p = s.changed[b.id], c = cu[b.cu]; b = Object.assign({}, b, p || {}); if (p) b.moved = true;
      if (n[b.sid]) b.staff = n[b.sid]; if (b.svc && sv[b.svc] && sv[b.svc].name) b.service = sv[b.svc].name;
      if (c) { b.name = c.name; b.email = c.email || ""; b.phone = c.phone || ""; }
      if (/^(confirmed|upnext|checkedin)$/.test(b.status) && (b.date < day || b.date === day && b.date + "T" + BK.end(b) <= at)) { b.status = "completed"; b.auto = true; }
      return b;
    }).sort(function (a, b) { return (a.date + a.start).localeCompare(b.date + b.start); });
    var next = k.all.filter(function (b) { return b.date === day && b.status === "confirmed"; })[0]; if (next) next.status = "upnext";
    k.all.forEach(function (b) { k.byId[b.id] = b; (k.days[b.date] = k.days[b.date] || []).push(b); if (b.cu) (k.byCu[b.cu] = k.byCu[b.cu] || []).push(b); });
    return (kept = k);
  }
  /* Every saved booking, earliest first. In the sample: the days that have sample bookings. */
  BK.all = function () {
    if (REAL) return now().all.map(function (b) { return Object.assign({}, b); });
    var out = []; for (var i = FIRST_DAY; i <= BK.AHEAD; i++) out = out.concat(BK.onDay(BK.addDays(BK.TODAY, i))); return out;
  };
  /* Money taken for a booking, and what is left of it after refunds */
  BK.paidFor = function (b) { return b.pay === "paid" || b.pay === "fee" ? +b.amount || 0 : b.pay === "part" ? +b.dep || 0 : b.pay === "refund" || b.pay === "refunded" ? +b.paid || 0 : 0; };
  BK.received = function (b) { return Math.max(0, Math.round((BK.paidFor(b) - (b.pay === "refunded" ? +b.refunded || +b.paid || 0 : 0)) * 100) / 100); };
  function realService(s) {
    var n = names(), gone = BK.read("ax-staff", {}), ym = BK.TODAY.slice(0, 7);
    if (!s.sids) s.sids = (s.staff || []).map(staffId).filter(Boolean);
    s.staff = s.sids.filter(function (id) { return n[id] && !(gone[id] && gone[id].removed); }).map(function (id) { return n[id]; });
    s.questions = s.questions || []; s.desc = s.desc || "";
    s.month = now().all.filter(function (b) { return (b.svc ? b.svc === s.id : b.service === s.name) && b.date.slice(0, 7) === ym && b.status !== "cancelled"; }).length;
  }
  function realStaff(all) {
    var saved = BK.read("ax-staff", {}), me = ACC.me(), k = now(), at = BK.TODAY + "T" + BK.NOW, ym = BK.TODAY.slice(0, 7), sv = BK.services();
    var boss = Object.assign(member("owner", me.full, "Owner", "Owner", "lilac", [], "", { phone: "", since: "", bio: "", can: { "Manage own calendar": true, "See customer contact details": true, "Take payments": true, "Edit services and prices": true } }), saved.owner || {}, { name: me.full, email: me.email, role: "Owner", status: "active", removed: false });
    if (boss.photo === undefined && me.photo) boss.photo = me.photo;
    var list = [boss]; Object.keys(saved).forEach(function (id) { if (id !== "owner" && saved[id].name) list.push(Object.assign({ off: [], can: {}, title: "", sub: "", phone: "", bio: "", since: "" }, saved[id])); });
    list.forEach(function (m) {
      var mine = k.all.filter(function (b) { return b.sid ? b.sid === m.id : b.staff === m.name; }), month = mine.filter(function (b) { return b.date.slice(0, 7) === ym; });
      var next = mine.filter(function (b) { return b.date + "T" + b.start >= at && /upcoming/.test(BK.STATUS[b.status][2]); })[0];
      m.changed = true; m.services = sv.filter(function (s) { return s.sids.indexOf(m.id) > -1; }).map(function (s) { return s.name; });
      m.stats = [month.filter(function (b) { return b.status !== "cancelled"; }).length, 0, month.filter(function (b) { return b.status === "noshow"; }).length];
      m.next = next ? (next.date === BK.TODAY ? "Today" : next.date === BK.addDays(BK.TODAY, 1) ? "Tomorrow" : BK.dayText(next.date)) + " " + next.start : m.status === "invited" ? "Not started" : "None yet";
    });
    return all ? list : list.filter(function (m) { return !m.removed; });
  }
  /* A customer's store orders, when store-data.js is on the page: by ID, then email, then name */
  function ordersOf(c) {
    if (!(App.store && App.store.orders)) return [];
    var k = now(), l = k.orders || (k.orders = App.store.orders()), mail = (c.email || "").toLowerCase();
    return l.filter(function (o) { return o.cu ? o.cu === c.id : mail && o.email ? o.email.toLowerCase() === mail : o.name === c.name; });
  }
  /* Invoices to a customer, when money-data.js is on the page. Drafts are not part of the history. */
  function invoicesOf(c) {
    var M = window.Money; if (!(M && M.list)) return [];
    var k = now(), l = k.invoices || (k.invoices = M.list("inv").filter(function (r) { return !/^(draft|scheduled|cancelled)$/.test(r.status); }));
    return l.filter(function (r) { return r.cu ? r.cu === c.id : r.cust === c.name; });
  }
  function got$(r) { return Math.max(0, (+r.paid || 0) - (+r.refunded || 0)); }
  /* One segment each, as the note on the Customers page says, unless the owner picked one */
  function segment(c) { var from = c.joined || c.since + "-01"; return c.segSet || (c.visit && BK.gap(c.visit, BK.TODAY) > 60 ? "at-risk" : c.spend >= 2000 ? "high-value" : BK.gap(from, BK.TODAY) <= 60 ? "new" : c.nb + c.no > 1 ? "repeat" : "new"); }
  function kept$(o) { var t = App.store.total(o); return o.pay === "Unpaid" ? 0 : Math.max(0, t - (+o.refunded || (o.pay === "Refunded" ? t : 0))); }
  function realCustomers() {
    var k = now(); if (k.people) return k.people;
    var s = BK.read("ax-customers", {}), out = s.removed || [];
    return (k.people = (s.added || []).filter(function (c) { return out.indexOf(c.id) < 0; }).map(function (c) {
      var mine = k.byCu[c.id] || [], done = mine.filter(function (b) { return b.status === "completed"; }), or = ordersOf(c), inv = invoicesOf(c), last = done.map(function (b) { return b.date; }).concat(or.map(function (o) { return o.at.slice(0, 10); })).sort().pop();
      var r = Object.assign({ color: "lilac", since: BK.TODAY.slice(0, 7), source: "Added manually", notes: "", birthday: "" }, c, { own: true, nb: done.length, no: or.length, visit: last || "",
        spend: Math.round((mine.reduce(function (t, b) { return t + BK.received(b); }, 0) + or.reduce(function (t, o) { return t + kept$(o); }, 0) + inv.reduce(function (t, i) { return t + got$(i); }, 0)) * 100) / 100 });
      r.seg = segment(r); return r;
    }));
  }
  function realHistory(c) {
    var out = (now().byCu[c.id] || []).map(function (b) { return bookingItem(Object.assign({}, b), /upcoming/.test(BK.STATUS[b.status][2])); });
    ordersOf(c).forEach(function (o) {
      var tone = { Delivered: "success", Shipped: "info", "Not shipped": "attention", "Ready for pickup": "info" }[o.ful] || "neutral";
      out.push({ type: "orders", title: "Order #" + o.id, products: o.items.map(function (i) { return i.name; }).join(", "), lines: o.items.map(function (i) { return [i.name + (i.qty > 1 ? " × " + i.qty : ""), i.qty * i.price, i.img]; }), photos: o.items.map(function (i) { return i.img; }).filter(Boolean), date: o.at.slice(0, 10), time: o.at.slice(11, 16) + " · Store", status: o.pay === "Unpaid" ? ["Unpaid", "warning"] : [o.ful, tone], amount: App.store.total(o), kept: kept$(o), href: "st-04-order.html?id=" + o.id });
    });
    invoicesOf(c).forEach(function (r) {
      var open = window.Money.open(r), st = window.Money.INV[r.status] || ["neutral", r.status], what = (r.lines || []).map(function (l) { return l.d; }).filter(Boolean).join(", ");
      out.push({ type: open ? "upcoming" : "invoices", kind: "invoices", title: "Invoice " + r.id, sub: what || "Invoice", date: open ? r.due || r.issued : r.paidOn || r.issued, prefix: open && r.due ? "Due " : "", time: "Issued " + BK.dayText(r.issued), status: [st[1], st[0]], amount: +r.total || 0, kept: got$(r), left: open ? window.Money.left(r) : 0, href: "mn-06-invoice.html?id=" + encodeURIComponent(r.id) });
    });
    return out.sort(function (a, b) { return (b.type === "upcoming") - (a.type === "upcoming") || (a.type === "upcoming" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)); });
  }

  /* ---- Messages: nothing can be sent before email is connected, so they are kept as drafts ---- */
  BK.saveMessage = function (to, text) { var l = BK.read("ax-message-drafts", []); l.unshift({ to: to, text: String(text).slice(0, 4000), at: BK.now() }); return BK.write("ax-message-drafts", l.slice(0, 100)); };
  BK.MAIL = "It sends once email is connected.";
})();
