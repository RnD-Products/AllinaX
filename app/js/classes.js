/* ==========================================================================
   BK-12 Classes: New class, Edit class and Import schedule (no Figma frame;
   built from the existing components).
   - Every row holds its class as JSON in [data-class]; row() draws it.
   - #class-dialog       form[data-class-form], used for new and edit
   - #class-import-dialog reads a .csv or .ics file in the browser only
   - #attendees          "View attendees": check in, remove, export, message
   - [data-wait-offer]   moves someone from the waitlist into the class
   Loads after bookings-data.js. Saved in this browser as "ax-classes":
   { list: [class], wait: [{ name, since, color }], rules } (list = every class once one changed)
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, BK = window.BK, REAL = BK.REAL, list = document.getElementById("class-rows");
  if (!list) return;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var TODAY = REAL ? BK.TODAY : "2026-11-27";        // the sample business date used on every screen
  var MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "), DAYS = "Sun Mon Tue Wed Thu Fri Sat".split(" ");
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function mins(t) { var p = t.split(":"); return +p[0] * 60 + +p[1]; }
  function clock(m) { return pad(Math.floor(m / 60)) + ":" + pad(m % 60); }
  function dateOf(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function isoDate(y, m, d) { var x = new Date(y, m - 1, d); return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d ? y + "-" + pad(m) + "-" + pad(d) : ""; }
  function dayLabel(iso) { var d = dateOf(iso); return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()]; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : (/s$/.test(w) ? "es" : "s")); }

  /* ---- Rows ---- */
  function rec(r) { return r._class || (r._class = JSON.parse(r.getAttribute("data-class"))); }
  function rows() { return $$(".class-row", list); }
  function paint(r, c) {
    var left = c.spots - c.booked, n = esc(c.name);
    var badge = left > 0 ? ["success", plural(left, "spot") + " left"] : ["warning", "Full · waitlist " + (c.wait || 0)];
    var sub = [c.instructor || "No instructor yet", c.room || "No room yet", clock(mins(c.start)) + " – " + clock(mins(c.end))].map(esc).join(" · ");
    if (!c.id) c.id = BK.slug(c.name + " " + c.date + " " + c.start);
    r._class = c;
    r.setAttribute("data-class", JSON.stringify(c));
    r.setAttribute("data-tags", (REAL && c.date + "T" + c.end <= BK.TODAY + "T" + BK.NOW ? "past" : "upcoming") + (c.repeat ? " recurring" : ""));
    r.innerHTML = '<span class="date-tile"><span class="t-overline">' + DAYS[dateOf(c.date).getDay()] + '</span><span class="t-title-m">' + dateOf(c.date).getDate() + "</span></span>" +
      '<div class="class-row__text"><span class="t-body-m-medium">' + n + '</span><span class="t-body-s c-muted">' + sub + "</span></div>" +
      '<div class="class-row__cap"><span>' + c.booked + " / " + c.spots + ' booked</span><div class="bar bar--8"><div class="bar__fill' + (left > 0 ? "" : " bar__fill--orange") + '" style="width:' + Math.min(100, Math.floor(c.booked / c.spots * 100)) + '%"></div></div></div>' +
      '<div class="class-row__badge"><span class="badge badge--' + badge[0] + '">' + badge[1] + "</span></div>" +
      '<div class="dropdown" data-dropdown><button class="icon-btn icon-btn--32" type="button" data-dropdown-trigger aria-label="Actions for ' + n + '"><span class="icon i-more" aria-hidden="true"></span></button><div class="dropdown__menu" role="menu">' +
      '<button class="dropdown__item" role="menuitem" type="button" data-class-edit>Edit class</button>' +
      '<button class="dropdown__item" role="menuitem" type="button" data-class-people>View attendees</button>' +
      '<button class="dropdown__item" role="menuitem" type="button" data-class-message>Message attendees</button>' +
      '<div class="dropdown__divider" role="separator"></div><button class="dropdown__item" role="menuitem" type="button" data-class-cancel>Cancel class</button></div></div>';
    App.initDropdowns(r);
  }
  // Keeps the list in date order and the counts and subtitle right
  function settle() {
    var end = $("[data-filter-empty]", list);
    rows().sort(function (a, b) { a = rec(a); b = rec(b); return (a.date + a.start).localeCompare(b.date + b.start); }).forEach(function (r) { list.insertBefore(r, end); });
    if (REAL) { count(); BK.whenEmpty(!rows().length, EMPTY); }
    App.refreshList(list); App.recount();
    var last = rows().map(function (r) { return rec(r).date; }).pop();
    $("[data-class-range]").textContent = last && dateOf(last) - dateOf(TODAY) > 6.5 * 864e5 ? "Until " + dayLabel(last) : "Next 7 days";
  }
  function count() { $$("[data-tag-count]").forEach(function (el) { var n = rows().filter(function (r) { return (" " + r.getAttribute("data-tags") + " ").indexOf(" " + el.getAttribute("data-tag-count") + " ") > -1; }).length; el.textContent = n; el._base = el._start = n; }); }
  var EMPTY = { icon: "i-calendar-20", title: "No classes yet", text: "Add a class with its time and number of spots, or import your schedule from a file.", actions: [{ label: "New class", attrs: "data-class-new", primary: true, icon: "i-plus" }, { label: "Import schedule", attrs: 'data-dialog-open="class-import-dialog"' }], keep: 'a[href="bk-13-packages.html"]' };
  function add(c) {
    var r = document.createElement("div");
    r.className = "class-row"; r.setAttribute("data-row", "");
    paint(r, c); list.appendChild(r);
    return r;
  }
  var ROOMS = REAL ? ["Main location", "Online"] : [];       // these can hold more than one class at a time
  function same(c, o) { return c.room && o.room === c.room && ROOMS.indexOf(c.room) < 0; }
  // The class that shares a room or an instructor at the same time, if any
  function clash(c, skip) {
    return rows().filter(function (r) { return r !== skip; }).map(rec).filter(function (o) {
      return o.date === c.date && mins(c.start) < mins(o.end) && mins(o.start) < mins(c.end) && (same(c, o) || (c.instructor && o.instructor === c.instructor));
    })[0];
  }
  function clashText(c, o) { return (same(c, o) ? c.room : c.instructor) + " is taken by " + o.name + ", " + o.start + " – " + o.end + "."; }

  /* ---- Saved classes, waitlist and rules ---- */
  var KEY = "ax-classes", saved = BK.read(KEY, null), rulesCard = $('section[aria-label="Waitlist rules"]'), waitCard = $('section[aria-label="Waitlist"]'), waitBox = $(".row-list", waitCard), GLOW = "glow-facial-workshop-2026-11-27-18-00";
  var waiting = $$(".wait-row", waitBox).map(function (r) { return { name: $(".t-body-m-medium", r).textContent, since: $(".t-body-s", r).textContent, color: $(".avatar", r).className.replace(/.*avatar--/, "") }; });
  if (REAL) { rows().forEach(function (r) { r.remove(); }); waiting = []; saved = saved || { list: [] }; setup(); }
  rows().forEach(function (r) { var c = rec(r); c.id = BK.slug(c.name + " " + c.date + " " + c.start); });
  function keep() { BK.write(KEY, { list: rows().map(rec), wait: waiting, rules: BK.snapshot(rulesCard) }); }
  function glow() { if (REAL) return waiting.map(function (w) { return find(w.cls); }).filter(Boolean)[0]; return rows().filter(function (r) { return rec(r).id === GLOW; })[0]; }
  function drawWait() {
    var g = glow(), l = g ? queue(rec(g).id) : [];
    waitBox.innerHTML = l.map(function (w, i) { return '<div class="wait-row" data-row><span class="wait-row__rank">#' + (i + 1) + '</span><span class="avatar avatar--36 avatar--initials avatar--' + esc(w.color) + '">' + esc(BK.initials(w.name)) + '</span><div class="person-row__text"><span class="t-body-m-medium">' + esc(w.name) + '</span><span class="t-body-s c-muted">' + esc(w.since) + '</span></div><button class="btn btn--ghost btn--md" type="button" data-wait-offer="' + i + '" aria-label="Offer a spot to ' + esc(w.name) + '">Offer spot</button></div>'; }).join("") || '<p class="t-body-m c-muted" style="padding:16px 0">No one is waiting for a spot.</p>';
    $(".badge", waitCard).textContent = l.length + " waiting";
    if (REAL && !g) $(".card-head__sub", waitCard).textContent = "People waiting for a full class";
    if (g) $(".card-head__sub", waitCard).textContent = rec(g).name + " · " + dayLabel(rec(g).date).split(" ").slice(0, 2).join(" ") + ", " + rec(g).start;
  }
  if (saved) {
    rows().forEach(function (r) { r.remove(); });
    (saved.list || []).forEach(add); waiting = saved.wait || []; BK.restore(rulesCard, saved.rules); drawWait();
    // The chips add up changes to the number printed here
    $$("[data-tag-count]").forEach(function (el) { el.textContent = rows().filter(function (r) { return (" " + r.getAttribute("data-tags") + " ").indexOf(" " + el.getAttribute("data-tag-count") + " ") > -1; }).length; });
    document.addEventListener("DOMContentLoaded", function () { settle(); });
  }
  function queue(id) { return REAL ? waiting.filter(function (w) { return w.cls === id; }) : waiting; }
  /* A real account: the owner's own people, neutral rooms, and the next date of each weekly class */
  function setup() {
    var who = $("#cl-staff"), room = $("#cl-room"), day = BK.addDays(TODAY, 7), p = day.split("-");
    who.innerHTML = '<option value="">Choose a person</option>' + BK.options(BK.CREW, ""); room.innerHTML = BK.options(ROOMS, ROOMS[0]);
    $$("p", $("#class-import-dialog")).forEach(function (t) { t.textContent = t.textContent.replace("2026-12-05", day).replace("12/05/2026", p[1] + "/" + p[2] + "/" + p[0]); });
    var l = saved.list || [], moved = false;
    l.slice().forEach(function (c) {
      if (!c.repeat || c.date >= TODAY) return;
      var next = BK.copy(c); while (next.date < TODAY) next.date = BK.addDays(next.date, 7);
      next.id = BK.slug(next.name + " " + next.date + " " + next.start); next.booked = 0; next.wait = 0; delete next.people;
      c.repeat = false; moved = true; if (!l.some(function (o) { return o.id === next.id; })) l.push(next);
    });
    if (moved) { saved.list = l; BK.write(KEY, saved); }
  }
  rulesCard.addEventListener("change", function () { keep(); App.toast("Waitlist rules saved"); });

  /* ---- Attendees: the same sample people every time, until the list is changed ---- */
  function people(c) {
    if (REAL) return c.people || [];
    if (c.people && c.people.length === c.booked) return c.people;
    var all = BK.customers(), at = BK.hash(c.id) % all.length, out = (c.people || []).slice(0, c.booked), names = {}; waiting.concat(out).forEach(function (w) { names[w.name] = 1; });
    for (var i = 0; out.length < c.booked && i < all.length; i++) { var p = all[(at + i * 7) % all.length]; if (names[p.name]) continue; names[p.name] = 1; out.push({ name: p.name, email: p.email, id: p.id, color: p.color, paid: BK.hash(c.id + p.id) % 6 > 0 }); }
    while (out.length < c.booked) out.push({ name: "Guest " + (out.length + 1), email: "", paid: true });
    return out;
  }
  function find(id) { return rows().filter(function (r) { return rec(r).id === id; })[0]; }
  function change(id, patch) { var r = find(id); paint(r, Object.assign({}, rec(r), patch)); settle(); keep(); return rec(r); }
  function hold(w, c, extra) {
    var before = BK.copy(waiting), old = BK.copy(rec(find(c.id)));
    waiting = waiting.filter(function (x) { return x !== w; });
    var cust = BK.customerByName(w.name), l = people(c).concat([{ name: w.name, email: cust ? cust.email : "", id: cust ? cust.id : "", color: w.color, paid: false, held: true }]);
    change(c.id, { people: l, booked: c.booked + 1, spots: c.spots + (extra ? 1 : 0), wait: queue(c.id).length }); drawWait();
    App.toast("Spot held for " + w.name + " for " + $("#wl-exp").value + ". The offer sends once email is connected.", { duration: 6000, action: "Undo", onAction: function () { waiting = before; change(c.id, old); drawWait(); } });
  }
  waitCard.addEventListener("click", function (e) {
    var b = e.target.closest("[data-wait-offer], [data-remove-row]"); if (!b) return;
    var c = rec(glow()), w = queue(c.id)[$$(".wait-row", waitBox).indexOf(b.closest(".wait-row"))];
    if (c.booked < c.spots) return hold(w, c);
    BK.dialog({ title: c.name + " is full", desc: "Add one extra spot and hold it for " + w.name + "? The class then has " + (c.spots + 1) + " spots.", submit: "Add a spot", wide: false, onSubmit: function () { hold(w, c, true); } }, b);
  });
  /* Real accounts: put one of the customers in the class, or on its waitlist when it is full */
  function adder(c) {
    var inside = people(c).concat(queue(c.id)).map(function (p) { return p.id; }), l = BK.customers().filter(function (p) { return inside.indexOf(p.id) < 0; });
    if (!l.length) return '<div data-adder><p class="t-body-s c-muted">' + (inside.length ? "Every customer is in this class." : 'Add a customer first, then you can add them here. <a class="link" href="cu-03-add.html?state=add">Add a customer</a>') + "</p></div>";
    return '<div class="row gap-6 items-end" data-adder><div class="field flex-1"><label class="field__label" for="cl-join">' + (c.booked < c.spots ? "Add a customer" : "The class is full. Add to the waitlist") + '</label><select class="input select" id="cl-join">' + BK.options([["", "Choose a customer"]].concat(l.map(function (p) { return [p.id, p.name]; })), "") + '</select></div><button class="btn btn--white" type="button" data-join>Add</button></div>';
  }
  function attendees(id, opener) {
    var c = rec(find(id));
    function line(p, i) {
      return '<div class="ro-row"><span class="avatar avatar--36 avatar--initials avatar--' + esc(p.color || "lilac") + '">' + esc(BK.initials(p.name)) + '</span><div class="ro-row__text"><span class="t-body-m-medium">' + (p.id ? '<a href="cu-02-customer.html?id=' + esc(p.id) + '">' + esc(p.name) + "</a>" : esc(p.name)) + '</span><span class="t-body-s c-muted">' + esc(p.held ? "Spot held, waiting for a reply" : p.paid ? "Paid" : REAL && !+c.price ? "Free class" : "Pays at the class") + '</span></div><button class="btn btn--' + (p.here ? "dark" : "white") + ' btn--md" type="button" data-here="' + i + '" aria-pressed="' + !!p.here + '" aria-label="' + esc(p.name) + ' is here">' + (p.here ? "Checked in" : "Check in") + '</button><button class="icon-btn icon-btn--32" type="button" data-out="' + i + '" aria-label="Remove ' + esc(p.name) + ' from the class"><span class="icon i-trash" aria-hidden="true"></span></button></div>';
    }
    function head() { var l = people(c), n = l.filter(function (p) { return p.here; }).length; return dayLabel(c.date) + ", " + c.start + " · " + c.booked + " of " + c.spots + " booked" + (n ? " · " + n + " checked in" : ""); }
    var d = BK.dialog({ title: c.name, desc: head(), cancel: "Close", body: '<div class="ro-list" id="attendees">' + people(c).map(line).join("") + "</div>" + (REAL ? adder(c) : ""), extra: '<button class="btn btn--ghost btn--md btn--icon-left" type="button" style="margin-right:auto" data-csv' + (c.booked ? "" : " hidden") + ">" + '<span class="icon i-download" aria-hidden="true"></span>Export list</button>' }, opener);
    d.addEventListener("click", function (e) {
      var b = e.target.closest("[data-here], [data-out], [data-csv], [data-join]"); if (!b) return;
      var l = BK.copy(people(c)), i;
      if (b.hasAttribute("data-join")) {
        var sel = $("#cl-join", d), p = BK.customer(sel.value); if (!p) { BK.bad(sel, "Choose a customer."); return; }
        if (c.booked < c.spots) { l.push({ name: p.name, email: p.email, id: p.id, color: p.color, paid: false }); c = change(id, { people: l, booked: l.length }); App.toast(p.name + " added to the class"); }
        else { waiting.push({ name: p.name, id: p.id, cls: id, color: p.color, since: "Waiting since " + BK.dayText(BK.TODAY) }); c = change(id, { wait: queue(id).length }); drawWait(); App.toast(p.name + " is on the waitlist"); }
        $("#attendees", d).innerHTML = people(c).map(line).join(""); $(".dialog__desc", d).textContent = head(); $("[data-csv]", d).hidden = !c.booked; $("[data-adder]", d).outerHTML = adder(c); var again = $("#cl-join", d); if (again) again.focus(); return;
      }
      if (b.hasAttribute("data-csv")) { App.downloadCSV(BK.slug(c.name) + "-attendees.csv", [["Name", "Email", "Payment", "Checked in"]].concat(l.map(function (p) { return [p.name, p.email, p.held ? "Spot held" : p.paid ? "Paid" : "Pays at the class", p.here ? "Yes" : "No"]; }))); App.toast(plural(l.length, "attendee") + " exported"); return; }
      if (b.hasAttribute("data-here")) { i = +b.getAttribute("data-here"); l[i].here = !l[i].here; c = change(id, { people: l }); }
      else {
        i = +b.getAttribute("data-out"); var gone = l.splice(i, 1)[0], old = BK.copy(c); c = change(id, { people: l, booked: c.booked - 1 });
        var next = REAL ? queue(id)[0] : id === GLOW && waiting[0];
        if (next && BK.label(rulesCard, "Offer spots automatically").checked) { hold(next, c); c = rec(find(id)); }
        else App.toast(gone.name + " removed from the class", next ? { action: "Offer to " + BK.first(next.name), onAction: function () { hold(next, rec(find(id))); } } : { action: "Undo", onAction: function () { change(id, old); } });
      }
      $("#attendees", d).innerHTML = people(c).map(line).join(""); $(".dialog__desc", d).textContent = head(); if (REAL) { $("[data-adder]", d).outerHTML = adder(c); $("[data-csv]", d).hidden = !c.booked; }
      var f = $('[data-here="' + Math.min(i, c.booked - 1) + '"]', d) || $("[data-dialog-close]", d); if (f) f.focus();
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-class-people], [data-class-message]"); if (!b) return;
    var r = b.closest(".class-row"), c = rec(r), from = $("[data-dropdown-trigger]", r);
    if (!c.booked && !(REAL && b.hasAttribute("data-class-people"))) { App.toast("No one has booked this class yet"); return; }
    if (b.hasAttribute("data-class-people")) { attendees(c.id, from); return; }
    BK.dialog({ title: "Message " + plural(c.booked, "attendee"), desc: c.name + " · " + dayLabel(c.date) + ", " + c.start, submit: "Save message", body: BK.field("Message", "text", '<textarea class="input" rows="4" maxlength="2000" placeholder="Bring a towel and arrive 10 minutes early."></textarea>'),
      onSubmit: function (f) {
        var t = f.elements.text; if (!t.value.trim()) return BK.bad(t, "Write a message first.");
        BK.saveMessage(plural(c.booked, "attendee") + " of " + c.name + ", " + dayLabel(c.date), t.value.trim());
        App.toast("Message saved for " + plural(c.booked, "attendee") + ". " + BK.MAIL, { duration: 5000 });
      } }, from);
  });

  /* ---- New and edit ---- */
  var dlg = $("#class-dialog"), form = $("[data-class-form]"), editing = null;
  function f(n) { return form.elements[n]; }
  function pick(sel, v) {
    if (v && !$$("option", sel).some(function (o) { return o.value === String(v); })) sel.add(new Option(sel.name === "duration" ? v + " min" : v, v));
    sel.value = v;
  }
  function load(c) {
    form.reset(); form._tried = false;
    ["name", "date", "start", "spots", "price"].forEach(function (n) { App.fieldError(f(n), ""); f(n).value = c[n] == null ? "" : c[n]; });
    pick(f("instructor"), c.instructor); App.fieldError(f("instructor"), "");
    pick(f("room"), c.room); pick(f("duration"), mins(c.end) - mins(c.start));
    f("repeat").value = c.repeat ? "weekly" : ""; f("online").checked = c.online !== false;
    $("#class-title").textContent = editing ? "Edit class" : "New class";
    $("[data-class-desc]").textContent = editing ? (c.booked ? plural(c.booked, "person").replace("persons", "people") + " booked. Let them know if the time or room changes." : "No one has booked yet, so you can change anything.") : "Set the time, the room and how many people can join.";
    $("[data-class-submit]").textContent = editing ? "Save changes" : "Add class";
  }
  function blank() { return { name: "", instructor: "", room: REAL ? ROOMS[0] : "Studio 1", date: REAL ? BK.addDays(TODAY, 7) : "2026-12-04", start: "18:00", end: "19:00", spots: 12, booked: 0, price: "", repeat: false, online: true }; }
  load(blank());

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-class-new], [data-class-edit], [data-class-cancel]");
    if (!b) return;
    var r = b.closest(".class-row");
    if (b.hasAttribute("data-class-cancel")) {
      var gone = rec(r), line = waiting;
      if (REAL) waiting = waiting.filter(function (w) { return w.cls !== gone.id; });
      r.remove(); settle(); keep(); drawWait();
      App.toast(gone.name + " cancelled" + (gone.booked ? ". Let the " + plural(gone.booked, "person").replace("persons", "people") + " who booked know." : ""), { duration: 6000, action: "Undo", onAction: function () { waiting = line; list.appendChild(r); settle(); keep(); drawWait(); } });
      return;
    }
    editing = r; load(r ? rec(r) : blank());
    App.openDialog("class-dialog", r ? $("[data-dropdown-trigger]", r) : b);
  });

  form.addEventListener("app:submit", function (e) {
    e.preventDefault();
    var old = editing ? rec(editing) : blank(), spots = +f("spots").value, price = f("price").value.trim(), end = mins(f("start").value) + +f("duration").value;
    var c = { name: f("name").value.trim(), instructor: f("instructor").value, room: f("room").value, date: f("date").value, start: f("start").value, end: clock(end), spots: spots,
      booked: old.booked, wait: old.wait || 0, price: price, repeat: f("repeat").value === "weekly", online: f("online").checked };
    function bad(n, msg) { App.fieldError(f(n), msg); f(n).focus(); }
    if (c.date < TODAY) return bad("date", "Pick " + dayLabel(TODAY) + " or later.");
    if (end > 1440) return bad("start", "The class must end before midnight.");
    if (!(spots >= 1 && spots <= 500) || spots % 1) return bad("spots", "Enter a whole number from 1 to 500.");
    if (spots < c.booked) return bad("spots", c.booked + " people have already booked.");
    if (price && !/^\d+(\.\d{1,2})?$/.test(price)) return bad("price", "Enter a price like 25 or 25.50.");
    var o = clash(c, editing);
    if (o) return bad("start", clashText(c, o));
    c.id = old.id || ""; if (old.people) c.people = old.people;
    if (!c.id) { c.id = BK.slug(c.name + " " + c.date + " " + c.start); while (find(c.id)) c.id += "-2"; }
    if (editing) paint(editing, c); else add(c);
    App.closeDialog(dlg); settle(); keep(); if (REAL || c.id === GLOW) drawWait();
    App.toast(editing ? c.name + " updated" : c.name + " added · " + dayLabel(c.date) + ", " + c.start);
  });

  /* ---- Import schedule ---- */
  var imp = $("#class-import-dialog"), zone = $("[data-dropzone]", imp), input = $("input[type=file]", imp), title = $("[data-dropzone-title]", imp), hint = $("[data-dropzone-hint]", imp), preview = $("[data-class-preview]", imp);
  var T0 = title.textContent, H0 = hint.textContent, found = null, load_id = 0;
  var SAMPLE = "Class,Date,Start,End,Instructor,Room,Spots\nMorning flow,2026-12-04,08:00,09:00,Jonas Weber,Studio 2,14\nBrow shaping basics,2026-12-05,10:00,11:30,Tessa Brooks,Studio 1,8\nGua sha at home,2026-12-07,18:00,19:00,Amira Khan,Studio 1,10\nEvening stretch,2026-12-02,18:30,19:30,Jonas Weber,Studio 3,12\nAutumn skin reset,2026-11-20,18:00,19:00,Amira Khan,Studio 1,10";

  function table(text) {
    var out = [], row = [], cur = "", q = false;
    text = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n");
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === "," || ch === "\n") { row.push(cur.trim()); cur = ""; if (ch === "\n") { out.push(row); row = []; } }
      else cur += ch;
    }
    row.push(cur.trim()); out.push(row);
    return out.filter(function (r) { return r.join(""); });
  }
  function readDate(s) {
    var m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) return isoDate(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s))) return isoDate(+m[3], +m[1], +m[2]);   // month first
    if ((m = /^(?:[a-z]{3,9},? )?(\d{1,2}) ([a-z]{3})[a-z]* (\d{4})$/i.exec(s))) return isoDate(+m[3], MONTHS.map(function (x) { return x.toLowerCase(); }).indexOf(m[2].toLowerCase()) + 1, +m[1]);
    return "";
  }
  function readTime(s) {
    var m = /^(\d{1,2})(?::(\d{2}))?(?::\d{2})? ?([ap]m)?$/i.exec(s);
    if (!m || (!m[2] && !m[3])) return "";
    var h = +m[1], n = +(m[2] || 0);
    if (m[3]) { if (h < 1 || h > 12) return ""; h = h % 12 + (/p/i.test(m[3]) ? 12 : 0); }
    return h < 24 && n < 60 ? clock(h * 60 + n) : "";
  }
  function make(o) {
    if (!o.name || !o.date || !o.start) return null;
    var end = o.end && mins(o.end) > mins(o.start) ? o.end : clock(Math.min(1439, mins(o.start) + 60));
    var spots = parseInt(o.spots, 10);
    return { name: o.name.slice(0, 80), date: o.date, start: o.start, end: end, instructor: (o.instructor || "").slice(0, 60), room: (o.room || "").slice(0, 60), spots: spots >= 1 && spots <= 500 ? spots : 12, booked: 0, wait: 0, price: "", repeat: !!o.repeat, online: true };
  }
  function fromCSV(text) {
    var t = table(text), head = (t.shift() || []).map(function (h) { return h.toLowerCase(); });
    function col(names) { for (var i = 0; i < head.length; i++) if (names.indexOf(head[i]) > -1) return i; return -1; }
    var at = { name: col(["class", "class name", "name", "title"]), date: col(["date", "day", "start date"]), start: col(["start", "start time", "time"]), end: col(["end", "end time"]), instructor: col(["instructor", "teacher", "staff"]), room: col(["room", "location", "studio"]), spots: col(["spots", "capacity", "places"]) };
    if (at.name < 0 || at.date < 0 || at.start < 0) return null;
    return t.map(function (r) { function v(k) { return at[k] > -1 ? r[at[k]] || "" : ""; } return make({ name: v("name"), date: readDate(v("date")), start: readTime(v("start")), end: readTime(v("end")), instructor: v("instructor"), room: v("room"), spots: v("spots") }); });
  }
  function fromICS(text) {
    if (!/BEGIN:VCALENDAR/i.test(text)) return null;
    var lines = text.replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n"), out = [], ev = null;
    function when(v) {
      var m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)\d\d(Z?)$/.exec(v);
      if (!m) return null;                                     // all-day events have no class time
      if (!m[6]) return { date: isoDate(+m[1], +m[2], +m[3]), time: readTime(m[4] + ":" + m[5]) };
      var d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]));
      return { date: isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate()), time: pad(d.getHours()) + ":" + pad(d.getMinutes()) };
    }
    lines.forEach(function (l) {
      var i = l.indexOf(":"), k = l.slice(0, i).split(";")[0].toUpperCase(), v = l.slice(i + 1).trim();
      if (/^BEGIN:VEVENT/i.test(l)) ev = {};
      else if (/^END:VEVENT/i.test(l) && ev) { var s = ev.s || {}, e = ev.e || {}; out.push(make({ name: ev.name, date: s.date, start: s.time, end: e.date === s.date ? e.time : "", room: ev.room, repeat: ev.repeat })); ev = null; }
      else if (ev) {
        var plain = v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1");
        if (k === "SUMMARY") ev.name = plain; if (k === "LOCATION") ev.room = plain; if (k === "DTSTART") ev.s = when(v); if (k === "DTEND") ev.e = when(v); if (k === "RRULE") ev.repeat = /FREQ=WEEKLY/i.test(v);
      }
    });
    return out;
  }
  function reset() { load_id++; found = null; zone.classList.remove("has-file", "is-error", "is-over"); title.textContent = T0; hint.textContent = H0; input.value = ""; preview.hidden = true; preview.textContent = ""; }
  function fail(name, msg) { found = null; preview.hidden = true; zone.classList.remove("has-file"); zone.classList.add("is-error"); title.textContent = name; hint.textContent = msg; }
  function take(name, text) {
    var ics = /\.ics$/i.test(name), all = ics ? fromICS(text) : fromCSV(text);
    if (!all) return fail(name, ics ? "This isn't a calendar file we can read." : "Add a header row with Class, Date and Start.");
    if (all.length > 500) return fail(name, "That's more than 500 classes. Split the file and try again.");
    var good = all.filter(Boolean);
    if (!good.length) return fail(name, "No classes found. Each one needs a name, a date and a start time.");
    found = { good: good, unread: all.length - good.length };
    zone.classList.remove("is-error"); zone.classList.add("has-file");
    title.textContent = name; hint.textContent = plural(good.length, "class") + " found · choose another file to replace";
    preview.innerHTML = good.slice(0, 3).map(function (c) { return '<div class="kv"><span>' + esc(c.name) + "</span><span>" + dayLabel(c.date) + ", " + c.start + "</span></div>"; }).join("") + (good.length > 3 ? '<p class="t-body-s c-muted">and ' + (good.length - 3) + " more</p>" : "");
    preview.hidden = false;
  }
  function read(file) {
    if (!file) return;
    if (!/\.(csv|ics)$/i.test(file.name)) return fail(file.name, "Choose a .csv or .ics file.");
    if (file.size > 2097152) return fail(file.name, "That file is over 2 MB.");
    var id = ++load_id, rd = new FileReader();
    rd.onload = function () { if (id === load_id) take(file.name, String(rd.result)); };
    rd.onerror = function () { if (id === load_id) fail(file.name, "We couldn't read that file. Try again."); };
    rd.readAsText(file);
  }
  input.addEventListener("change", function () { read(input.files[0]); });
  ["dragenter", "dragover"].forEach(function (t) { zone.addEventListener(t, function (e) { e.preventDefault(); zone.classList.add("is-over"); }); });
  ["dragleave", "drop"].forEach(function (t) { zone.addEventListener(t, function () { zone.classList.remove("is-over"); }); });
  zone.addEventListener("drop", function (e) { e.preventDefault(); read(e.dataTransfer.files[0]); });
  $("[data-class-sample]", imp).addEventListener("click", function () { load_id++; take("sample-schedule.csv", SAMPLE); });
  if (REAL) $("[data-class-sample]", imp).remove();
  imp.addEventListener("close", reset);
  $("[data-class-import]", imp).addEventListener("click", function () {
    if (!found) { zone.classList.add("is-error"); hint.textContent = "Choose a file first, or drop one here."; input.focus(); return; }
    var skipClash = $("[data-class-skip]", imp).checked, n = { past: 0, same: 0, clash: 0 }, added = [];
    found.good.forEach(function (c) {
      if (c.date < TODAY) { n.past++; return; }
      if (rows().some(function (r) { var o = rec(r); return o.name === c.name && o.date === c.date && o.start === c.start; })) { n.same++; return; }
      if (skipClash && clash(c)) { n.clash++; return; }
      added.push(add(c));
    });
    var why = [plural(added.length, "class") + " imported"];
    if (n.clash) why.push(n.clash + " skipped (clash)"); if (n.past) why.push(n.past + " in the past"); if (n.same) why.push(n.same + " already listed"); if (found.unread) why.push(found.unread + " not readable");
    App.closeDialog(imp); settle(); if (added.length) keep();
    App.toast(why.join(" · "), added.length ? { action: "Undo", onAction: function () { added.forEach(function (r) { r.remove(); }); settle(); keep(); } } : null);
  });
})();
