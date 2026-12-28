/* ==========================================================================
   store.js: the Store pages (st-*.html). Draws every list from js/store-data.js,
   saves changes through App.store.change and offers Undo.
   Loaded after store-data.js and before app.js: rows exist before app.js wires
   dropdowns, filters and pages, and the handlers here run first.
     lists ......... #product-rows, #order-rows, #inv-rows, #disc-rows
     one record .... st-02-product.html?id=SKU | ?new=1, st-04-order.html?id=1042,
                     st-08-discount.html?id=CODE | ?new=1 (no id = the Figma sample)
     numbers ....... [data-st="name"] in stat cards and chips
   Real account (REAL): lists hold only the owner's records, an empty list shows its Figma
   empty state (emptyView), and an editor or order opened without a valid id says so.
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App, S = App.store, esc = S.esc, usd = S.usd, ACC = window.AllinaxAccount, REAL = S.REAL;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var params = new URLSearchParams(location.search), booted = false;
  if (REAL) {                                                         // drawn variants of a list that need a record: the live list does the same
    var base = { "st-01b-empty": "st-01-products", "st-01c-delete": "st-01-products", "st-03b-empty": "st-03-orders", "st-05b-adjust": "st-05-inventory", "st-07b-empty": "st-07-discounts", "st-09b-connect": "st-09-couriers" }[location.pathname.split("/").pop().replace(".html", "")];
    if (base) { location.replace(base + ".html"); return; }
  }
  function num(v) { return parseFloat(String(v).replace(/[^0-9.\-]/g, "")); }
  function whole(v) { v = String(v).replace(/[\s,]/g, ""); return /^\d+$/.test(v) ? +v : NaN; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function done(msg, undo, opts) {
    if (!S.saved) msg += ". This browser's storage is full, so it won't be kept after you close the page.";
    var t = App.toast(msg, undo ? { action: "Undo", onAction: undo, duration: 5000 } : opts); if (undo) last = t;
  }
  var last = null;                                                    // only the newest change can be undone
  S.onChange(function () { if (last) last.close(); last = null; });
  function put(name, text) { $$('[data-st="' + name + '"]').forEach(function (el) { if (el.textContent !== String(text)) el.textContent = text; }); }
  function own(sel, fn) {                                            // a click handled here only, not by app.js
    document.addEventListener("click", function (e) {
      var t = e.target.closest(sel); if (!t) return;
      e.preventDefault(); e.stopImmediatePropagation(); shut(t); fn(t, e);
    });
  }
  function shut(t) { var d = t.closest("[data-dropdown]"); if (!d) return; d.classList.remove("is-open"); var b = $("[data-dropdown-trigger]", d); if (b) { b.setAttribute("aria-expanded", "false"); b.focus(); } }
  function picked(t) { return App.pickedRows(t.closest("[data-select-scope]")).map(function (r) { return r.getAttribute("data-id"); }); }
  function field(id, label, control) { return '<div class="field"><label class="field__label" for="' + id + '">' + label + "</label>" + control + "</div>"; }
  function input(id, label, value, more) { return field(id, label, '<input class="input" id="' + id + '" value="' + esc(value) + '" ' + (more || "") + ">"); }
  function options(list, value) { return list.map(function (o) { var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (v === value ? " selected" : "") + ">" + esc(t) + "</option>"; }).join(""); }
  function select(id, label, list, value, more) { return field(id, label, '<select class="input select" id="' + id + '" ' + (more || "") + ">" + options(list, value) + "</select>"); }
  function toggle(id, title, sub, on) { return '<label class="toggle-row"><input class="toggle" type="checkbox" id="' + id + '"' + (on ? " checked" : "") + ' aria-label="' + esc(title) + '"><span class="toggle-row__text"><span class="toggle-row__title">' + title + '</span><span class="toggle-row__sub">' + sub + "</span></span></label>"; }
  function bad(ctrl, msg) { App.fieldError(ctrl, msg); ctrl.focus(); return false; }
  document.addEventListener("input", function (e) { var f = e.target.closest && e.target.closest("dialog .field--error"); if (f) App.fieldError(e.target, ""); });

  /* ---- Real account: empty page, stat cards, choices from the records ---- */
  function emptyView(on, o) {                                         // everything under the tabs gives way to one empty state
    var box = $(".content"), node = $("[data-empty-view]", box);
    Array.prototype.slice.call(box.children).forEach(function (el) { if (el === node || el.classList.contains("tabs")) return; if (on && o.alone) el.remove(); else el.hidden = !!on; });
    if (on && o.alone) $$("dialog[data-state-open], #refund-dialog, #tracking-dialog").forEach(function (d) { d.remove(); });
    $$(".page-header__actions [data-export-table], .page-header__actions [data-stock-import], .page-header__actions [data-stock-receive]").forEach(function (b) { b.hidden = !!on; });
    if (on && o.alone) $(".page-header__actions").hidden = true;
    if (node) node.remove(); if (!on) return;
    node = document.createElement("div"); node.setAttribute("data-empty-view", ""); node.innerHTML = ACC.emptyPage(o); box.appendChild(node);
  }
  var ADD = { label: "Add product", href: "st-02-product.html?new=1", icon: "i-plus", primary: true };
  function notFound(what, list, asked) {
    var W = what.charAt(0).toUpperCase() + what.slice(1);
    document.title = W + (asked ? " not found" : "s") + " · Store · AllinaX"; $$("dialog").forEach(function (d) { d.removeAttribute("data-state-open"); });
    emptyView(true, { alone: true, icon: what === "product" ? "i-shopping-bag-30" : what === "order" ? "i-package-30 icon--flip-y" : "i-sparkles-30 icon--flip-y", title: asked ? W + " not found" : "Choose " + (what === "order" ? "an " : "a ") + what, text: asked ? "It may have been deleted, or the link is wrong." : "Open one from your " + what + " list.", actions: [{ label: "Go to " + what + "s", href: list, primary: true }] });
  }
  function cards(list) {                                              // [value, caption, label]; the drawn sample graphics go
    if (!REAL) return;
    $$(".stat-row .stat-card").forEach(function (c, i) {
      $$(".stat-graphic:not(.stat-stripes)", c).forEach(function (g) { g.remove(); }); var x = list[i]; if (!x) return;
      if (x[0] != null) $(".t-num-l", c).textContent = x[0]; if (x[1] != null) $(".stat-card__caption", c).textContent = x[1]; if (x[2]) $(".stat-card__label", c).textContent = x[2];
    });
  }
  function refill(sel, first, list) {                                 // a filter's choices, keeping the picked one
    var s = $(sel), v = s && s.value; if (!s || !REAL) return;
    s.innerHTML = options([first].concat(list), v); if (!s.value) s.value = first[0]; s.parentNode.hidden = list.length < 2;
  }
  function uniq(l) { return l.filter(function (x, i) { return x && l.indexOf(x) === i; }).sort(); }
  function since(days) { return S.addDays(S.TODAY, 1 - days); }        // "7 days" = today and the six before it
  function recent(days) { return S.orders().filter(function (o) { return o.at.slice(0, 10) >= since(days); }); }
  function sum(l, f) { return Math.round(l.reduce(function (n, x) { return n + f(x); }, 0) * 100) / 100; }
  function sampleOut(root) { $$("[data-fill]", root).forEach(function (e) { e.textContent = ""; }); root.removeAttribute("data-default-row"); }
  if (REAL) $$("#adjust-dialog, #connect-dialog, #delete-dialog").forEach(function (d) { sampleOut(d); var u = $("[data-adjust-units]", d), n = $("[data-adjust-new]", d), m = $("[data-connect-email]", d); if (u) u.value = ""; if (n) n.textContent = "0"; if (m) m.value = ACC.me().email; });

  /* ---- Row parts ------------------------------------------------------------------ */
  function check(label) { return '<td><input class="checkbox checkbox--ink" type="checkbox" data-select-row aria-label="Select ' + esc(label) + '"></td>'; }
  function cell(html, more) { return '<td class="t-medium"' + (more || "") + ">" + html + "</td>"; }
  function sub(t) { return '<span class="table__sub">' + esc(t) + "</span>"; }
  function badge(text, kind, attr) { return '<span class="badge badge--' + kind + '"' + (attr || "") + ">" + esc(text) + "</span>"; }
  function menu(name, items) {
    return '<td class="text-right"><div class="dropdown" data-dropdown><button class="icon-btn icon-btn--32 icon-btn--surface" type="button" data-dropdown-trigger aria-label="Actions for ' + esc(name) + '"><span class="icon i-more" aria-hidden="true"></span></button><div class="dropdown__menu" role="menu">' +
      items.map(function (i) {
        if (!i) return '<div class="dropdown__divider" role="separator"></div>';
        return i.href ? '<a class="dropdown__item" role="menuitem" href="' + i.href + '">' + i.text + "</a>" : '<button class="dropdown__item' + (i.red ? " c-red" : "") + '" role="menuitem" type="button" ' + i.attr + ">" + i.text + "</button>";
      }).join("") + "</div></div></td>";
  }
  function productCell(p, line) { return '<td><a class="cell-product" href="st-02-product.html?id=' + encodeURIComponent(p.id) + '"><img class="thumb" src="' + esc(p.img) + '" alt=""><div><span>' + esc(p.name) + "</span>" + sub(line) + "</div></a></td>"; }
  function fill(id, html, page) {                                     // swap the rows, keep the "no match" row, filters and page
    var body = $(id); if (!body) return;
    var tail = $("[data-filter-empty]", body);
    $$("tr[data-row]", body).forEach(function (r) { r.remove(); });
    var t = document.createElement("tbody"); t.innerHTML = html;
    while (t.firstChild) body.insertBefore(t.firstChild, tail);
    if (booted) { App.init(body); App.refreshList(body); if (page) App.repage(body, page); }
  }
  function stripes(a, b) {                                            // the "42 / 48" graphic in the first stat card
    var g = $(".stat-stripes"); if (!g) return;
    var r = b ? a / b : 0, w = Math.round(120 * r), seg = $$(".stat-stripes__seg", g), text = a + " / " + b;
    if ($(".stat-stripes__cap", g).textContent === text) return;
    seg[0].style.setProperty("--w", Math.round(w * 0.52) + "px"); seg[1].style.setProperty("--w", w - Math.round(w * 0.52) + "px"); seg[2].style.setProperty("--w", 120 - w + "px");
    $(".stat-stripes__cap", g).textContent = text; $(".stat-stripes__pct", g).textContent = Math.round(r * 100) + "%";
    g.setAttribute("aria-label", a + " of " + b + ", " + Math.round(r * 100) + "%");
  }
  /* A status select that does the same as the chips (and follows them) */
  document.addEventListener("change", function (e) {
    var s = e.target.closest && e.target.closest("[data-chip-select]"); if (!s) return;
    var chip = $('[data-filter-group="' + s.getAttribute("data-chip-select") + '"] [data-filter="' + s.value + '"]'); if (chip) chip.click();
  });
  document.addEventListener("click", function (e) {
    var c = e.target.closest("[data-filter-group] [data-filter]"); if (!c) return;
    var s = $('[data-chip-select="' + c.closest("[data-filter-group]").getAttribute("data-filter-group") + '"]'); if (s) s.value = c.getAttribute("data-filter");
  });

  /* ======================================================================= Products */
  var FIRST_NINE = ["HG-30", "VC-30", "GC-150", "SP-50", "LC-05", "GS-02", "BL-01", "SM-01", "GC-50"];
  function listed() { return S.products().filter(function (p) { return p.status !== "Archived"; }); }
  function drawProducts() {
    var all = S.products();
    fill("#product-rows", all.map(function (p) {
      var st = S.stockOf(p), live = p.status === "Active", low = live && st[2] === "low" && !p.quietLow, out = live && st[2] === "out";
      var name = low ? "Low stock" : out ? "Out of stock" : p.status, kind = low ? "warning" : out ? "danger" : live ? "success" : "neutral";
      var stock = !live ? "—" + sub(p.status === "Draft" ? "Not published" : "Archived") : p.digital ? "∞" + sub("Digital") : p.track === false ? "∞" + sub("Not tracked")
        : p.onhand + sub(low ? "Low · reorder at " + p.reorder : out ? "Out of stock" : st[2] === "onorder" ? st[0] : p.onhand === 1 ? "unit" : "units");
      return '<tr id="row-' + esc(p.id.toLowerCase()) + '" data-row data-id="' + esc(p.id) + '" data-tags="' + (p.status === "Archived" ? "archived" : "listed " + p.status.toLowerCase() + (low ? " low" : out ? " out" : "")) + '" data-category="' + esc(p.category) + '" data-name="' + esc(p.name) + '" data-sku="' + esc(p.sku) + '" data-price="' + usd(p.price) + '" data-status="' + name + '">' +
        check(p.name) + productCell(p, p.sku + (p.pack ? " · " + p.pack : "")) + "<td>" + esc(p.category) + "</td>" + cell(usd(p.price)) + cell(stock) + "<td>" + badge(name, kind, " data-status") + "</td>" +
        menu(p.name, [{ href: "st-02-product.html?id=" + encodeURIComponent(p.id), text: "Edit product" }, { attr: "data-st-copy", text: "Duplicate" }]
          .concat(p.digital || p.status === "Archived" ? [] : [{ href: "st-05-inventory.html?adjust=" + encodeURIComponent(p.id), text: "Adjust stock" }], [0, { attr: 'data-row-dialog="delete-dialog"', red: 1, text: "Delete" }])) + "</tr>";
    }).join(""));
    var l = listed(), a = l.filter(function (p) { return p.status === "Active"; }), low = l.filter(function (p) { return S.stockOf(p)[2] === "low"; }).length;
    put("all", l.length); put("active", a.length); put("draft", l.length - a.length); put("archived", all.length - l.length);
    put("split", a.length + " active · " + (l.length - a.length) + " draft"); stripes(a.length, l.length);
    put("low", low); if (low !== 5) put("lowcap", "At or under their alert level");
    put("out", l.filter(function (p) { return S.stockOf(p)[2] === "out"; }).length);
    if (!REAL) return; var week = recent(7);
    cards([null, [week.length, usd(sum(week, S.received)) + " revenue"]]); refill('[data-filter-attr="category"]', ["all", "All categories"], uniq(all.map(function (p) { return p.category; })));
    emptyView(!all.length, { icon: "i-shopping-bag-30", title: "Add your first product", text: "Products you add here appear on your business page, in booking checkout and in your online store. Start with one and add more any time.", actions: [{ label: "Import from CSV", icon: "i-download", attrs: "data-product-import" }, ADD] });
  }
  own("#delete-dialog [data-row-remove]", function (t) {
    var dlg = t.closest("dialog"), row = App.rowFor(dlg); App.closeDialog(dlg); if (!row) return;
    var undo = S.change(function (d) { d.removed[row.getAttribute("data-id")] = 1; });
    done(row.getAttribute("data-name") + " deleted", undo);
  });
  document.addEventListener("app:rowdialog", function (e) {
    if (e.target.id !== "delete-dialog") return;
    var id = e.detail.row.getAttribute("data-id"), n = S.toShip().filter(function (o) { return o.items.some(function (i) { return i.sku === id; }); }).length;
    $$(".kv", e.target).pop().lastElementChild.textContent = n ? n + " to ship" : "None";
  }, true);                                                          // the event does not bubble
  own("[data-st-copy]", function (t) {
    var p = S.product(t.closest("[data-row]").getAttribute("data-id")), id = p.sku + "-COPY", n = 2; while (S.product(id)) id = p.sku + "-COPY" + n++;
    var undo = S.change(function (d) {
      var c = JSON.parse(JSON.stringify(p)); c.id = c.sku = id; c.name = p.name + " (copy)"; c.status = "Draft"; c.onhand = c.reserved = c.incoming = 0; c.quietLow = false; delete c.barcode; delete c.variants;
      d.added.unshift(c); delete d.removed[id];
    });
    done(p.name + " duplicated as a draft", undo);
  });
  own("[data-st-bulk]", function (t) {
    var to = t.getAttribute("data-st-bulk"), ids = picked(t); if (!ids.length) return;
    var undo = S.change(function (d) { ids.forEach(function (id) { S.patch(d, id, { status: to }); }); });
    done(plural(ids.length, "product") + (to === "Active" ? " set to active" : to === "Draft" ? " set to draft" : " archived"), undo);
  });

  /* ======================================================================= Inventory */
  function drawInventory() {
    var l = listed(), order = FIRST_NINE.slice(0, 7).concat(["CE-30", "AH-100"]);
    l = l.map(function (p, i) { var k = order.indexOf(p.id); return [k > -1 ? k : S.product(p.id) && isNew(p.id) ? -100 + i : 100 + i, p]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
    fill("#inv-rows", l.map(function (p) {
      var st = S.stockOf(p), pct = p.digital ? 100 : Math.min(100, Math.round(p.onhand / (p.max || 1) * 100)), tail = st[2] === "low" ? " level__fill--low" : st[2] === "out" || st[2] === "onorder" ? " level__fill--out" : "";
      return '<tr id="row-' + esc(p.id.toLowerCase()) + '" data-row data-id="' + esc(p.id) + '" data-tags="' + st[2] + '" data-category="' + esc(p.category) + '" data-location="' + esc(p.location || "") + '" data-name="' + esc(p.name) + '" data-sku="' + esc(p.sku) + '" data-onhand="' + p.onhand + '" data-reserved="' + p.reserved + '" data-max="' + p.max + '" data-reorder="' + p.reorder + '" data-incoming="' + (p.incoming || 0) + '">' +
        check(p.name) + productCell(p, p.pack || "") + cell(esc(p.sku)) + cell(p.digital ? "∞" : p.onhand, ' data-cell="onhand"') + cell(p.digital ? "—" : p.reserved) + cell(p.digital ? "∞" : Math.max(0, p.onhand - p.reserved), ' data-cell="available"') +
        '<td><div class="level"><span class="level__track"><span class="level__fill' + tail + '" style="width:' + pct + '%"></span></span><span data-cell="pct">' + pct + "%</span></div></td><td>" + badge(st[0], st[1], " data-status") + "</td>" +
        menu(p.name, (p.digital ? [] : [{ attr: 'data-row-dialog="adjust-dialog"', text: "Adjust stock" }]).concat([{ href: "st-02-product.html?id=" + encodeURIComponent(p.id), text: "Edit product" }], p.digital ? [] : [{ attr: "data-st-reorder-one", text: "Reorder from supplier" }, { attr: "data-st-history", text: "Stock history" }])) + "</tr>";
    }).join(""));
    var n = function (k) { return l.filter(function (p) { return S.stockOf(p)[2] === k; }).length; };
    put("all", l.length); put("low", n("low")); put("out", n("out")); put("onorder", n("onorder"));
    put("units", String(l.reduce(function (s, p) { return s + p.onhand; }, 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")); put("unitscap", "Across " + l.length + (REAL && l.length === 1 ? " product" : " products"));
    if (n("low") !== 5) put("lowcap", "At or under their alert level");
    stripes(l.length - n("low") - n("out"), l.length);
    if (REAL) {
      cards([null, [sum(recent(7).filter(function (o) { return o.pay !== "Refunded"; }), S.units), "Units in store orders"], null, [null, n("onorder") ? "Waiting for delivery" : "Nothing on the way"]]);
      refill('[data-filter-attr="category"]', ["all", "All categories"], uniq(l.map(function (p) { return p.category; }))); refill('[data-filter-attr="location"]', ["all", "All locations"], uniq(l.map(function (p) { return p.location; })));
      emptyView(!l.length, { icon: "i-package-30 icon--flip-y", title: "No stock to track yet", text: "Add a product with a quantity and its stock level, low stock alerts and reorders show up here.", actions: [ADD] });
    }
    // "Reorders" appears next to Import CSV once there is one to look at
    var open = S.reorders().filter(function (r) { return r.status !== "Received"; }).length, host = $("[data-stock-import]"), b = $("[data-reorders]");
    if (host && S.reorders().length && !b) { b = document.createElement("button"); b.type = "button"; b.className = "btn btn--secondary"; b.setAttribute("data-reorders", ""); host.parentNode.insertBefore(b, host); }
    if (b) { b.hidden = !S.reorders().length; b.textContent = "Reorders" + (open ? " (" + open + ")" : ""); }
  }
  function isNew(id) { return !S.seedProducts().some(function (p) { return p.id === id; }); }
  own("[data-adjust-save]", function (t) {
    var dlg = t.closest("dialog"), box = $("[data-adjust-units]", dlg), v = box.value.replace(/\s/g, ""), pick = $("[data-adjust-pick]", dlg);
    var row = App.rowFor(dlg), p = S.product(pick && !pick.hidden ? $("select", pick).value : row && row.getAttribute("data-id")); if (!p) return;
    if (!/^[+\-]?\d+$/.test(v) || !+v) return bad(box, "Use + to add or - to remove, like +40 or -3.");
    if (p.onhand + +v < 0) return bad(box, "You only have " + p.onhand + " units on hand.");
    var why = $("#adjust-reason", dlg).value; App.closeDialog(dlg);
    var undo = S.change(function (d) { S.move(d, p.id, +v, why, why === "Received stock" ? { incoming: Math.max(0, (p.incoming || 0) - +v) } : null); });
    done(p.name + ": " + (p.onhand + +v) + " units on hand", undo);
  });
  own("[data-stock-receive]", function (t) {
    var dlg = $("#adjust-dialog"), s = $("#adjust-product"), row = $("#row-gc-150") || $$("#inv-rows [data-row]").filter(function (r) { return !S.product(r.getAttribute("data-id")).digital; })[0];
    if (!row) { App.toast("Digital products have no stock to receive"); return; }
    s.innerHTML = options(listed().filter(function (p) { return !p.digital; }).map(function (p) { return [p.id, p.name + " · " + p.sku]; }), row.getAttribute("data-id"));
    openAdjust(row, t); $("[data-adjust-pick]", dlg).hidden = false; $("#adjust-reason").value = "Received stock"; s.focus();
  });
  function openAdjust(row, opener) { var dlg = $("#adjust-dialog"); App.dialogRow = row; row._dlg = dlg.id; App.fillDialog(dlg, row); App.openDialog(dlg.id, opener); }
  document.addEventListener("app:rowdialog", function (e) { var p = e.target.id === "adjust-dialog" && $("[data-adjust-pick]", e.target); if (p) { p.hidden = true; App.fieldError($("[data-adjust-units]", e.target), ""); var ub = $("[data-adjust-units]", e.target); if (App.dialogRow) { ub.value = ""; ub.placeholder = "+40 or -3"; } var u = +$("[data-adjust-units]", e.target).value.replace(/\s/g, ""); $("[data-adjust-new]", e.target).textContent = +e.detail.row.getAttribute("data-onhand") + (u || 0); } }, true);
  document.addEventListener("change", function (e) {
    if (e.target.id !== "adjust-product") return;
    var row = $("#row-" + CSS.escape(e.target.value.toLowerCase())), wrap = $("[data-adjust-pick]"), ub = $("[data-adjust-units]"), typed = ub.value; App.dialogRow = row; row._dlg = "adjust-dialog"; App.fillDialog($("#adjust-dialog"), row); wrap.hidden = false; ub.value = typed; ub.dispatchEvent(new Event("input", { bubbles: true }));
  });
  own("[data-st-history]", function (t) {
    var p = S.product(t.closest("[data-row]").getAttribute("data-id")), log = S.log(p.id);
    App.makeDialog({ id: "history-dialog", title: "Stock history", desc: p.name + " · " + p.sku + " · " + p.onhand + " on hand", icon: "i-package-26 icon--flip-y", tone: "yellow",
      body: log.length ? '<div class="inset-box inset-box--col" style="max-height:320px;overflow:auto">' + log.slice(0, 50).map(function (l) { var d = new Date(l.at); return '<div class="kv"><span>' + esc(l.why) + " · " + d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + ", " + d.toTimeString().slice(0, 5) + "</span><span>" + (l.by > 0 ? "+" : "−") + Math.abs(l.by) + " → " + l.to + "</span></div>"; }).join("") + "</div>"
        : '<p class="t-body-m c-muted">No changes yet. Adjustments, imports, shipped orders and received reorders are listed here.</p>' });
  });

  /* ---- Reorders: draft -> ordered -> received ---- */
  function addReorder(ids) {
    var items = ids.map(S.product).filter(function (p) { return p && !p.digital; }).map(function (p) { return { id: p.id, qty: S.reorderQty(p) }; });
    if (!items.length) { App.toast("Digital products don't need a reorder"); return; }
    var undo = S.change(function (d) { var n = d.reorders.reduce(function (m, r) { return Math.max(m, +r.id.slice(3)); }, 100) + 1; d.reorders.unshift({ id: "RO-" + n, at: S.TODAY, status: "Draft", items: items }); });
    App.toast("Reorder draft saved · " + plural(items.length, "product"), { action: "Open", onAction: showReorders, duration: 6000 });
    return undo;
  }
  own("[data-st-reorder-one]", function (t) { addReorder([t.closest("[data-row]").getAttribute("data-id")]); });
  own("[data-st-reorder]", function (t) { var ids = picked(t); $$("[data-select-row]").forEach(function (c) { c.checked = false; }); if (ids.length) addReorder(ids); });
  own("[data-reorders]", function () { showReorders(); });
  function reorderHTML() {
    return S.reorders().map(function (r) {
      var draft = r.status === "Draft";
      return '<div class="inset-box inset-box--col" data-ro="' + r.id + '"><div class="row" style="justify-content:space-between;gap:12px"><span class="t-body-m-medium">' + r.id + " · " + S.short(r.at) + "</span>" + badge(r.status, draft ? "neutral" : r.status === "Ordered" ? "info" : "success") + "</div>" +
        r.items.map(function (i, k) {
          var p = S.product(i.id), name = p ? p.name : i.id;
          return '<div class="row" style="justify-content:space-between;gap:12px"><span class="t-body-s">' + esc(name) + " · " + esc(i.id) + "</span>" + (draft ? '<input class="input" style="width:88px;height:36px;flex:none" inputmode="numeric" value="' + i.qty + '" data-ro-qty="' + k + '" aria-label="Units of ' + esc(name) + '">' : '<span class="t-body-m-medium">' + i.qty + " units</span>") + "</div>";
        }).join("") +
        '<div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn btn--white btn--sm" type="button" data-ro-do="pdf">Download order sheet</button>' + (draft ? '<button class="btn btn--dark btn--sm" type="button" data-ro-do="ordered">Mark as ordered</button>' : r.status === "Ordered" ? '<button class="btn btn--dark btn--sm" type="button" data-ro-do="received">Mark as received</button>' : "") +
        '<button class="btn btn--ghost btn--sm" type="button" data-ro-do="remove">Delete</button></div></div>';
    }).join("") || '<p class="t-body-m c-muted">No reorders yet. Choose "Reorder from supplier" on a product to start one.</p>';
  }
  function showReorders() {
    App.makeDialog({ id: "reorder-dialog", wide: true, title: "Reorders", desc: "Check the quantities, download the order sheet and send it to your supplier. Stock goes up when you mark it as received.", icon: "i-package-26 icon--flip-y", tone: "yellow", body: '<div class="stack gap-5" data-ro-list>' + reorderHTML() + "</div>" });
  }
  document.addEventListener("change", function (e) {
    if (!e.target.matches || !e.target.matches("[data-ro-qty]")) return;
    var n = whole(e.target.value), id = e.target.closest("[data-ro]").getAttribute("data-ro"), k = +e.target.getAttribute("data-ro-qty"), r = S.reorders().filter(function (x) { return x.id === id; })[0];
    if (!(n > 0)) { e.target.value = r.items[k].qty; App.toast("Enter 1 unit or more"); return; }
    S.change(function (d) { d.reorders.filter(function (x) { return x.id === id; })[0].items[k].qty = n; });
  });
  own("[data-ro-do]", function (t) {
    var id = t.closest("[data-ro]").getAttribute("data-ro"), what = t.getAttribute("data-ro-do"), r = S.reorders().filter(function (x) { return x.id === id; })[0], list = $("[data-ro-list]"), undo;
    if (what === "pdf") {
      App.downloadPDF(id + "-order-sheet.pdf", { title: "Order sheet " + id, subtitle: "For your supplier", meta: [["Date", S.day(r.at, true)], ["Deliver to", S.shipping().location || "—"], ["Status", r.status]], columns: ["Product", "SKU", "Units"], rows: r.items.map(function (i) { var p = S.product(i.id); return [p ? p.name + (p.pack ? ", " + p.pack : "") : i.id, i.id, String(i.qty)]; }), totals: [["Total units", String(r.items.reduce(function (n, i) { return n + i.qty; }, 0))]] });
      App.toast(id + "-order-sheet.pdf downloaded"); return;
    }
    undo = S.change(function (d) {
      var x = d.reorders.filter(function (y) { return y.id === id; })[0], set = function (k) { x.items.forEach(function (i) { var p = S.product(i.id); if (p) S.patch(d, i.id, { incoming: Math.max(0, (p.incoming || 0) + k * i.qty) }); }); };
      if (what === "remove") { if (x.status === "Ordered") set(-1); d.reorders = d.reorders.filter(function (y) { return y.id !== id; }); }
      if (what === "ordered") { x.status = "Ordered"; set(1); }
      if (what === "received") { x.status = "Received"; set(-1); x.items.forEach(function (i) { S.move(d, i.id, i.qty, "Received " + id); }); }
    });
    list.innerHTML = reorderHTML(); var f = $("button", list) || $(".dialog__actions button", list.closest("dialog")); if (f) f.focus();
    done(id + (what === "remove" ? " deleted" : what === "ordered" ? " marked as ordered" : " received, stock updated"), function () { undo(); if (document.contains(list)) list.innerHTML = reorderHTML(); });
  });

  /* ---- CSV import: stock (SKU, quantity) and products ---- */
  function parseCSV(text) {
    var rows = [[]], cur = "", q = false, sep = (text.split("\n")[0].match(/;/g) || []).length > (text.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
    text = text.replace(/^\ufeff/, "");
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === sep || c === "\t") { rows[rows.length - 1].push(cur); cur = ""; }
      else if (c === "\n") { rows[rows.length - 1].push(cur.replace(/\r$/, "")); cur = ""; rows.push([]); }
      else cur += c;
    }
    rows[rows.length - 1].push(cur);
    return rows.map(function (r) { return r.map(function (v) { return v.trim(); }); }).filter(function (r) { return r.some(Boolean); });
  }
  function column(head, names) { for (var i = 0; i < head.length; i++) if (names.indexOf(head[i].toLowerCase().replace(/[^a-z]/g, "")) > -1) return i; return -1; }
  function readStock(rows, add) {
    var h = rows[0] || [], a = column(h, ["sku", "code", "productsku", "itemsku"]), b = column(h, ["quantity", "qty", "onhand", "stock", "units", "count", "available"]), ok = [], errs = [], seen = {};
    if (a < 0 || b < 0) return { fatal: "The first row needs a SKU column and a quantity column." };
    rows.slice(1).forEach(function (r, i) {
      var p = S.product(r[a]), n = whole((r[b] || "").replace(/^\+/, "")), line = "Row " + (i + 2) + ": ";
      if (!r[a]) errs.push(line + "no SKU"); else if (!p) errs.push(line + r[a] + " isn't in your store"); else if (p.digital) errs.push(line + p.name + " is digital, no stock to count");
      else if (isNaN(n)) errs.push(line + '"' + (r[b] || "") + '" isn\'t a whole number'); else if (seen[p.id]) errs.push(line + r[a] + " is in the file twice"); else { seen[p.id] = 1; ok.push({ p: p, to: add ? p.onhand + n : n }); }
    });
    return { ok: ok, errs: errs, lines: ok.map(function (x) { return [x.p.sku + " · " + x.p.name, x.p.onhand + " → " + x.to]; }) };
  }
  function readProducts(rows) {
    var h = rows[0] || [], c = { name: column(h, ["name", "product", "title", "productname"]), sku: column(h, ["sku", "code"]), price: column(h, ["price", "sellingprice"]), cat: column(h, ["category", "type"]), qty: column(h, ["quantity", "qty", "stock", "onhand", "units"]) }, ok = [], errs = [], seen = {};
    if (c.name < 0 || c.sku < 0 || c.price < 0) return { fatal: "The first row needs name, SKU and price columns. Category and quantity are optional." };
    rows.slice(1).forEach(function (r, i) {
      var line = "Row " + (i + 2) + ": ", sku = (r[c.sku] || "").toUpperCase(), price = num(r[c.price] || ""), qty = c.qty < 0 || !r[c.qty] ? 0 : whole(r[c.qty]);
      if (!r[c.name]) errs.push(line + "no name"); else if (!sku) errs.push(line + "no SKU"); else if (S.product(sku) || seen[sku]) errs.push(line + sku + " is already used"); else if (!(price > 0)) errs.push(line + "the price isn't valid"); else if (isNaN(qty)) errs.push(line + "the quantity isn't a whole number");
      else { seen[sku] = 1; ok.push({ id: sku, sku: sku, name: r[c.name], pack: "", category: CATS.indexOf(r[c.cat]) > -1 ? r[c.cat] : REAL ? r[c.cat] || "Other" : "Skincare", price: price, onhand: qty, reserved: 0, incoming: 0, max: Math.max(20, qty), reorder: 10, status: "Draft", img: NOIMG, location: REAL ? S.shipping().location : "Studio 2 · Austin" }); }
    });
    return { ok: ok, errs: errs, lines: ok.map(function (p) { return [p.sku + " · " + p.name, usd(p.price)]; }) };
  }
  /* No stock code typed: make one from the name ("Clay mask" -> CLAY-MASK, then CLAY-MASK-2) */
  function autoSku(name) { var b = name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 16) || "ITEM", c = b, n = 2; if (!name) return ""; while (S.product(c)) c = b + "-" + n++; return c; }
  var CATS = REAL ? ["Gift cards"] : ["Skincare", "Lashes and brows", "Tools", "Accessories", "Hair", "Gift cards"], NOIMG = "assets/icons/image-20.svg";
  function importDialog(kind) {
    var stock = kind === "stock", rows = null, res = null, file = "";
    var dlg = App.makeDialog({
      id: "csv-dialog", wide: true, title: stock ? "Import stock" : "Import products", desc: stock ? "Upload a CSV with a SKU column and a quantity column. You see every change before it's saved." : "Upload a CSV with name, SKU and price. Category and quantity are optional. Products come in as drafts.",
      body: '<label class="dropzone" data-csv-drop><input type="file" accept=".csv,text/csv" aria-label="Choose a CSV file" data-csv-file><span class="dropzone__icon"><span class="icon i-upload-24 icon--24" aria-hidden="true"></span></span><span class="t-body-m-medium" data-csv-title>Drop your CSV here</span><span class="t-body-s c-muted dropzone__hint" data-csv-hint>or browse files</span></label>' +
        (stock ? select("csv-mode", "Quantities in the file", [["set", "Are the new totals"], ["add", "Are units to add"]], "set") : "") + '<div data-csv-preview hidden></div>' +
        '<div><button class="link t-body-m-medium" type="button" data-csv-template>Download a template</button></div>',
      actions: [["Cancel"], ["Import", "dark", run]]
    });
    var go = $$(".dialog__actions button", dlg)[1], box = $("[data-csv-preview]", dlg), drop = $("[data-csv-drop]", dlg); go.disabled = true;
    function show() {
      if (!rows) return;
      res = stock ? readStock(rows, $("#csv-mode", dlg).value === "add") : readProducts(rows);
      var n = res.ok ? res.ok.length : 0; go.disabled = !n; go.textContent = n ? "Import " + plural(n, stock ? "change" : "product") : "Import";
      drop.classList.toggle("is-error", !!res.fatal); drop.classList.toggle("has-file", !res.fatal); $("[data-csv-title]", dlg).textContent = file;
      $("[data-csv-hint]", dlg).textContent = res.fatal || plural(n, "row") + " ready" + (res.errs.length ? " · " + res.errs.length + " skipped" : "");
      box.hidden = !!res.fatal; if (res.fatal) return;
      box.innerHTML = '<div class="inset-box inset-box--col" style="max-height:220px;overflow:auto" tabindex="0" role="group" aria-label="Preview">' + res.lines.slice(0, 100).map(function (l) { return '<div class="kv"><span>' + esc(l[0]) + "</span><span>" + esc(l[1]) + "</span></div>"; }).join("") + res.errs.slice(0, 50).map(function (x) { return '<span class="t-body-s c-red" style="overflow-wrap:anywhere">' + esc(x) + "</span>"; }).join("") + "</div>";
    }
    function load(f) { if (!f) return; if (f.size > 2e6) { App.toast("That file is over 2 MB. Split it and try again."); return; } var r = new FileReader(); r.onload = function () { file = f.name; rows = parseCSV(String(r.result)); show(); }; r.readAsText(f); }
    $("[data-csv-file]", dlg).addEventListener("change", function (e) { load(e.target.files[0]); });
    ["dragover", "dragleave", "drop"].forEach(function (n) { drop.addEventListener(n, function (e) { e.preventDefault(); drop.classList.toggle("is-over", n === "dragover"); if (n === "drop") load(e.dataTransfer.files[0]); }); });
    if (stock) $("#csv-mode", dlg).addEventListener("change", show);
    $("[data-csv-template]", dlg).addEventListener("click", function () {
      if (stock) App.downloadCSV("stock-template.csv", [["SKU", "Quantity"]].concat(listed().filter(function (p) { return !p.digital; }).map(function (p) { return [p.sku, p.onhand]; })));
      else App.downloadCSV("products-template.csv", [["Name", "SKU", "Price", "Category", "Quantity"], REAL ? ["Canvas tote bag", "TOTE-01", "24.00", "Accessories", "20"] : ["Calming face mist", "FM-100", "24.00", "Skincare", "20"]]);
    });
    function run() {
      if (!res || !res.ok || !res.ok.length) return false;
      var n = res.ok.length, undo = S.change(function (d) {
        if (stock) res.ok.forEach(function (x) { S.move(d, x.p.id, x.to - x.p.onhand, "CSV import"); }); else { d.added = res.ok.concat(d.added); res.ok.forEach(function (p) { delete d.removed[p.id]; }); }
      });
      if (stock) done(plural(n, "product") + " updated from " + file, undo);
      else if ($("#product-rows")) done(plural(n, "product") + " imported as drafts", undo);
      else location.href = "st-01-products.html";
    }
  }
  own("[data-stock-import]", function () { importDialog("stock"); });
  own("[data-product-import]", function () { importDialog("products"); });

  /* ======================================================================= Orders */
  var FUL = { "Not shipped": "attention", "Shipped": "info", "Delivered": "success", "Returned": "danger", "Ready for pickup": "info" }, PAY = { "Paid": "success", "Unpaid": "warning", "Refunded": "neutral", "Partially refunded": "attention" };
  var TAG = { "Not shipped": "notshipped", "Shipped": "shipped", "Delivered": "delivered", "Returned": "refunded", "Ready for pickup": "ready" };
  function when(o) { return S.day(o.at) + " · " + o.at.slice(11, 16); }
  function drawOrders() {
    var all = S.orders();
    fill("#order-rows", all.map(function (o) {
      var u = S.units(o), t = REAL ? S.total(o) : S.subtotal(o) + o.ship, link = "st-04-order.html?id=" + o.id, full = o.pay === "Refunded";
      return '<tr data-row data-id="' + o.id + '" data-name="Order #' + o.id + '" data-tags="' + TAG[o.ful] + (o.pay === "Unpaid" ? " unpaid" : "") + '" data-channel="' + esc(o.channel) + '" data-month="' + o.at.slice(0, 7) + '">' + check("order #" + o.id) +
        '<td><a class="t-medium" href="' + link + '" style="color:inherit">#' + o.id + "</a>" + sub(when(o)) + "</td>" +
        '<td><a class="cell-person" href="' + link + '"><span class="avatar avatar--initials avatar--40 avatar--' + o.color + '">' + esc(S.initials(o.name)) + '</span><div><span class="t-medium">' + esc(o.name) + "</span>" + sub(o.email) + "</div></a></td>" +
        cell(plural(u, "item") + sub((o.label || o.items[0].name) + (u > 1 ? " +" + (u - 1) : ""))) + "<td>" + badge(o.pay, PAY[o.pay]) + "</td><td>" + badge(o.ful, FUL[o.ful], " data-status") + "</td>" + cell(usd(full ? -t : t)) +
        menu("order #" + o.id, [{ href: link, text: "View order" }, { href: "st-04c-tracking.html?id=" + o.id, text: "Add tracking" }, { attr: "data-order-label", text: "Print label" }, 0, { href: "st-04b-refund.html?id=" + o.id, text: "Refund" }]) + "</tr>";
    }).join(""));
    var n = function (f) { return all.filter(f).length; }, today = S.orders().slice(0, all.length - 126);
    put("all", all.length); put("notshipped", n(function (o) { return o.ful === "Not shipped"; })); put("unpaid", n(function (o) { return o.pay === "Unpaid"; })); put("shipped", n(function (o) { return o.ful === "Shipped"; })); put("delivered", n(function (o) { return o.ful === "Delivered"; }));
    put("transit", n(function (o) { return o.ful === "Shipped"; })); put("refunds", n(function (o) { return o.refunded > 0; }));
    if (REAL) { orderStats(all); return; }
    put("today", 12 + today.length); put("todaycap", "$" + String(Math.round(1284 + today.reduce(function (s, o) { return s + S.subtotal(o) + o.ship; }, 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + " revenue");
  }
  function orderStats(all) {
    var day = S.TODAY, now = all.filter(function (o) { return o.at.slice(0, 10) === day; }), sent = now.filter(function (o) { return o.ful !== "Not shipped"; }).length, month = day.slice(0, 7);
    var back = all.filter(function (o) { return o.refunded > 0 && (o.refundedAt || o.at).slice(0, 7) === month; }), pack = all.filter(function (o) { return o.packedAt === day; }).length, wait = all.filter(function (o) { return !o.packed && o.pay !== "Refunded"; }).length, way = all.filter(function (o) { return o.ful === "Shipped"; }).length;
    stripes(sent, now.length); $(".stat-stripes").hidden = !now.length;
    cards([[now.length, usd(sum(now, S.received)) + " received"], [way, way ? "On their way to customers" : "Nothing on the way"], [pack, wait ? wait + " waiting to be packed" : "Nothing waiting"], [back.length, back.length ? usd(sum(back, function (o) { return o.refunded; })) + " this month" : "None this month"]]);
    var s = $('[data-filter-attr="month"]'), v = s.value, M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], list = uniq(all.map(function (o) { return o.at.slice(0, 7); })).reverse();
    s.innerHTML = options([["all", "All dates"]].concat(list.map(function (m) { return [m, M[+m.slice(5) - 1] + " " + m.slice(0, 4)]; })), /^\d{4}-/.test(v) && booted ? v : "all"); if (!s.value) s.value = "all";
    var buy = sellable().length;
    emptyView(!all.length, { icon: "i-package-30 icon--flip-y", title: "No orders yet", text: "When a customer buys from your store, or you add a sale yourself, the order shows up here with payment and fulfilment status.", actions: buy ? [{ label: "Preview store", icon: "i-eye", attrs: "data-store-preview" }, { label: "Create order", icon: "i-plus", primary: true, attrs: "data-order-new" }] : [ADD] });
    $(".page-header__actions [data-order-new]").hidden = !all.length && !buy;
  }
  function ship(d, o, courier, tracking) {                             // inside S.change
    S.patchOrder(d, o.id, { packed: true, ful: "Shipped", courier: courier || o.courier || "", tracking: tracking || o.tracking || "", shippedAt: S.TODAY });
    if (o.ful === "Not shipped") o.items.forEach(function (i) { var p = S.product(i.sku); if (p && !p.digital) S.move(d, p.id, -Math.min(i.qty, p.onhand), "Order #" + o.id + " shipped", { reserved: Math.max(0, p.reserved - i.qty) }); });
  }
  own("[data-st-ship]", function (t) {
    var list = picked(t).map(S.order), go = list.filter(function (o) { return o.ful === "Not shipped"; }), skip = list.length - go.length;
    if (!go.length) { App.toast("Only orders that are not shipped yet can be marked as shipped"); return; }
    var undo = S.change(function (d) { go.forEach(function (o) { ship(d, o); }); });
    done(plural(go.length, "order") + " marked as shipped" + (skip ? " · " + skip + " skipped" : ""), undo);
  });
  var COUNTRY = REAL ? [] : ["United States"];
  function slip(o) {
    return { title: "Packing slip #" + o.id, subtitle: S.day(o.at, true) + " · " + o.channel, meta: [["Customer", o.name], ["Deliver to", o.channel === "Local pickup" ? (REAL ? "Pickup" + (S.shipping().location ? " at " + S.shipping().location : "") : "Pickup at " + S.shipping().location) : (o.addr || []).concat(COUNTRY).join(", ") || "—"], ["Email", o.email]],
      columns: ["Item", "SKU", "Qty"], rows: o.items.map(function (i) { return [i.name + (i.pack ? ", " + i.pack : ""), i.sku, String(i.qty)]; }), totals: [["Items", String(S.units(o))]], notes: ["Thank you for your order."] };
  }
  own("[data-st-slips]", function (t) {
    var ids = picked(t); if (!ids.length) return;
    var name = ids.length === 1 ? "packing-slip-" + ids[0] + ".pdf" : "packing-slips.pdf";
    App.downloadPDF(name, ids.map(function (id) { return slip(S.order(id)); })); App.toast(plural(ids.length, "packing slip") + " downloaded in " + name);
  });
  function label(o) {
    if (o.channel === "Local pickup" || !o.addr || !o.addr.length) { App.toast(o.channel === "Local pickup" ? "Order #" + o.id + " is a pickup, so it has no label" : "Order #" + o.id + " has no shipping address"); return; }
    var s = S.shipping(), main = S.couriers().filter(function (c) { return c.main; })[0], c = o.courier || (main ? main.name : "USPS");
    if (REAL) {
      App.downloadPDF("label-" + o.id + ".pdf", { title: "Address label #" + o.id, subtitle: "Postage not included", meta: [["To", o.name], ["", o.addr.join(", ")], ["Phone", o.phone || "—"], ["From", [ACC.me().business || "Your business", s.location].filter(Boolean).join(", ")], ["Courier", o.courier || (main ? main.name : "—")], ["Tracking", o.tracking || "Not added yet"], ["Weight", weight(o)]], notes: ["This label has the address only. Buy postage from your courier."] });
      App.toast("Address label for order #" + o.id + " downloaded. Postage is not included."); return;
    }
    App.downloadPDF("label-" + o.id + ".pdf", { title: "Shipping label #" + o.id, subtitle: "Sample label, not valid for shipping", meta: [["To", o.name], ["", o.addr.join(", ") + ", United States"], ["Phone", o.phone || "—"], ["From", "Bloom Studio, " + s.location], ["Courier", c], ["Tracking", o.tracking || "Not added yet"], ["Weight", weight(o)], ["Package", s.box]], notes: ["Sample label, not valid for shipping. Postage can be bought here once a courier account is connected."] });
    App.toast("Sample label for order #" + o.id + " downloaded");
  }
  function weight(o) {
    if (REAL) { var kg = o.items.map(function (i) { return num((S.product(i.sku) || {}).weight || "") * i.qty; }); return kg.some(isNaN) ? "Not set" : sum(kg, Number).toFixed(2) + " kg"; }
    return (S.units(o) * 0.12).toFixed(2) + " kg";
  }
  own("[data-order-label]", function (t) { var r = t.closest("[data-row]"); label(r ? S.order(r.getAttribute("data-id")) : current()); });

  /* ---- Create order ---- */
  function sellable() { return S.products().filter(function (p) { return p.status === "Active" && (p.digital || p.track === false || p.oversell || p.onhand > 0); }); }
  function lineHTML() { return '<div class="row gap-4" data-new-line><select class="input select" style="flex:1 1 0;min-width:0" aria-label="Product">' + options(sellable().map(function (p) { return [p.id, p.name + " · " + usd(p.price)]; })) + '</select><input class="input" style="width:72px;flex:none" value="1" inputmode="numeric" aria-label="Quantity"><button class="icon-btn icon-btn--32" type="button" data-line-x aria-label="Remove item"><span class="icon i-x" aria-hidden="true"></span></button></div>'; }
  function createOrder() {
    if (!sellable().length) { App.toast("Add an active product with stock first", { action: "Add product", onAction: function () { location.href = "st-02-product.html?new=1"; }, duration: 6000 }); return; }
    var tx = S.taxRule();
    var dlg = App.makeDialog({ id: "order-dialog", wide: true, title: "Create order", desc: "For sales you take by phone, by message or in the studio.", icon: "i-package-26 icon--flip-y", tone: "yellow",
      body: '<div class="form-row">' + input("no-name", "Customer name", "", 'autocomplete="off"') + input("no-email", "Email", "", 'type="email" autocomplete="off"') + "</div>" +
        '<div class="field"><span class="field__label">Items</span><div class="stack gap-4" data-lines>' + lineHTML() + '</div></div><div><button class="btn btn--ghost btn--md btn--icon-left" type="button" data-line-add><span class="icon i-plus" aria-hidden="true"></span>Add item</button></div>' +
        '<div class="form-row">' + select("no-channel", "Channel", ["Online store", "Booking checkout", "Local pickup"]) + select("no-pay", "Payment", [["Unpaid", "Not paid yet"], ["Paid", "Paid in person"]]) + "</div>" +
        '<div class="form-row" data-new-addr>' + input("no-street", "Street address", "") + input("no-city", REAL ? "City and postcode" : "City, state and ZIP", "") + "</div>" + (REAL ? input("no-ship", "Shipping charge (optional)", "", 'placeholder="$0.00" inputmode="decimal"') : "") +
        '<div class="line line--total"><span>' + (tx.rate && !tx.incl ? "Total with tax" : "Total") + '</span><span class="t-num-l" data-new-total></span></div>',
      actions: [["Cancel"], ["Create order", "primary", save]] });
    function lines() { return $$("[data-new-line]", dlg).map(function (l) { return { p: S.product($("select", l).value), qty: whole($("input", l).value), box: $("input", l) }; }); }
    function total() { $("[data-new-total]", dlg).textContent = usd(S.total(draft())); $$("[data-line-x]", dlg).forEach(function (b, i, a) { b.disabled = a.length === 1; }); }
    function charge() { var b = $("#no-ship", dlg), n = b && !$("#no-channel", dlg).value.match(/pickup/) ? num(b.value || "0") : 0; return n > 0 ? n : 0; }
    function line(x) { var i = { sku: x.p.id, qty: x.qty, price: x.p.price, name: x.p.name, pack: x.p.pack, img: x.p.img }; if (REAL && x.p.flags && x.p.flags["Charge tax on this product"] === false) i.notax = true; return i; }
    function draft() { return { items: lines().filter(function (l) { return l.qty > 0; }).map(line), ship: charge(), taxRate: tx.rate, taxIncl: tx.incl }; }
    dlg.addEventListener("click", function (e) {
      if (e.target.closest("[data-line-add]")) { $("[data-lines]", dlg).insertAdjacentHTML("beforeend", lineHTML()); $$("[data-new-line] select", dlg).pop().focus(); total(); }
      var x = e.target.closest("[data-line-x]"); if (x) { x.closest("[data-new-line]").remove(); total(); $("[data-line-add]", dlg).focus(); }
    });
    dlg.addEventListener("input", total);
    dlg.addEventListener("change", function () { $("[data-new-addr]", dlg).hidden = $("#no-channel", dlg).value === "Local pickup"; total(); });
    total();
    function save() {
      var name = $("#no-name", dlg), email = $("#no-email", dlg), street = $("#no-street", dlg), city = $("#no-city", dlg), pickup = $("#no-channel", dlg).value === "Local pickup", ls = lines(), need = {};
      if (!name.value.trim()) return bad(name, "Add the customer's name.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) return bad(email, "Enter a valid email, like you@mail.com.");
      for (var i = 0; i < ls.length; i++) {
        var l = ls[i]; if (!(l.qty > 0)) return bad(l.box, "Enter a quantity of 1 or more.");
        need[l.p.id] = (need[l.p.id] || 0) + l.qty;
        if (!l.p.digital && l.p.track !== false && !l.p.oversell && need[l.p.id] > l.p.onhand - l.p.reserved) return bad(l.box, "Only " + Math.max(0, l.p.onhand - l.p.reserved) + " of " + l.p.name + " available.");
      }
      var goods = ls.some(function (x) { return !x.p.digital; });
      if (!pickup && goods && !street.value.trim()) return bad(street, "Add the street address.");
      if (!pickup && goods && !city.value.trim()) return bad(city, REAL ? "Add the city and postcode." : "Add the city, state and ZIP.");
      var sh = $("#no-ship", dlg); if (sh && sh.value.trim() && !(num(sh.value) >= 0)) return bad(sh, "Enter an amount, like $5.00.");
      var id = S.nextOrderId(), paid = $("#no-pay", dlg).value === "Paid", undo = S.change(function (d) {
        var items = {}; ls.forEach(function (x) { if (items[x.p.id]) items[x.p.id].qty += x.qty; else items[x.p.id] = line(x); });
        d.newOrders.unshift({ id: id, name: name.value.trim(), color: ["yellow", "lilac", "green", "orange"][id % 4], email: email.value.trim(), at: S.now(), channel: $("#no-channel", dlg).value, items: Object.keys(items).map(function (k) { return items[k]; }), pay: paid ? "Paid" : "Unpaid", ful: "Not shipped", ship: charge(), taxRate: tx.rate, taxIncl: tx.incl, refunded: 0, note: "", phone: "", card: paid ? "Paid in person" : "Not paid yet", paidAt: paid && REAL ? S.TODAY : undefined, addr: pickup || !street.value.trim() ? [] : [street.value.trim(), city.value.trim()], packed: false });
        Object.keys(need).forEach(function (k) { var p = S.product(k); if (!p.digital) S.patch(d, k, { reserved: p.reserved + need[k] }); });
      });
      if ($("#order-rows")) App.repage($("#order-rows"), 1);
      done("Order #" + id + " created", undo);
    }
  }
  own("[data-order-new]", createOrder);

  /* ---- One order ---- */
  var orderId = (params.get("id") || (REAL ? "" : "1042")).replace(/\D/g, "");
  function current() { return S.order(orderId); }
  function o_(name) { return $('[data-o="' + name + '"]'); }
  function say(name, text) { var el = o_(name); if (el) el.textContent = text; }
  function drawOrder() {
    if (!o_("steps")) return;
    var o = current();
    if (!o && REAL) { notFound("order", "st-03-orders.html", orderId); return; }
    if (!o) { document.title = "Order not found · Store · AllinaX"; $(".split").innerHTML = '<section class="card card--p24 gap-9"><h2 class="t-title-s">Order #' + esc(orderId) + ' not found</h2><div><a class="btn btn--ghost btn--md" href="st-03-orders.html">Back to orders</a></div></section>'; $(".page-header__actions").hidden = true; $$("dialog").forEach(function (d) { d.removeAttribute("data-state-open"); }); return; }
    var paid = o.pay !== "Unpaid", first = o.name.split(" ")[0], u = S.units(o), left = Math.round((S.total(o) - o.refunded) * 100) / 100, pickup = o.channel === "Local pickup", mail = o.items.every(function (i) { return (S.product(i.sku) || {}).digital; }), mine = S.orders().filter(function (x) { return x.email === o.email; }).length;
    document.title = "Order #" + o.id + " · Store · AllinaX";
    o_("title").closest("section").setAttribute("aria-label", "Order #" + o.id);
    say("title", "Order #" + o.id); say("placed", "Placed " + S.day(o.at, true) + " at " + o.at.slice(11, 16) + " · " + o.channel);
    o_("items").innerHTML = o.items.map(function (i) { return '<div class="order-item"><img class="thumb thumb--52" src="' + esc(i.img || NOIMG) + '" alt=""><div class="order-item__text"><span class="t-body-m-medium">' + esc(i.name) + '</span><span class="t-body-s c-muted">' + esc((i.pack ? i.pack + " · " : "") + i.sku) + '</span></div><span class="order-item__qty">× ' + i.qty + '</span><span class="order-item__price">' + usd(i.price * i.qty) + "</span></div>"; }).join("");
    say("subtotal", usd(S.subtotal(o))); say("shipname", mail ? "Digital delivery" : pickup ? "Local pickup" : REAL ? "Shipping" : "Shipping · Standard"); say("ship", usd(o.ship)); say("taxname", !o.taxRate ? "Tax" : REAL ? (o.taxIncl ? "Includes tax · " : "Tax · ") + Math.round(o.taxRate * 10000) / 100 + "%" : "Tax · 8.5%"); say("tax", usd(S.tax(o))); say("total", usd(S.total(o)));
    $$("[data-pay-status]").forEach(function (b) { b.className = "badge badge--" + PAY[o.pay]; b.textContent = o.pay; });
    $$("[data-fulfil-status]").forEach(function (b) { b.className = "badge badge--" + FUL[o.ful]; b.textContent = o.ful; });
    say("count", mine > 1 ? "Returning · " + mine + " orders" : "First order"); var av = o_("avatar"); av.textContent = S.initials(o.name); av.className = "avatar avatar--initials avatar--44 avatar--" + o.color;
    say("name", o.name); say("email", o.email); say("phone", o.phone); var cu = window.BK && BK.customerByName(o.name); o_("profile").href = cu ? "cu-02-customer.html?id=" + cu.id : "cu-01-customers.html";
    o_("address").innerHTML = [o.name].concat(o.addr && o.addr.length ? o.addr.concat(COUNTRY) : pickup ? [S.shipping().location ? "Pickup at " + S.shipping().location : "Local pickup"] : ["No address on this order"]).map(function (l) { return "<span>" + esc(l) + "</span>"; }).join("");
    say("method", mail ? "Sent by email" : pickup ? "Local pickup" : REAL ? "Delivery" : "Standard · 3–5 days"); say("weight", mail ? "—" : weight(o)); say("card", paid ? (REAL && o.card === "Not paid yet" ? "Recorded by you" : o.card) : "Not paid yet"); say("paidon", o.pay === "Unpaid" ? "Not paid yet" : o.paidAt ? S.day(o.paidAt) : when(o));
    $("[data-pay-amount]").textContent = o.refunded ? usd(left) + " (" + usd(o.refunded) + " refunded)" : usd(S.total(o));
    var note = $("#o-note"); if (document.activeElement !== note) note.value = o.note || "";
    // steps
    var gone = o.ful === "Shipped" || o.ful === "Delivered" || o.ful === "Returned", back = o.ful === "Returned", ready = o.ful === "Ready for pickup", arrived = o.ful === "Delivered" || back;
    var step = function (key, state, title, text, btn) { return '<div class="fulfil__step ' + state + '" data-step="' + key + '"><span class="fulfil__dot"><span class="icon i-check" aria-hidden="true"></span></span><div class="fulfil__text"><span class="t-body-m-medium">' + title + '</span><span class="t-body-s c-muted" data-step-sub>' + esc(text) + "</span></div>" + (btn || "") + "</div>"; };
    var act = function (what, text, dark) { return '<button class="btn btn--' + (dark ? "dark" : "ghost") + ' btn--md" type="button" data-step-action data-order-do="' + what + '">' + text + "</button>"; };
    var next = !paid ? 0 : !o.packed ? 1 : !gone && !ready ? 2 : !arrived ? 3 : 4;
    o_("steps").innerHTML = step("placed", "is-done", "Order placed", when(o)) + step("paid", paid ? "is-done" : "is-next", "Payment received", paid ? o.card + " · " + usd(S.total(o)) : "Waiting for " + usd(S.total(o)), paid ? "" : act("paid", "Mark paid", true)) +
      step("packed", o.packed ? "is-done" : "is-next", "Packed", o.packed ? (o.packedAt ? "Packed " + S.short(o.packedAt) : "Packed") : "Waiting for you", o.packed ? "" : act("packed", "Mark packed", true)) +
      (pickup ? step("shipped", ready || gone ? "is-done" : "is-next", "Ready for pickup", S.shipping().location || "At your business", ready || gone ? "" : act("ready", "Mark ready"))
        : step("shipped", gone ? "is-done" : "is-next", mail ? "Sent" : "Shipped", mail && gone ? "By email" : gone ? [o.courier, o.tracking].filter(Boolean).join(" · ") || "No tracking added" : REAL ? "Add a tracking number to mark it as shipped" : "Add tracking to notify " + first, gone && (o.tracking || mail) ? "" : '<button class="btn btn--ghost btn--md btn--icon-left" type="button" data-step-action data-dialog-open="tracking-dialog"><span class="icon i-plus" aria-hidden="true"></span>Add tracking</button>')) +
      step("delivered", arrived ? "is-done" : next === 3 ? "is-next" : "is-later", back ? "Returned" : pickup ? "Collected" : "Delivered", arrived ? (back ? "Items sent back" : o.deliveredAt ? S.day(o.deliveredAt) : "Arrived") : pickup ? "Waiting for " + first : REAL ? "Waiting for delivery" : "Estimated " + S.day(S.addDays(o.at, 5)), next === 3 ? act("delivered", pickup ? "Mark collected" : "Mark delivered") : "");
    var nb = $("[data-next-step]"); nb.textContent = ["Next: payment", "Next: pack", pickup ? "Next: get it ready" : "Next: ship", pickup ? "Next: hand over" : "Next: deliver", back ? "Returned" : pickup ? "Collected" : "Delivered"][next]; nb.className = "badge badge--" + (next === 4 ? (back ? "neutral" : "success") : "attention");
    // header buttons and dialogs
    var h = $$(".page-header__actions .btn"); h[2].hidden = gone || ready || pickup; h[0].hidden = !paid || left < 0.01; h[1].hidden = pickup || mail;
    $("#refund-title").textContent = "Refund order #" + o.id; say("refunddesc", REAL ? "Record how much you are giving back. Send the money yourself until payments are connected." : "Choose how much to send back. " + first + " gets an email once it's processed."); say("restock", "Adds " + plural(u, "unit") + " back to inventory"); say("notify", "Notify " + first);
    var am = $("[data-refund-amount]"); if (!$("#refund-dialog").open) { am.value = usd(left); am.setAttribute("data-max", left); $("[data-refund-label]").textContent = "Refund " + usd(left); }
    if (!paid || left < 0.01) $("#refund-dialog").removeAttribute("data-state-open"); if (pickup) $("#tracking-dialog").removeAttribute("data-state-open");
    var cs = $("#tracking-courier"); S.couriers().forEach(function (c) { if (c.state !== "off" && c.manual && !$$("option", cs).some(function (x) { return x.value === c.name; })) cs.add(new Option(c.name, c.name)); });
  }
  own("[data-order-do]", function (t) {
    var o = current(), what = t.getAttribute("data-order-do"), patch = { paid: { pay: "Paid", card: "Paid in person", paidAt: S.TODAY }, packed: { packed: true, packedAt: S.TODAY }, ready: { packed: true, ful: "Ready for pickup" }, delivered: { ful: "Delivered", deliveredAt: S.TODAY } }[what];
    var undo = S.change(function (d) {
      if (what === "ready") o.items.forEach(function (i) { var p = S.product(i.sku); if (p && !p.digital) S.move(d, p.id, -Math.min(i.qty, p.onhand), "Order #" + o.id + " set aside for pickup", { reserved: Math.max(0, p.reserved - i.qty) }); });
      S.patchOrder(d, o.id, patch);
    });
    done("Order #" + o.id + " marked as " + { paid: "paid", packed: "packed", ready: "ready for pickup", delivered: o.channel === "Local pickup" ? "collected" : "delivered" }[what], undo);
  });
  own("[data-refund-confirm]", function (t) {
    var dlg = t.closest("dialog"), box = $("[data-refund-amount]", dlg), o = current(), max = +box.getAttribute("data-max"), n = num(box.value);
    if (!(n > 0)) return bad(box, "Enter an amount, like $20.00."); if (n > max + 0.001) return bad(box, "You can refund up to " + usd(max) + ".");
    var all = Math.abs(max - n) < 0.005, back = $("[data-refund-restock]", dlg).checked && o.ful !== "Not shipped", why = $("#refund-reason", dlg).value; App.closeDialog(dlg);
    var undo = S.change(function (d) {
      S.patchOrder(d, o.id, { refunded: Math.round((o.refunded + n) * 100) / 100, pay: all ? "Refunded" : "Partially refunded", refundWhy: why, refundedAt: S.TODAY });
      if (back) o.items.forEach(function (i) { var p = S.product(i.sku); if (p) S.move(d, p.id, i.qty, "Order #" + o.id + " refunded"); });
    });
    done(usd(n) + " refund recorded. The money is sent once payments are connected.", undo);
  });
  own("[data-tracking-save]", function (t) {
    var dlg = t.closest("dialog"), box = $("[data-tracking-number]", dlg), v = box.value.trim().toUpperCase(), o = current();
    if (v.replace(/\s/g, "").length < 8) return bad(box, "Enter a tracking number of at least 8 characters.");
    var c = $("#tracking-courier", dlg).value.split(" · ")[0], tg = $(".toggle", dlg), mail = !!tg && tg.checked; App.closeDialog(dlg);
    var undo = S.change(function (d) { if (o.ful === "Not shipped") ship(d, o, c, v); else S.patchOrder(d, o.id, { courier: c, tracking: v }); });
    done("Order #" + o.id + (o.ful === "Not shipped" ? " marked as shipped." : ": tracking saved.") + (mail ? " Emails start sending once email is connected." : ""), undo);
  });
  document.addEventListener("change", function (e) { if (e.target.id === "o-note") { var v = e.target.value; S.change(function (d) { S.patchOrder(d, orderId, { note: v }); }); done("Note saved"); } });

  /* ======================================================================= Discounts */
  function drawDiscounts() {
    var l = S.discounts(), KIND = { Active: "success", Scheduled: "info", Expired: "neutral", Draft: "neutral" };
    fill("#disc-rows", l.map(function (d) {
      var near = S.nearLimit(d), link = "st-08-discount.html?id=" + encodeURIComponent(d.code);
      return '<tr data-row data-id="' + esc(d.code) + '" data-name="' + esc(d.name) + '" data-tags="' + d.status.toLowerCase() + '" data-type="' + S.typeName(d.type) + '">' + check(d.name) + '<td><a class="cell-product" href="' + link + '"><div><span>' + esc(d.name) + "</span>" + sub(d.code) + "</div></a></td>" +
        cell(S.typeName(d.type)) + cell(esc(S.valueText(d))) + cell(d.max ? d.used + " / " + d.max : d.used) + cell(esc(S.datesText(d))) + "<td>" + badge(near ? "Near limit" : d.status, near ? "warning" : KIND[d.status], " data-status") + "</td>" +
        menu(d.name, [{ href: link, text: "Edit discount" }, { attr: 'data-code-copy="' + esc(d.code) + '"', text: "Copy code" }, 0, { attr: "data-disc-remove", red: 1, text: "Delete" }]) + "</tr>";
    }).join(""));
    var n = function (s) { return l.filter(function (d) { return d.status === s; }).length; };
    put("all", l.length); put("active", n("Active")); put("scheduled", n("Scheduled")); put("expired", n("Expired")); put("schedcap", n("Scheduled") + " scheduled"); stripes(n("Active"), n("Active") + n("Scheduled"));
    if (!REAL) return; var cap = l.filter(function (d) { return d.max > 0; });
    $(".stat-stripes").hidden = !(n("Active") + n("Scheduled"));
    cards([null, [sum(l, function (d) { return +d.used || 0; }), "All codes, all time", "Redeemed"], [l.filter(S.nearLimit).length, "of " + plural(cap.length, "limited code")], [null, "Ended or used up"]]);
    emptyView(!l.length, { icon: "i-sparkles-30 icon--flip-y", title: "Create your first discount", text: "Offer a percentage, a fixed amount, free shipping or a bundle deal. Codes work in your store and in booking checkout.", actions: [{ label: "Create discount", href: "st-08-discount.html?new=1", icon: "i-plus", primary: true }] });
  }
  own("[data-code-copy]", function (t) {
    var c = t.getAttribute("data-code-copy"), yes = function () { App.toast(c + " copied"); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(c).then(yes, function () { App.toast("Copying is blocked here. The code is " + c); }); else App.toast("The code is " + c);
  });
  own("[data-disc-remove]", function (t) {
    var r = t.closest("[data-row]"), c = r.getAttribute("data-id"), undo = S.change(function (d) { d.newDiscounts = d.newDiscounts.filter(function (x) { return x.code !== c; }); d.removedDiscounts[c] = 1; });
    done(r.getAttribute("data-name") + " deleted", undo);
  });
  own("[data-st-disc]", function (t) {
    var on = t.getAttribute("data-st-disc") === "on", list = picked(t).map(S.discount), late = 0; if (!list.length) return;
    var undo = S.change(function (d) {
      list.forEach(function (x) {
        var over = on && x.end && x.end < S.TODAY; if (over) { late++; return; }
        d.discounts[x.code] = Object.assign(d.discounts[x.code] || {}, { status: !on ? "Expired" : x.start > S.TODAY ? "Scheduled" : "Active" });
      });
    });
    var n = list.length - late; done(n ? plural(n, "discount") + (on ? " activated" : " deactivated") + (late ? " · " + late + " already ended, change the dates first" : "") : "These dates have passed. Edit the dates first.", n ? undo : null);
  });
  /* The editor */
  function dateChoice(sel, iso) {
    var text = S.day(iso, true), o = $$("option", sel).filter(function (x) { return x.text === text; })[0];
    if (!o) { o = new Option(text, text); sel.insertBefore(o, sel.firstChild); } o.setAttribute("data-iso", iso); sel.value = sel._was = text;
  }
  function isoOf(sel) { var m = sel.value.match(/(\d+) (\w+) (\d+)/); return m ? m[3] + "-" + ("0" + (["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].indexOf(m[2]) + 1)).slice(-2) + "-" + ("0" + m[1]).slice(-2) : ""; }
  function box(label, root) { return $('input[aria-label="' + label + '"]', root); }
  function setBox(label, on, root) { var b = box(label, root); if (b && b.checked !== !!on) { b.checked = !!on; b.dispatchEvent(new Event("change", { bubbles: true })); } }
  var discountId = params.get("new") ? "" : params.get("id") || (REAL ? "" : "SUMMER20");
  function openDiscount() {
    var f = $("[data-discount-form]"); if (!f) return;
    if (REAL) {
      if (!params.get("new") && !S.discount(discountId)) { notFound("discount", "st-07-discounts.html", discountId); return; }
      var t = S.TODAY, next = new Date(+t.slice(0, 4), +t.slice(5, 7), 1), first = next.getFullYear() + "-" + ACC.pad(next.getMonth() + 1) + "-01", days = function (l) { return l.filter(function (d, i) { return l.indexOf(d) === i; }).map(function (d) { return '<option data-iso="' + d + '">' + S.day(d, true) + "</option>"; }).join(""); };
      $("#d-start").innerHTML = days([t, S.addDays(t, 1), first]); $("#d-end").innerHTML = days([S.addDays(first, -1), S.addDays(t, 30), S.addDays(t, 90)]);
      $("#d-applies").innerHTML = options(["All products"].concat(uniq(S.products().map(function (p) { return p.collection && p.collection !== "None" ? "Collection · " + p.collection : ""; })), S.products().filter(function (p) { return p.status !== "Archived"; }).map(function (p) { return "Product · " + p.name; })));
      $('[data-sum-out="reach"]').closest(".line").remove(); $('section[aria-label="At checkout"] .card-head__sub').textContent = "An example basket";
      $('section[aria-label="At checkout"] .line span:last-child').textContent = "$100.00";
    }
    ["#d-start", "#d-end"].forEach(function (id) {                     // any date, not only the three in the list
      var sel = $(id), pick = document.createElement("input"); sel.add(new Option("Pick a date…", "pick"));
      pick.type = "date"; pick.className = "input"; pick.hidden = true; pick.setAttribute("aria-label", "Pick a date"); sel.parentNode.appendChild(pick); sel._was = sel.value;
      sel.addEventListener("change", function (e) { if (sel.value !== "pick") { sel._was = sel.value; pick.hidden = true; return; } e.stopPropagation(); sel.value = sel._was; pick.hidden = false; pick.value = isoOf(sel); pick.focus(); });
      pick.addEventListener("change", function () { if (!pick.value) return; dateChoice(sel, pick.value); sel._was = sel.value; pick.hidden = true; sel.focus(); sel.dispatchEvent(new Event("input", { bubbles: true })); });
    });
    var isNewOne = !!params.get("new"), d = isNewOne ? { name: "", code: "", type: "Percentage off", value: "", applies: "All products", customers: "Everyone", min: "", max: 0, once: true, start: S.TODAY, end: "", status: "Draft" } : S.discount(discountId);
    if (!d) { App.store.missing = "That discount no longer exists. Start a new one here."; discountId = ""; return; }
    if (!isNewOne && !params.get("id") && !Object.prototype.hasOwnProperty.call(d, "edited")) return;   // the Figma sample as designed
    var set = function (id, v) { var c = $(id); if (c.tagName === "SELECT" && !$$("option", c).some(function (o) { return o.value === v; })) c.add(new Option(v, v)); c.value = v; };
    set("#d-name", d.name); set("#d-type", d.type); set("#d-code", d.code); set("#d-value", d.value); set("#d-applies", d.applies); set("#d-customers", d.customers); set("#d-min", d.min || ""); set("#d-max", d.max || "");
    dateChoice($("#d-start"), d.start); if (d.end) dateChoice($("#d-end"), d.end); if (d.startTime) set("#d-start-time", d.startTime); if (d.endTime) set("#d-end-time", d.endTime);
    booting.push(function () {
      setBox("Combine with other discounts", d.combine); setBox("Limit to one use per customer", d.once); setBox("Limit total uses", d.max); setBox("Set an end date", d.end); App.updateDiscount(f);
      var st = $("[data-sum-status]"); st.textContent = d.status; st.className = "badge badge--" + ({ Active: "success", Scheduled: "info" }[d.status] || "neutral");
    });
    if (isNewOne) { $("#d-name").placeholder = "Spring offer"; $("#d-code").placeholder = "SPRING20"; $("#d-value").placeholder = "20"; $("#d-min").placeholder = "No minimum"; }
  }
  function saveDiscount(f, how) {
    var g = function (id) { return $(id, f).value.trim(); }, type = g("#d-type"), n = num(g("#d-value")), code = g("#d-code").toUpperCase(), start = isoOf($("#d-start")), end = box("Set an end date", f).checked ? isoOf($("#d-end")) : "", cap = box("Limit total uses", f).checked, max = cap ? whole(g("#d-max")) : 0, old = S.discount(discountId);
    ["#d-value", "#d-code", "#d-max", "#d-min", "#d-start", "#d-end"].forEach(function (id) { App.fieldError($(id, f), ""); });
    if (!/^[A-Z0-9_\-]{3,20}$/.test(code)) return bad($("#d-code", f), "Use 3 to 20 letters, numbers or dashes, no spaces.");
    if (S.discount(code) && (!old || old.code !== code)) return bad($("#d-code", f), code + " is already used by another discount.");
    if (type === "Percentage off" && !(n >= 1 && n <= 100)) return bad($("#d-value", f), "Enter a percentage between 1 and 100.");
    if (type === "Fixed amount off" && !(n > 0)) return bad($("#d-value", f), "Enter an amount above $0.00.");
    if (g("#d-min") && !(num(g("#d-min")) >= 0)) return bad($("#d-min", f), "Enter an amount, like $40.00.");
    if (cap && !(max > 0)) return bad($("#d-max", f), "Enter how many times it can be used.");
    if (end && end < start) return bad($("#d-end", f), "The end date must be after the start date.");
    if (how === "publish" && end && end < S.TODAY) return bad($("#d-end", f), "This date has passed. Pick a later one.");
    var status = how === "publish" ? (start > S.TODAY ? "Scheduled" : "Active") : how === "draft" ? "Draft" : old && old.status !== "Draft" ? (end && end < S.TODAY ? "Expired" : start > S.TODAY ? "Scheduled" : old.status === "Expired" ? "Expired" : "Active") : "Draft";
    var rec = { code: code, name: g("#d-name"), type: type, value: type === "Buy X get Y" ? g("#d-value") || "Buy 2 get 1" : isNaN(n) ? "" : String(n), used: old ? old.used : 0, max: max || 0, start: start, end: end, startTime: g("#d-start-time"), endTime: g("#d-end-time"), status: status, applies: g("#d-applies"), customers: g("#d-customers"), min: g("#d-min"), once: box("Limit to one use per customer", f).checked, combine: box("Combine with other discounts", f).checked, edited: true };
    S.change(function (d) {
      delete d.removedDiscounts[code];
      if (old && old.code === code) d.discounts[code] = rec;
      else { if (old) { d.removedDiscounts[old.code] = 1; d.newDiscounts = d.newDiscounts.filter(function (x) { return x.code !== old.code; }); } d.newDiscounts.unshift(rec); delete d.discounts[code]; }
    });
    discountId = code; history.replaceState(null, "", "st-08-discount.html?id=" + encodeURIComponent(code));
    var st = $("[data-sum-status]"); st.textContent = status; st.className = "badge badge--" + ({ Active: "success", Scheduled: "info" }[status] || "neutral");
    done(rec.name + (status === "Active" ? " is active · code " + code : status === "Scheduled" ? " starts " + S.short(start) + " · code " + code : status === "Draft" ? " saved as a draft" : " saved"), null, { action: "View discounts", onAction: function () { location.href = "st-07-discounts.html"; }, duration: 5000 });
  }

  /* ======================================================================= Product editor */
  var productId = params.get("new") ? "" : params.get("id") || (REAL ? "" : "HG-30"), booting = [];
  function variantHTML(v) {
    var i = function (val, ph, label, more) { return '<td><input class="variant-input' + (more || "") + '" value="' + esc(val) + '" placeholder="' + ph + '" aria-label="' + label + '"' + (label === "Stock" ? ' inputmode="numeric"' : "") + "></td>"; };
    return "<tr data-row>" + i(v[0], "Option", "Option", " t-medium") + i(v[1], "$0.00", "Price") + i(v[2], "0", "Stock") + i(v[3], "SKU", "SKU") + $("#variant-tpl").content.querySelector("td:last-child").outerHTML + "</tr>";
  }
  function tileHTML(src) { return '<div class="media-tile" data-row data-media-tile><img src="' + esc(src) + '" alt="Product image"><div class="media-tile__actions"><button class="icon-btn icon-btn--32" type="button" data-media-main aria-label="Make main image"><span class="icon i-star-20" aria-hidden="true"></span></button><button class="icon-btn icon-btn--32" type="button" data-remove-row="Image removed" aria-label="Remove image"><span class="icon i-trash" aria-hidden="true"></span></button></div></div>'; }
  function mainTile() {                                                // the first picture carries the badge and the preview
    var row = $("[data-media]"), first = $("[data-media-tile]", row), prev = $("[data-preview-img]"), b = $("[data-main-badge]", row);
    $$("[data-main-badge]", row).slice(1).forEach(function (x) { x.remove(); });
    if (first && (!b || b.closest("[data-media-tile]") !== first)) { if (!b) { b = document.createElement("span"); b.className = "badge"; b.setAttribute("data-main-badge", ""); b.textContent = "Main"; } first.appendChild(b); }
    prev.hidden = !first; if (first && first !== row._main && row._ready) prev.src = $("img", first).src; row._main = first; row._ready = true;
  }
  function openProduct() {
    var f = $("[data-product-form]"); if (!f) return;
    if (REAL) {
      if (!params.get("new") && !S.product(productId)) { notFound("product", "st-01-products.html", productId); return; }
      var own_ = S.products(), tx = S.taxRule(), pack = $("[data-preview-pack]");
      $("#p-cat").innerHTML = options(uniq(own_.map(function (x) { return x.category; })).concat(CATS, "Other").filter(function (c, i, l) { return l.indexOf(c) === i; }).concat([["+", "New category…"]]));
      $("#p-collection").innerHTML = options(uniq(own_.map(function (x) { return x.collection === "None" ? "" : x.collection; }).concat("Bestsellers", "New in")).concat("None"));
      $('[aria-label="Charge tax on this product"]').closest(".toggle-row").querySelector(".toggle-row__sub").textContent = tx.rate ? "Uses your " + tx.name.toLowerCase() + " of " + Math.round(tx.rate * 10000) / 100 + "%" : "Set your tax rate in Settings, Currency and tax";
      $('[aria-label="Local pickup"]').closest(".toggle-row").querySelector(".toggle-row__sub").textContent = "Customers collect it from you";
      pack.hidden = true; pack.previousSibling.nodeValue = "";
      var cat = $("#p-cat"), was = ""; cat.addEventListener("focus", function () { if (cat.value !== "+") was = cat.value; });
      cat.addEventListener("change", function (e) {
        if (cat.value !== "+") { was = cat.value; return; } e.stopPropagation(); cat.value = was || "Other";
        App.makeDialog({ id: "cat-dialog", title: "New category", desc: "It stays in the list once a product uses it.", icon: "i-package-26 icon--flip-y", tone: "yellow", body: input("cat-name", "Category name", "", 'maxlength="40" autocomplete="off"'), actions: [["Cancel"], ["Add", "primary", function (dlg) {
          var b = $("#cat-name", dlg), v = b.value.trim(), o = $$("option", cat).filter(function (x) { return x.value.toLowerCase() === v.toLowerCase(); })[0]; if (!v || v === "+") return bad(b, "Give the category a name.");
          if (!o) { o = new Option(v, v); cat.insertBefore(o, cat.lastElementChild); } cat.value = was = o.value; $("[data-preview-cat]").textContent = o.value;
        }]] });
      });
    }
    var CAT0 = REAL ? (S.products()[0] || { category: "Other" }).category : "Skincare";
    var fresh = !!params.get("new"), p = fresh ? { name: "", category: CAT0, price: "", sku: "", pack: "", onhand: "", reorder: 10, status: "Draft", brand: REAL ? ACC.me().business : "", collection: "None", media: [], variants: [], weight: "", desc: "" } : S.product(productId);
    if (!p) { S.missing = "That product no longer exists. Add a new one here."; productId = ""; fresh = true; p = { name: "", category: "Skincare", price: "", sku: "", onhand: "", reorder: 10, status: "Draft", media: [], variants: [], collection: "None" }; }
    if (fresh || params.get("id") || p.edited) {
      var set = function (id, v) { var c = $(id); if (c.tagName === "SELECT" && !$$("option", c).some(function (o) { return o.value === v; })) c.add(new Option(v, v)); c.value = v == null ? "" : v; }, hydra = !REAL && p.id === "HG-30";
      set("#p-name", p.name); set("#p-desc", p.desc != null ? p.desc : hydra ? $("#p-desc").value : REAL ? "" : p.name + (p.pack ? ", " + p.pack : "") + "."); set("#p-cat", p.category); set("#p-brand", p.brand != null ? p.brand : REAL ? ACC.me().business : "AllinaX Studio");
      set("#p-price", p.price === "" ? "" : usd(p.price)); set("#p-compare", p.compare ? usd(p.compare) : hydra && p.compare == null ? "$46.00" : ""); set("#p-cost", p.cost ? usd(hydra && !p.edited ? 14.5 : p.cost) : "");
      set("#p-sku", p.sku); set("#p-barcode", p.barcode != null ? p.barcode : hydra ? $("#p-barcode").value : ""); set("#p-qty", p.digital ? "" : p.onhand); set("#p-alert", p.reorder); set("#p-weight", p.weight != null ? p.weight : fresh || REAL ? "" : "0.12 kg"); if (p.box) set("#p-package", p.box);
      set("#p-status", p.status); set("#p-collection", p.collection || (hydra ? "Summer glow" : "None"));
      if (!hydra || p.media || p.edited) {
        var row = $("[data-media]"), add = $(".media-add", row), pics = p.media || (p.img && p.img !== NOIMG ? [p.img] : []);
        $$("[data-media-tile]", row).forEach(function (t) { t.remove(); }); pics.forEach(function (src) { add.insertAdjacentHTML("beforebegin", tileHTML(src)); });
      }
      if (!hydra || p.variants) $("#variant-rows").innerHTML = (p.variants || (REAL && !p.pack) && [] || [[p.pack, usd(p.price), p.digital ? "" : p.onhand, p.sku]]).map(variantHTML).join("");
      $("[data-preview-name]").textContent = p.name || "Product name"; $("[data-preview-cat]").textContent = p.category; $("[data-preview-pack]").textContent = p.pack || "One size"; $("[data-preview-price]").textContent = p.price === "" ? "$0.00" : usd(p.price);
      var st = $("[data-product-status]"); st.textContent = p.status; st.className = "badge badge--" + (p.status === "Active" ? "success" : "neutral");
      if (fresh) { $("#p-name").placeholder = REAL ? "e.g. Canvas tote bag" : "Hydra glow serum"; $("#p-price").placeholder = "$0.00"; $("#p-sku").placeholder = REAL ? "Made from the name if left blank" : "HG-30"; $("#p-qty").placeholder = "0"; }
      if (!hydra || p.media) { var pv = $("[data-preview-img]"), m = $("[data-media-tile] img"); pv.hidden = !m; if (m) pv.src = m.src; }
      booting.push(function () {
        Object.keys(p.flags || {}).forEach(function (k) { setBox(k, p.flags[k], f); }); if (p.digital) setBox("This is a physical product", false, f);
        var a = num($("#p-price").value), c = num($("#p-cost").value); $("[data-margin]").value = a > 0 && !isNaN(c) ? Math.round((a - c) / a * 100) + "%" : "–";
      });
    }
    var media = $("[data-media]"); mainTile(); new MutationObserver(function () { mainTile(); }).observe(media, { childList: true });
  }
  document.addEventListener("change", function (e) {                    // pictures: shrunk so they can be kept in this browser
    if (!e.target.matches || !e.target.matches("[data-media-input]")) return;
    e.stopImmediatePropagation();
    var add = e.target.closest(".media-add"), files = Array.prototype.filter.call(e.target.files, function (x) { return /^image\//.test(x.type); }), n = 0; e.target.value = "";
    if (!files.length) { App.toast("Choose a picture: JPG, PNG or WebP"); return; }
    files.forEach(function (file) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { var k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); var x = c.getContext("2d"); x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--color-white") || "white"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); add.insertAdjacentHTML("beforebegin", tileHTML(c.toDataURL("image/jpeg", 0.82))); if (++n === files.length) App.toast(plural(n, "image") + " added. Save the product to keep " + (n === 1 ? "it." : "them.")); };
      img.onerror = function () { App.toast(file.name + " couldn't be opened as a picture"); }; img.src = url;
    });
  });
  function saveProduct(f, how) {
    var g = function (id) { return $(id, f).value.trim(); }, price = num(g("#p-price")), cmp = num(g("#p-compare")), cost = num(g("#p-cost")), sku = g("#p-sku").toUpperCase() || (REAL ? autoSku(g("#p-name")) : ""), old = S.product(productId), same = S.product(sku), digital = !box("This is a physical product", f).checked, qty = g("#p-qty") === "" ? 0 : whole(g("#p-qty")), alertAt = g("#p-alert") === "" ? 0 : whole(g("#p-alert"));
    ["#p-price", "#p-compare", "#p-cost", "#p-sku", "#p-qty", "#p-alert"].forEach(function (id) { App.fieldError($(id, f), ""); });
    if (!(price > 0)) return bad($("#p-price", f), "Enter a price above $0.00.");
    if (g("#p-compare") && !(cmp > price)) return bad($("#p-compare", f), "The original price must be higher than " + usd(price) + ".");
    if (g("#p-cost") && !(cost >= 0)) return bad($("#p-cost", f), "Enter an amount, like $14.50.");
    if (!sku) return bad($("#p-sku", f), REAL ? "Add a SKU, like TOTE-01." : "Add a SKU, like HG-30."); if (same && (!old || same.id !== old.id)) return bad($("#p-sku", f), sku + " is already used by " + same.name + ".");
    if (isNaN(qty)) return bad($("#p-qty", f), "Enter a whole number."); if (isNaN(alertAt)) return bad($("#p-alert", f), "Enter a whole number.");
    var rows = $$("#variant-rows tr", f).map(function (r) { return $$("input", r).map(function (i) { return i.value.trim(); }); }).filter(function (v) { return v.some(Boolean); });
    var wrong = $$("#variant-rows tr", f).map(function (r) { return $$("input", r); }).filter(function (v) { return v[1].value.trim() && !(num(v[1].value) >= 0) || v[2].value.trim() && isNaN(whole(v[2].value)); })[0];
    if (wrong) { var w = wrong[1].value.trim() && !(num(wrong[1].value) >= 0) ? wrong[1] : wrong[2]; w.setAttribute("aria-invalid", "true"); w.focus(); App.toast("Check this variant's price and stock"); return; }
    var status = how === "publish" ? "Active" : how === "draft" ? "Draft" : g("#p-status"), flags = {}, pics = $$("[data-media-tile] img", f).map(function (i) { return i.getAttribute("src"); }); $$(".toggle", f).forEach(function (t) { flags[t.getAttribute("aria-label")] = t.checked; });
    var rec = { sku: sku, name: g("#p-name"), desc: g("#p-desc"), category: g("#p-cat"), brand: g("#p-brand"), price: price, compare: cmp > 0 ? cmp : 0, cost: cost || 0, barcode: g("#p-barcode"), reorder: alertAt, weight: g("#p-weight"), box: g("#p-package"), collection: g("#p-collection"), status: status, digital: digital, track: flags["Track quantity"], oversell: flags["Keep selling when out of stock"], flags: flags, variants: rows, media: pics, img: pics[0] || NOIMG, pack: rows[0] ? rows[0][0] : digital ? "Digital" : "", edited: true };
    var fresh = !old;
    S.change(function (d) {
      if (fresh) { delete d.removed[sku]; delete d.products[sku]; d.added.unshift(Object.assign({ id: sku, onhand: qty, reserved: 0, incoming: 0, max: Math.max(20, qty), location: S.shipping().location }, rec)); if (qty) d.log.unshift({ id: sku, at: new Date().toISOString(), by: qty, to: qty, why: "Product added" }); productId = sku; }
      else { S.patch(d, old.id, rec); if (!digital && qty !== old.onhand) S.move(d, old.id, qty - old.onhand, "Edited on the product page"); }
    });
    $("#p-status", f).value = status; $("#p-status", f).dispatchEvent(new Event("change", { bubbles: true }));
    history.replaceState(null, "", "st-02-product.html?id=" + encodeURIComponent(productId));
    done(rec.name + (how === "publish" ? " is active in your store" : status === "Draft" ? " saved as a draft" : " saved"), null, { action: "View products", onAction: function () { location.href = "st-01-products.html"; }, duration: 5000 });
  }
  document.addEventListener("click", function (e) { var b = e.target.closest('button[type="submit"]'); if (b && b.form) b.form._how = b.matches("[data-publish], [data-activate]") ? "publish" : b.matches("[data-save-draft]") ? "draft" : "save"; });
  document.addEventListener("app:submit", function (e) {
    var p = e.target.matches("[data-product-form]"), d = e.target.matches("[data-discount-form]"); if (!p && !d) return;
    e.preventDefault(); e.stopImmediatePropagation(); (p ? saveProduct : saveDiscount)(e.target, e.target._how || "save"); e.target._how = "";
  });

  /* ======================================================================= Shipping */
  var ship_ = null, zoneAt = 0, editing = false, touched = false;
  var EU = "Austria,Belgium,Bulgaria,Croatia,Cyprus,Czechia,Denmark,Estonia,Finland,France,Germany,Greece,Hungary,Ireland,Italy,Latvia,Lithuania,Luxembourg,Malta,Netherlands,Poland,Portugal,Romania,Slovakia,Slovenia,Spain,Sweden".split(",");
  var WORLD = EU.concat("Australia,Brazil,Iceland,India,Japan,Mexico,New Zealand,Norway,Singapore,South Korea,Switzerland,United Arab Emirates,United Kingdom".split(",")).sort();
  function zoneRates(z) { return z.rates.concat(ship_.free && (REAL ? z.rates.length && ship_.freeOver > 0 : z.name === "United States") ? [{ name: "Free shipping", time: REAL ? "Same as your first rate" : "3–5 business days", price: 0, when: "Orders over $" + (ship_.freeOver % 1 ? ship_.freeOver.toFixed(2) : ship_.freeOver), auto: true }] : []); }
  function drawShipping() {
    if (!$("#zone-rows")) return; if (!ship_) ship_ = S.shipping();
    fillPlain("#zone-rows", ship_.zones.map(function (z, i) {
      var r = zoneRates(z), low = z.rates.length ? Math.min.apply(null, z.rates.map(function (x) { return x.price; })) : 0;
      return '<tr data-row data-zone="' + i + '">' + cell(esc(z.name) + sub(z.countries)) + cell(r.length ? plural(r.length, "rate") + sub("From " + usd(low)) : "No rates yet" + sub("Add a rate")) + "<td>" + badge(r.length ? "Active" : "Needs rates", r.length ? "success" : "warning") + "</td>" + menu(z.name, [{ attr: "data-zone-open", text: "Edit rates" }, 0, { attr: "data-zone-delete", red: 1, text: "Delete zone" }]) + "</tr>";
    }).join("") || (REAL ? '<tr><td colspan="4">' + ACC.emptyCard({ title: "No shipping zones yet", text: "Add the countries you deliver to, then set what delivery costs." }) + "</td></tr>" : ""));
    if (REAL) $("#rate-rows").closest("section").hidden = !ship_.zones.length;
    var z = ship_.zones[zoneAt]; $("[data-rates-zone]").textContent = z ? z.name : "no zone"; $("[data-rate-add]").disabled = !z;
    var rates = z ? zoneRates(z) : [], box = function (v, k, label, more) { return '<input class="variant-input is-editing' + (more || "") + '" value="' + esc(v) + '" data-rate-key="' + k + '" aria-label="' + label + '">'; };
    fillPlain("#rate-rows", rates.map(function (r, i) {
      var e = editing && !r.auto;
      return '<tr data-row data-rate="' + i + '"' + (r.auto ? " data-free-row" : "") + ">" + (e ? cell(box(r.name, "name", "Rate name", " t-medium") + box(r.time, "time", "Delivery time")) + cell(box(usd(r.price), "price", "Price")) + cell(box(r.when, "when", "Condition")) : cell(esc(r.name) + sub(r.time)) + cell(usd(r.price)) + cell(esc(r.when))) + menu(r.name, [{ attr: "data-rate-remove", red: 1, text: "Remove rate" }]) + "</tr>";
    }).join("") || '<tr data-row><td colspan="4" class="filter-empty">No rates yet. Add one so customers here can check out.</td></tr>');
    var chosen = $("#ship-preview input:checked"), at = chosen ? chosen.value : "Express";
    $("#ship-preview").innerHTML = rates.map(function (r) { return '<label class="ship-option"><input class="radio" type="radio" name="ship-preview" value="' + esc(r.name) + '"' + (r.name === at ? " checked" : "") + '><span class="ship-option__text"><span class="t-body-m-medium">' + esc(r.name) + '</span><span class="t-body-s c-muted">' + esc(r.auto ? r.when : r.time) + '</span></span><span class="ship-option__price">' + usd(r.price) + "</span></label>"; }).join("") || '<p class="t-body-s c-muted">' + (z || !REAL ? "Customers in this zone can't check out until it has a rate." : "Add a zone and a rate to see what customers can choose.") + "</p>";
    var eb = $("[data-rate-edit]"); eb.textContent = editing ? "Save prices" : "Edit prices"; eb.disabled = !z || !z.rates.length; if (REAL) eb.hidden = eb.disabled;
    $("#free-threshold").hidden = !ship_.free;
    var c = S.couriers(), l = c.filter(function (x) { return x.state !== "off"; }), rest = c.filter(function (x) { return x.state === "off"; });
    $("#ship-couriers").innerHTML = l.concat(rest.slice(0, Math.max(0, 2 - l.length))).map(function (x) { return '<div class="line"><span>' + esc(x.name) + '</span><span class="t-medium">' + { on: x.manual ? "Added" : "Connected", waiting: "Details saved", off: "Not connected" }[x.state] + "</span></div>"; }).join("");
  }
  function fillPlain(id, html) { var b = $(id); b.innerHTML = html; if (booted) App.init(b); }
  function shipFields() {
    if (!$("#zone-rows")) return; ship_ = S.shipping();
    if (REAL) {
      var sf = {}, sel = $("#s-location"), zn = $("#zone-name"), zc = $("#zone-countries"); try { sf = (JSON.parse(localStorage.getItem("ax-settings")) || {}).fields || {}; } catch (e) { /* storage off */ }
      sel.outerHTML = '<input class="input" id="s-location" type="text" placeholder="Your address" value="">'; ship_.location = ship_.location || [sf.street, sf.city].filter(Boolean).join(", ");
      $("#s-pickup").closest(".toggle-row").querySelector(".toggle-row__sub").textContent = "Customers collect their order from you"; $("#s-delivery").closest(".toggle-row").querySelector(".toggle-row__sub").textContent = "You deliver orders near you yourself";
      $("#s-free-on").closest(".toggle-row").querySelector(".toggle-row__sub").textContent = "Applies to every zone that has a rate"; $("#s-free").placeholder = "$0.00";
      $('section[aria-label="Pickup and local delivery"] .card-head__sub').textContent = "For customers near you";
      zn.value = ""; zn.placeholder = "e.g. Home country"; zc.innerHTML = options([["pick", "Choose countries…"], ["All EU countries", "All EU countries"], ["Rest of the world", "Rest of the world"]]);
      WORLD = WORLD.concat("United States,Canada,Argentina,Bangladesh,Chile,China,Colombia,Egypt,Hong Kong,Indonesia,Israel,Kenya,Kuwait,Malaysia,Morocco,Nepal,Nigeria,Pakistan,Peru,Philippines,Qatar,Saudi Arabia,South Africa,Sri Lanka,Taiwan,Thailand,Turkey,Ukraine,Vietnam".split(",")).sort(); setTimeout(function () { zc.dispatchEvent(new Event("change", { bubbles: true })); }, 0);
    }
    var set = function (id, v) { if ($(id).type === "checkbox") $(id).checked = v; else $(id).value = v; };
    set("#s-pickup", ship_.pickup); set("#s-delivery", ship_.delivery); set("#s-ready", ship_.ready); set("#s-location", ship_.location); set("#s-handling", ship_.handling); set("#s-cutoff", ship_.cutoff); set("#s-package", ship_.box); set("#s-weight", ship_.weight); set("#s-free-on", ship_.free); set("#s-free", REAL && !ship_.freeOver ? "" : usd(ship_.freeOver));
  }
  function touch() { touched = true; drawShipping(); }
  function readRates() {                                               // the open inputs into the draft; false when one is wrong
    var z = ship_.zones[zoneAt], wrong = null; if (!editing || !z) return true;
    $$("#rate-rows [data-rate]").forEach(function (row) {
      var r = z.rates[+row.getAttribute("data-rate")]; if (!r) return;
      $$("[data-rate-key]", row).forEach(function (i) { var k = i.getAttribute("data-rate-key"), v = i.value.trim(), ok = k === "price" ? num(v) >= 0 : k !== "name" || !!v; i.setAttribute("aria-invalid", ok ? "false" : "true"); if (!ok) { wrong = wrong || i; return; } r[k] = k === "price" ? num(v) : v; });
    });
    if (wrong) { wrong.focus(); App.toast(wrong.getAttribute("data-rate-key") === "price" ? "Enter a price like $5.00" : "Give the rate a name"); return false; }
    return true;
  }
  own("[data-zone-open]", function (t) { if (!readRates()) return; zoneAt = +t.closest("[data-zone]").getAttribute("data-zone"); var z = ship_.zones[zoneAt]; editing = z.rates.length > 0; drawShipping(); var f = $("#rate-rows input") || $("[data-rate-add]"); f.focus(); $("#rate-rows").closest("section").scrollIntoView({ block: "nearest", behavior: "smooth" }); });
  own("[data-zone-delete]", function (t) {
    if (!readRates()) return; var i = +t.closest("[data-zone]").getAttribute("data-zone"), was = JSON.stringify(ship_.zones), at = zoneAt, z = ship_.zones.splice(i, 1)[0]; editing = false; zoneAt = 0; touch();
    App.toast(z.name + " zone removed. Save changes to keep it.", { action: "Undo", duration: 5000, onAction: function () { ship_.zones = JSON.parse(was); zoneAt = at; touch(); } });
  });
  own("[data-rate-add]", function () { if (!readRates()) return; ship_.zones[zoneAt].rates.push({ name: "New rate", time: "3–5 business days", price: 0, when: "Any order" }); editing = true; touch(); var i = $$('#rate-rows [data-rate-key="name"]').pop(); i.focus(); i.select(); });
  own("[data-rate-remove]", function (t) {
    if (!readRates()) return; var i = +t.closest("[data-rate]").getAttribute("data-rate"), z = ship_.zones[zoneAt], was = JSON.stringify(z.rates), r = z.rates[i];
    if (!r) { ship_.free = false; $("#s-free-on").checked = false; touch(); App.toast("Free shipping turned off", { action: "Undo", onAction: function () { ship_.free = true; $("#s-free-on").checked = true; touch(); } }); return; }
    z.rates.splice(i, 1); touch(); App.toast("Rate removed", { action: "Undo", onAction: function () { z.rates = JSON.parse(was); touch(); } });
  });
  own("[data-rate-edit]", function (t) { if (editing) { if (!readRates()) return; editing = false; touch(); t.focus(); App.toast("Prices updated. Save changes to keep them."); } else { editing = true; drawShipping(); var i = $('#rate-rows [data-rate-key="price"]'); i.focus(); i.select(); } });
  document.addEventListener("keydown", function (e) {
    if (!e.target.matches || !e.target.matches("[data-rate-key]")) return;
    if (e.key === "Enter") { e.preventDefault(); $("[data-rate-edit]").click(); } if (e.key === "Escape") { editing = false; drawShipping(); $("[data-rate-edit]").focus(); }
  });
  document.addEventListener("change", function (e) {
    if (!ship_ || !e.target.id || !/^s-/.test(e.target.id)) return; touched = true;
    if (e.target.id === "s-free-on") { if (readRates()) { ship_.free = e.target.checked; drawShipping(); } }
  });
  document.addEventListener("input", function (e) { if (e.target.id === "s-free" && ship_) { App.fieldError(e.target, ""); var n = num(e.target.value); if (n >= 0 && readRates()) { ship_.freeOver = n; touch(); } } });
  document.addEventListener("change", function (e) {
    if (e.target.id !== "zone-countries") return; var box = $("[data-zone-list]"); box.hidden = e.target.value !== "pick";
    if (!box.innerHTML) box.innerHTML = '<div class="inset-box inset-box--col" style="max-height:220px;overflow:auto" role="group" aria-label="Countries">' + WORLD.map(function (c) { return '<label class="row gap-4 t-body-m"><input class="checkbox checkbox--ink" type="checkbox" value="' + c + '">' + c + "</label>"; }).join("") + "</div>";
  });
  own("[data-zone-add]", function (t) {
    var dlg = t.closest("dialog"), nameBox = $("[data-zone-name]", dlg), name = nameBox.value.trim(), sel = $("#zone-countries"), list = $$("[data-zone-list] input:checked", dlg).map(function (c) { return c.value; });
    if (!readRates()) return; if (!name) return bad(nameBox, "Give the zone a name, like Europe."); if (ship_.zones.some(function (z) { return z.name.toLowerCase() === name.toLowerCase(); })) return bad(nameBox, "You already have a zone called " + name + ".");
    if (sel.value === "pick" && !list.length) return bad(sel, "Tick at least one country.");
    var rate = $("[data-zone-rate]", dlg).checked;
    ship_.zones.push({ name: name, countries: sel.value === "pick" ? (list.length > 2 ? list.length + " countries" : list.join(", ")) : sel.value.replace(" selected", ""), list: list, rates: rate ? [{ name: "Standard", time: "3–5 business days", price: REAL ? 0 : 5, when: "Any order" }] : [] });
    zoneAt = ship_.zones.length - 1; editing = REAL && rate; App.closeDialog(dlg); touch(); App.toast(name + (editing ? " zone added. Set its price, then save changes." : " zone added. Save changes to keep it."));
  });
  own("[data-ship-save]", function () {
    if (!readRates()) return; editing = false; var fr = $("#s-free");
    if ($("#s-free-on").checked && !(num(fr.value) >= 0)) return bad(fr, "Enter an amount, like $75.00.");
    if (!$("#s-ready").value.trim()) return bad($("#s-ready"), "Say how long pickup takes, like 2 hours."); if (!(num($("#s-weight").value) >= 0)) return bad($("#s-weight"), "Enter a weight, like 0.08 kg.");
    var v = function (id) { var c = $(id); return c.type === "checkbox" ? c.checked : c.value.trim(); };
    Object.assign(ship_, { pickup: v("#s-pickup"), delivery: v("#s-delivery"), ready: v("#s-ready"), location: v("#s-location"), handling: v("#s-handling"), cutoff: v("#s-cutoff"), box: v("#s-package"), weight: v("#s-weight") });
    var copy = JSON.parse(JSON.stringify(ship_)), none = copy.zones.filter(function (z) { return !z.rates.length; }).length; S.change(function (d) { d.shipping = copy; }); touched = false; drawShipping();
    done("Shipping settings saved" + (none ? " · " + plural(none, "zone") + " still " + (none === 1 ? "needs" : "need") + " rates" : ""));
  });
  window.addEventListener("beforeunload", function (e) { if (touched) { e.preventDefault(); e.returnValue = ""; } });
  document.addEventListener("click", function (e) { var a = e.target.closest('.page-header__actions a[href="st-06-shipping.html"]'); if (a) touched = false; });

  /* ======================================================================= Couriers */
  function drawCouriers() {
    if (!$("#connected-grid")) return;
    if (REAL && !booted) {
      $("#courier-u-4 .courier-card__list").innerHTML = $("#courier-u-3 .courier-card__list").innerHTML; $("#connected-title").textContent = "Your couriers"; $("#connected-title").nextElementSibling.textContent = "Used when you add tracking to an order";
      $("#available-title").nextElementSibling.textContent = "Save your account now. Labels and live rates start once courier sign-in is available.";
    }
    S.couriers().forEach(function (c) {
      var card = document.getElementById(c.id), on = c.state === "on";
      if (!card && c.custom) {
        card = document.createElement("article"); card.className = "courier-card"; card.id = c.id; card.setAttribute("data-row", ""); card.setAttribute("data-courier", "");
        card.innerHTML = '<div class="courier-card__head"><span class="courier-logo avatar--initials avatar--green">' + esc(S.initials(c.name)) + '</span><div><span class="t-title-s"></span><span class="t-body-s c-muted">Added by you</span></div><span class="badge badge--success" data-courier-status>Added</span></div><div class="courier-card__list"><div class="kv"><span>Live rates</span><span>Manual</span></div><div class="kv"><span>Label printing</span><span>No</span></div><div class="kv"><span>Tracking</span><span></span></div></div><div class="courier-card__actions"><button class="btn btn--ghost btn--icon-left" type="button" data-courier-manage><span class="icon i-settings" aria-hidden="true"></span>Manage</button><button class="btn btn--ghost" type="button" data-courier-off>Remove</button></div>';
        $("#connected-grid").appendChild(card);
      }
      if (!card) return; card.setAttribute("data-name", c.name);
      if (c.custom) { $(".t-title-s", card).textContent = c.name; $$(".kv", card)[2].lastElementChild.textContent = c.link ? "Link" : "Add manually"; return; }
      var b = $("[data-courier-status]", card); b.className = "badge badge--" + (on ? "success" : c.state === "waiting" ? "attention" : "neutral"); b.textContent = on ? (c.manual ? "Added" : "Connected") : c.state === "waiting" ? "Details saved" : "Not connected";
      $$("[data-when]", card).forEach(function (g) { g.hidden = g.getAttribute("data-when") !== (c.state === "off" ? "available" : "connected"); });
      var home = $(on ? "#connected-grid" : "#available-grid"); if (card.parentNode !== home) { if (on) home.appendChild(card); else home.insertBefore(card, home.firstElementChild); }
      if (c.id === "courier-u-4" && c.service) $(".kv", card).lastElementChild.textContent = c.edited ? c.service : $(".kv", card).lastElementChild.textContent;
    });
    $$("#connected-grid [data-courier]").forEach(function (card) { if (!S.courier(card.id)) card.remove(); });
    if (!REAL) return; var grid = $("#connected-grid"), none = $("[data-no-courier]"), any = $("[data-courier]", grid); grid.hidden = !any;
    if (any) { if (none) none.remove(); } else if (!none) grid.insertAdjacentHTML("afterend", '<section class="card" data-no-courier>' + ACC.emptyCard({ title: "No couriers yet", text: "Add the courier you use, or set one up below." }) + "</section>");
  }
  own("[data-courier-connect]", function (t) {
    var dlg = t.closest("dialog"), mail = $("[data-connect-email]", dlg), card = App.rowFor(dlg), tg = $$(".toggle", dlg); if (!card) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail.value.trim())) return bad(mail, "Enter a valid email, like you@business.com.");
    App.closeDialog(dlg); var undo = S.change(function (d) { courierPatch(d, card.id, { state: "waiting", email: mail.value.trim(), negotiated: tg[0].checked }, tg[1].checked); });
    done(card.getAttribute("data-name") + " details saved. Live rates and labels start once courier sign-in is available.", undo);
  });
  function courierPatch(d, id, o, main) { if (main) S.couriers().forEach(function (c) { if (c.main && c.id !== id) d.couriers[c.id] = Object.assign(d.couriers[c.id] || {}, { main: false }); }); d.couriers[id] = Object.assign(d.couriers[id] || {}, o, { edited: true }); if (main != null) d.couriers[id].main = main; }
  own("[data-courier-off]", function (t) {
    var c = S.courier(t.closest("[data-courier]").id), undo = S.change(function (d) { if (c.custom) d.customCouriers = d.customCouriers.filter(function (x) { return x.id !== c.id; }); else courierPatch(d, c.id, { state: "off" }, false); });
    done(c.name + (c.custom ? " removed" : " disconnected"), undo);
  });
  own("[data-courier-manage]", function (t) { courierDialog(S.courier(t.closest("[data-courier]").id)); });
  own("[data-courier-add]", function () { courierDialog(null); });
  function courierDialog(c) {
    var manual = !c || c.manual || c.custom, fresh = !c || c.state === "off", named = !c || c.custom || c.id === "courier-oc-13";
    App.makeDialog({ id: "courier-dialog", title: !c ? "Add courier" : fresh ? "Set up " + c.name.toLowerCase().replace(/^./, function (x) { return x; }) : c.name + " settings", desc: manual ? "You book this courier yourself. It becomes a choice when you add tracking to an order." : c.state === "waiting" ? "Your details are saved. Live rates and labels start once courier sign-in is available." : "Used when you print labels and add tracking.", icon: "i-package-26 icon--flip-y", tone: "yellow",
      body: (named ? input("cr-name", "Courier name", c && (c.custom || c.state !== "off") ? c.name : "", 'placeholder="City Bikes"') : "") +
        (manual ? input("cr-link", "Tracking link (optional)", c && c.link || "", 'placeholder="https://courier.com/track/{number}" inputmode="url"') + input("cr-price", "Price per delivery (optional)", c && c.price ? usd(c.price) : "", 'placeholder="$8.00" inputmode="decimal"')
          : select("cr-service", "Default service", c.services, c.service || c.services[0]) + input("cr-email", "Account email", c.email || (REAL ? ACC.me().email : "studio@allinax.com"), 'type="email"') + select("cr-label", "Label size", ["4 × 6 in (label printer)", "A4 (two per page)", "Letter (two per page)"], c.label || "4 × 6 in (label printer)")) +
        toggle("cr-main", "Make this the default courier", "Used first when printing labels", c && c.main),
      actions: [["Cancel"], [!c ? "Add courier" : "Save", "primary", function (dlg) {
        var nb = $("#cr-name", dlg), lk = $("#cr-link", dlg), pr = $("#cr-price", dlg), em = $("#cr-email", dlg), name = nb ? nb.value.trim() : c.name, main = $("#cr-main", dlg).checked, rec;
        if (nb && !name) return bad(nb, "Add the courier's name."); if (nb && S.couriers().some(function (x) { return x.name.toLowerCase() === name.toLowerCase() && (!c || x.id !== c.id); })) return bad(nb, name + " is already in your list.");
        if (lk && lk.value.trim() && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(lk.value.trim())) return bad(lk, "Start the link with https://"); if (pr && pr.value.trim() && !(num(pr.value) >= 0)) return bad(pr, "Enter a price, like $8.00.");
        if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim())) return bad(em, "Enter a valid email, like you@business.com.");
        rec = manual ? { name: name, link: lk.value.trim(), price: num(pr.value) || 0 } : { service: $("#cr-service", dlg).value, email: em.value.trim(), label: $("#cr-label", dlg).value };
        var undo = S.change(function (d) {
          if (!c) { var id = "courier-own-" + Date.now(); d.customCouriers.push(Object.assign({ id: id, state: "on", manual: true, custom: true, services: ["Standard"] }, rec)); if (main) courierPatch(d, id, {}, true); }
          else courierPatch(d, c.id, fresh && manual ? Object.assign(rec, { state: "on" }) : rec, main);
        });
        done(!c || fresh ? name + " added" : name + " settings saved", undo);
      }]] });
  }

  /* ======================================================================= Store preview */
  own("[data-store-preview]", function () {
    var l = S.products().filter(function (p) { return p.status === "Active" && S.stockOf(p)[2] !== "out"; });
    App.makeDialog({ id: "store-preview", wide: true, title: "Store preview", desc: l.length ? "What customers see: " + plural(l.length, "product") + ". Only you can open this preview." : "Your store is empty. Active products show up here.",
      body: '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:16px;max-height:420px;overflow:auto" tabindex="0" role="group" aria-label="Products">' + l.map(function (p) { return '<div class="stack gap-3"><img src="' + esc(p.img) + '" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:var(--radius-lg)"><span class="t-body-m-medium">' + esc(p.name) + '</span><span class="t-body-s c-muted">' + usd(p.price) + "</span></div>"; }).join("") + "</div>" });
  });

  /* ---- Draw ---- */
  function draw() {
    if ($("#product-rows")) drawProducts(); if ($("#inv-rows")) drawInventory(); if ($("#order-rows")) drawOrders(); if ($("#disc-rows")) drawDiscounts();
    drawOrder(); drawShipping(); drawCouriers();
  }
  if (REAL && $("#refund-dialog")) {                                    // no email service yet: say so where a message is promised
    $$(".card-head__sub").forEach(function (e) { if (/customer is notified/.test(e.textContent)) e.textContent = "Pack the order, then add tracking"; });
    var rn = $('#refund-dialog [aria-label="Notify customer"]'), tn = $("#tracking-dialog .toggle"); rn.closest(".toggle-row").remove(); tn.closest(".toggle-row").remove(); $("#tracking-dialog .dialog__desc").textContent = "The order moves to Shipped. Send the number to your customer yourself until email is connected.";
  }
  shipFields(); openProduct(); openDiscount(); draw(); S.onChange(draw);
  document.addEventListener("DOMContentLoaded", function () {
    booted = true; booting.forEach(function (f) { f(); }); if (window.BK) drawOrder();
    if (S.missing) App.toast(S.missing);
    if (params.get("create") && $("#order-rows")) createOrder();
    var a = params.get("adjust"), row = a && $("#row-" + CSS.escape(a.toLowerCase()));
    if (row) openAdjust(row, null);
    var q = params.get("q"), s = $("[data-search]"); if (q && s) { s.value = q; s.dispatchEvent(new Event("input", { bubbles: true })); }
  });
})();
