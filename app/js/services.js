/* ==========================================================================
   Services: BK-05 (cards), BK-06 (editor) and BK-06b (details)
   Loads after bookings-data.js. Saved in this browser as "ax-services".
   - bk-05: [data-service-sort], online switches, new and changed cards, archived list
   - bk-06-service.html?id=lash-lift edits that service, ?new=1 adds one
   - bk-06b-service-details.html?id=lash-lift shows it
   Without ?id both pages show Hydrafacial, the designed service.
   In a real account the cards, staff list and numbers come only from BK; ?new=1&then=booking
   goes back to New booking with the service picked.
   [data-service-duplicate] [data-service-archive] [data-service-book] [data-intake-add]
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, BK = window.BK, REAL = BK.REAL, $ = BK.$, $$ = BK.$$, esc = BK.esc;
  var ICONS = { facials: "i-sparkles-20 icon--20 icon--flip-y", massage: "i-user-20 icon--20", brows: "i-eye-20 icon--20", nails: "i-star-20 icon--20" };
  var COLORS = { "Nina Brooks": "orange", "Tom Alvarez": "lilac" };
  function icon(s) { return '<span class="icon ' + (ICONS[s.cat] || "i-sparkles-20 icon--20 icon--flip-y") + '" aria-hidden="true"></span>'; }
  function face(n) { if (REAL) return BK.staffAvatar(BK.member(n) || { name: n }, 40).replace("avatar--40", ""); return n === "Maya Chen" ? '<img class="avatar" src="assets/img/avatar-maya.png" alt="">' : '<span class="avatar avatar--initials avatar--' + (COLORS[n] || "lilac") + '">' + esc(BK.initials(n)) + "</span>"; }
  function edit(s) { return "bk-06-service.html?id=" + encodeURIComponent(s.id); }
  function view(s) { return "bk-06b-service-details.html?id=" + encodeURIComponent(s.id); }
  function cents(n) { return "$" + (+n || 0).toFixed(2); }
  function booked(s) { return s.online ? s.month + " this month" : "Not on booking page"; }
  function deposit(s) { return s.depType === "No deposit" || !+s.dep ? "" : s.depType === "Percentage" ? s.pct + "%" : BK.price(s.dep); }
  function backup() { return ["ax-services", BK.read("ax-services", null)]; }

  /* ---- BK-05 ---- */
  var grid = $("#service-grid");
  if (REAL && grid && !BK.services(true).length) {
    BK.emptyPage({ icon: "i-sparkles-30", title: "No services yet", text: "Add what you offer with its length and price, then you can take bookings for it.", actions: [{ label: "Add your first service", href: "bk-06-service.html?new=1", primary: true, icon: "i-plus" }] }); return;
  }
  if (grid) {
    if (REAL) $$("article", grid).forEach(function (c) { c.remove(); });
    var end = $(".add-card", grid), sort = $("[data-service-sort]");
    var cardHTML = function (s) {
      var tile = function (k, v) { return '<div class="meta-tile"><span class="t-overline meta-tile__label">' + k + '</span><span class="meta-tile__value">' + esc(v) + "</span></div>"; };
      return '<div class="service-card__top"><span class="icon-circle icon-circle--44">' + icon(s) + '</span><label class="online-switch"><span data-toggle-label data-on="Online" data-off="Hidden">' + (s.online ? "Online" : "Hidden") + '</span><input class="toggle" type="checkbox" data-card-toggle' + (s.online ? " checked" : "") + ' aria-label="Show on booking page"></label></div>' +
        '<div class="service-card__text"><h2 class="t-title-s"><a class="service-card__link" href="' + view(s) + '">' + esc(s.name) + '</a></h2><p class="service-card__desc">' + esc(s.desc) + "</p></div>" +
        '<div class="meta-tiles">' + tile("Duration", s.mins + " min") + tile("Price", BK.price(s.price)) + tile("Deposit", deposit(s) || "None") + "</div>" +
        '<div class="service-card__staff"><span class="staff-stack" aria-hidden="true">' + s.staff.map(face).join("") + '</span><span class="t-body-s c-muted">' + (s.staff.length ? "With " + esc(s.staff.join(", ")) : "No one selected yet") + "</span></div>" +
        '<div class="service-card__footer"><div><span class="badge badge--' + BK.cat(s.cat).tone + '">' + esc(BK.cat(s.cat).name) + '</span><span class="t-body-s c-muted">' + booked(s) + '</span></div><a class="btn btn--white btn--md btn--icon-left" href="' + edit(s) + '" aria-label="Edit ' + esc(s.name) + '"><span class="icon i-settings" aria-hidden="true"></span>Edit</a></div>';
    };
    var seen = {};
    $$("article", grid).forEach(function (c) {
      var s = BK.service(BK.slug($("h2", c).textContent));
      seen[s.id] = true;
      if (s.archived) { c.remove(); return; }
      c.setAttribute("data-id", s.id);
      if (s.changed) { c.innerHTML = cardHTML(s); c.setAttribute("data-tags", s.cat); c.classList.toggle("is-off", !s.online); }
      else { $(".service-card__link", c).href = view(s); $(".service-card__footer a", c).href = edit(s); }
    });
    BK.services().forEach(function (s) {
      if (seen[s.id]) return;
      var c = document.createElement("article"); c.className = "card card--p24 service-card" + (s.online ? "" : " is-off");
      c.setAttribute("data-tags", s.cat); c.setAttribute("data-card", ""); c.setAttribute("data-id", s.id); c.innerHTML = cardHTML(s);
      grid.insertBefore(c, end); App.init(c);
    });
    var order = function () {
      var by = sort.value, l = $$("article", grid).map(function (c) { return { c: c, s: BK.service(c.getAttribute("data-id")) }; });
      // "Most booked" is the default and keeps the designed order on load. Featured services come first.
      l.sort(function (a, b) { return by === "name" ? a.s.name.localeCompare(b.s.name) : by === "price" ? a.s.price - b.s.price : (b.s.feature ? 1 : 0) - (a.s.feature ? 1 : 0) || (b.s.online ? b.s.month : 0) - (a.s.online ? a.s.month : 0); });
      l.forEach(function (x) { grid.insertBefore(x.c, end); });
    };
    sort.addEventListener("change", order);
    if (REAL || BK.services().some(function (s) { return s.feature; })) order();
    grid.addEventListener("change", function (e) {
      if (!e.target.matches("[data-card-toggle]")) return;
      var c = e.target.closest("article"), id = c.getAttribute("data-id");
      BK.saveService(id, { online: e.target.checked });
      var s = BK.service(id);
      $(".service-card__footer .t-body-s", c).textContent = booked(s);
      App.toast(s.name + (s.online ? " is bookable online" : " is hidden from the booking page"));
    });
    BK.archived(grid, BK.services(true).filter(function (s) { return s.archived; }).map(function (s) { return { id: s.id, name: s.name, sub: s.mins + " min · " + BK.price(s.price) }; }), "service", function (id) {
      var before = backup(); BK.saveService(id, { archived: false, online: false }); BK.go("bk-05-services.html", BK.service(id).name + " restored. It stays hidden until you put it online.", before);
    });
    return;
  }

  /* ---- BK-06 and BK-06b: which service ---- */
  var form = $("#service-form"), adding = !!form && BK.param("new") === "1", id = BK.param("id") || (REAL ? "" : "hydrafacial");
  var service = adding ? { id: "", name: "", cat: BK.cats()[0].id, mins: 60, buf: 10, price: 0, depType: "No deposit", dep: 0, bal: "At the appointment", staff: [REAL ? BK.member("owner").name : "Maya Chen"], notice: "4 hours", ahead: "60 days ahead", online: true, approval: false, addons: !REAL, feature: false, month: 0, desc: "", questions: [], own: true } : BK.service(id);
  if (REAL && !service) { BK.emptyPage({ icon: "i-sparkles-30", title: id ? "Service not found" : "Pick a service", text: id ? "This service is no longer in your list." : "Open a service from your list to see its details.", actions: [{ label: "Open services", href: "bk-05-services.html", primary: true }] }); return; }
  if (REAL && form) (function () {   // your own team, not the drawn people
    $("[data-check-count]", form).innerHTML = BK.staff().map(function (m) { return '<label class="row gap-7" style="min-height:68px;cursor:pointer"><input class="checkbox checkbox--ink" type="checkbox" aria-label="' + esc(m.name) + '">' + face(m.name) + '<span class="stack gap-1 flex-1"><span class="t-body-m-medium">' + esc(m.name) + '</span><span class="t-body-s c-muted">' + esc(m.title || m.role) + '</span></span><span class="t-body-s c-muted">Uses service price</span></label>'; }).join("");
    BK.label(form, "Offer add-ons").closest("label").querySelector(".toggle-row__sub").textContent = "Let customers add extras to this booking";
    if (adding) document.title = "New service · Bookings · AllinaX";
  })();
  if (!service) { window.location.replace("bk-05-services.html"); return; }
  var fill = adding || !!BK.param("id") || service.changed;
  function section(label) { return $('section[aria-label="' + label + '"]'); }

  $$("[data-service-duplicate]").forEach(function (b) {
    if (adding) { b.hidden = true; return; }
    b.addEventListener("click", function () {
      var before = backup(), c = BK.duplicateService(service);
      if (c) BK.go(edit(c), "Copy made. It stays hidden until you put it online.", before);
    });
  });
  $$("[data-service-archive]").forEach(function (b) {
    if (adding) { b.closest("section").hidden = true; return; }
    if (service.archived) {
      b.lastChild.nodeValue = "Restore service"; $(".icon", b).className = "icon i-plus";
      $("h2", b.closest("section")).textContent = "Archived service"; $(".card-head__sub", b.closest("section")).textContent = "Hidden from booking. Past bookings stay.";
    }
    b.addEventListener("click", function () {
      var before = backup();
      if (service.archived) { BK.saveService(service.id, { archived: false, online: false }); BK.go("bk-05-services.html", service.name + " restored", before); }
      else { BK.saveService(service.id, { archived: true }); BK.go("bk-05-services.html", service.name + " archived", before); }
    });
  });
  $$("[data-service-book]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (!service.id) { App.toast("Save the service first, then you can book it."); return; }
      if (service.archived) { App.toast("Restore this service before you book it."); return; }
      window.location.href = "bk-04-new.html?service=" + encodeURIComponent(service.id);
    });
  });
  function questionInfo(q) {
    var p = BK.policies().questions.filter(function (x) { return x.q === q; })[0];
    return q === "Skin type and allergies" ? "2 questions · required" : "1 question · " + (p && p.req ? "required" : "optional");
  }
  function status(s) { return s.archived ? ["Archived", ""] : s.online ? ["Live", " badge--success"] : ["Hidden", ""]; }

  /* ---- BK-06b ---- */
  if (!form) {
    $('.page-header__actions a[href="bk-06-service.html"]').href = edit(service);
    if (!fill) return;
    document.title = document.title.replace("Hydrafacial", service.name);
    var S = service, dl = function (k, v) { return '<div class="ro-field"><dt>' + k + "</dt><dd>" + esc(v) + "</dd></div>"; };
    var onoff = function (sec, title, on) { $$(".ro-row", section(sec)).forEach(function (r) { if ($(".t-body-m-medium", r).textContent !== title) return; var b = $(".badge", r); b.className = "badge" + (on ? " badge--success" : ""); b.textContent = on ? "On" : "Off"; }); };
    var d = $$(".ro-grid", section("Basics"));
    d[0].innerHTML = dl("Service name", S.name) + dl("Category", BK.cat(S.cat).name); d[1].innerHTML = dl("Description", S.long || S.desc || "No description yet");
    $(".ro-grid", section("Duration and pricing")).innerHTML = dl("Duration", S.mins + " min") + dl("Buffer after", S.buf ? S.buf + " min" : "None") + dl("Price", +S.price ? cents(S.price) : "Free") + dl("Deposit", S.depType) + dl("Deposit amount", S.depType === "No deposit" ? "None" : S.depType === "Percentage" ? S.pct + "%" : cents(S.dep)) + dl("Balance due", S.bal);
    var who = section("Who can perform this"), n = S.staff.length;
    $(".badge", who).textContent = n + " staff";
    $(".card-head__sub", who).textContent = !n ? "No one is selected, so it can't be booked" : n === 1 ? "Customers book with " + BK.first(S.staff[0]) : n === 2 ? "Customers can pick either of them, or “first available”" : "Customers can pick any of them, or “first available”";
    $(".ro-list", who).innerHTML = S.staff.map(function (x) { var t = BK.serviceStaff.filter(function (y) { return y[0] === x; })[0]; return '<div class="ro-row">' + face(x) + '<div class="ro-row__text"><span class="t-body-m-medium">' + esc(x) + '</span><span class="t-body-s c-muted">' + esc(t ? t[1] : "Staff") + '</span></div><span class="t-body-s c-muted">Uses service price</span></div>'; }).join("");
    $(".ro-grid", section("Booking rules")).innerHTML = dl("Minimum notice", S.notice) + dl("Book up to", S.ahead);
    onoff("Booking rules", "Bookable online", S.online); onoff("Booking rules", "Require approval", S.approval); onoff("Booking rules", "Offer add-ons", S.addons);
    onoff("Status", "Show on booking page", S.online); onoff("Status", "Feature at the top", S.feature);
    var st = $(".card-head .badge", section("Status")); st.textContent = status(S)[0]; st.className = "badge" + status(S)[1];
    preview(section("Booking page preview"), S);
    var month = section("This month"), tiles = $$(".ro-tile .t-body-m-medium", month);
    $(".card-head__sub", month).textContent = S.name + " · " + BK.monthText(BK.TODAY);
    tiles[0].textContent = S.month; tiles[1].textContent = S.month && S.price ? BK.price(S.month * S.price) : "$0"; tiles[2].textContent = S.month ? (S.id === "hydrafacial" ? "4.9" : (4.6 + (BK.hash(S.id) % 4) / 10).toFixed(1)) : "–";
    if (REAL) { tiles[1].textContent = BK.price(BK.inMonth(BK.TODAY.slice(0, 7)).reduce(function (t, b) { return t + (b.svc === S.id ? BK.received(b) : 0); }, 0)).replace("Free", "$0"); tiles[2].textContent = "–"; }
    var box = $(".inset-box", section("Intake questions")), html = box.outerHTML;
    if (!S.questions.length) { var none = document.createElement("p"); none.className = "t-body-m c-muted"; none.textContent = "No questions for this service."; box.replaceWith(none); }
    else {
      S.questions.slice(1).reverse().forEach(function (q) { box.insertAdjacentHTML("afterend", html); fillQ(box.nextElementSibling, q); });
      fillQ(box, S.questions[0]);
    }
    return;
  }
  function fillQ(row, q) { $(".t-body-m-medium", row).textContent = q; $(".t-body-s", row).textContent = questionInfo(q); }
  /* The booking page preview has the same parts on both pages */
  function preview(root, s) {
    var title = $$(".t-title-s", root), sub = $(".t-body-s.c-muted", root), dep = $(".badge", root);
    title[0].textContent = s.name || "Service name"; title[1].textContent = BK.price(s.price);
    sub.textContent = s.mins + " min" + (s.staff.length ? " · with " + s.staff[0] : "");
    $(".t-body-m.c-muted", root).textContent = s.long || s.desc || "Your description shows here.";
    dep.hidden = !deposit(s); dep.textContent = deposit(s) + " deposit";
    $(".icon-circle", root).innerHTML = icon(s);
  }

  /* ---- BK-06 ---- */
  var f = {}; ["name", "cat", "desc", "dur", "buf", "price", "dep", "depamt", "bal", "notice", "ahead"].forEach(function (k) { f[k] = $("#sv-" + k); });
  var people = $$("[data-check-count] input", form), rows = $("#intake-rows"), tpl = $("#tpl-intake"), live = section("Booking page preview");
  var on1 = BK.label(form, "Bookable online"), on2 = BK.label(form, "Show on booking page"), approval = BK.label(form, "Require approval"), addons = BK.label(form, "Offer add-ons"), feature = BK.label(form, "Feature at the top");
  var questions = service.questions.slice();
  // The category list can be edited on the Services page
  if (fill || BK.read("ax-service-categories", null)) f.cat.innerHTML = BK.options(BK.cats().map(function (c) { return c.name; }), BK.cat(service.cat).name);
  function num(v) { v = String(v).replace(/[$,%\s]/g, ""); return /^\d+(\.\d{1,2})?$/.test(v) ? parseFloat(v) : v === "" || /^free$/i.test(v) ? 0 : NaN; }
  function depField() {
    var none = f.dep.value === "No deposit", l = $('label[for="sv-depamt"]');
    f.depamt.disabled = none; if (none) { f.depamt.value = ""; App.fieldError(f.depamt, ""); }
    l.textContent = f.dep.value === "Percentage" ? "Deposit, % of price" : "Deposit amount";
  }
  function data() {
    var price = num(f.price.value), amt = num(f.depamt.value), type = f.dep.value, cat = BK.cats().filter(function (c) { return c.name === f.cat.value; })[0] || BK.cats()[0];
    var text = f.desc.value.trim();
    return { name: f.name.value.trim(), cat: cat.id, desc: service.long && text === service.long ? service.desc : text, long: service.long && text === service.long ? service.long : "", mins: parseInt(f.dur.value, 10), buf: parseInt(f.buf.value, 10) || 0, price: price, depType: type,
      dep: type === "No deposit" ? 0 : type === "Percentage" ? Math.round(price * amt) / 100 : amt, pct: type === "Percentage" ? amt : 0, bal: f.bal.value, staff: people.filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute("aria-label"); }),
      notice: f.notice.value, ahead: f.ahead.value, online: on1.checked, approval: approval.checked, addons: addons.checked, feature: feature.checked, questions: questions.slice() };
  }
  function drawQuestions() {
    $$("[data-row]", rows).forEach(function (r) { r.remove(); });
    questions.forEach(function (q) { var r = tpl.content.firstElementChild.cloneNode(true); fillQ(r, q); r.setAttribute("data-q", q); $("button", r).setAttribute("aria-label", "Remove " + q); rows.insertBefore(r, tpl); });
  }
  function draw() {
    var s = data(); if (isNaN(s.price)) s.price = 0; if (isNaN(s.dep)) s.dep = 0;
    preview(live, s);
    var st = $(".card-head .badge", section("Status")), v = status({ online: s.online, archived: service.archived }); st.textContent = adding ? "New" : v[0]; st.className = "badge" + (adding ? "" : v[1]);
    people.forEach(function (c) { c.closest("label").lastElementChild.textContent = c.checked ? "Uses service price" : "Not available"; });
  }
  if (fill) {
    var s0 = service;
    if (!adding) document.title = document.title.replace("Hydrafacial", s0.name);
    f.name.value = s0.name; f.desc.value = s0.long || s0.desc; BK.pick(f.dur, s0.mins + " min"); BK.pick(f.buf, s0.buf ? s0.buf + " min" : "None");
    f.price.value = cents(s0.price); f.dep.value = s0.depType; f.depamt.value = s0.depType === "Percentage" ? s0.pct + "%" : cents(s0.dep); f.bal.value = s0.bal; BK.pick(f.notice, s0.notice); BK.pick(f.ahead, s0.ahead);
    people.forEach(function (c) { c.checked = s0.staff.indexOf(c.getAttribute("aria-label")) > -1; });
    on1.checked = on2.checked = s0.online; approval.checked = s0.approval; addons.checked = s0.addons; feature.checked = s0.feature;
    if (questions.join() !== "Skin type and allergies") drawQuestions();
    App.init(form); if (people[0]) people[0].dispatchEvent(new Event("change", { bubbles: true }));
    depField(); draw();
    if (adding) { var save = $('button[form="service-form"]'); save.lastChild.nodeValue = "Add service"; }
  }
  form.addEventListener("change", function (e) {
    if (e.target === on1) on2.checked = on1.checked;
    if (e.target === on2) on1.checked = on2.checked;
    if (e.target === f.dep) { depField(); if (!f.depamt.disabled) { var p = num(f.price.value) || 0; f.depamt.value = f.dep.value === "Percentage" ? "25%" : cents(Math.min(p, 20)); } }
    draw();
  });
  form.addEventListener("input", draw);
  rows.addEventListener("click", function (e) {
    var b = e.target.closest("[data-intake-remove]"); if (!b) return;
    var r = b.closest("[data-row]"), q = r.getAttribute("data-q"), i = questions.indexOf(q);
    questions.splice(i, 1); drawQuestions();
    App.toast("Question removed", { action: "Undo", onAction: function () { questions.splice(i, 0, q); drawQuestions(); } });
  });
  $("[data-intake-add]").addEventListener("click", function (e) {
    var all = (REAL ? [] : [{ q: "Skin type and allergies" }]).concat(BK.policies().questions).filter(function (x) { return questions.indexOf(x.q) < 0; });
    if (!all.length) { App.toast("Every question is already attached", { action: "Add a question", onAction: function () { window.location.href = "bk-08-policies.html"; } }); return; }
    BK.dialog({ title: "Attach a question", desc: "Pick from your intake questions. You can write new ones under Policies.", submit: "Attach",
      body: '<div class="stack gap-4">' + all.map(function (x) { return '<label class="check-tile"><input class="checkbox checkbox--ink" type="checkbox" name="q" value="' + esc(x.q) + '"><span class="check-tile__text"><span class="t-body-m-medium">' + esc(x.q) + '</span><span class="t-body-s c-muted">' + questionInfo(x.q) + "</span></span></label>"; }).join("") + "</div>",
      onSubmit: function (fm, dlg) {
        var l = $$("input:checked", fm).map(function (i) { return i.value; });
        if (!l.length) { dlg.note("Pick at least one question."); return false; }
        questions = questions.concat(l); drawQuestions(); App.toast(BK.plural(l.length, "question") + " attached. Save changes to keep " + (l.length > 1 ? "them." : "it."));
      } }, e.currentTarget);
  });
  form.addEventListener("app:submit", function (e) {
    e.preventDefault();
    var d = data(), twin = BK.service(d.name), before = backup();
    if (twin && twin.id !== service.id) { BK.bad(f.name, twin.archived ? "An archived service already has this name." : "You already have a service with this name."); return; }
    if (isNaN(d.price)) { BK.bad(f.price, "Enter a price such as 85 or 85.50."); return; }
    if (d.depType === "Percentage" && !(d.pct > 0 && d.pct <= 100)) { BK.bad(f.depamt, "Enter a percentage from 1 to 100."); return; }
    if (d.depType === "Fixed amount" && !(d.dep > 0)) { BK.bad(f.depamt, "Enter an amount, or choose No deposit."); return; }
    if (d.dep > d.price) { BK.bad(f.depamt, "The deposit can't be more than the price."); return; }
    if (d.online && !d.staff.length) { App.toast("Pick at least one person, or turn off online booking."); people[0].focus(); return; }
    if (adding) {
      d.id = BK.newServiceId(d.name); d.own = true; d.month = 0;
      if (BK.saveService(d.id, d)) BK.go(REAL && BK.param("then") === "booking" ? "bk-04-new.html?service=" + encodeURIComponent(d.id) + (BK.param("customer") ? "&customer=" + encodeURIComponent(BK.param("customer")) : "") : view(d), d.name + " added", null);
      return;
    }
    if (!BK.saveService(service.id, d)) return;
    service = BK.service(service.id);
    App.toast("Service saved", { action: "View", onAction: function () { window.location.href = view(service); } });
  });
})();
