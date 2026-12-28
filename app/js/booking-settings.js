/* ==========================================================================
   Booking settings: BK-07 Availability, BK-08 Policies, BK-09 Booking page,
   BK-13 Packages, BK-19 locked state. Loads after bookings-data.js.
   Saved in this browser as ax-availability, ax-policies, ax-booking-page and
   ax-packages. Without saved changes the pages look as designed.
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, BK = window.BK, $ = BK.$, $$ = BK.$$, esc = BK.esc, main = $("main .content"), REAL = BK.REAL, ACC = window.AllinaxAccount;
  function biz() { return ACC.me().business || "Your business"; }
  function json(el, key, v) { if (v === undefined) return JSON.parse(el.getAttribute(key) || "null"); el.setAttribute(key, JSON.stringify(v)); }
  function node(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }

  /* ---- BK-19: publishing the business page switches bookings on ---- */
  var publish = $("[data-bk-publish]");
  if (publish) publish.addEventListener("click", function (e) { e.preventDefault(); App.site.publish(); BK.go(publish.getAttribute("href"), "Bookings are on. Your page opens to visitors once hosting is connected."); });

  if (publish && REAL) (function () {
    var steps = $$(".lock-step"), n = BK.services().length, hours = BK.availability().hours, open = [1, 2, 3, 4, 5, 6, 0].filter(function (d) { return hours[d][2]; }), D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var run = open.length > 2 && open.every(function (d, i) { return !i || (open[i - 1] + 1) % 7 === d; }) ? D[open[0]] + " – " + D[open[open.length - 1]] : open.map(function (d) { return D[d]; }).join(", ");
    $(".t-body-s", steps[0]).textContent = n ? "Done · " + BK.plural(n, "service") : "Nothing added yet";
    $(".t-body-s", steps[1]).textContent = open.length ? "Open " + run : "Closed every day";
    if (!n) { steps[0].classList.add("lock-step--next"); $(".lock-step__dot .icon", steps[0]).className = "icon i-plus icon--14"; steps[0].appendChild($(".badge", steps[2])); }
    $("#publish-dialog .dialog__desc").textContent = "Customers will be able to find " + biz() + " and book with you. The page opens to visitors once hosting is connected.";
  })();

  /* ---- BK-07 Availability ---- */
  var week = $("#weekly-hours");
  if (week) {
    var days = $$(".hours-row", week), saved = BK.read("ax-availability", null), offs = $("#override-rows");
    var dow = function (i) { return (i + 1) % 7; };           // the page starts on Monday
    if (REAL) {
      $$(".override-row", offs).forEach(function (r) { r.remove(); });
      offs.insertAdjacentHTML("beforeend", '<p class="t-body-m c-muted" data-no-overrides>No holidays or one-off changes yet.</p>');
      new MutationObserver(function () { $("[data-no-overrides]", offs).hidden = !!$(".override-row", offs); }).observe(offs, { childList: true });
      var zone = $("#av-tz"), zones = [], mine = "UTC"; try { mine = Intl.DateTimeFormat().resolvedOptions().timeZone || mine; zones = Intl.supportedValuesOf("timeZone"); } catch (e) { /* older browser */ }
      if (zones.indexOf(mine) < 0) zones.unshift(mine);
      zone.innerHTML = BK.options(zones.map(function (z) { return z.replace(/_/g, " "); }), mine.replace(/_/g, " "));
    }
    var badge = function (row) {
      var l = json(row, "data-breaks"), b = $(".hours-row__end .badge", row);
      b.className = "badge badge--" + (l.length ? "info" : "attention");
      b.textContent = !l.length ? "No break" : l.length === 1 ? "1 break · " + l[0][0] + "–" + l[0][1] : l.length + " breaks";
      b.title = l.length > 1 ? l.map(function (x) { return x[0] + "–" + x[1]; }).join(", ") : "";
    };
    var setDay = function (row, h) {
      var s = $$("select", row), on = $("[data-row-toggle]", row);
      BK.pick(s[0], h[0]); BK.pick(s[1], h[1]); on.checked = !!h[2]; App.syncRowToggle(on); json(row, "data-breaks", h[3] || []); badge(row);
    };
    var getDay = function (row) { var s = $$("select", row); return [s[0].value, s[1].value, $("[data-row-toggle]", row).checked, json(row, "data-breaks")]; };
    days.forEach(function (row, i) { json(row, "data-breaks", BK.HOURS[dow(i)][3]); if (saved && saved.hours) setDay(row, saved.hours[dow(i)]); });

    var overrideRow = function (o) {
      var t = o.type === "closed" ? ["warning", "Closed all day"] : o.type === "early" ? ["attention", "Closes early at " + o.to] : ["success", "Open " + o.from + "–" + o.to], text = o.text || BK.dayText(o.date);
      var r = node('<div class="override-row" data-row><div><span class="t-body-m-medium">' + esc(text) + '</span><span class="t-body-s c-muted">' + esc(o.why) + '</span></div><span><span class="badge badge--' + t[0] + '">' + t[1] + '</span></span><button class="icon-btn icon-btn--32" type="button" aria-label="Remove ' + esc(text) + '" data-remove-row="Override removed. Save changes to keep it that way."><span class="icon i-trash" aria-hidden="true"></span></button></div>');
      json(r, "data-o", o); return r;
    };
    if (saved && saved.overrides) { $$(".override-row", offs).forEach(function (r) { r.remove(); }); saved.overrides.forEach(function (o) { offs.appendChild(overrideRow(o)); }); }
    else $$(".override-row", offs).forEach(function (r, i) { json(r, "data-o", BK.OVERRIDES[i]); $("[data-remove-row]", r).setAttribute("data-remove-row", "Override removed. Save changes to keep it that way."); });
    if (saved) BK.restore(main, saved.fields);

    week.addEventListener("click", function (e) {
      var b = e.target.closest("[data-break-add]"); if (!b) return;
      var row = b.closest(".hours-row"), day = $(".hours-row__day", row).textContent;
      var line = function (x, i) { return '<div class="ro-row"><span class="t-body-m-medium flex-1">' + x[0] + " – " + x[1] + '</span><button class="icon-btn icon-btn--32" type="button" data-break-x="' + i + '" aria-label="Remove the break ' + x[0] + " to " + x[1] + '"><span class="icon i-trash" aria-hidden="true"></span></button></div>'; };
      var list = function () { return json(row, "data-breaks").map(line).join(""); };
      var h = getDay(row), times = BK.times(h[0], h[1], 15);
      var d = BK.dialog({ title: "Breaks on " + day, desc: "No bookings are offered during a break.", submit: "Add break", cancel: "Close",
        body: '<div class="ro-list" data-breaks-list>' + list() + '</div><div class="form-row">' + BK.field("From", "from", '<select class="input select">' + BK.options(times, h[3].length ? h[3][h[3].length - 1][1] : "12:30") + "</select>") + BK.field("To", "to", '<select class="input select">' + BK.options(times, h[3].length ? BK.clock(BK.mins(h[3][h[3].length - 1][1]) + 30) : "13:00") + "</select>") + "</div>",
        onSubmit: function (f) {
          var a = f.elements.from.value, z = f.elements.to.value, l = json(row, "data-breaks");
          if (z <= a) return BK.bad(f.elements.to, "The end must be after the start.");
          if (l.some(function (x) { return x[0] < z && x[1] > a; })) return BK.bad(f.elements.from, "This overlaps another break.");
          json(row, "data-breaks", l.concat([[a, z]]).sort()); badge(row); App.toast("Break added on " + day + ". Save changes to keep it.");
        } }, b);
      d.addEventListener("click", function (ev) {
        var x = ev.target.closest("[data-break-x]"); if (!x) return;
        var l = json(row, "data-breaks"); l.splice(+x.getAttribute("data-break-x"), 1); json(row, "data-breaks", l); badge(row);
        $("[data-breaks-list]", d).innerHTML = list(); $("[name=from]", d).focus();
      });
    });
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-copy-monday], [data-override-add], [data-av-save]"); if (!b) return;
      if (b.hasAttribute("data-copy-monday")) {
        var was = days.map(getDay), mon = was[0];
        days.forEach(function (r, i) { if (i && was[i][2]) setDay(r, [mon[0], mon[1], true, mon[3]]); });
        App.toast("Monday’s hours copied to all open days", { action: "Undo", onAction: function () { days.forEach(function (r, i) { setDay(r, was[i]); }); } });
      } else if (b.hasAttribute("data-override-add")) {
        var d = BK.dialog({ title: "Add a date override", desc: "For holidays and one-off changes. It replaces the weekly hours on that date.", submit: "Add override",
          body: '<div class="form-row">' + BK.field("Date", "date", '<input class="input" type="date" min="' + BK.TODAY + '" value="' + BK.addDays(BK.TODAY, 7) + '">') + BK.field("Reason", "why", '<input class="input" type="text" maxlength="40" placeholder="Public holiday">') + "</div>" +
            BK.field("What changes", "type", '<select class="input select">' + BK.options([["closed", "Closed all day"], ["early", "Closes early"], ["open", "Open at other times"]], "closed") + "</select>") +
            '<div class="form-row" data-times hidden><div data-from>' + BK.field("Opens", "from", '<select class="input select">' + BK.options(BK.times("07:00", "21:00"), "10:00") + "</select>") + "</div>" + BK.field("Closes", "to", '<select class="input select">' + BK.options(BK.times("07:00", "21:00"), "14:00") + "</select>") + "</div>",
          onSubmit: function (f) {
            var v = f.elements, o = { date: v.date.value, why: v.why.value.trim() || "One-off change", type: v.type.value };
            if (!BK.isDate(o.date)) return BK.bad(v.date, "Pick a date.");
            if (o.date < BK.TODAY) return BK.bad(v.date, "Pick today or a later date.");
            if ($$(".override-row", offs).some(function (r) { return json(r, "data-o").date === o.date; })) return BK.bad(v.date, "There is already an override on this date.");
            if (o.type !== "closed") o.to = v.to.value;
            if (o.type === "open") { o.from = v.from.value; if (o.to <= o.from) return BK.bad(v.to, "Closing must be after opening."); }
            var row = overrideRow(o), next = $$(".override-row", offs).filter(function (r) { return json(r, "data-o").date > o.date; })[0];
            offs.insertBefore(row, next || null); App.init(row);
            var n = BK.onDay(o.date).filter(function (x) { return x.status !== "cancelled" && (o.type === "closed" || BK.end(x) > o.to || (o.from && x.start < o.from)); }).length;
            App.toast("Override added. Save changes to keep it." + (n ? " " + BK.plural(n, "booking") + " that day still " + (n === 1 ? "needs" : "need") + " moving." : ""));
          } }, b);
        $("[name=type]", d).addEventListener("change", function (ev) { $("[data-times]", d).hidden = ev.target.value === "closed"; $("[data-from]", d).hidden = ev.target.value !== "open"; });
      } else {
        var bad = days.filter(function (r) { var h = getDay(r); return h[2] && h[1] <= h[0]; })[0];
        if (bad) { App.toast($(".hours-row__day", bad).textContent + " closes before it opens. Check the times."); $$("select", bad)[1].focus(); return; }
        var hours = []; days.forEach(function (r, i) { var h = getDay(r); h[3] = h[3].filter(function (x) { return x[0] >= h[0] && x[1] <= h[1]; }); json(r, "data-breaks", h[3]); badge(r); hours[dow(i)] = h; });
        var fields = BK.snapshot(main);
        if (BK.write("ax-availability", { hours: hours, overrides: $$(".override-row", offs).map(function (r) { return json(r, "data-o"); }), fields: fields, interval: fields["av-interval"], ahead: fields["av-ahead"], notice: fields["av-notice"], buffer: fields["av-buffer"] }))
          App.toast("Availability saved. New bookings follow these hours.");
      }
    });
  }

  /* ---- BK-08 Policies ---- */
  var qs = $("#question-rows");
  if (qs) {
    var TONE = { "Multiple choice": "info", "Long answer": "attention", "Yes / No": "success", "Short answer": "warning" }, pol = BK.read("ax-policies", null);
    var number = function () { $$(".question-row", qs).forEach(function (r, i) { $(".step-num", r).textContent = i + 1; }); };
    var questionRow = function (q) {
      var r = node('<div class="question-row" data-row><span class="step-num step-num--28"></span><span class="question-row__title">' + esc(q.q) + '</span><span class="badge badge--' + TONE[q.type] + '">' + q.type + '</span><label class="question-row__req">Required<input class="toggle" type="checkbox"' + (q.req ? " checked" : "") + ' aria-label="' + esc(q.q) + ' required"></label><div class="dropdown" data-dropdown><button class="icon-btn icon-btn--32" type="button" data-dropdown-trigger aria-label="Actions for ' + esc(q.q) + '"><span class="icon i-more" aria-hidden="true"></span></button><div class="dropdown__menu" role="menu"><button class="dropdown__item" role="menuitem" type="button" data-question-edit>Edit question</button><div class="dropdown__divider" role="separator"></div><button class="dropdown__item" role="menuitem" type="button" data-question-delete>Delete</button></div></div></div>');
      json(r, "data-q", q); return r;
    };
    var put = function (r, at) { qs.insertBefore(r, at || null); App.init(r); number(); };
    var asked = function () { return $$(".question-row", qs).map(function (r) { var q = json(r, "data-q"); q.req = $(".toggle", r).checked; return q; }); };
    if (REAL) { $(".toggle-row__sub", BK.label(main, "Accept cash or card on arrival").closest(".toggle-row")).textContent = "Customers can choose to pay when they arrive"; pol = Object.assign({ questions: BK.copy(BK.QUESTIONS) }, pol || {}); }
    if (pol && pol.questions) { $$(".question-row", qs).forEach(function (r) { r.remove(); }); pol.questions.forEach(function (q) { put(questionRow(q)); }); }
    else $$(".question-row", qs).forEach(function (r, i) { json(r, "data-q", BK.QUESTIONS[i]); });
    if (pol) BK.restore(main, pol.fields);
    var editor = function (row, opener) {
      var q = row ? json(row, "data-q") : { q: "", type: "Short answer", req: false, choices: [] }; if (row) q.req = $(".toggle", row).checked;
      var d = BK.dialog({ title: row ? "Edit question" : "Add a question", desc: "Customers answer it when they book.", submit: row ? "Update question" : "Add question",
        body: BK.field("Question", "q", '<input class="input" type="text" maxlength="90" value="' + esc(q.q) + '" placeholder="Do you have any injuries?">') +
          BK.field("Answer type", "type", '<select class="input select">' + BK.options(Object.keys(TONE), q.type) + "</select>") +
          '<div data-choices' + (q.type === "Multiple choice" ? "" : " hidden") + ">" + BK.field("Choices, one per line", "choices", '<textarea class="input" rows="4">' + esc((q.choices || []).join("\n")) + "</textarea>") + "</div>" +
          '<label class="toggle-row toggle-row--end"><span class="toggle-row__text"><span class="toggle-row__title">Required</span><span class="toggle-row__sub">Customers can’t book without answering</span></span><input class="toggle" type="checkbox" name="req"' + (q.req ? " checked" : "") + ' aria-label="Required"></label>',
        onSubmit: function (f) {
          var v = f.elements, name = v.q.value.trim(), ch = v.choices.value.split("\n").map(function (x) { return x.trim(); }).filter(function (x, i, l) { return x && l.indexOf(x) === i; });
          if (!name) return BK.bad(v.q, "Write the question.");
          if ($$(".question-row", qs).some(function (r) { return r !== row && json(r, "data-q").q.toLowerCase() === name.toLowerCase(); })) return BK.bad(v.q, "You already ask this question.");
          if (v.type.value === "Multiple choice" && ch.length < 2) return BK.bad(v.choices, "Add at least two choices.");
          var next = questionRow({ q: name, type: v.type.value, req: v.req.checked, choices: v.type.value === "Multiple choice" ? ch : [] });
          if (row) { put(next, row); row.remove(); number(); } else put(next);
          App.toast((row ? "Question updated" : "Question added") + ". Save changes to keep it.");
        } }, opener);
      $("[name=type]", d).addEventListener("change", function (e) { $("[data-choices]", d).hidden = e.target.value !== "Multiple choice"; });
    };
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-question-add], [data-question-edit], [data-question-delete], [data-po-save]"); if (!b) return;
      var row = b.closest(".question-row");
      if (b.hasAttribute("data-question-add")) editor(null, b);
      else if (b.hasAttribute("data-question-edit")) editor(row, $("[data-dropdown-trigger]", row));
      else if (b.hasAttribute("data-question-delete")) {
        var next = row.nextSibling; row.remove(); number();
        App.toast("Question deleted. Save changes to keep it that way.", { action: "Undo", onAction: function () { qs.insertBefore(row, next && next.parentNode === qs ? next : null); number(); } });
      } else if (BK.write("ax-policies", { fields: BK.snapshot(main), questions: asked() })) App.toast("Policies saved");
    });
  }

  /* ---- BK-09 Booking page ---- */
  var small = $("#preview-list");
  if (small) {
    var page = BK.read("ax-booking-page", null), on = function (l) { return BK.label(main, l).checked; }, val = function (id) { return $("#" + id).value.trim(); };
    var three = function () {
      var all = BK.services().filter(function (s) { return s.online; }), first = ["signature-facial", "hydrafacial", "deep-tissue-massage"];
      return all.slice().sort(function (a, b) { return (b.feature ? 1 : 0) - (a.feature ? 1 : 0) || (first.indexOf(b.id) > -1 ? 1 : 0) - (first.indexOf(a.id) > -1 ? 1 : 0); }).slice(0, 3);
    };
    var tile = function (s) { return '<div class="preview-tile"><div><span class="t-body-m-medium">' + esc(s.name) + '</span><span class="t-body-s c-muted">' + s.mins + " min" + (on("Show prices") ? " · " + BK.price(s.price) : "") + '</span></div><button class="btn btn--primary btn--md" type="button" data-book-btn data-book="' + esc(s.id) + '">' + esc(val("bp-label") || "Book now") + "</button></div>"; };
    var accent = function (root) {
      var sw = $('[data-accent] [aria-pressed="true"]'), c = sw && sw.getAttribute("data-value"); if (!c || sw === $("[data-accent] .swatch")) c = "";
      $$("[data-book-btn]", root).forEach(function (b) { if (!c) { b.style.removeProperty("--btn-bg"); b.style.removeProperty("--btn-fg"); return; } b.style.setProperty("--btn-bg", c); b.style.setProperty("--btn-fg", c === "#141414" || c === "#2fa876" ? "var(--color-white)" : "var(--color-ink)"); });
    };
    var layout = function (el, gap) { var g = val("bp-layout") === "Grid"; el.style.display = g ? "grid" : ""; el.style.gridTemplateColumns = g ? "repeat(auto-fit,minmax(200px,1fr))" : ""; el.style.gap = gap && val("bp-layout") === "Compact list" ? "2px" : g ? "8px" : ""; };
    var draw = function () { small.innerHTML = three().map(tile).join("") || (REAL && !BK.services().length ? ACC.emptyCard({ title: "No services yet", text: "Add a service and it shows up here.", actions: [{ label: "Add a service", href: "bk-06-service.html?new=1", primary: true, icon: "i-plus" }] }) : "") || '<p class="t-body-m c-muted">No services are bookable online.</p>'; layout(small, true); accent(small); };
    if (REAL) (function () {
      var part = function (l) { return $('section[aria-label="' + l + '"]'); }, url = $("#bp-url"), names = [], shown = small.parentNode.firstElementChild, w = part("Website widget");
      url.value = ""; url.readOnly = true; url.placeholder = "Not published yet"; $("[data-copy]", main).hidden = true;
      $("#bp-welcome").defaultValue = $("#bp-welcome").value = (ACC.me().business ? "Welcome to " + biz() : "Welcome") + ". Pick a service and a time that suits you.";
      $(".toggle-row__sub", BK.label(main, "Show reviews").closest(".toggle-row")).textContent = "Shown once customers leave reviews";
      $(".card-head__sub", part("Notifications to customers")).textContent = "They start once email is connected";
      $$(":scope > :not(.card-head)", w).forEach(function (x) { x.remove(); });
      w.insertAdjacentHTML("beforeend", ACC.emptyCard({ title: "Not available yet", text: "You get the code here once your booking page is published." }));
      BK.services().forEach(function (s) { var n = BK.cat(s.cat).name; if (names.indexOf(n) < 0) names.push(n); });
      shown.firstElementChild.textContent = biz(); if (names.length) shown.lastElementChild.textContent = names.join(" · "); else shown.lastElementChild.remove();
      var state = function () { var live = on("Booking page is live"), s = $("#publish-state"); s.className = "badge " + (live ? "badge--neutral" : "badge--warning"); s.textContent = live ? "Not published yet" : "Paused"; };
      $("[data-live-toggle]").addEventListener("change", state); state();
    })();
    if (page) {
      if (REAL && page.fields) delete page.fields["bp-url"];
      BK.restore(main, page.fields);
      var press = function (sel, v) { var b = $$(sel).filter(function (x) { return x.getAttribute("data-value") === v; })[0]; if (b && b.getAttribute("aria-pressed") !== "true") { $$(sel).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); } return b; };
      press("[data-accent] .swatch", page.accent); var m = press("[data-widget-mode] .chip", page.mode); if (m) $("[data-snippet-mode]").textContent = page.mode;
      address();
    }
    if (REAL || page || BK.read("ax-services", null)) draw();
    main.addEventListener("input", function (e) { if (e.target.id === "bp-url") { App.fieldError(e.target, ""); address(); } });
    main.addEventListener("change", draw);
    main.addEventListener("click", function (e) { if (e.target.closest("[data-accent] .swatch")) setTimeout(function () { accent(small); }, 0); });
    var full = function (opener) {
      var live = on("Booking page is live"), cats = BK.cats(), all = BK.services().filter(function (s) { return s.online; });
      var line = function (s) {
        var img = on("Show staff photos") && s.staff[0] ? '<span class="t-body-s c-muted">With ' + esc(s.staff.join(" or ")) + "</span>" : "", brief = val("bp-layout") === "Compact list";
        return '<div class="preview-tile"><div style="white-space:normal"><span class="t-body-m-medium">' + esc(s.name) + '</span><span class="t-body-s c-muted">' + s.mins + " min" + (on("Show prices") ? " · " + BK.price(s.price) : "") + "</span>" + (brief ? "" : '<span class="t-body-s c-muted">' + esc(s.desc) + "</span>" + img) + '</div><button class="btn btn--primary btn--md" type="button" data-book-btn data-book="' + esc(s.id) + '">' + esc(val("bp-label") || "Book now") + "</button></div>";
      };
      var d = BK.dialog({ title: REAL ? biz() : "Bloom Studio", desc: val("bp-welcome"), cancel: "Close",
        body: '<p class="t-body-s c-muted">Preview' + (REAL ? "" : " of " + esc(val("bp-url"))) + ". The public address opens once hosting is connected." + (!REAL && on("Show reviews") ? " Rated 4.9 by customers." : "") + "</p>" + (!live ? '<p class="t-body-m">Online booking is paused. Customers see this message instead of your services.</p>' :
          cats.map(function (c) { var l = all.filter(function (s) { return BK.cat(s.cat).id === c.id; }); return l.length ? '<div class="stack gap-4"><h3 class="t-title-s">' + esc(c.name) + '</h3><div class="stack gap-4" data-lay>' + l.map(line).join("") + "</div></div>" : ""; }).join("") || '<p class="t-body-m c-muted">No services are bookable online.</p>') }, opener);
      $$("[data-lay]", d).forEach(function (x) { layout(x, true); }); accent(d);
    };
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-page-open], [data-page-save], [data-book-btn]"); if (!b) return;
      if (b.hasAttribute("data-page-open")) full(b);
      else if (b.hasAttribute("data-book-btn")) {
        var s = b.getAttribute("data-book") || BK.slug($(".t-body-m-medium", b.closest(".preview-tile")).textContent);
        window.location.href = "bk-04-new.html?service=" + encodeURIComponent(s);
      } else {
        var u = $("#bp-url"); if (!REAL && !/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[\w-]*)*$/i.test(u.value.trim())) { BK.bad(u, "Use an address such as bloomstudio.site/book."); return; }
        if (BK.write("ax-booking-page", { fields: BK.snapshot(main), accent: ($('[data-accent] [aria-pressed="true"]') || b).getAttribute("data-value"), mode: ($('[data-widget-mode] [aria-pressed="true"]') || b).getAttribute("data-value") }))
          App.toast("Changes saved. Customers see them once hosting is connected.", { duration: 5000 });
      }
    });
  }
  function address() { $("[data-copy]", main).setAttribute("data-copy", "https://" + $("#bp-url").value.trim().replace(/^https?:\/\//, "")); }

  /* ---- BK-13 Packages and memberships ---- */
  var packs = $("#package-grid");
  if (packs) {
    var pk = function (name, kind, price, items, valid, sold, icon, desc) { return { id: BK.slug(name), name: name, kind: kind, price: price, items: items, valid: valid, sold: sold, icon: icon, desc: desc, draft: false }; };
    var STAR = "i-star-20 icon--20", SPARK = "i-sparkles-20 icon--20 icon--flip-y", ANY = "Cancel anytime";
    var PACKS = [
      pk("Deep tissue 5-pack", "package", 600, [["deep-tissue-massage", 5]], "6 months", 14, "i-settings-users-20 icon--20", "Five 90-minute deep tissue massages at a bundle price."),
      pk("Facial glow pass", "package", 300, [["signature-facial", 3]], "4 months", 9, SPARK, "Three Signature facials, one every few weeks."),
      pk("Brows and lashes duo", "package", 130, [["brow-lamination", 1], ["lash-lift", 1]], "3 months", 21, "i-eye-20 icon--20", "One brow lamination and one lash lift."),
      pk("Hydrafacial trio", "package", 390, [["hydrafacial", 3]], "5 months", 6, SPARK, "Three Hydrafacials with a free skin check."),
      pk("Glow club", "membership", 79, [["signature-facial", 1]], ANY, 23, STAR, "One facial every month plus 10% off everything else."),
      pk("Relax and restore", "membership", 99, [["swedish-massage", 1]], ANY, 11, STAR, "One 60-minute massage every month, priority booking.")];
    if (REAL) { PACKS = []; $$("article", packs).forEach(function (c) { c.remove(); }); }
    var read = function () { return BK.read("ax-packages", {}); };
    var packages = function () { var s = read(), l = PACKS.map(function (p) { return Object.assign({}, p, s[p.id] || {}, { changed: !!s[p.id] }); }); Object.keys(s).forEach(function (id) { if (s[id].own) l.unshift(Object.assign({ changed: true }, s[id])); }); return l; };
    var get = function (id) { return packages().filter(function (p) { return p.id === id; })[0]; };
    var save = function (id, patch) { var s = read(); s[id] = Object.assign({}, s[id] || {}, patch); return BK.write("ax-packages", s); };
    var includes = function (p) {
      var n = p.items.reduce(function (t, i) { return t + i[1]; }, 0), one = p.items.length === 1 && BK.service(p.items[0][0]), w = p.kind === "membership" && one ? { facials: "facial", massage: "massage" }[one.cat] || "session" : "session";
      return BK.plural(n, w) + (p.kind === "membership" ? " / mo" : "");
    };
    var card = function (p) {
      var member = p.kind === "membership", t = function (k, v) { return '<div class="meta-tile"><span class="t-overline meta-tile__label">' + k + '</span><span class="meta-tile__value">' + esc(v) + "</span></div>"; };
      return node('<article class="card card--p24 service-card" data-tags="' + p.kind + '" data-row data-id="' + esc(p.id) + '"><div class="service-card__top"><span class="icon-circle icon-circle--44"><span class="icon ' + (p.icon || (member ? STAR : SPARK)) + '" aria-hidden="true"></span></span><span class="badge' + (p.draft ? "" : member ? " badge--attention" : " badge--info") + '">' + (p.draft ? "Draft " + p.kind : member ? "Membership" : "Package") + "</span></div>" +
        '<div class="service-card__text"><h2 class="t-title-s">' + esc(p.name) + '</h2><p class="service-card__desc">' + esc(p.desc) + '</p></div><div class="meta-tiles meta-tiles--inset">' + t("Price", BK.price(p.price) + (member ? " / mo" : "")) + t("Includes", includes(p)) + t("Valid", p.valid) + "</div>" +
        '<div class="service-card__footer"><span class="t-body-m c-muted">' + (p.draft ? "Not on sale yet" : member ? BK.plural(p.sold, "member") : p.sold + " sold") + '</span><div><div class="dropdown" data-dropdown><button class="icon-btn icon-btn--32" type="button" data-dropdown-trigger aria-label="Actions for ' + esc(p.name) + '"><span class="icon i-more" aria-hidden="true"></span></button><div class="dropdown__menu" role="menu"><button class="dropdown__item" role="menuitem" type="button" data-pack-edit>Edit</button><button class="dropdown__item" role="menuitem" type="button" data-pack-copy>Duplicate</button><div class="dropdown__divider" role="separator"></div><button class="dropdown__item" role="menuitem" type="button" data-pack-archive>Archive</button></div></div><button class="btn btn--white btn--md btn--icon-left" type="button" data-pack-edit aria-label="Edit ' + esc(p.name) + '"><span class="icon i-settings" aria-hidden="true"></span>Edit</button></div></div></article>');
    };
    var redraw = function () {
      var l = packages(), live = l.filter(function (p) { return !p.archived; }), old = {};
      $$("article", packs).forEach(function (c) { old[c.getAttribute("data-id") || BK.slug($("h2", c).textContent)] = c; });
      var empty = $("[data-filter-empty]", packs);
      live.forEach(function (p) {
        var c = old[p.id]; delete old[p.id];
        if (!c || p.changed || c._own) { var n = card(p); n._own = true; if (c) c.remove(); c = n; packs.insertBefore(c, empty); App.init(c); }
        else { c.setAttribute("data-id", p.id); packs.insertBefore(c, empty); }
      });
      Object.keys(old).forEach(function (k) { old[k].remove(); });
      $$("main [data-filter-group] [data-filter]").forEach(function (b) { var f = b.getAttribute("data-filter"); $(".chip__count", b).textContent = live.filter(function (p) { return f === "all" || p.kind === f; }).length; });
      BK.archived(packs, l.filter(function (p) { return p.archived; }).map(function (p) { return { id: p.id, name: p.name, sub: (p.kind === "membership" ? "Membership · " : "Package · ") + BK.price(p.price) }; }), "package", function (id) { save(id, { archived: false }); redraw(); App.toast(get(id).name + " restored"); });
      App.refreshList(packs);
      if (REAL) BK.whenEmpty(!l.length, { icon: "i-package-30", title: "No packages or memberships yet", text: "Bundle a few sessions at one price, or offer a monthly membership.", actions: [{ label: "New package", attrs: 'data-pack-new="package"', primary: true, icon: "i-plus" }, { label: "New membership", attrs: 'data-pack-new="membership"' }] });
    };
    var undo = function (msg, before) { redraw(); var back = BK.putBack("ax-packages", before); App.toast(msg, { action: "Undo", onAction: function () { back(); redraw(); } }); };
    var packEditor = function (p, opener) {
      var fresh = !p.id, member = p.kind === "membership", list = BK.services().map(function (s) { return [s.id, s.name]; }), word = member ? "membership" : "package";
      p.items.forEach(function (i) { if (!list.some(function (s) { return s[0] === i[0]; })) list.push([i[0], (BK.service(i[0]) || { name: i[0] }).name]); });
      var line = function (i) { return '<div class="cat-row" data-line><select class="input select" aria-label="Service">' + BK.options(list, i[0]) + '</select><input class="input" type="number" min="1" max="50" step="1" value="' + i[1] + '" aria-label="Sessions" style="width:88px;flex:none"><button class="icon-btn icon-btn--32" type="button" data-line-x aria-label="Remove this service"><span class="icon i-trash" aria-hidden="true"></span></button></div>'; };
      var d = BK.dialog({ title: fresh ? "New " + word : "Edit " + p.name, submit: fresh ? "Add " + word : "Save changes",
        body: BK.field("Name", "name", '<input class="input" type="text" maxlength="50" value="' + esc(p.name) + '">') + BK.field("Description", "desc", '<textarea class="input" rows="2" maxlength="160">' + esc(p.desc) + "</textarea>") +
          '<div class="stack gap-4" role="group" aria-label="What it includes"><span class="field__label">' + (member ? "Sessions each month" : "What it includes") + '</span><div class="stack gap-4" data-lines>' + p.items.map(line).join("") + '</div><button class="btn btn--ghost btn--md btn--icon-left" type="button" data-line-add style="align-self:flex-start"><span class="icon i-plus" aria-hidden="true"></span>Add a service</button></div>' +
          '<div class="form-row">' + BK.field(member ? "Price per month" : "Price", "price", '<input class="input" type="text" inputmode="decimal" value="' + (p.price ? "$" + p.price : "") + '" placeholder="$0">') + BK.field(member ? "Commitment" : "Valid for", "valid", '<select class="input select">' + BK.options(member ? [ANY, "3 month minimum", "6 month minimum"] : ["1 month", "2 months", "3 months", "4 months", "5 months", "6 months", "9 months", "12 months"], p.valid) + "</select>") + "</div>" +
          '<p class="t-body-s c-muted" data-saving aria-live="polite"></p><label class="toggle-row toggle-row--end"><span class="toggle-row__text"><span class="toggle-row__title">On sale</span><span class="toggle-row__sub">Turn off to keep it as a draft</span></span><input class="toggle" type="checkbox" name="sale"' + (p.draft ? "" : " checked") + ' aria-label="On sale"></label>',
        onSubmit: function (f, dlg) {
          var v = f.elements, o = { name: v.name.value.trim(), desc: v.desc.value.trim(), price: money(v.price.value), valid: v.valid.value, draft: !v.sale.checked, items: items() }, before = BK.read("ax-packages", null);
          if (!o.name) return BK.bad(v.name, "Give it a name.");
          if (packages().some(function (x) { return x.id !== p.id && x.name.toLowerCase() === o.name.toLowerCase(); })) return BK.bad(v.name, "You already use this name.");
          if (!o.items.length) { dlg.note("Add at least one service."); return false; }
          if (o.items.some(function (i) { return !(i[1] >= 1 && i[1] <= 50 && i[1] % 1 === 0); })) { dlg.note("Sessions must be a whole number from 1 to 50."); return false; }
          if (!(o.price > 0)) return BK.bad(v.price, "Enter a price such as 300.");
          if (!o.desc) o.desc = o.items.map(function (i) { return i[1] + " × " + (BK.service(i[0]) || { name: "Service" }).name; }).join(", ") + (member ? " every month." : ".");
          if (fresh) { var base = BK.slug(o.name), id = base, n = 2; while (get(id)) id = base + "-" + n++; o.id = id; o.own = true; o.sold = 0; o.kind = p.kind; save(id, o); undo(o.name + (o.draft ? " added as a draft" : " added"), before); }
          else { save(p.id, o); undo("Changes to " + o.name + " saved", before); }
        } }, opener);
      function money(s) { s = String(s).replace(/[$,\s]/g, ""); return /^\d+(\.\d{1,2})?$/.test(s) ? parseFloat(s) : NaN; }
      function items() { return $$("[data-line]", d).map(function (r) { return [$("select", r).value, Number($("input", r).value)]; }); }
      function hint() {
        var sum = items().reduce(function (t, i) { var s = BK.service(i[0]); return t + (s ? s.price : 0) * i[1]; }, 0), pr = money($("[name=price]", d).value);
        $("[data-saving]", d).textContent = sum ? "Booked one by one: " + BK.price(sum) + "." + (pr > 0 && pr < sum ? " Customers save " + BK.price(Math.round((sum - pr) * 100) / 100) + "." : "") : "";
      }
      hint(); d.addEventListener("input", hint);
      d.addEventListener("click", function (e) {
        var b = e.target.closest("[data-line-x], [data-line-add]"); if (!b) return;
        if (b.hasAttribute("data-line-add")) { $("[data-lines]", d).insertAdjacentHTML("beforeend", line([list[0][0], 1])); $$("[data-line] select", d).pop().focus(); } else { b.closest("[data-line]").remove(); $("[data-line-add]", d).focus(); }
        d.note(""); hint();
      });
    };
    $$("article", packs).forEach(function (c) { c.setAttribute("data-id", BK.slug($("h2", c).textContent)); });
    if (REAL || BK.read("ax-packages", null)) redraw();
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pack-new], [data-pack-edit], [data-pack-copy], [data-pack-archive]"); if (!b) return;
      var c = b.closest("article"), p = c && get(c.getAttribute("data-id")), before = BK.read("ax-packages", null);
      if (REAL && !BK.services().length && !b.hasAttribute("data-pack-archive")) { BK.dialog({ title: "Add a service first", desc: "A package or membership is made of services your customers can book.", submit: "Add a service", wide: false, onSubmit: function () { window.location.href = "bk-06-service.html?new=1"; } }, b); return; }
      if (b.hasAttribute("data-pack-new")) { var k = b.getAttribute("data-pack-new"); packEditor({ kind: k, name: "", desc: "", price: 0, items: [[BK.services()[0].id, k === "package" ? 3 : 1]], valid: k === "package" ? "3 months" : ANY, draft: false }, b); }
      else if (b.hasAttribute("data-pack-edit")) packEditor(p, b.closest(".dropdown") ? $("[data-dropdown-trigger]", c) : b);
      else if (b.hasAttribute("data-pack-archive")) { save(p.id, { archived: true }); undo(p.name + " archived. People who bought it keep their sessions.", before); }
      else {
        var name = p.name + " (copy)", n = 2; while (packages().some(function (x) { return x.name === name; })) name = p.name + " (copy " + n++ + ")";
        var id = BK.slug(name); while (get(id)) id += "-2";
        var q = Object.assign(BK.copy(p), { id: id, name: name, own: true, draft: true, sold: 0, archived: false }); delete q.changed; save(id, q); undo(name + " added as a draft", before);
      }
    });
  }
})();
