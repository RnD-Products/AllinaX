/* ==========================================================================
   Bookings module (loads after app.js)
   - BK-02 bulk bar: [data-bookings-bulk="confirm|remind|reschedule|complete|cancel"].
     Confirm, Reschedule and Cancel ask first in <dialog id="…-bulk-dialog">;
     [data-bookings-apply] does it. Every change has Undo.
     [data-bulk-n] = "3 bookings", [data-bulk-names] = "Daniel, Lena and Sofia".
   - [data-bookings-export]: downloads the rows that are showing as bookings.csv.
   - BK-05: [data-service-sort] re-orders the service cards.
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function text(el) { return el ? el.textContent.trim() : ""; }

  /* ---- BK-02 ---- */
  var list = $("#booking-rows");
  if (list) {
    var scope = list.closest("[data-select-scope]");
    var name = function (r) { return text($(".cell-person > div > span", r)); };
    var plural = function (n) { return n + " booking" + (n === 1 ? "" : "s"); };
    var names = function (rows) {
      var f = rows.map(function (r) { return name(r).split(" ")[0]; }), n = f.length;
      if (n === 1) return f[0];
      if (n > 3) return f.slice(0, 2).join(", ") + " and " + (n - 2) + " more";
      return f.slice(0, -1).join(", ") + " and " + f[n - 1];
    };
    var refresh = function () { App.refreshList(list); App.recount(); };
    var clearPicks = function () { $$("[data-select-row]", scope).forEach(function (c) { c.checked = false; }); App.updateSelection(scope); };
    // Runs change(row) on the picked rows, then offers Undo
    var apply = function (rows, change, msg) {
      var before = rows.map(function (r) {
        var b = $("[data-status]", r), d = r.cells[3];
        return { r: r, tags: r.getAttribute("data-tags"), cls: b.className, txt: b.textContent, date: d.innerHTML };
      });
      rows.forEach(change);
      clearPicks(); refresh();
      App.toast(msg, { action: "Undo", onAction: function () {
        before.forEach(function (s) { var b = $("[data-status]", s.r); s.r.setAttribute("data-tags", s.tags); b.className = s.cls; b.textContent = s.txt; s.r.cells[3].innerHTML = s.date; });
        refresh();
      } });
    };
    var setStatus = function (r, label, variant, tag) {
      var b = $("[data-status]", r);
      b.className = "badge" + (variant ? " badge--" + variant : ""); b.textContent = label;
      r.setAttribute("data-tags", "b " + tag);
    };
    var isUpcoming = function (r) { return /\bupcoming\b/.test(r.getAttribute("data-tags")); };
    var fill = function (dlg, rows) {
      var n = rows.length;
      $$("[data-bulk-n]", dlg).forEach(function (el) { el.textContent = plural(n); });
      $$("[data-bulk-names]", dlg).forEach(function (el) { el.textContent = names(rows); });
      var desc = $("[data-confirm-desc]", dlg);
      if (desc) desc.textContent = n === 1
        ? "The selected booking moves to Confirmed. " + names(rows) + " gets a confirmation email with the time, place and a calendar invite, and the slot stays reserved on your calendar."
        : "The " + n + " selected bookings move to Confirmed. Each customer gets a confirmation email with the time, place and a calendar invite, and the slots stay reserved on your calendar.";
    };
    scope.addEventListener("click", function (e) {
      var b = e.target.closest("[data-bookings-bulk]");
      if (!b) return;
      var rows = App.pickedRows(scope), what = b.getAttribute("data-bookings-bulk");
      if (!rows.length) return;
      if (what === "remind") {
        var next = rows.filter(isUpcoming), skipped = rows.length - next.length;
        if (!next.length) { App.toast("Reminders only go to upcoming bookings"); return; }
        clearPicks();
        App.toast("Reminder sent to " + names(next) + (skipped ? " · " + skipped + " past skipped" : ""));
      } else if (what === "complete") {
        apply(rows, function (r) { setStatus(r, "Completed", "", "completed"); }, plural(rows.length) + " marked completed");
      } else {
        var dlg = document.getElementById(what + "-bulk-dialog");
        fill(dlg, rows); App.openDialog(dlg.id, b);
      }
    });
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-bookings-apply]");
      if (!b) return;
      var dlg = b.closest("dialog"), rows = App.pickedRows(scope), what = b.getAttribute("data-bookings-apply"), label = plural(rows.length);
      App.closeDialog(dlg);
      if (!rows.length) return;
      if (what === "confirm") apply(rows, function (r) { setStatus(r, "Confirmed", "success", "upcoming"); }, label + " confirmed" + ($("[data-confirm-email]", dlg).checked ? " · emails sent" : ""));
      if (what === "cancel") apply(rows, function (r) { setStatus(r, "Cancelled", "", "cancelled"); }, label + " cancelled");
      if (what === "reschedule") {
        var day = $("#bulk-date").value;
        apply(rows, function (r) { setStatus(r, "Confirmed", "success", "upcoming"); r.cells[3].firstChild.nodeValue = day; }, label + " moved to " + day);
      }
    });
    var exp = $("[data-bookings-export]");
    if (exp) exp.addEventListener("click", function () {
      var rows = $$("tr[data-tags]", list).filter(function (r) { return !r.hidden && r.offsetParent !== null; });
      if (!rows.length) { App.toast("Nothing to export. Clear the filters first."); return; }
      App.downloadCSV("bookings.csv", [["Customer", "Email", "Service", "Length", "Date", "Time", "Status", "Payment", "Amount"]].concat(rows.map(function (r) {
        function first(c) { return r.cells[c].firstChild.nodeValue.trim(); }
        function sub(c) { return text($(".table__sub", r.cells[c])); }
        return [name(r), sub(1), first(2), sub(2), first(3), sub(3), text($("[data-status]", r)), text(r.cells[5]), text(r.cells[6])];
      })));
      App.toast(plural(rows.length) + " exported to bookings.csv");
    });
  }

  /* ---- BK-05 sort ---- */
  var sort = $("[data-service-sort]"), grid = $("#service-grid");
  if (sort && grid) {
    var cards = $$("article", grid), end = $(".add-card", grid);
    var price = function (c) { var v = text($$(".meta-tile__value", c)[1]); return v === "Free" ? 0 : parseFloat(v.replace(/[^\d.]/g, "")); };
    var booked = function (c) { return parseInt(text($(".service-card__footer .t-body-s", c)), 10) || 0; };
    var order = function () {
      var by = sort.value, l = cards.slice();
      // "Most booked" is the default and keeps the designed order on load
      l.sort(function (a, b) { return by === "name" ? text($("h2", a)).localeCompare(text($("h2", b))) : by === "price" ? price(a) - price(b) : booked(b) - booked(a); });
      l.forEach(function (c) { grid.insertBefore(c, end); });
    };
    sort.addEventListener("change", order);
  }
})();
