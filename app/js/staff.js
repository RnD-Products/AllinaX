/* ==========================================================================
   Staff: BK-10 (team), BK-11 (editor) and BK-11a (profile)
   Loads after bookings-data.js. Saved in this browser as "ax-staff".
   bk-11-staff-editor.html?id=jonas and bk-11a-staff-profile.html?id=jonas open
   that person. In a real account the owner is the first person (their name and email come from
   Settings), the team, capacity and numbers come from BK, and no ?id asks for a person. Without ?id both show Amira Khan, the designed person.
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, BK = window.BK, REAL = BK.REAL, $ = BK.$, $$ = BK.$$, esc = BK.esc;
  var WEEK = [1, 2, 3, 4, 5, 6, 0], ALLOWED = ["Manage own calendar", "See customer contact details", "Take payments", "Edit services and prices"];
  function backup() { return ["ax-staff", BK.read("ax-staff", null)]; }
  function edit(m) { return "bk-11-staff-editor.html?id=" + encodeURIComponent(m.id); }
  function view(m) { return "bk-11a-staff-profile.html?id=" + encodeURIComponent(m.id); }
  function can(m) { return m.services.filter(function (n) { var s = BK.service(n); return s && !s.archived; }); }
  function price(s) { return s.mins + " min · " + BK.price(s.price); }
  function offText(o) {
    var a = BK.date(o.from), b = BK.date(o.to), mon = function (d) { return BK.MONTHS[d.getUTCMonth()].slice(0, 3); };
    return o.from === o.to ? BK.shortDate(o.from) : mon(a) === mon(b) ? a.getUTCDate() + " – " + BK.shortDate(o.to) : BK.shortDate(o.from) + " – " + BK.shortDate(o.to);
  }
  function offTone(why) { return why === "Appointment" || why === "Training" ? "info" : "warning"; }
  function upcoming(m) { var n = 0; for (var i = 0; i < 14; i++) n += BK.onDay(BK.addDays(BK.TODAY, i)).filter(function (b) { return b.staff === m.name && b.status !== "cancelled" && b.status !== "completed" && b.status !== "noshow"; }).length; return n; }
  function removedText(m) { var n = m.status === "invited" ? 0 : upcoming(m); return m.name + " removed from the team" + (n ? ". Move their " + BK.plural(n, "booking") + " in the next 2 weeks." : ""); }

  /* ---- BK-10 ---- */
  var team = $("#team-rows");
  if (team) {
    var end = $("[data-filter-empty]", team), chips = $$("main [data-filter]");
    var row = function (m) {
      var r = document.createElement("div"), invited = m.status === "invited", n = can(m).length, col = function (k, v, w) { return '<div class="team-row__col"' + (w || "") + '><span class="t-overline c-muted">' + k + '</span><span class="t-body-m">' + esc(v) + "</span></div>"; };
      r.className = "team-row"; r.setAttribute("data-row", ""); r.setAttribute("data-tags", m.status); r.setAttribute("data-id", m.id);
      r.innerHTML = '<a class="team-row__person" href="' + view(m) + '">' + BK.staffAvatar(m, 36) + '<div><span class="t-body-m-medium c-ink">' + esc(m.name) + '</span><span class="t-body-s c-muted">' + esc(m.sub || m.title || m.email) + '</span></div></a><span class="badge badge--' + (m.role === "Owner" ? "info" : "attention") + '">' + esc(m.role) + "</span>" +
        col("Services", BK.plural(n, "service")) + col("Next booking", m.next || "None yet", ' style="width:130px"') + '<div class="team-row__status"><span class="badge badge--' + (invited ? "warning" : "success") + '">' + (invited ? (m.own ? "Invited" : "Invite sent") : "Active") + "</span></div>" +
        '<div class="dropdown" data-dropdown><button class="icon-btn icon-btn--32" type="button" data-dropdown-trigger aria-label="Actions for ' + esc(m.name) + '"><span class="icon i-more" aria-hidden="true"></span></button><div class="dropdown__menu" role="menu"><a class="dropdown__item" role="menuitem" href="' + view(m) + '">View profile</a><a class="dropdown__item" role="menuitem" href="' + edit(m) + '">Edit profile</a>' +
        (invited ? (REAL ? '<button class="dropdown__item" role="menuitem" type="button" data-staff-active>Mark as active</button>' : "") + '<button class="dropdown__item" role="menuitem" type="button" data-staff-resend>Resend invite</button>' : '<a class="dropdown__item" role="menuitem" href="bk-15-day.html">View calendar</a>') + (REAL && m.role === "Owner" ? "" : '<div class="dropdown__divider" role="separator"></div><button class="dropdown__item" role="menuitem" type="button" data-staff-remove>Remove from team</button>') + "</div></div>";
      return r;
    };
    var draw = function () {
      var old = {}; $$(".team-row", team).forEach(function (r) { old[r.getAttribute("data-id")] = r; });
      BK.staff().forEach(function (m) {
        var r = old[m.id]; delete old[m.id];
        if (!r || m.changed || r._own) { var n = row(m); n._own = true; if (r) r.remove(); r = n; }
        team.insertBefore(r, end); App.init(r);
      });
      Object.keys(old).forEach(function (k) { old[k].remove(); });
      chips.forEach(function (c) { var f = c.getAttribute("data-filter"); $(".chip__count", c).textContent = BK.staff().filter(function (m) { return f === "all" || m.status === f; }).length; });
      if (REAL) capacity(); else $$(".cap-row").forEach(function (c) { var m = BK.member($(".cap-row__head span", c).textContent); c.hidden = !!m && !!m.removed; c.style.display = c.hidden ? "none" : ""; });
      App.refreshList(team);
    };
    // Real accounts: booked minutes against open minutes, Monday to Sunday of this week
    var capacity = function () {
      var card = $('[aria-label="Team capacity"]'), mon = BK.monday(BK.TODAY), all = [0, 0];
      var rows = BK.staff().filter(function (m) { return m.status === "active"; }).map(function (m) {
        var open = 0, busy = 0;
        for (var i = 0; i < 7; i++) {
          var d = BK.addDays(mon, i), h = BK.hoursOn(d), own = BK.staffHours(m, BK.dow(d));
          if (h && own[2]) open += Math.max(0, Math.min(BK.mins(h.close), BK.mins(own[1])) - Math.max(BK.mins(h.open), BK.mins(own[0])));
          BK.onDay(d).forEach(function (b) { if (b.staff === m.name && b.status !== "cancelled" && b.status !== "noshow") busy += +b.mins; });
        }
        all[0] += busy; all[1] += open; return [m.name, open ? Math.min(100, Math.round(busy / open * 100)) : 0];
      });
      $(".t-num-l", card).textContent = (all[1] ? Math.min(100, Math.round(all[0] / all[1] * 100)) : 0) + "%";
      $(".stack.gap-9", card).innerHTML = rows.map(function (x) { return '<div class="cap-row" style="gap:6px"><div class="cap-row__head"><span>' + esc(x[0]) + "</span><span>" + x[1] + '%</span></div><div class="bar bar--8"><div class="bar__fill" style="width:' + x[1] + '%"></div></div></div>'; }).join("");
    };
    if (REAL) { $$(".team-row", team).forEach(function (r) { r.remove(); }); draw(); }
    else $$(".team-row", team).forEach(function (r) {
      var m = BK.member($(".t-body-m-medium", r).textContent) || BK.member(["maya", "jonas", "amira", "tessa", "ravi"][$$(".team-row", team).indexOf(r)]);
      r.setAttribute("data-id", m.id); $$("a[href^='bk-11a']", r).forEach(function (a) { a.href = view(m); }); $$("a[href^='bk-11-']", r).forEach(function (a) { a.href = edit(m); });
    });
    if (!REAL && BK.read("ax-staff", null)) draw();
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-staff-remove], [data-staff-active], [data-staff-resend], [data-staff-export]"); if (!b) return;
      if (b.hasAttribute("data-staff-export")) {
        var shown = $$(".team-row", team).filter(function (r) { return !r.hidden; }).map(function (r) { return BK.member(r.getAttribute("data-id")); });
        if (!shown.length) { App.toast("There is no one to export"); return; }
        App.downloadCSV("staff.csv", [["Name", "Job title", "Role", "Status", "Email", "Phone", "Services"]].concat(shown.map(function (m) { return [m.name, m.title, m.role, m.status === "invited" ? "Invited" : "Active", m.email, m.phone, can(m).join("; ")]; })));
        App.toast(BK.plural(shown.length, "person").replace("persons", "people") + " exported to staff.csv"); return;
      }
      var m = BK.member(b.closest(".team-row").getAttribute("data-id"));
      if (b.hasAttribute("data-staff-active")) { var was = backup(); BK.saveStaff(m.id, { status: "active" }); draw(); App.toast(m.name + " can take bookings now", { duration: 6000, action: "Undo", onAction: (function (back) { return function () { back(); draw(); }; })(BK.putBack(was[0], was[1])) }); return; }
      if (b.hasAttribute("data-staff-resend")) { App.toast("The invite for " + m.email + " is ready. " + BK.MAIL, { duration: 5000 }); return; }
      if (m.role === "Owner") { App.toast("The owner can't be removed from the team"); return; }
      var before = backup(), msg = removedText(m); BK.saveStaff(m.id, { removed: true }); draw();
      App.toast(msg, { duration: 6000, action: "Undo", onAction: (function (back) { return function () { back(); draw(); }; })(BK.putBack(before[0], before[1])) });
    });
    $("#invite-form").addEventListener("app:submit", function (e) {
      e.preventDefault();
      var mail = $("#inv-email"), v = mail.value.trim().toLowerCase();
      if (BK.staff().some(function (m) { return m.email.toLowerCase() === v; })) { BK.bad(mail, "This person is already on the team."); return; }
      var name = v.split("@")[0].replace(/[._+-]+/g, " ").replace(/\d+/g, "").trim().replace(/\b\w/g, function (c) { return c.toUpperCase(); }) || v, id = BK.slug(name), before = backup(), n = 2; while (BK.member(id)) id = BK.slug(name) + "-" + n++;
      BK.saveStaff(id, { id: id, own: true, name: name, title: "", sub: "", email: v, phone: "", role: $("#inv-role").value, status: "invited", services: [], next: "Not started", color: ["lilac", "orange", "green", "yellow"][BK.hash(v) % 4], since: "", stats: [0, 0, 0], bio: "", off: [], can: { "Manage own calendar": true, "See customer contact details": $("#inv-role").value !== "Staff", "Take payments": true, "Edit services and prices": $("#inv-role").value === "Admin" } });
      draw(); e.target.reset(); e.target._tried = false;
      App.toast(name + " added. The invite sends once email is connected.", { duration: 6000, action: "Undo", onAction: (function (back) { return function () { back(); draw(); }; })(BK.putBack(before[0], before[1])) });
    });
    return;
  }

  /* ---- BK-11 and BK-11a: which person ---- */
  var form = $("#staff-form"), m = BK.member(BK.param("id") || (REAL ? "" : "amira"));
  if (REAL && (!m || m.removed)) { BK.emptyPage({ icon: "i-user-20", title: BK.param("id") ? "Person not found" : "Pick a person", text: BK.param("id") ? "They are no longer on your team." : "Open someone from your team to see their profile.", actions: [{ label: "Open staff", href: "bk-10-staff.html", primary: true }] }); return; }
  if (!m || m.removed) { window.location.replace("bk-10-staff.html"); return; }
  var fill = !!BK.param("id") || m.changed, first = BK.first(m.name);
  function section(l) { return $('section[aria-label="' + l + '"]'); }
  function sub(l, t) { $(".card-head__sub", section(l)).textContent = t; }
  function big(photo) {
    if (photo) return '<span class="avatar avatar--72 avatar--crop"><img src="' + esc(photo) + '" alt="" style="width:100%;height:100%;left:0;top:0"></span>';
    return m.crop && photo !== null ? "" : '<span class="avatar avatar--72 avatar--initials avatar--' + (m.color || "lilac") + '" style="font-size:22px">' + esc(BK.initials(m.name)) + "</span>";
  }
  function hours(d) { var h = BK.staffHours(m, d); return h; }
  function stats(sel) { var t = $$(sel, section("This month")); t[0].textContent = m.stats[0]; t[1].textContent = m.stats[1] || "–"; t[2].textContent = m.stats[2]; }
  if (fill) {
    document.title = document.title.replace("Amira Khan", m.name).replace("Amira", first);
    if (big(m.photo)) $(".avatar--72").outerHTML = big(m.photo);
  }

  /* ---- BK-11a ---- */
  if (!form) {
    $('.page-header__actions a[href^="bk-11-"]').href = edit(m);
    var dlg = $("#staff-message");
    $("form", dlg).addEventListener("submit", function (e) {                    // runs before the shared message handler
      var t = $("#sm-text"); if (!t.value.trim()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      BK.saveMessage(m.name, t.value.trim()); App.closeDialog(dlg); App.toast("Message to " + first + " saved. " + BK.MAIL, { duration: 5000 });
    }, true);
    if (REAL && m.role === "Owner") $('[data-dialog-open="staff-message"]').remove();
    if (!fill) return;
    var pro = section("Profile"), dds = $$("dd", pro);
    $(".t-body-m-medium", pro).textContent = m.name; $(".row .t-body-s", pro).textContent = [m.title, m.status === "invited" ? "invited, not joined yet" : m.since ? "on the team since " + m.since : ""].filter(Boolean).join(" · ");
    [m.name, m.title || "Not set", m.email, m.phone || "Not set", m.bio || "Not written yet"].forEach(function (v, i) { dds[i].textContent = v; });
    var list = can(m).map(BK.service);
    sub("Services", "What " + first + " can be booked for"); $(".card-head > .t-body-s", section("Services")).textContent = BK.plural(list.length, "service");
    $(".ro-tiles", section("Services")).innerHTML = list.map(function (s) { return '<div class="ro-tile"><span class="t-body-m-medium">' + esc(s.name) + '</span><span class="t-body-s c-muted">' + price(s) + "</span></div>"; }).join("") || '<p class="t-body-m c-muted">No services selected yet.</p>';
    $$(".wh-row", section("Working hours")).forEach(function (r, i) { var h = hours(WEEK[i]); r.classList.toggle("is-off", !h[2]); $(".wh-row__time", r).textContent = h[2] ? h[0] + " – " + h[1] : "Off"; });
    sub("Role and permissions", "What " + first + " can do"); $("dd", section("Role and permissions")).textContent = m.role;
    $$(".ro-row", section("Role and permissions")).forEach(function (r) { var ok = !!m.can[$(".t-body-m-medium", r).textContent], b = $(".badge", r); b.className = "badge" + (ok ? " badge--success" : ""); b.textContent = ok ? "Allowed" : "Not allowed"; });
    $(".ro-list", section("Time off")).innerHTML = m.off.map(function (o) { return '<div class="ro-row"><span class="t-body-m-medium flex-1">' + offText(o) + '</span><span class="badge badge--' + offTone(o.why) + '">' + esc(o.why) + "</span></div>"; }).join("") || '<p class="t-body-m c-muted" style="padding:12px 8px">No time off planned.</p>';
    stats(".ro-tile .t-body-m-medium");
    $('[data-fill="first"]', dlg).textContent = first; $(".dialog__desc", dlg).textContent = "Goes to " + m.email;
    return;
  }

  /* ---- BK-11 ---- */
  var photo = m.photo, days = $$(".wh-row", section("Working hours")), offs = $("#timeoff-rows"), tiles = $$(".check-tile", section("Services")), custom = {};
  function setDay(i, h) { var r = days[i], on = $("[data-row-toggle]", r); r._h = h.slice(); on.checked = !!h[2]; App.syncRowToggle(on); $("[data-when-on]", r).textContent = h[0] + " – " + h[1]; }
  days.forEach(function (r, i) { if (fill || BK.read("ax-availability", null)) setDay(i, hours(WEEK[i])); else r._h = hours(WEEK[i]); });
  function offRow(o) {
    var t = offText(o), r = document.createElement("div"); r.className = "row gap-5"; r.style.cssText = "min-height:68px;padding:0 8px"; r.setAttribute("data-row", ""); r._o = o;
    r.innerHTML = '<span class="t-body-m-medium flex-1">' + t + '</span><span class="badge badge--' + offTone(o.why) + '">' + esc(o.why) + '</span><button class="icon-btn icon-btn--32" type="button" aria-label="Remove time off ' + t + '" data-remove-row="Time off removed. Save changes to keep it that way."><span class="icon i-trash" aria-hidden="true"></span></button>';
    return r;
  }
  function offRows() { return $$(":scope > [data-row]", offs); }
  offRows().forEach(function (r, i) { r._o = m.off[i]; $("[data-remove-row]", r).setAttribute("data-remove-row", "Time off removed. Save changes to keep it that way."); });
  if (fill || BK.read("ax-services", null)) {
    // the service tiles follow the Services page
    var box = $("[data-check-count]", form);
    box.innerHTML = BK.services().map(function (s) { return '<label class="check-tile"><input class="checkbox checkbox--ink" type="checkbox"' + (m.services.indexOf(s.name) > -1 ? " checked" : "") + '><span class="check-tile__text"><span class="t-body-m-medium">' + esc(s.name) + '</span><span class="t-body-s c-muted">' + price(s) + "</span></span></label>"; }).join("");
    tiles = $$(".check-tile", box);
    if (REAL && !tiles.length) { box.className = ""; box.innerHTML = AllinaxAccount.emptyCard({ title: "No services yet", text: "Add a service, then choose who can do it.", actions: [{ label: "Add a service", href: "bk-06-service.html?new=1" }] }); }
    $("[data-checked-count]", form).textContent = tiles.filter(function (t) { return $("input", t).checked; }).length + " of " + tiles.length + " selected";
  }
  if (fill) {
    sub("Services", "Choose what " + first + " can be booked for"); sub("Role and permissions", "What " + first + " can do");
    $("#st-name").value = m.name; $("#st-title").value = m.title; $("#st-email").value = m.email; $("#st-phone").value = m.phone; $("#st-bio").value = m.bio; BK.pick($("#st-role"), m.role); $("#st-role").disabled = m.role === "Owner";
    ALLOWED.forEach(function (k) { BK.label(form, k).checked = !!m.can[k]; });
    offRows().forEach(function (r) { r.remove(); }); m.off.forEach(function (o) { offs.appendChild(offRow(o)); }); stats(".stat-tile .t-body-m-medium");
  }
  if (REAL && m.role === "Owner") {   // these two belong to the account
    $("#st-name").readOnly = $("#st-email").readOnly = true; sub("Profile", "Change your name and email in Settings"); $("[data-staff-gone]").hidden = true;
  }
  $("[data-staff-gone]").addEventListener("click", function () {
    if (m.role === "Owner") { App.toast("The owner can't be removed from the team"); return; }
    var before = backup(), msg = removedText(m); BK.saveStaff(m.id, { removed: true }); BK.go("bk-10-staff.html", msg, before);
  });

  /* Photo: read in the browser, cropped to a 320 px square and kept with the profile */
  $("[data-photo-pick]").addEventListener("click", function (e) {
    var next = photo, d = BK.dialog({ title: "Profile photo", desc: "Choose a JPG, PNG or WebP. We crop it to a square.", submit: "Use photo",
      body: '<div class="row gap-8"><div data-shot>' + ($(".avatar--72", form).outerHTML) + '</div><div class="stack gap-4 flex-1"><input class="input" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Photo file" style="padding-top:9px">' + '<button class="btn btn--ghost btn--md" type="button" data-photo-x style="align-self:flex-start">Remove photo</button></div></div>',
      onSubmit: function () { photo = next; $(".avatar--72", form).outerHTML = $(".avatar--72", d).outerHTML; App.toast((next ? "Photo ready" : "Photo removed") + ". Save changes to keep it."); } }, e.currentTarget);
    $("[data-photo-x]", d).addEventListener("click", function () { next = null; $("[data-shot]", d).innerHTML = big(null); $("input[type=file]", d).value = ""; });
    $("input[type=file]", d).addEventListener("change", function (ev) {
      var file = ev.target.files[0]; if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { d.note("Choose a JPG, PNG or WebP image."); return; }
      if (file.size > 10485760) { d.note("That photo is over 10 MB."); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onerror = function () { URL.revokeObjectURL(url); d.note("We couldn't read that image. Try another one."); };
      img.onload = function () {
        var side = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement("canvas"); c.width = c.height = 320;
        c.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 320, 320); URL.revokeObjectURL(url);
        next = c.toDataURL("image/jpeg", .85); $("[data-shot]", d).innerHTML = big(next); d.note(side < 400 ? "This photo is small and may look soft. 400 px or more works best." : "");
      };
      img.src = url;
    });
  });

  /* Working hours */
  section("Working hours").addEventListener("click", function (e) {
    var b = e.target.closest("[data-hours-edit], [data-hours-reset]"); if (!b) return;
    if (b.hasAttribute("data-hours-reset")) {
      var was = days.map(function (r) { return [r._h[0], r._h[1], $("[data-row-toggle]", r).checked]; });
      days.forEach(function (r, i) { var h = BK.availability().hours[WEEK[i]]; setDay(i, [h[0], h[1], h[2]]); });
      App.toast("Back to business hours. Save changes to keep it.", { action: "Undo", onAction: function () { was.forEach(function (h, i) { setDay(i, h); }); } }); return;
    }
    var i = days.indexOf(b.closest(".wh-row")), day = BK.LONGDAYS[WEEK[i]], shop = BK.availability().hours[WEEK[i]], h = days[i]._h, t = BK.times("06:00", "22:00");
    if (t.indexOf(h[0]) < 0) t.push(h[0]); if (t.indexOf(h[1]) < 0) t.push(h[1]); t.sort();
    BK.dialog({ title: day + " hours", desc: shop[2] ? "Business hours are " + shop[0] + " – " + shop[1] + ". Bookings are only offered while you are open." : "The business is closed on " + day + "s, so no bookings are offered.", submit: "Set hours",
      body: '<div class="form-row">' + BK.field("Starts", "from", '<select class="input select">' + BK.options(t, h[0]) + "</select>") + BK.field("Ends", "to", '<select class="input select">' + BK.options(t, h[1]) + "</select>") + '</div><label class="toggle-row"><input class="checkbox checkbox--ink" type="checkbox" name="all" aria-label="Use these hours for every working day"><span class="toggle-row__text"><span class="toggle-row__title">Use these hours for every working day</span></span></label>',
      onSubmit: function (f) {
        var a = f.elements.from.value, z = f.elements.to.value; if (z <= a) return BK.bad(f.elements.to, "The end must be after the start.");
        setDay(i, [a, z, true]); if (f.elements.all.checked) days.forEach(function (r, n) { if ($("[data-row-toggle]", r).checked) setDay(n, [a, z, true]); });
        App.toast("Hours set. Save changes to keep them.");
      } }, b);
  });

  /* Time off */
  $("[data-off-add]").addEventListener("click", function (e) {
    var from = BK.addDays(BK.TODAY, 7);
    BK.dialog({ title: "Add time off", desc: "No bookings are offered with " + first + " on these days.", submit: "Add time off",
      body: '<div class="form-row">' + BK.field("First day", "from", '<input class="input" type="date" min="' + BK.TODAY + '" value="' + from + '">') + BK.field("Last day", "to", '<input class="input" type="date" min="' + BK.TODAY + '" value="' + from + '">') + "</div>" + BK.field("Reason", "why", '<select class="input select">' + BK.options(["Holiday", "Appointment", "Sick day", "Training"], "Holiday") + "</select>"),
      onSubmit: function (f) {
        var o = { from: f.elements.from.value, to: f.elements.to.value, why: f.elements.why.value };
        if (!BK.isDate(o.from) || o.from < BK.TODAY) return BK.bad(f.elements.from, "Pick today or a later date.");
        if (!BK.isDate(o.to) || o.to < o.from) return BK.bad(f.elements.to, "The last day can't be before the first.");
        if (BK.gap(o.from, o.to) > 365) return BK.bad(f.elements.to, "Keep it within one year.");
        if (offRows().some(function (r) { return r._o.from <= o.to && r._o.to >= o.from; })) return BK.bad(f.elements.from, "This overlaps time off you already added.");
        offs.insertBefore(offRow(o), offRows().filter(function (r) { return r._o.from > o.from; })[0] || null);
        var n = 0; for (var d = o.from; d <= o.to; d = BK.addDays(d, 1)) n += BK.onDay(d).filter(function (b) { return b.staff === m.name && b.status !== "cancelled"; }).length;
        App.toast("Time off added. Save changes to keep it." + (n ? " " + BK.plural(n, "booking") + " on those days still " + (n === 1 ? "needs" : "need") + " moving." : ""), { duration: 5000 });
      } }, e.currentTarget);
  });

  form.addEventListener("app:submit", function (e) {
    e.preventDefault();
    var mail = $("#st-email").value.trim(), name = $("#st-name").value.trim(), twin = BK.staff().filter(function (x) { return x.id !== m.id && (x.email.toLowerCase() === mail.toLowerCase() || x.name.toLowerCase() === name.toLowerCase()); })[0];
    if (twin) { BK.bad(twin.name.toLowerCase() === name.toLowerCase() ? $("#st-name") : $("#st-email"), twin.name + " already uses this."); return; }
    var own = {}, shop = BK.availability().hours, perms = {}, title = $("#st-title").value.trim();
    days.forEach(function (r, i) { var h = [r._h[0], r._h[1], $("[data-row-toggle]", r).checked], s = shop[WEEK[i]]; if (h[0] !== s[0] || h[1] !== s[1] || h[2] !== !!s[2]) own[WEEK[i]] = h; });
    ALLOWED.forEach(function (k) { perms[k] = BK.label(form, k).checked; });
    var patch = { name: name, title: title, email: mail, phone: $("#st-phone").value.trim(), bio: $("#st-bio").value.trim(), role: m.role === "Owner" ? "Owner" : $("#st-role").value, services: tiles.filter(function (t) { return $("input", t).checked; }).map(function (t) { return $(".t-body-m-medium", t).textContent; }), can: perms, hours: own, off: offRows().map(function (r) { return r._o; }), photo: photo };
    if (title !== m.title) patch.sub = m.role === "Owner" && !REAL ? title + " · Studio 2" : title;
    if (photo === null) patch.crop = false;
    if (REAL && m.role === "Owner" && photo === m.photo) delete patch.photo;
    if (!BK.saveStaff(m.id, patch)) return;
    m = BK.member(m.id); first = BK.first(m.name);
    App.toast(first + "’s profile saved", { action: "View", onAction: function () { window.location.href = view(m); } });
  });
})();
