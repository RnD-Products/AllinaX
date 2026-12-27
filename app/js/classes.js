/* ==========================================================================
   BK-12 Classes: New class, Edit class and Import schedule (no Figma frame;
   built from the existing components). Loads after app.js.
   - Every row holds its class as JSON in [data-class]; row() draws it.
   - #class-dialog       form[data-class-form], used for new and edit
   - #class-import-dialog reads a .csv or .ics file in the browser only
   Changes last until the page is reloaded.
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, list = document.getElementById("class-rows");
  if (!list) return;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var TODAY = "2026-11-27";        // the sample business date used on every screen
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
    var none = "No one has booked this class yet";
    r._class = c;
    r.setAttribute("data-class", JSON.stringify(c));
    r.setAttribute("data-tags", "upcoming" + (c.repeat ? " recurring" : ""));
    r.innerHTML = '<span class="date-tile"><span class="t-overline">' + DAYS[dateOf(c.date).getDay()] + '</span><span class="t-title-m">' + dateOf(c.date).getDate() + "</span></span>" +
      '<div class="class-row__text"><span class="t-body-m-medium">' + n + '</span><span class="t-body-s c-muted">' + sub + "</span></div>" +
      '<div class="class-row__cap"><span>' + c.booked + " / " + c.spots + ' booked</span><div class="bar bar--8"><div class="bar__fill' + (left > 0 ? "" : " bar__fill--orange") + '" style="width:' + Math.min(100, Math.floor(c.booked / c.spots * 100)) + '%"></div></div></div>' +
      '<div class="class-row__badge"><span class="badge badge--' + badge[0] + '">' + badge[1] + "</span></div>" +
      '<div class="dropdown" data-dropdown><button class="icon-btn icon-btn--32" type="button" data-dropdown-trigger aria-label="Actions for ' + n + '"><span class="icon i-more" aria-hidden="true"></span></button><div class="dropdown__menu" role="menu">' +
      '<button class="dropdown__item" role="menuitem" type="button" data-class-edit>Edit class</button>' +
      '<button class="dropdown__item" role="menuitem" type="button" data-toast="' + (c.booked ? "Attendee list opens here" : none) + '">View attendees</button>' +
      '<button class="dropdown__item" role="menuitem" type="button" data-toast="' + (c.booked ? "Message sent to " + plural(c.booked, "attendee") : none) + '">Message attendees</button>' +
      '<div class="dropdown__divider" role="separator"></div><button class="dropdown__item" role="menuitem" type="button" data-class-cancel>Cancel class</button></div></div>';
    App.initDropdowns(r);
  }
  // Keeps the list in date order and the counts and subtitle right
  function settle() {
    var end = $("[data-filter-empty]", list);
    rows().sort(function (a, b) { a = rec(a); b = rec(b); return (a.date + a.start).localeCompare(b.date + b.start); }).forEach(function (r) { list.insertBefore(r, end); });
    App.refreshList(list); App.recount();
    var last = rows().map(function (r) { return rec(r).date; }).pop();
    $("[data-class-range]").textContent = last && dateOf(last) - dateOf(TODAY) > 6.5 * 864e5 ? "Until " + dayLabel(last) : "Next 7 days";
  }
  function add(c) {
    var r = document.createElement("div");
    r.className = "class-row"; r.setAttribute("data-row", "");
    paint(r, c); list.appendChild(r);
    return r;
  }
  // The class that shares a room or an instructor at the same time, if any
  function clash(c, skip) {
    return rows().filter(function (r) { return r !== skip; }).map(rec).filter(function (o) {
      return o.date === c.date && mins(c.start) < mins(o.end) && mins(o.start) < mins(c.end) && ((c.room && o.room === c.room) || (c.instructor && o.instructor === c.instructor));
    })[0];
  }
  function clashText(c, o) { return (c.room && o.room === c.room ? c.room : c.instructor) + " is taken by " + o.name + ", " + o.start + " – " + o.end + "."; }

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
    $("[data-class-desc]").textContent = editing ? (c.booked ? plural(c.booked, "person").replace("persons", "people") + " booked. They get an email if the time or room changes." : "No one has booked yet, so you can change anything.") : "Set the time, the room and how many people can join.";
    $("[data-class-submit]").textContent = editing ? "Save changes" : "Add class";
  }
  function blank() { return { name: "", instructor: "", room: "Studio 1", date: "2026-12-04", start: "18:00", end: "19:00", spots: 12, booked: 0, price: "", repeat: false, online: true }; }
  load(blank());

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-class-new], [data-class-edit], [data-class-cancel]");
    if (!b) return;
    var r = b.closest(".class-row");
    if (b.hasAttribute("data-class-cancel")) { App.removeRow(r, rec(r).name + " cancelled"); return; }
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
    if (editing) paint(editing, c); else add(c);
    App.closeDialog(dlg); settle();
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
    App.closeDialog(imp); settle();
    App.toast(why.join(" · "), added.length ? { action: "Undo", onAction: function () { added.forEach(function (r) { r.remove(); }); settle(); } } : null);
  });
})();
