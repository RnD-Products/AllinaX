/* ==========================================================================
   Service categories (no Figma frame; built from the existing components).
   Loads after services.js on BK-05: Manage categories dialog, chips and card badges.
   Saved in this browser: the list as "ax-service-categories", each service's own
   category with the service ("ax-services", see bookings-data.js).
   state = { cats: [{ id, name, tone }], of: { serviceId: catId } }
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, BK = window.BK, MAX = 12;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function plural(n) { return n + " service" + (n === 1 ? "" : "s"); }

  /* ---- BK-05 ---- */
  var grid = $("#service-grid"), dlg = $("#categories-dialog");
  if (!grid || !dlg) return;
  var chips = $("[data-filter-group='#service-grid']"), addCard = $(".add-card", grid);
  function cards() { return $$("article", grid); }
  function badge(card) { return $(".service-card__footer .badge", card); }
  var state = { cats: BK.cats(), of: {} }, ids = {};
  state.cats.forEach(function (c) { ids[c.id] = true; });
  BK.services(true).forEach(function (s) { state.of[s.id] = ids[s.cat] ? s.cat : state.cats[0].id; });
  function keepSaved(next, prev) {
    BK.write("ax-service-categories", next.cats);
    Object.keys(next.of).forEach(function (id) { if (next.of[id] !== prev.of[id]) BK.saveService(id, { cat: next.of[id] }); });
  }
  function count(s, id) { return cards().filter(function (c) { return s.of[c.getAttribute("data-id")] === id; }).length; }

  function draw() {
    var active = grid.getAttribute("data-filter-value") || "all";
    if (active !== "all" && !state.cats.some(function (c) { return c.id === active; })) active = "all";
    chips.innerHTML = [{ id: "all", name: "All", n: cards().length }].concat(state.cats).map(function (c) {
      return '<button class="chip" type="button" data-filter="' + c.id + '" aria-pressed="' + (c.id === active) + '">' + esc(c.name) + '<span class="chip__count">' + (c.n != null ? c.n : count(state, c.id)) + "</span></button>";
    }).join("");
    chips._init = false; App.initFilters(chips.parentNode);
    cards().forEach(function (card) {
      var id = state.of[card.getAttribute("data-id")], c = state.cats.filter(function (x) { return x.id === id; })[0], b = badge(card);
      card.setAttribute("data-tags", id); b.textContent = c.name; b.className = "badge badge--" + c.tone;
    });
    addCard.setAttribute("data-tags", state.cats.map(function (c) { return c.id; }).join(" "));
    grid.setAttribute("data-filter-value", active); App.refreshList(grid);
  }
  if (BK.read("ax-service-categories", null) || BK.read("ax-services", null)) draw();

  /* ---- Dialog: edits a copy, Save applies it ---- */
  var form = $("form", dlg), list = $("[data-cat-list]", dlg), note = $("[data-cat-note]", dlg), work = null;
  function row(c) {
    var n = count(work, c.id), label = esc(c.name || "new category");
    return '<div class="cat-row" data-cat="' + c.id + '"><div class="field"><input class="input" value="' + esc(c.name) + '" maxlength="30" placeholder="Category name" aria-label="Category name" autocomplete="off"></div>' +
      '<span class="cat-row__count t-body-s c-muted">' + plural(n) + '</span><button class="icon-btn icon-btn--32" type="button" data-cat-remove aria-label="Delete ' + label + '"><span class="icon i-trash" aria-hidden="true"></span></button></div>';
  }
  function keep() { $$("[data-cat]", list).forEach(function (r) { var i = $("input", r); if (i) find(r).name = i.value.trim(); }); }
  function find(r) { return work.cats.filter(function (c) { return c.id === r.getAttribute("data-cat"); })[0]; }
  function drawList(focusId) {
    list.innerHTML = work.cats.map(row).join("");
    note.textContent = "";
    var r = focusId && $('[data-cat="' + focusId + '"] input', list); if (r) r.focus();
  }
  function open() { work = copy(state); drawList(); }
  open();
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-cat-open]"); if (!b) return;
    open(); App.openDialog(dlg.id, b);
  });
  dlg.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    var r = b.closest("[data-cat]");
    if (b.hasAttribute("data-cat-add")) {
      keep();
      if (work.cats.length >= MAX) { note.textContent = "You can have up to " + MAX + " categories."; return; }
      var id = "c" + Date.now(); work.cats.push({ id: id, name: "", tone: "neutral" }); drawList(id);
    } else if (b.hasAttribute("data-cat-remove")) {
      keep();
      var c = find(r), n = count(work, c.id), others = work.cats.filter(function (x) { return x !== c && x.name; });
      if (work.cats.length === 1 || (n && !others.length)) { note.textContent = "Keep at least one category for your services."; return; }
      if (!n) { work.cats.splice(work.cats.indexOf(c), 1); drawList(); $("[data-cat-add]", dlg).focus(); return; }
      r.innerHTML = '<label class="cat-row__move t-body-s" for="mv-' + c.id + '">Move ' + plural(n) + " from " + esc(c.name || "this category") + ' to</label><select class="input select" id="mv-' + c.id + '">' + others.map(function (o) { return '<option value="' + o.id + '">' + esc(o.name) + "</option>"; }).join("") +
        '</select><button class="btn btn--dark btn--md" type="button" data-cat-move>Move and delete</button><button class="btn btn--ghost btn--md" type="button" data-cat-keep>Keep</button>';
      $("select", r).focus();
    } else if (b.hasAttribute("data-cat-move")) {
      var from = r.getAttribute("data-cat"), to = $("select", r).value;
      keep();
      Object.keys(work.of).forEach(function (k) { if (work.of[k] === from) work.of[k] = to; });
      work.cats = work.cats.filter(function (x) { return x.id !== from; }); drawList(to);
    } else if (b.hasAttribute("data-cat-keep")) { keep(); drawList(r.getAttribute("data-cat")); }
  });
  list.addEventListener("input", function (e) { if (e.target.matches("input")) { App.fieldError(e.target, ""); note.textContent = ""; } });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if ($("[data-cat-move]", list)) { note.textContent = "Finish moving the services, or choose Keep."; $("[data-cat-move]", list).focus(); return; }
    keep();
    var seen = {}, bad = null;
    $$("[data-cat]", list).forEach(function (r) {
      var i = $("input", r), v = i.value.trim(), k = v.toLowerCase(), msg = !v ? "Give it a name, or delete it." : k === "all" ? "“All” is already used by the filter." : seen[k] ? "You already have a category with this name." : "";
      seen[k] = true; App.fieldError(i, msg); if (msg && !bad) bad = i;
    });
    if (bad) { bad.focus(); return; }
    if (JSON.stringify(work) === JSON.stringify(state)) { App.closeDialog(dlg); return; }
    var before = state; state = copy(work); keepSaved(state, before); draw();
    App.closeDialog(dlg);
    App.toast("Categories updated", { action: "Undo", onAction: function () { keepSaved(before, state); state = before; draw(); } });
  });
})();
