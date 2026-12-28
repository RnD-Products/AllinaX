/* ==========================================================================
   app.js: shared behaviour, wired entirely through data attributes.
   Load after shell.js:  <script src="js/app.js" defer></script>

   Behaviours (all optional, auto-initialised on DOMContentLoaded):
   - Sidebar active state ... body[data-active] + .nav-item[data-nav]
   - Dropdowns .............. [data-dropdown] > [data-dropdown-trigger] + .dropdown__menu
                               single-select: add [data-dropdown-select] on the wrapper,
                               items role="menuitemradio", label target [data-dropdown-label]
   - Dialogs ................ [data-dialog-open="dialogId"] opens <dialog id="dialogId" class="dialog">
                               [data-dialog-close] closes; Esc, backdrop click, focus return
   - Tooltips ............... [data-tooltip="Text"] (hover + keyboard focus)
   - Tabs / segmented ....... [data-tabs] > [role="tab"] (aria-controls -> .tab-panel optional)
   - Chip groups ............ [data-chip-group] > .chip (single select via aria-pressed)
   - Toasts ................. App.toast("Message", { action: "Undo", onAction: fn })
                               or [data-toast="Message"] on any clickable element
   - Copy ................... [data-copy="text to copy"] (+ toast)
   - Dismiss ................ [data-dismiss] hides closest [data-dismissible] (with Undo toast)
   Module 2 (see the MODULE 2 section below for markup):
   - Side panels ............ [data-panel-open="id"] / [data-panel-close] / scrim / Esc
   - Filter chips ........... [data-filter-group="#target"] > [data-filter], items [data-tags]
   - Notifications .......... [data-notifications], [data-mark-read], [data-unread-count]
   - Form validation ........ form[data-validate] (+ data-success, data-success-toast)
   - Code input ............. [data-code-input] > .code-input__box (auto-advance, paste)
   - Password strength ...... [data-strength="#input"]
   - Countdown .............. [data-countdown="42"]
   Module 3 (Bookings):
  - Row selection .......... [data-select-scope] > [data-select-all] / [data-select-row] + [data-bulk-bar]
  - List filters ........... [data-search="#list"], select[data-filter-attr][data-target] (+ chip groups)
  - Value chips ............ [data-chip-group][data-chip-input="#hidden"][data-chip-output="#el"]
  - Mirror ................. select[data-mirror="#el"] copies the chosen text
  - Row on/off ............. [data-row] > input[data-row-toggle]; [data-card] > input[data-card-toggle]
  - Add / remove rows ...... [data-add-row="#template"] / [data-remove-row="Toast text"]
  - Checked count .......... [data-check-count] + [data-checked-count]
  - Page state ............. ?state=x | #x | body[data-state]: dialog[data-state-open], [data-state-check]
  - Form -> dialog ......... form[data-validate][data-success-dialog="id"]
  - Customer picker ........ [data-customer-picker] (New booking)
  Module 4 (Store, see the MODULE 4 section below):
  - Row dialogs ............ [data-row-dialog="dialogId"] inside a [data-row]; dialog [data-fill="key"]
                             shows the row's data-key; [data-row-remove="{name} deleted"] removes it (Undo)
  - Live text .............. input[data-live="#el"] (+ data-live-format="money"); [data-reveal="#el"]
  - Stock adjust ........... dialog[data-adjust] (ST-05b) updates on hand, level bar and status badge
  - Order flow ............. [data-step-done], [data-refund-confirm], [data-tracking-save] (ST-04)
  - Product editor ......... form[data-product-form]: media tiles, margin, publish (ST-02)
  - Discount summary ....... form[data-discount-form] + [data-sum] / [data-sum-out] (ST-08)
  - Shipping ............... [data-zone-create], [data-free-toggle], [data-zone-edit], [data-rates-edit] (ST-06)
  - Couriers ............... [data-courier] cards, [data-connect-confirm], [data-courier-disconnect] (ST-09)
  Module 5 (Customers, see the MODULE 5 section below):
  - Sortable tables ........ table[data-sort-table="#rows"] th > button.th-sort[data-sort="key"][data-sort-type="num|text"];
                             rows carry data-sort-key="value"
  - Bulk extras ............ [data-bulk-tag]+[data-bulk-tag-swap] re-tag rows; [data-bulk-do] (="remove") toast/delete;
                             data-bulk-dialog="id" opens a dialog for the picked rows
  - Row delete ............. [data-row-delete="{name} deleted"] inside a [data-row] (Undo)
  - Customer form .......... dialog[data-customer-dialog] modes edit|add, [data-customer-add], App.addCustomer(data)
  - CSV import ............. dialog[data-import-dialog] + label.dropzone[data-dropzone], [data-import-run]
  - Messages ............... form[data-message-form]; profile [data-set-segment], [data-profile-mkt], textarea[data-autosave]
   - Search shortcut ........ Cmd/Ctrl+K or "/" opens #search-dialog
   Events: "app:tabchange" (detail: {tab, value}), "app:select" (detail: {item, value}),
           "app:submit" (cancelable), "app:codecomplete" (detail: {code})
   ========================================================================== */
(function () {
  "use strict";

  var App = (window.App = window.App || {});
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /* ---- Sidebar active state ------------------------------------------- */
  App.initNav = function () {
    var active = document.body.getAttribute("data-active");
    if (!active) return;
    $$(".nav-item[data-nav]").forEach(function (a) {
      var on = a.getAttribute("data-nav") === active;
      a.classList.toggle("is-active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  };

  /* ---- Dropdowns -------------------------------------------------------- */
  function closeDropdown(dd, focusTrigger) {
    if (!dd.classList.contains("is-open")) return;
    dd.classList.remove("is-open");
    if (dd._pinned) {
      var pm = $(".dropdown__menu", dd);
      if (pm) ["position", "left", "top", "right", "bottom"].forEach(function (p) { pm.style[p] = ""; });
      dd._pinned = false;
    }
    var t = $("[data-dropdown-trigger]", dd);
    if (t) { t.setAttribute("aria-expanded", "false"); if (focusTrigger) t.focus(); }
  }
  /* A pinned (fixed) menu would drift from its row when the page or table scrolls: close it */
  document.addEventListener("scroll", function () {
    $$("[data-dropdown].is-open").forEach(function (dd) { if (dd._pinned) closeDropdown(dd); });
  }, true);
  function openDropdown(dd) {
    $$("[data-dropdown].is-open").forEach(function (o) { if (o !== dd) closeDropdown(o); });
    dd.classList.remove("is-flipped");
    dd.classList.add("is-open");
    var t = $("[data-dropdown-trigger]", dd);
    if (t) t.setAttribute("aria-expanded", "true");
    /* Open upward when a downward menu would run past the bottom of the viewport
       and there is room above (row menus near the end of a list) */
    var menu = $(".dropdown__menu", dd);
    /* Inside a sideways-scrolling table (tablets and phones, css/responsive.css) the
       scroll box would clip the menu, so pin it to the viewport next to its trigger */
    var sc = dd.closest(".table-scroll, .cal-scroll, .chart-scroll");
    if (menu && sc && getComputedStyle(sc).display !== "contents" && t) {
      var b = t.getBoundingClientRect();
      menu.style.position = "fixed"; menu.style.right = "auto"; menu.style.bottom = "auto";
      var w = menu.offsetWidth, h = menu.offsetHeight;
      var left = Math.min(Math.max(8, b.right - w), window.innerWidth - w - 8);
      var top = b.bottom + 6;
      if (top + h > window.innerHeight - 8 && b.top - h - 6 > 8) top = b.top - h - 6;
      menu.style.left = left + "px"; menu.style.top = top + "px";
      dd._pinned = true;
      return;
    }
    if (menu && !menu.classList.contains("dropdown__menu--up")) {
      var r = menu.getBoundingClientRect(), tr = dd.getBoundingClientRect();
      if (r.bottom > window.innerHeight - 8 && tr.top - r.height - 6 > 8) dd.classList.add("is-flipped");
    }
  }
  App.initDropdowns = function (root) {
    $$("[data-dropdown]", root).forEach(function (dd) {
      if (dd._init) return; dd._init = true;
      var trigger = $("[data-dropdown-trigger]", dd);
      var menu = $(".dropdown__menu", dd);
      if (!trigger || !menu) return;
      trigger.setAttribute("aria-haspopup", "menu");
      trigger.setAttribute("aria-expanded", "false");
      trigger.addEventListener("click", function (e) {
        e.stopPropagation();
        dd.classList.contains("is-open") ? closeDropdown(dd) : openDropdown(dd);
      });
      trigger.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown") { e.preventDefault(); openDropdown(dd); var f = $(".dropdown__item", menu); if (f) f.focus(); }
      });
      menu.addEventListener("keydown", function (e) {
        var items = $$(".dropdown__item", menu);
        var i = items.indexOf(document.activeElement);
        if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
        if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
        if (e.key === "Tab") closeDropdown(dd);
      });
      menu.addEventListener("click", function (e) {
        var item = e.target.closest(".dropdown__item");
        if (!item) return;
        if (dd.hasAttribute("data-dropdown-select")) {
          $$(".dropdown__item", menu).forEach(function (x) { x.setAttribute("aria-checked", x === item ? "true" : "false"); });
          var label = $("[data-dropdown-label]", dd);
          /* The label shows the item text (or data-label); data-value stays the machine value */
          if (label) label.textContent = item.getAttribute("data-label") || item.textContent.trim();
          dd.dispatchEvent(new CustomEvent("app:select", { bubbles: true, detail: { item: item, value: item.getAttribute("data-value") || item.textContent.trim() } }));
        }
        closeDropdown(dd, true);
      });
    });
  };
  document.addEventListener("click", function (e) {
    $$("[data-dropdown].is-open").forEach(function (dd) { if (!dd.contains(e.target)) closeDropdown(dd); });
  });

  /* ---- Dialogs ------------------------------------------------------------ */
  /* opts.focusDialog: focus the dialog box instead of its first field. Used for dialogs
     opened by page state on load, so no field shows a focus ring the Figma frame lacks. */
  App.openDialog = function (id, opener, opts) {
    var dlg = document.getElementById(id);
    if (!dlg) return;
    dlg._opener = opener || document.activeElement;
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    if (opts && opts.focusDialog) {
      if (!dlg.hasAttribute("tabindex")) dlg.setAttribute("tabindex", "-1");
      dlg.focus();
      return;
    }
    var first = $("[autofocus]", dlg) || $(FOCUSABLE, dlg);
    if (first) first.focus();
  };
  App.closeDialog = function (dlg) {
    if (typeof dlg === "string") dlg = document.getElementById(dlg);
    if (!dlg) return;
    if (typeof dlg.close === "function") dlg.close(); else dlg.removeAttribute("open");
  };
  App.initDialogs = function (root) {
    $$("dialog.dialog", root).forEach(function (dlg) {
      if (dlg._init) return; dlg._init = true;
      // Backdrop click: the click lands on the <dialog> element itself
      dlg.addEventListener("click", function (e) {
        if (e.target !== dlg) return;
        var r = dlg.getBoundingClientRect();
        var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!inside) App.closeDialog(dlg);
      });
      // Basic focus trap (native modal already inerts the page; this loops Tab)
      dlg.addEventListener("keydown", function (e) {
        if (e.key !== "Tab") return;
        var f = $$(FOCUSABLE, dlg).filter(function (el) { return el.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      });
      dlg.addEventListener("close", function () { if (dlg._opener && dlg._opener.focus) dlg._opener.focus(); });
    });
  };
  document.addEventListener("click", function (e) {
    var opener = e.target.closest("[data-dialog-open]");
    if (opener) { e.preventDefault(); App.openDialog(opener.getAttribute("data-dialog-open"), opener); return; }
    var closer = e.target.closest("[data-dialog-close]");
    if (closer) { e.preventDefault(); App.closeDialog(closer.closest("dialog")); }
  });

  /* App.makeDialog({ id, title, desc, icon: "i-package-26", tone: "lilac", wide: true, body: html, actions: [["Cancel"], ["Save", "primary", fn]] })
     Builds a dialog from the standard parts, opens it and removes it when it closes. fn(dlg) returning
     false keeps it open; an action without fn just closes. title and desc are plain text, body is HTML. */
  App.makeDialog = function (o) {
    var old = document.getElementById(o.id); if (old) old.remove();
    var opener = document.activeElement, dd = opener && opener.closest && opener.closest("[data-dropdown]");
    if (dd) { dd.classList.remove("is-open"); opener = $("[data-dropdown-trigger]", dd); opener.setAttribute("aria-expanded", "false"); }
    var dlg = document.createElement("dialog"), html = "";
    dlg.className = "dialog" + (o.wide ? " dialog--wide" : ""); dlg.id = o.id; dlg.setAttribute("aria-labelledby", o.id + "-title");
    if (o.icon) html += '<span class="dialog__icon' + (o.tone ? " dialog__icon--" + o.tone : "") + '"><span class="icon ' + o.icon + ' icon--26" aria-hidden="true"></span></span>';
    html += '<div class="dialog__text"><h2 class="t-title-m" id="' + o.id + '-title"></h2><p class="dialog__desc"></p></div>' + (o.body || "") + '<div class="dialog__actions"></div>';
    dlg.innerHTML = html;
    $("h2", dlg).textContent = o.title; $(".dialog__desc", dlg).textContent = o.desc || ""; if (!o.desc) $(".dialog__desc", dlg).remove();
    (o.actions || [["Close"]]).forEach(function (a) {
      var b = document.createElement("button"); b.type = "button"; b.className = "btn btn--" + (a[1] || "white"); b.textContent = a[0];
      b.addEventListener("click", function () { if (!a[2] || a[2](dlg) !== false) App.closeDialog(dlg); });
      $(".dialog__actions", dlg).appendChild(b);
    });
    document.body.appendChild(dlg); App.init(dlg);
    dlg.addEventListener("close", function () { setTimeout(function () { dlg.remove(); }, 0); });
    App.openDialog(o.id, opener);
    return dlg;
  };

  /* ---- Tooltips ----------------------------------------------------------- */
  var tip;
  function showTip(el) {
    var text = el.getAttribute("data-tooltip");
    if (!text) return;
    if (!tip) { tip = document.createElement("div"); tip.className = "tooltip tooltip--floating"; tip.setAttribute("role", "tooltip"); tip.id = "app-tooltip"; document.body.appendChild(tip); }
    tip.textContent = text;
    // data-tooltip-pos="right": Tooltip / Sidebar (Figma 710:1566), 10px right of a collapsed nav item
    var side = el.getAttribute("data-tooltip-pos") === "right";
    tip.classList.toggle("tooltip--side", side);
    var r = el.getBoundingClientRect();
    tip.style.left = "0px"; tip.style.top = "0px";
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var left, top;
    if (side) { left = r.right + 10; top = r.top + r.height / 2 - th / 2; }
    else {
      left = Math.max(8, Math.min(window.innerWidth - tw - 8, r.left + r.width / 2 - tw / 2));
      top = r.top - th - 8;
      if (top < 8) top = r.bottom + 8;
    }
    tip.style.left = left + "px"; tip.style.top = top + "px";
    el.setAttribute("aria-describedby", "app-tooltip");
    tip.classList.add("is-visible");
  }
  function hideTip(el) { if (tip) tip.classList.remove("is-visible"); if (el) el.removeAttribute("aria-describedby"); }
  document.addEventListener("mouseover", function (e) { var el = e.target.closest("[data-tooltip]"); if (el) showTip(el); });
  document.addEventListener("mouseout", function (e) { var el = e.target.closest("[data-tooltip]"); if (el && !el.contains(e.relatedTarget)) hideTip(el); });
  document.addEventListener("focusin", function (e) { var el = e.target.closest && e.target.closest("[data-tooltip]"); if (el) showTip(el); });
  document.addEventListener("focusout", function (e) { var el = e.target.closest && e.target.closest("[data-tooltip]"); if (el) hideTip(el); });

  /* ---- Tabs / segmented controls ---------------------------------------- */
  App.initTabs = function (root) {
    $$("[data-tabs]", root).forEach(function (list) {
      if (list._init) return; list._init = true;
      list.setAttribute("role", "tablist");
      var tabs = $$('[role="tab"]', list);
      function select(tab, focus) {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute("aria-selected", on ? "true" : "false");
          t.setAttribute("tabindex", on ? "0" : "-1");
          var panelId = t.getAttribute("aria-controls");
          var panel = panelId && document.getElementById(panelId);
          if (panel) panel.classList.toggle("is-active", on);
        });
        if (focus) tab.focus();
        list.dispatchEvent(new CustomEvent("app:tabchange", { bubbles: true, detail: { tab: tab, value: tab.getAttribute("data-value") || tab.textContent.trim() } }));
      }
      tabs.forEach(function (t, i) {
        if (t.getAttribute("aria-selected") !== "true") t.setAttribute("tabindex", "-1");
        t.addEventListener("click", function () { select(t); });
        t.addEventListener("keydown", function (e) {
          if (e.key === "ArrowRight") { e.preventDefault(); select(tabs[(i + 1) % tabs.length], true); }
          if (e.key === "ArrowLeft") { e.preventDefault(); select(tabs[(i - 1 + tabs.length) % tabs.length], true); }
        });
      });
    });
  };

  /* ---- Chip groups -------------------------------------------------------- */
  App.initChips = function (root) {
    $$("[data-chip-group]", root).forEach(function (g) {
      if (g._init) return; g._init = true;
      var chips = $$(".chip", g);
      chips.forEach(function (c) {
        if (!c.hasAttribute("aria-pressed")) c.setAttribute("aria-pressed", "false");
        c.addEventListener("click", function () {
          chips.forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
        });
      });
    });
  };

  /* ---- Toasts --------------------------------------------------------------- */
  App.toast = function (message, opts) {
    opts = opts || {};
    var region = $(".toast-region");
    if (!region) { region = document.createElement("div"); region.className = "toast-region"; region.setAttribute("role", "status"); region.setAttribute("aria-live", "polite"); document.body.appendChild(region); }
    var t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = '<span class="icon i-check" aria-hidden="true"></span><span class="toast__msg"></span>';
    t.querySelector(".toast__msg").textContent = message;
    if (opts.action) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "toast__action"; b.textContent = opts.action;
      b.addEventListener("click", function () { if (opts.onAction) opts.onAction(); remove(); });
      t.appendChild(b);
    } else {
      t.style.paddingRight = "16px";
    }
    region.appendChild(t);
    var timer = setTimeout(remove, opts.duration || 3200);
    function remove() { clearTimeout(timer); t.classList.add("is-leaving"); setTimeout(function () { t.remove(); }, 220); }
    return { close: remove };
  };
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-toast]");
    if (el) App.toast(el.getAttribute("data-toast"));
  });

  /* ---- Copy to clipboard ------------------------------------------------------ */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-copy]");
    if (!el) return;
    var text = el.getAttribute("data-copy");
    var done = function () { App.toast(el.getAttribute("data-copy-toast") || "Link copied"); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, done);
    else {
      var ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch (err) { /* ignore */ } ta.remove(); done();
    }
  });

  /* ---- Dismiss (with undo) -------------------------------------------------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-dismiss]");
    if (!el) return;
    var target = el.closest("[data-dismissible]");
    if (!target) return;
    target.classList.add("is-dismissed");
    App.toast(el.getAttribute("data-dismiss") || "Dismissed", { action: "Undo", onAction: function () { target.classList.remove("is-dismissed"); } });
  });

  /* ---- Global Esc ----------------------------------------------------------- */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    $$("[data-dropdown].is-open").forEach(function (dd) { closeDropdown(dd, true); });
    hideTip();
  });

  /* ======================================================================
     MODULE 2 BEHAVIOURS (S1 · Access and global)
     ====================================================================== */

  /* ---- Side panels ----------------------------------------------------------
     <div class="panel-scrim" data-panel-scrim="notifications"></div>
     <section class="panel" id="notifications" role="dialog" aria-modal="true">..</section>
     Open:  [data-panel-open="notifications"] or App.openPanel("notifications")
     Close: [data-panel-close], scrim click, Esc.
     Optional: data-close-href="page.html" on the panel navigates on close
     (AU-08 prototype: scrim -> HM-01). body[data-panel-autoopen="id"] opens on load. */
  function panelScrim(panel) { return $('[data-panel-scrim="' + panel.id + '"]'); }
  App.openPanel = function (id, opener, opts) {
    var panel = typeof id === "string" ? document.getElementById(id) : id;
    if (!panel) return;
    panel._opener = opener || document.activeElement;
    panel.classList.add("is-open");
    panel.removeAttribute("inert");
    var scrim = panelScrim(panel); if (scrim) scrim.classList.add("is-open");
    $$('[data-panel-open="' + panel.id + '"]').forEach(function (b) { b.setAttribute("aria-expanded", "true"); });
    var first = $("[autofocus]", panel) || $(FOCUSABLE, panel);
    /* opts.focusPanel: focus the box itself (panels opened on load), so no button shows a focus ring */
    if (opts && opts.focusPanel) { panel.setAttribute("tabindex", "-1"); first = panel; }
    if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 30);
  };
  App.closePanel = function (id) {
    var panel = typeof id === "string" ? document.getElementById(id) : id;
    if (!panel || !panel.classList.contains("is-open")) return;
    var href = panel.getAttribute("data-close-href");
    if (href) { window.location.href = href; return; }
    panel.classList.remove("is-open");
    panel.setAttribute("inert", "");
    var scrim = panelScrim(panel); if (scrim) scrim.classList.remove("is-open");
    $$('[data-panel-open="' + panel.id + '"]').forEach(function (b) { b.setAttribute("aria-expanded", "false"); });
    if (panel._opener && panel._opener.focus) panel._opener.focus();
  };
  App.initPanels = function (root) {
    $$(".panel", root).forEach(function (panel) {
      if (panel._init) return; panel._init = true;
      if (!panel.classList.contains("is-open")) panel.setAttribute("inert", "");
      panel.addEventListener("keydown", function (e) {
        if (e.key !== "Tab") return;
        var f = $$(FOCUSABLE, panel).filter(function (el) { return el.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      });
    });
    var auto = document.body.getAttribute("data-panel-autoopen");
    if (auto && !root) App.openPanel(auto, null, { focusPanel: true });
  };
  document.addEventListener("click", function (e) {
    var opener = e.target.closest("[data-panel-open]");
    if (opener) { e.preventDefault(); App.openPanel(opener.getAttribute("data-panel-open"), opener); return; }
    var closer = e.target.closest("[data-panel-close]");
    if (closer) { e.preventDefault(); App.closePanel(closer.closest(".panel")); return; }
    var scrim = e.target.closest("[data-panel-scrim]");
    if (scrim) App.closePanel(scrim.getAttribute("data-panel-scrim"));
  });

  /* ---- Filter chips -----------------------------------------------------------
     <div data-filter-group="#list"> <button class="chip" data-filter="all">..</button> ..</div>
     Items inside #list carry data-tags="booking order" (space separated).
     Special filter "unread" matches items with .is-unread. An optional
     [data-filter-empty] inside the target is shown when nothing matches.  */
  App.applyFilter = function (target, value) {
    var shown = 0;
    $$("[data-tags]", target).forEach(function (item) {
      var tags = (item.getAttribute("data-tags") || "").split(/\s+/);
      var match = value === "all" || tags.indexOf(value) > -1 || (value === "unread" && item.classList.contains("is-unread"));
      if (item.hasAttribute("data-search-hidden")) match = false;
      item.hidden = !match;
      if (match) shown++;
    });
    var empty = $("[data-filter-empty]", target);
    if (empty) empty.hidden = shown > 0;
    target.setAttribute("data-filter-value", value);
    return shown;
  };
  App.initFilters = function (root) {
    $$("[data-filter-group]", root).forEach(function (g) {
      if (g._init) return; g._init = true;
      var target = $(g.getAttribute("data-filter-group"));
      if (!target) return;
      var chips = $$("[data-filter]", g);
      chips.forEach(function (c) {
        if (!c.hasAttribute("aria-pressed")) c.setAttribute("aria-pressed", "false");
        c.addEventListener("click", function () {
          chips.forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
          App.applyFilter(target, c.getAttribute("data-filter"));
        });
      });
    });
  };

  /* ---- Notifications ------------------------------------------------------------
     [data-notifications] wraps the list. [data-mark-read] clears all unread;
     clicking an unread row marks it read. [data-unread-count] elements show the
     count (data-format="{n} new" for the badge); [data-unread-hide] hides at 0. */
  App.updateUnread = function (root) {
    var n = $$(".notification.is-unread", root).length;
    $$("[data-unread-count]").forEach(function (el) {
      var fmt = el.getAttribute("data-format") || "{n}";
      el.textContent = fmt.replace("{n}", n);
    });
    $$("[data-unread-hide]").forEach(function (el) { el.hidden = n === 0; });
    var list = $("[data-filter-value]", root);
    if (list && list.getAttribute("data-filter-value") === "unread") App.applyFilter(list, "unread");
  };
  App.initNotifications = function (root) {
    $$("[data-notifications]", root).forEach(function (wrap) {
      if (wrap._init) return; wrap._init = true;
      wrap.addEventListener("click", function (e) {
        if (e.target.closest("[data-mark-read]")) {
          $$(".notification.is-unread", wrap).forEach(function (r) { r.classList.remove("is-unread"); });
          App.updateUnread(wrap);
          App.toast("All notifications marked as read");
          return;
        }
        var row = e.target.closest(".notification");
        if (row && row.classList.contains("is-unread")) { row.classList.remove("is-unread"); App.updateUnread(wrap); }
      });
      App.updateUnread(wrap);
    });
  };

  /* ---- Form validation ------------------------------------------------------------
     <form data-validate data-success="next.html" [data-success-toast="Sent"]>
     Rules read from the controls inside each .field:
       required, type="email", minlength, data-match="#otherId", data-strong
       (needs a number and a symbol). Messages: data-msg-required / -email /
       -minlength / -match / -strong, or the defaults below.
     Errors use .field--error + the field's .field__hint (original text restored).
     A [data-code-input] inside the form must be complete when it has [required].
     Fires a cancelable "app:submit" on the form; call preventDefault() to stop
     the default navigation (data-success) and handle it yourself.          */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function fieldError(ctrl) {
    var v = (ctrl.value || "").trim();
    var label = ctrl.getAttribute("data-label") || "This field";
    if (ctrl.hasAttribute("required") && !v) return ctrl.getAttribute("data-msg-required") || label + " is required.";
    if (!v) return "";
    if (ctrl.type === "email" && !EMAIL_RE.test(v)) return ctrl.getAttribute("data-msg-email") || "Enter a valid email, like you@business.com.";
    var min = parseInt(ctrl.getAttribute("minlength"), 10);
    if (min && v.length < min) return ctrl.getAttribute("data-msg-minlength") || "Use at least " + min + " characters.";
    if (ctrl.hasAttribute("data-strong") && !(/\d/.test(v) && /[^A-Za-z0-9]/.test(v))) return ctrl.getAttribute("data-msg-strong") || "Add a number and a symbol.";
    var m = ctrl.getAttribute("data-match");
    if (m) { var other = $(m); if (other && other.value !== ctrl.value) return ctrl.getAttribute("data-msg-match") || "Passwords do not match."; }
    return "";
  }
  function showFieldError(ctrl, msg) {
    var field = ctrl.closest(".field");
    if (!field) return;
    var hint = $(".field__hint", field);
    if (!hint && msg) {
      hint = document.createElement("p"); hint.className = "field__hint"; hint.setAttribute("data-generated", "");
      hint.id = (ctrl.id || "f" + Math.random().toString(36).slice(2)) + "-hint";
      field.appendChild(hint);
    }
    if (hint && !hint.hasAttribute("data-original")) hint.setAttribute("data-original", hint.textContent);
    field.classList.toggle("field--error", !!msg);
    ctrl.setAttribute("aria-invalid", msg ? "true" : "false");
    if (hint) {
      if (msg) { hint.textContent = msg; hint.hidden = false; ctrl.setAttribute("aria-describedby", hint.id || ""); }
      else if (hint.hasAttribute("data-generated")) hint.hidden = true;
      else hint.textContent = hint.getAttribute("data-original");
    }
  }
  App.validateForm = function (form) {
    var firstBad = null;
    $$(".field input, .field textarea, .field select", form).forEach(function (ctrl) {
      if (ctrl.disabled || ctrl.closest("[data-code-input]")) return;
      var msg = fieldError(ctrl);
      showFieldError(ctrl, msg);
      if (msg && !firstBad) firstBad = ctrl;
    });
    $$("[data-code-input][required]", form).forEach(function (ci) {
      var boxes = $$(".code-input__box", ci);
      var full = boxes.every(function (b) { return /^\d$/.test(b.value); });
      ci.classList.toggle("is-error", !full);
      var err = ci.parentNode.querySelector("[data-code-error]");
      if (err) err.hidden = full;
      if (!full && !firstBad) firstBad = boxes.filter(function (b) { return !b.value; })[0] || boxes[0];
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  };
  App.initForms = function (root) {
    $$("form[data-validate]", root).forEach(function (form) {
      if (form._init) return; form._init = true;
      form.setAttribute("novalidate", "");
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        form._tried = true;
        if (!App.validateForm(form)) return;
        var ev = new CustomEvent("app:submit", { cancelable: true, bubbles: true });
        if (!form.dispatchEvent(ev)) return;
        var toastMsg = form.getAttribute("data-success-toast");
        if (toastMsg) { App.toast(toastMsg); form.reset(); form._tried = false; }
        var next = form.getAttribute("data-success");
        if (next) window.location.href = next;
      });
      form.addEventListener("input", function (e) {
        if (!form._tried) return;
        var ctrl = e.target;
        if (ctrl.closest("[data-code-input]")) return;
        if (ctrl.closest(".field")) showFieldError(ctrl, fieldError(ctrl));
        // re-check a confirm field that points at this one
        $$("[data-match]", form).forEach(function (c) { if ($(c.getAttribute("data-match")) === ctrl && c.value) showFieldError(c, fieldError(c)); });
      });
    });
  };

  /* ---- Code input --------------------------------------------------------------
     <div class="code-input" data-code-input required> 6 x <input class="code-input__box"> </div>
     Digits only, auto-advance, Backspace goes back, arrows move, paste fills.
     Fires "app:codecomplete" (detail: {code}) when all boxes are filled.     */
  App.codeValue = function (ci) { return $$(".code-input__box", ci).map(function (b) { return b.value; }).join(""); };
  App.initCodeInputs = function (root) {
    $$("[data-code-input]", root).forEach(function (ci) {
      if (ci._init) return; ci._init = true;
      var boxes = $$(".code-input__box", ci);
      function fill(start, digits) {
        for (var i = 0; i < digits.length && start + i < boxes.length; i++) boxes[start + i].value = digits[i];
        var next = Math.min(start + digits.length, boxes.length - 1);
        boxes[next].focus(); boxes[next].select();
        check();
      }
      function check() {
        ci.classList.remove("is-error");
        var err = ci.parentNode.querySelector("[data-code-error]"); if (err) err.hidden = true;
        var code = App.codeValue(ci);
        if (code.length === boxes.length && /^\d+$/.test(code)) ci.dispatchEvent(new CustomEvent("app:codecomplete", { bubbles: true, detail: { code: code } }));
      }
      boxes.forEach(function (b, i) {
        b.setAttribute("inputmode", "numeric");
        b.setAttribute("autocomplete", i === 0 ? "one-time-code" : "off");
        b.setAttribute("maxlength", "1");
        b.setAttribute("aria-label", "Digit " + (i + 1) + " of " + boxes.length);
        b.addEventListener("input", function () {
          var d = b.value.replace(/\D/g, "");
          if (d.length > 1) { b.value = ""; fill(i, d.split("")); return; }
          b.value = d;
          if (d && i < boxes.length - 1) { boxes[i + 1].focus(); boxes[i + 1].select(); }
          check();
        });
        b.addEventListener("keydown", function (e) {
          if (e.key === "Backspace" && !b.value && i > 0) { e.preventDefault(); boxes[i - 1].value = ""; boxes[i - 1].focus(); }
          else if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); boxes[i - 1].focus(); boxes[i - 1].select(); }
          else if (e.key === "ArrowRight" && i < boxes.length - 1) { e.preventDefault(); boxes[i + 1].focus(); boxes[i + 1].select(); }
        });
        b.addEventListener("focus", function () { b.select(); });
        b.addEventListener("paste", function (e) {
          var t = ((e.clipboardData || window.clipboardData).getData("text") || "").replace(/\D/g, "");
          if (!t) return;
          e.preventDefault();
          fill(i, t.split(""));
        });
      });
    });
  };

  /* ---- Password strength ------------------------------------------------------------
     <div class="strength" data-strength="#password"> 4 x .strength__bar,
       <span class="badge" data-strength-label></span> </div>
     Score 0-4 (8+ chars, number, symbol, 12+ chars or mixed case). Filled bars
     are ink, the last filled bar is yellow (as drawn for "Good" in Figma).   */
  var STRENGTH = [
    { label: "Not set", badge: "badge--neutral" },
    { label: "Weak", badge: "badge--danger" },
    { label: "Fair", badge: "badge--attention" },
    { label: "Good", badge: "badge--success" },
    { label: "Strong", badge: "badge--success" }
  ];
  App.passwordScore = function (v) {
    if (!v) return 0;
    var s = 1;
    if (v.length >= 8 && /\d/.test(v)) s++;
    if (v.length >= 8 && /[^A-Za-z0-9]/.test(v)) s++;
    if (v.length >= 12 || (/[a-z]/.test(v) && /[A-Z]/.test(v) && v.length >= 8)) s++;
    if (v.length < 8) s = 1;
    return Math.min(s, 4);
  };
  App.initStrength = function (root) {
    $$("[data-strength]", root).forEach(function (meter) {
      if (meter._init) return; meter._init = true;
      var input = $(meter.getAttribute("data-strength"));
      var bars = $$(".strength__bar", meter);
      var label = $("[data-strength-label]", meter);
      function render() {
        /* [data-strength-initial="3"]: preview score shown until the user types (AU-05 shows "Good" on load in Figma) */
        var initial = meter.getAttribute("data-strength-initial");
        var score = (initial !== null && !meter._typed && !input.value) ? Math.min(+initial || 0, 4) : App.passwordScore(input.value);
        bars.forEach(function (b, i) {
          b.classList.toggle("strength__bar--ink", i < score - 1);
          b.classList.toggle("strength__bar--yellow", i === score - 1);
        });
        if (label) {
          label.className = "badge " + STRENGTH[score].badge;
          label.textContent = STRENGTH[score].label;
        }
      }
      if (input) { input.addEventListener("input", function () { meter._typed = true; render(); }); render(); }
    });
  };

  /* ---- Countdown ("Resend in 0:42") ------------------------------------------------
     <span data-countdown="42">0:42</span> inside [data-countdown-wrap];
     when it reaches 0 the wrap hides and [data-countdown-done] shows.
     [data-countdown-restart] (e.g. the Resend button) restarts it.         */
  App.initCountdowns = function (root) {
    $$("[data-countdown]", root).forEach(function (el) {
      if (el._init) return; el._init = true;
      var total = parseInt(el.getAttribute("data-countdown"), 10) || 30;
      var wrap = el.closest("[data-countdown-scope]") || document;
      var timer;
      function fmt(s) { return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
      function start() {
        var left = total;
        clearInterval(timer);
        el.textContent = fmt(left);
        $$("[data-countdown-wrap]", wrap).forEach(function (w) { w.hidden = false; });
        $$("[data-countdown-done]", wrap).forEach(function (w) { w.hidden = true; });
        timer = setInterval(function () {
          left--;
          el.textContent = fmt(Math.max(left, 0));
          if (left <= 0) {
            clearInterval(timer);
            $$("[data-countdown-wrap]", wrap).forEach(function (w) { w.hidden = true; });
            $$("[data-countdown-done]", wrap).forEach(function (w) { w.hidden = false; });
          }
        }, 1000);
      }
      $$("[data-countdown-restart]", wrap).forEach(function (b) { b.addEventListener("click", function () { start(); App.toast(b.getAttribute("data-sent") || "New codes send once text messages and email are connected"); }); });
      start();
    });
  };

  /* ---- Global search shortcut ---------------------------------------------------------
     Cmd/Ctrl+K or "/" (outside text fields) opens <dialog id="search-dialog">
     (rendered by shell.js on owner pages). Its form submits to au-09-search.html?q=  */
  document.addEventListener("keydown", function (e) {
    var dlg = document.getElementById("search-dialog");
    if (!dlg || dlg.open) return;
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName) || (document.activeElement && document.activeElement.isContentEditable);
    if (((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) || (e.key === "/" && !typing)) {
      e.preventDefault();
      App.openDialog("search-dialog");
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var open = $(".panel.is-open");
    if (open) App.closePanel(open);
  });

  /* ======================================================================
     MODULE 3 (Bookings) behaviours
     ====================================================================== */

  /* ---- Row selection + bulk bar ------------------------------------------------
     <div data-select-scope>
       <input type="checkbox" data-select-all>            (header checkbox)
       <input type="checkbox" data-select-row>            (one per row, inside <tr>)
       <div class="bulk-bar" data-bulk-bar hidden> <span data-selected-count data-format="{n} selected"></span>
         <button data-bulk-action="Confirmed">Confirm</button> <button data-bulk-clear>Clear</button></div>
     Only visible rows count. The row (<tr> or [data-row]) gets .is-selected. */
  App.updateSelection = function (scope) {
    var rows = $$("[data-select-row]", scope).filter(function (c) { var r = c.closest("tr, [data-row]"); return !(r && r.hidden); });
    var n = rows.filter(function (c) { return c.checked; }).length, here = rows.filter(function (c) { return !c.closest(".is-off-page"); }), nHere = here.filter(function (c) { return c.checked; }).length;
    $$("[data-select-row]", scope).forEach(function (c) { var r = c.closest("tr, [data-row]"); if (r) r.classList.toggle("is-selected", c.checked); });
    var all = $("[data-select-all]", scope);
    if (all) { all.checked = nHere > 0 && nHere === here.length; all.indeterminate = nHere > 0 && nHere < here.length; }
    $$("[data-selected-count]", scope).forEach(function (el) { el.textContent = (el.getAttribute("data-format") || "{n} selected").replace("{n}", n); });
    $$("[data-bulk-bar]", scope).forEach(function (b) { b.hidden = n === 0; });
    $$("[data-bulk-hide]", scope).forEach(function (b) { b.hidden = n > 0; });
    return n;
  };
  App.initSelection = function (root) {
    $$("[data-select-scope]", root).forEach(function (scope) {
      if (scope._sel) return; scope._sel = true;
      scope.addEventListener("change", function (e) {
        if (e.target.matches("[data-select-all]")) {
          var on = e.target.checked;
          $$("[data-select-row]", scope).forEach(function (c) { var r = c.closest("tr, [data-row]"); if (!(r && (r.hidden || r.classList.contains("is-off-page")))) c.checked = on; });
        }
        if (e.target.matches("[data-select-all], [data-select-row]")) App.updateSelection(scope);
      });
      scope.addEventListener("click", function (e) {
        var act = e.target.closest("[data-bulk-action]");
        var clear = e.target.closest("[data-bulk-clear]");
        if (!act && !clear) return;
        var picked = $$("[data-select-row]", scope).filter(function (c) { var r = c.closest("tr, [data-row]"); return c.checked && (clear || !(r && r.hidden)); });
        if (act) {
          var status = act.getAttribute("data-bulk-action");
          picked.forEach(function (c) {
            var badge = $("[data-status]", c.closest("tr, [data-row]"));
            if (badge) { badge.className = "badge badge--" + (act.getAttribute("data-bulk-variant") || "success"); badge.textContent = status; }
          });
          var noun = scope.getAttribute("data-bulk-noun") || "booking";
          var label = picked.length + " " + noun + (picked.length === 1 ? "" : "s");
          var tmsg = act.getAttribute("data-bulk-toast");
          App.toast(tmsg ? tmsg.replace("{n}", label) : label + " " + status.toLowerCase());
        }
        picked.forEach(function (c) { c.checked = false; });
        App.updateSelection(scope);
      });
      App.updateSelection(scope);
    });
  };

  /* ---- List filtering: chips + search + selects --------------------------------
     Extends [data-filter-group]. Inputs with [data-search="#target"] hide items
     whose text does not include the query; selects with [data-filter-attr="service"
     data-target="#target"] keep items whose data-service matches (value "all" passes).
     Afterwards App.applyFilter re-runs with the active chip value.          */
  App.refreshList = function (target) {
    if (!target) return 0;
    var q = "", selects = [];
    $$("[data-search]").forEach(function (inp) { if ($(inp.getAttribute("data-search")) === target) q = inp.value.trim().toLowerCase(); });
    $$("[data-filter-attr]").forEach(function (s) { if ($(s.getAttribute("data-target")) === target) selects.push(s); });
    $$("[data-tags]", target).forEach(function (item) {
      var ok = !q || item.textContent.toLowerCase().indexOf(q) > -1;
      selects.forEach(function (s) {
        var v = s.value; if (!v || v === "all") return;
        var attr = item.getAttribute("data-" + s.getAttribute("data-filter-attr")) || "";
        if (attr.split("|").indexOf(v) === -1) ok = false;
      });
      if (ok) item.removeAttribute("data-search-hidden"); else item.setAttribute("data-search-hidden", "");
    });
    var n = App.applyFilter(target, target.getAttribute("data-filter-value") || "all");
    var scope = target.closest("[data-select-scope]");
    if (scope) App.updateSelection(scope);
    $$("[data-shown-count]").forEach(function (el) { if ($(el.getAttribute("data-shown-count")) === target) el.textContent = n; });
    $$("[data-shown-from]").forEach(function (el) { if ($(el.getAttribute("data-shown-from")) === target) el.textContent = n ? 1 : 0; });
    return n;
  };
  App.initListFilters = function (root) {
    $$("[data-search]", root).forEach(function (inp) {
      if (inp._lf) return; inp._lf = true;
      inp.addEventListener("input", function () { App.refreshList($(inp.getAttribute("data-search"))); });
    });
    $$("[data-filter-attr]", root).forEach(function (s) {
      if (s._lf) return; s._lf = true;
      s.addEventListener("change", function () { App.refreshList($(s.getAttribute("data-target"))); });
    });
    // chip clicks: re-apply search/select so the three filters combine
    $$("[data-filter-group]", root).forEach(function (g) {
      if (g._lf) return; g._lf = true;
      g.addEventListener("click", function (e) {
        if (!e.target.closest("[data-filter]")) return;
        setTimeout(function () { App.refreshList($(g.getAttribute("data-filter-group"))); }, 0);
      });
    });
  };

  /* ---- Value chips -------------------------------------------------------------
     [data-chip-group] with [data-chip-input="#hiddenInput"] writes the pressed
     chip's data-value into that input (used for required time slots), and
     [data-chip-output="#el"] mirrors it as text (summary panels). */
  document.addEventListener("click", function (e) {
    var chip = e.target.closest("[data-chip-group] .chip, [data-chip-group] .swatch");
    if (!chip) return;
    var g = chip.closest("[data-chip-group]");
    if (chip.classList.contains("swatch")) $$(".swatch", g).forEach(function (x) { x.setAttribute("aria-pressed", x === chip ? "true" : "false"); });
    var v = chip.getAttribute("data-value") || chip.textContent.trim();
    var inp = g.getAttribute("data-chip-input") && $(g.getAttribute("data-chip-input"));
    if (inp) { inp.value = v; inp.dispatchEvent(new Event("input", { bubbles: true })); }
    var out = g.getAttribute("data-chip-output");
    if (out) $$(out).forEach(function (o) { o.textContent = (o.getAttribute("data-format") || "{v}").replace("{v}", v); });
  });

  /* ---- Mirror a select into text ([data-mirror="#el"] on a <select>/<input>) -- */
  document.addEventListener("change", function (e) {
    var src = e.target.closest && e.target.closest("[data-mirror]");
    if (!src) return;
    var text = src.tagName === "SELECT" ? src.options[src.selectedIndex].text : src.value;
    $$(src.getAttribute("data-mirror")).forEach(function (o) { o.textContent = (o.getAttribute("data-format") || "{v}").replace("{v}", text); });
  });

  /* ---- Toggle a row on/off ([data-row-toggle] checkbox inside [data-row]) ------
     Unchecked -> row gets .is-off ([data-when-on] / [data-when-off] swap content).
     [data-row-open] (e.g. "Open this day") re-checks the row's toggle.        */
  App.syncRowToggle = function (cb) { var r = cb.closest("[data-row]"); if (r) r.classList.toggle("is-off", !cb.checked); };
  document.addEventListener("change", function (e) {
    if (e.target.matches && e.target.matches("[data-row-toggle]")) App.syncRowToggle(e.target);
    if (e.target.matches && e.target.matches("[data-card-toggle]")) {
      var card = e.target.closest("[data-card]"); if (card) card.classList.toggle("is-off", !e.target.checked);
      var lbl = e.target.closest("label"); var t = lbl && $("[data-toggle-label]", lbl);
      if (t) t.textContent = e.target.checked ? (t.getAttribute("data-on") || "Online") : (t.getAttribute("data-off") || "Hidden");
    }
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-row-open]");
    if (!b) return;
    var cb = $("[data-row-toggle]", b.closest("[data-row]"));
    if (cb) { cb.checked = true; App.syncRowToggle(cb); }
  });

  /* ---- Add / remove rows ------------------------------------------------------
     [data-add-row="#tplId"] clones <template id="tplId"> into the element named by
     its data-rows="#container" (default: the template's parent). New rows are
     initialised (dropdowns, chips...). [data-remove-row] removes the closest
     [data-row] with an Undo toast. [data-row-count="#container"] shows the count. */
  function updateRowCounts() {
    $$("[data-row-count]").forEach(function (el) {
      var c = $(el.getAttribute("data-row-count"));
      if (c) el.textContent = (el.getAttribute("data-format") || "{n}").replace("{n}", $$(":scope > [data-row]", c).length);
    });
  }
  document.addEventListener("click", function (e) {
    var add = e.target.closest("[data-add-row]");
    if (add) {
      var tpl = $(add.getAttribute("data-add-row"));
      if (!tpl) return;
      var box = add.getAttribute("data-rows") ? $(add.getAttribute("data-rows")) : tpl.parentNode;
      var node = tpl.content.firstElementChild.cloneNode(true);
      box.insertBefore(node, add.hasAttribute("data-add-first") ? box.firstElementChild : (tpl.parentNode === box ? tpl : null));
      App.init(node);
      var f = node.querySelector("input, select, button");
      if (f) f.focus({ preventScroll: false });
      updateRowCounts();
      if (add.getAttribute("data-add-toast")) App.toast(add.getAttribute("data-add-toast"));
      return;
    }
    var rm = e.target.closest("[data-remove-row]");
    if (rm) {
      var row = rm.closest("[data-row]");
      if (!row) return;
      var parent = row.parentNode, next = row.nextSibling;
      row.remove(); updateRowCounts();
      App.toast(rm.getAttribute("data-remove-row") || "Removed", { action: "Undo", onAction: function () { parent.insertBefore(row, next); updateRowCounts(); } });
    }
  });

  /* ---- Count checked boxes ([data-check-count] scope, [data-checked-count] text) */
  document.addEventListener("change", function (e) {
    var scope = e.target.closest && e.target.closest("[data-check-count]");
    if (!scope || e.target.type !== "checkbox") return;
    var boxes = $$('input[type="checkbox"]', scope);
    var n = boxes.filter(function (b) { return b.checked; }).length;
    $$("[data-checked-count]", scope.closest("[data-check-scope]") || scope).forEach(function (el) {
      el.textContent = (el.getAttribute("data-format") || "{n} of {t} selected").replace("{n}", n).replace("{t}", boxes.length);
    });
  });

  /* ---- Page state on load ------------------------------------------------------
     A variant screen opens its state from ?state=name or #name (or body[data-state]):
       dialogs:   <dialog data-state-open="cancel">   -> App.openDialog
       checks:    <input data-state-check="selected"> -> checked (then selection sync)
     Closing a state dialog drops ?state from the URL (history.replaceState).   */
  App.initState = function () {
    var params = new URLSearchParams(window.location.search);
    var state = params.get("state") || (window.location.hash || "").slice(1) || document.body.getAttribute("data-state");
    if (!state) return;
    $$('[data-state-check~="' + state + '"]').forEach(function (c) { c.checked = true; });
    $$("[data-select-scope]").forEach(function (s) { App.updateSelection(s); });
    var dlg = $('dialog[data-state-open~="' + state + '"]');
    if (dlg) {
      App.openDialog(dlg.id, null, { focusDialog: true });
      dlg.addEventListener("close", function () {
        if (params.get("state")) { params.delete("state"); history.replaceState(null, "", window.location.pathname + (params.toString() ? "?" + params : "")); }
      }, { once: true });
    }
  };

  /* ---- Form success opens a dialog -----------------------------------------------
     <form data-validate data-success-dialog="created-dialog"> opens that dialog
     after validation passes (BK-04 -> BK-18 "Booking created").            */
  document.addEventListener("app:submit", function (e) {
    var id = e.target.getAttribute && e.target.getAttribute("data-success-dialog");
    if (id) { e.preventDefault(); App.openDialog(id); }
  });

  /* ---- Customer picker (New booking) ---------------------------------------------
     [data-customer-picker] holds a search field ([data-customer-search], disabled
     while someone is selected), the selected card ([data-customer-selected]) and a
     hidden required input. [data-customer-change] clears the selection; items
     [data-customer-option="Name"] pick one. */
  document.addEventListener("click", function (e) {
    var picker = e.target.closest("[data-customer-picker]");
    if (!picker) return;
    var search = $("[data-customer-search]", picker), card = $("[data-customer-selected]", picker), hidden = $("[data-customer-value]", picker);
    if (e.target.closest("[data-customer-change]")) {
      card.hidden = true; hidden.value = ""; search.disabled = false; search.value = ""; search.focus();
      $$("[data-customer-name]").forEach(function (n) { n.textContent = "No customer yet"; });
    }
    var opt = e.target.closest("[data-customer-option]");
    if (opt) {
      var name = opt.getAttribute("data-customer-option");
      card.hidden = false; hidden.value = name; search.value = ""; search.disabled = true;
      var f = search.closest(".field"); if (f) { f.classList.remove("field--error"); var h = $(".field__hint", f); if (h) h.hidden = true; }
      $$("[data-customer-name]").forEach(function (n) { n.textContent = name; });
      var list = $("[data-customer-results]", picker); if (list) list.hidden = true;
    }
  });
  document.addEventListener("input", function (e) {
    if (!e.target.matches || !e.target.matches("[data-customer-search]")) return;
    var list = $("[data-customer-results]", e.target.closest("[data-customer-picker]"));
    if (list) list.hidden = !e.target.value.trim();
  });


  /* =====================================================================
     MODULE 4 (Store) behaviours
     ===================================================================== */
  function money(v) { var n = parseFloat(String(v).replace(/[^0-9.\-]/g, "")); return isNaN(n) ? NaN : n; }
  function fmtMoney(n) { return "$" + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  App.money = money; App.fmtMoney = fmtMoney;
  App.fieldError = function (ctrl, msg) { showFieldError(ctrl, msg); };

  /* ---- Row-bound dialogs -------------------------------------------------------
     A trigger [data-row-dialog="id"] inside a [data-row] (tr, card) opens the
     dialog for that row. Inside the dialog, [data-fill="key"] shows the row's
     data-key value. A dialog opened from ?state uses dialog[data-default-row].
     [data-row-remove="{name} deleted"] removes the row (Undo in the toast). */
  App.dialogRow = null;
  App.rowFor = function (dlg) {
    if (App.dialogRow && App.dialogRow._dlg === dlg.id && document.contains(App.dialogRow)) return App.dialogRow;
    var sel = dlg.getAttribute("data-default-row");
    return sel ? $(sel) : null;
  };
  App.fillDialog = function (dlg, row) {
    if (!row) return;
    $$("[data-fill]", dlg).forEach(function (el) {
      var v = row.getAttribute("data-" + el.getAttribute("data-fill"));
      if (v != null) el.textContent = v;
    });
    var pic = $("[data-fill-img]", dlg), thumb = $("img.thumb", row);
    if (pic) { pic.hidden = !thumb; if (thumb) pic.src = thumb.src; }
    dlg.dispatchEvent(new CustomEvent("app:rowdialog", { detail: { row: row } }));
  };
  App.removeRow = function (row, msg) {
    var parent = row.parentNode, next = row.nextSibling;
    row.remove();
    if (parent && parent.id) App.refreshList(parent);
    App.recount();
    App.toast(msg, { action: "Undo", onAction: function () { parent.insertBefore(row, next); if (parent.id) App.refreshList(parent); App.recount(); } });
  };
  /* [data-tag-count="low"][data-of="#list"]: a total (e.g. "5" across all pages)
     that moves by the change in rows carrying that tag on this page.        */
  function tagRows(el) {
    var list = $(el.getAttribute("data-of")), t = el.getAttribute("data-tag-count");
    return list ? $$("[data-tags]", list).filter(function (r) { return (" " + r.getAttribute("data-tags") + " ").indexOf(" " + t + " ") > -1; }).length : 0;
  }
  App.recount = function () {
    $$("[data-tag-count]").forEach(function (el) {
      if (el._base == null) return;
      el.textContent = Math.max(0, el._base + tagRows(el) - el._start);
    });
  };
  function initTagCounts() {
    $$("[data-tag-count]").forEach(function (el) { if (el._base == null) { el._base = parseInt(el.textContent, 10) || 0; el._start = tagRows(el); } });
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-row-dialog]");
    if (t) {
      var dlg = document.getElementById(t.getAttribute("data-row-dialog"));
      if (!dlg) return;
      var row = t.closest("[data-row]") || App.rowFor(dlg);
      App.dialogRow = row; if (row) row._dlg = dlg.id;
      var dd = t.closest("[data-dropdown]"); if (dd) { dd.classList.remove("is-open"); var tr = $("[data-dropdown-trigger]", dd); if (tr) tr.setAttribute("aria-expanded", "false"); }
      App.fillDialog(dlg, row);
      App.openDialog(dlg.id, dd ? $("[data-dropdown-trigger]", dd) : t);
      return;
    }
    var rm = e.target.closest("[data-row-remove]");
    if (rm) {
      var d = rm.closest("dialog"), r = d && App.rowFor(d);
      if (r) App.removeRow(r, rm.getAttribute("data-row-remove").replace("{name}", r.getAttribute("data-name") || "Item"));
    }
  });
  /* A state dialog (?state=delete) fills from its default row */
  document.addEventListener("DOMContentLoaded", function () {
    initTagCounts();
    $$("dialog[data-default-row]").forEach(function (dlg) { App.fillDialog(dlg, App.rowFor(dlg)); });
  });

  /* ---- Live text + reveal --------------------------------------------------------
     input[data-live="#a, .b"] copies its value (data-live-format="money" -> $0.00).
     checkbox[data-reveal="#el"] shows #el only while checked.                  */
  document.addEventListener("input", function (e) {
    var src = e.target.closest && e.target.closest("[data-live]");
    if (!src) return;
    var v = src.tagName === "SELECT" ? src.options[src.selectedIndex].text : src.value;
    if (src.getAttribute("data-live-format") === "money") { var n = money(v); v = isNaN(n) ? v : fmtMoney(n); }
    $$(src.getAttribute("data-live")).forEach(function (o) { o.textContent = v; });
  });
  document.addEventListener("change", function (e) {
    var src = e.target;
    if (src.matches && src.matches("select[data-live]")) src.dispatchEvent(new Event("input", { bubbles: true }));
    if (src.matches && src.matches("[data-reveal]")) $$(src.getAttribute("data-reveal")).forEach(function (el) { el.hidden = !src.checked; });
  });

  /* ---- Inventory: adjust stock (ST-05 / ST-05b) ------------------------------------ */
  function parseUnits(v) { v = String(v).replace(/\s/g, ""); return /^[+\-]?\d+$/.test(v) ? parseInt(v, 10) : NaN; }
  App.stockState = function (row) {
    var on = +row.getAttribute("data-onhand"), reorder = +row.getAttribute("data-reorder"), inc = +row.getAttribute("data-incoming");
    if (on === 0) return inc ? ["On order · " + inc, "info", "onorder"] : ["Out of stock", "danger", "out"];
    if (on <= reorder) return ["Low stock", "warning", "low"];
    return ["In stock", "success", "instock"];
  };
  App.updateStockRow = function (row) {
    var on = +row.getAttribute("data-onhand"), res = +row.getAttribute("data-reserved"), max = +row.getAttribute("data-max") || 1;
    var pct = Math.min(100, Math.round(on / max * 100)), st = App.stockState(row);
    var c = function (k) { return $('[data-cell="' + k + '"]', row); };
    if (c("onhand")) c("onhand").textContent = on;
    if (c("available")) c("available").textContent = Math.max(0, on - res);
    if (c("pct")) c("pct").textContent = pct + "%";
    var fill = $(".level__fill", row);
    if (fill) { fill.style.width = pct + "%"; fill.className = "level__fill" + (st[2] === "low" ? " level__fill--low" : (st[2] === "out" || st[2] === "onorder") ? " level__fill--out" : ""); }
    var b = $("[data-status]", row); if (b) { b.className = "badge badge--" + st[1]; b.textContent = st[0]; }
    row.setAttribute("data-tags", st[2]);
    App.recount();
  };
  function adjustCalc(dlg) {
    var row = App.rowFor(dlg); if (!row) return NaN;
    var units = parseUnits($("[data-adjust-units]", dlg).value);
    var next = +row.getAttribute("data-onhand") + units;
    $("[data-adjust-new]", dlg).textContent = isNaN(next) ? "–" : next;
    return next;
  }
  document.addEventListener("app:rowdialog", function (e) { if (e.target.matches("[data-adjust]")) adjustCalc(e.target); });
  document.addEventListener("input", function (e) {
    var dlg = e.target.closest && e.target.closest("[data-adjust]");
    if (dlg && e.target.matches("[data-adjust-units]")) { showFieldError(e.target, ""); adjustCalc(dlg); }
  });
  document.addEventListener("click", function (e) {
    var save = e.target.closest("[data-adjust-save]"); if (!save) return;
    var dlg = save.closest("dialog"), row = App.rowFor(dlg), input = $("[data-adjust-units]", dlg);
    var units = parseUnits(input.value), next = adjustCalc(dlg);
    if (isNaN(units) || units === 0) { showFieldError(input, "Use + to add or - to remove, like +40 or -3."); input.focus(); return; }
    if (next < 0) { showFieldError(input, "You only have " + row.getAttribute("data-onhand") + " units on hand."); input.focus(); return; }
    row.setAttribute("data-onhand", next);
    App.updateStockRow(row);
    App.closeDialog(dlg);
    App.toast(row.getAttribute("data-name") + ": " + next + " units on hand");
  });

  /* ---- Order detail (ST-04 / 04b / 04c) ----------------------------------------------- */
  App.doneStep = function (key, sub) {
    var step = $('[data-step="' + key + '"]'); if (!step) return;
    step.classList.remove("is-next", "is-later"); step.classList.add("is-done");
    if (sub) $("[data-step-sub]", step).textContent = sub;
    var next = $("[data-next-step]");
    var order = ["packed", "shipped", "delivered"], label = { packed: "Next: ship", shipped: "Next: deliver", delivered: "Delivered" };
    if (next && label[key]) { next.textContent = label[key]; next.className = "badge badge--" + (key === "delivered" ? "success" : "attention"); }
    return order;
  };
  document.addEventListener("click", function (e) {
    var sd = e.target.closest("[data-step-done]");
    if (sd) { var k = sd.getAttribute("data-step-done"); App.doneStep(k, k === "packed" ? "Packed today" : ""); App.toast("Order #1042 marked as packed"); return; }

    var rf = e.target.closest("[data-refund-confirm]");
    if (rf) {
      var d = rf.closest("dialog"), inp = $("[data-refund-amount]", d), max = parseFloat(inp.getAttribute("data-max")), amt = money(inp.value);
      if (isNaN(amt) || amt <= 0) { showFieldError(inp, "Enter an amount, like $20.00."); inp.focus(); return; }
      if (amt > max + 0.001) { showFieldError(inp, "You can refund up to " + fmtMoney(max) + "."); inp.focus(); return; }
      var full = Math.abs(amt - max) < 0.005;
      $$("[data-pay-status]").forEach(function (b) { b.className = "badge badge--" + (full ? "neutral" : "attention"); b.textContent = full ? "Refunded" : "Partially refunded"; });
      $$("[data-pay-amount]").forEach(function (a) { a.textContent = fmtMoney(max - amt) + " (" + fmtMoney(amt) + " refunded)"; });
      var restock = $("[data-refund-restock]", d);
      App.closeDialog(d);
      App.toast(fmtMoney(amt) + " refunded to Visa ending 4417" + (restock && restock.checked ? " · 2 units back in stock" : ""));
      return;
    }

    var ts = e.target.closest("[data-tracking-save]");
    if (ts) {
      var dl = ts.closest("dialog"), num = $("[data-tracking-number]", dl), v = num.value.trim();
      if (v.replace(/\s/g, "").length < 8) { showFieldError(num, "Enter a tracking number of at least 8 characters."); num.focus(); return; }
      var courier = $("select", dl).value.split(" · ")[0];
      var packed = $('[data-step="packed"]');
      if (packed && !packed.classList.contains("is-done")) App.doneStep("packed", "Packed today");
      App.doneStep("shipped", courier + " · " + v.toUpperCase());
      $$("[data-fulfil-status]").forEach(function (b) { b.className = "badge badge--info"; b.textContent = "Shipped"; });
      App.closeDialog(dl);
      App.toast("Marked as shipped · Daniel gets a tracking email");
    }
  });
  document.addEventListener("input", function (e) {
    if (!e.target.matches || !e.target.matches("[data-refund-amount]")) return;
    showFieldError(e.target, "");
    var n = money(e.target.value), lab = $("[data-refund-label]");
    if (lab) lab.textContent = "Refund " + (isNaN(n) ? "$0.00" : fmtMoney(n));
  });
  document.addEventListener("input", function (e) {
    if (e.target.matches && e.target.matches("[data-tracking-number], [data-zone-name], [data-connect-email]")) showFieldError(e.target, "");
  });

  /* ---- Product editor (ST-02) ------------------------------------------------------- */
  function updateMargin(form) {
    var p = money($("#p-price", form).value), c = money($("#p-cost", form).value), out = $("[data-margin]", form);
    if (out) out.value = (p > 0 && !isNaN(c)) ? Math.round((p - c) / p * 100) + "%" : "–";
  }
  function setMain(tile) {
    var row = tile.parentNode, badgeEl = $("[data-main-badge]", row);
    if (badgeEl) tile.appendChild(badgeEl);
    row.insertBefore(tile, row.firstElementChild);
    var img = $("img", tile), prev = $("[data-preview-img]");
    if (img && prev) prev.src = img.src;
  }
  document.addEventListener("input", function (e) {
    var form = e.target.closest && e.target.closest("[data-product-form]");
    if (form && e.target.matches("#p-price, #p-cost")) updateMargin(form);
  });
  document.addEventListener("change", function (e) {
    if (e.target.matches && e.target.matches("[data-media-input]")) {
      var add = e.target.closest(".media-add"), row = add.parentNode, tpl = $("[data-media-tile]", row);
      Array.prototype.forEach.call(e.target.files, function (file) {
        if (!/^image\//.test(file.type)) return;
        var tile = tpl ? tpl.cloneNode(true) : document.createElement("div");
        var b = $("[data-main-badge]", tile); if (b) b.remove();
        $("img", tile).src = URL.createObjectURL(file);
        row.insertBefore(tile, add);
      });
      App.toast(e.target.files.length + (e.target.files.length === 1 ? " image" : " images") + " added");
      e.target.value = "";
    }
    if (e.target.matches && e.target.matches("#p-status")) {
      var s = $("[data-product-status]"); if (s) { s.textContent = e.target.value; s.className = "badge badge--" + (e.target.value === "Active" ? "success" : "neutral"); }
    }
  });
  document.addEventListener("click", function (e) {
    var mm = e.target.closest("[data-media-main]");
    if (mm) { setMain(mm.closest("[data-media-tile]")); App.toast("Main image updated"); return; }
    var pub = e.target.closest("[data-publish], [data-activate]");
    if (pub && pub.form) pub.form._publish = true;
    else if (e.target.closest('button[type="submit"]')) { var f = e.target.closest('button[type="submit"]').form; if (f) f._publish = false; }
  });
  document.addEventListener("app:submit", function (e) {
    var form = e.target;
    if (form.matches("[data-product-form]")) {
      e.preventDefault();
      var price = $("#p-price", form), cmp = $("#p-compare", form), p = money(price.value), c = money(cmp.value);
      if (!(p > 0)) { showFieldError(price, "Enter a price above $0.00."); price.focus(); return; }
      if (cmp.value.trim() && !(c > p)) { showFieldError(cmp, "The original price must be higher than " + fmtMoney(p) + "."); cmp.focus(); return; }
      showFieldError(cmp, "");
      var name = $("#p-name", form).value.trim();
      if (form._publish) {
        $("#p-status", form).value = "Active";
        $("#p-status", form).dispatchEvent(new Event("change", { bubbles: true }));
        App.toast(name + " is live in your store");
      } else App.toast(name + " saved");
    }
    if (form.matches("[data-discount-form]")) {
      e.preventDefault();
      var val = $("#d-value", form), type = $("#d-type", form).value, n = money(val.value);
      if (type === "Percentage off" && !(n >= 1 && n <= 100)) { showFieldError(val, "Enter a percentage between 1 and 100."); val.focus(); return; }
      if (type === "Fixed amount off" && !(n > 0)) { showFieldError(val, "Enter an amount above $0.00."); val.focus(); return; }
      showFieldError(val, "");
      var st = $("[data-sum-status]");
      if (form._publish) { if (st) { st.className = "badge badge--success"; st.textContent = "Active"; } App.toast($("#d-name", form).value + " is live · code " + $("#d-code", form).value.toUpperCase()); }
      else App.toast("Discount saved as draft");
    }
  });

  /* ---- Discount editor live summary (ST-08) ----------------------------------------- */
  App.updateDiscount = function (form) {
    var get = function (id) { var el = $(id, form); return el ? el.value : ""; };
    var type = get("#d-type"), raw = get("#d-value"), n = money(raw), out = function (k, v) { $$('[data-sum-out="' + k + '"]').forEach(function (o) { o.textContent = v; }); };
    var labels = { "Percentage off": "Percentage (%)", "Fixed amount off": "Amount", "Free shipping": "Minimum basket", "Buy X get Y": "Offer" };
    var lab = $("[data-value-label]", form); if (lab) lab.textContent = labels[type] || "Value";
    var value = type === "Percentage off" ? (isNaN(n) ? "–" : n + "%") : type === "Fixed amount off" ? (isNaN(n) ? "–" : fmtMoney(n)) : type === "Free shipping" ? "Free shipping" : (raw || "Buy 2 get 1");
    out("name", get("#d-name") || "–"); out("code", (get("#d-code") || "–").toUpperCase()); out("type", type); out("value", value);
    out("applies", get("#d-applies").replace(/^(Collection|Product) · /, ""));
    var short = function (d) { return d.replace(/^\w+ /, "").replace(/ \d{4}$/, ""); };
    var endOn = $('[data-reveal="#d-end-wrap"]', form);
    out("dates", endOn && !endOn.checked ? "From " + short(get("#d-start")) : short(get("#d-start")) + " – " + short(get("#d-end")));
    var reach = { "Everyone": "About 1,240 customers", "Returning customers": "About 610 customers", "First-time customers": "About 630 customers", "Members only": "About 85 customers" };
    out("reach", reach[get("#d-customers")] || "–");
    var sub = window.AllinaxAccount && AllinaxAccount.real ? 100 : 82, save = 0;
    if (type === "Percentage off" && n > 0) save = Math.min(sub, sub * n / 100);
    if (type === "Fixed amount off" && n > 0) save = Math.min(sub, n);
    if (type === "Buy X get Y") save = 0;
    out("saving", type === "Free shipping" ? "Free shipping" : "−" + fmtMoney(save));
    out("total", fmtMoney(sub - save));
  };
  document.addEventListener("input", function (e) { var f = e.target.closest && e.target.closest("[data-discount-form]"); if (f) App.updateDiscount(f); });
  document.addEventListener("change", function (e) { var f = e.target.closest && e.target.closest("[data-discount-form]"); if (f) App.updateDiscount(f); });
  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-generate-code]"); if (!g) return;
    var input = $(g.getAttribute("data-generate-code")), words = window.AllinaxAccount && AllinaxAccount.real ? ["SAVE", "HELLO", "THANKS", "TREAT", "ENJOY"] : ["GLOW", "BLOOM", "RADIANT", "SILK", "DEWY"];
    input.value = words[Math.floor(Math.random() * words.length)] + (10 + Math.floor(Math.random() * 40));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    App.toast("New code: " + input.value);
  });

  /* ---- Shipping (ST-06 / ST-06b) ----------------------------------------------------- */
  function updateFree() {
    var t = $("[data-free-toggle]"), th = $("[data-free-threshold]"); if (!t) return;
    var n = money(th.value), txt = isNaN(n) ? "Orders over —" : "Orders over $" + (n % 1 ? n.toFixed(2) : n);
    $$("[data-free-cond]").forEach(function (o) { o.textContent = txt; });
    $$("[data-free-row]").forEach(function (r) { r.hidden = !t.checked; });
    var wrap = $("#free-threshold"); if (wrap) wrap.hidden = !t.checked;
  }
  document.addEventListener("input", function (e) { if (e.target.matches && e.target.matches("[data-free-threshold]")) updateFree(); });
  document.addEventListener("change", function (e) { if (e.target.matches && e.target.matches("[data-free-toggle]")) updateFree(); });
  document.addEventListener("click", function (e) {
    var ze = e.target.closest("[data-zone-edit]");
    if (ze) { var z = $("[data-rates-zone]"); if (z) z.textContent = ze.getAttribute("data-zone-edit"); App.toast("Editing rates for " + ze.getAttribute("data-zone-edit")); return; }
    var zc = e.target.closest("[data-zone-create]"); if (!zc) return;
    var dlg = zc.closest("dialog"), nameEl = $("[data-zone-name]", dlg), name = nameEl.value.trim();
    if (!name) { showFieldError(nameEl, "Give the zone a name, like Europe."); nameEl.focus(); return; }
    var countries = $("select", dlg).value.replace(" selected", "").replace(/^1 country$/, "1 country");
    var withRate = $("[data-zone-rate]", dlg).checked;
    var esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var html = $("#zone-tpl").innerHTML.replace(/\{name\}/g, esc(name)).replace(/\{countries\}/g, esc(countries))
      .replace(/\{rates\}/g, withRate ? "1 rate" : "No rates yet").replace(/\{ratesub\}/g, withRate ? "From $5.00" : "Add a rate")
      .replace(/\{status\}/g, withRate ? "Active" : "Needs rates").replace(/\{kind\}/g, withRate ? "success" : "warning");
    var tmp = document.createElement("tbody"); tmp.innerHTML = html.trim();
    var row = tmp.firstElementChild; $("#zone-rows").appendChild(row); App.init(row);
    App.closeDialog(dlg);
    App.toast(name + " zone created" + (withRate ? " with a standard rate" : ""));
  });
  document.addEventListener("DOMContentLoaded", updateFree);
  /* "Edit prices" (What customers see): the Rates prices become inputs, "Save prices"
     checks them and updates the table and the checkout preview. Enter saves, Esc cancels. */
  function ratesEditing(btn, on) {
    $$("#rate-rows [data-rate-input]").forEach(function (i) { if (!on) i.parentNode.textContent = i.getAttribute("data-rate-input"); });
    btn.textContent = on ? "Save prices" : "Edit prices";
    btn.setAttribute("data-editing", on ? "1" : "");
  }
  function saveRates(btn) {
    var inputs = $$("#rate-rows [data-rate-input]"), bad = inputs.filter(function (i) { return !(money(i.value) >= 0); })[0];
    if (bad) { bad.setAttribute("aria-invalid", "true"); bad.focus(); App.toast("Enter a price like $5.00"); return; }
    inputs.forEach(function (i) {
      var price = fmtMoney(money(i.value)), name = i.getAttribute("data-rate-name");
      i.setAttribute("data-rate-input", price);
      $$(".ship-option").forEach(function (o) { if ($(".t-body-m-medium", o).textContent.trim() === name) $(".ship-option__price", o).textContent = price; });
    });
    ratesEditing(btn, false); btn.focus();
    App.toast("Shipping prices updated");
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-rates-edit]"); if (!btn) return;
    if (btn.getAttribute("data-editing")) { saveRates(btn); return; }
    $$("#rate-rows [data-row]").forEach(function (r) {
      var cell = r.cells[1], name = r.cells[0].firstChild; if (!cell || $("input", cell)) return;
      var was = cell.textContent.trim(), input = document.createElement("input");
      name = name && name.nodeType === 3 ? name.textContent.trim() : "rate";
      input.className = "variant-input is-editing"; input.value = was; input.inputMode = "decimal";
      input.setAttribute("aria-label", "Price for " + name); input.setAttribute("data-rate-input", was); input.setAttribute("data-rate-name", name);
      cell.textContent = ""; cell.appendChild(input);
    });
    var first = $("#rate-rows [data-rate-input]");
    if (!first) { App.toast("Add a rate first"); return; }
    ratesEditing(btn, true); first.focus(); first.select();
  });
  document.addEventListener("keydown", function (e) {
    if (!e.target.matches || !e.target.matches("[data-rate-input]")) return;
    var btn = $("[data-rates-edit]");
    if (e.key === "Enter") { e.preventDefault(); saveRates(btn); }
    if (e.key === "Escape") { ratesEditing(btn, false); btn.focus(); }
  });

  /* ---- Couriers (ST-09 / ST-09b) ------------------------------------------------------ */
  App.setCourier = function (card, on) {
    var b = $("[data-courier-status]", card);
    b.className = "badge badge--" + (on ? "success" : "neutral"); b.textContent = on ? "Connected" : "Not connected";
    $$("[data-when]", card).forEach(function (g) { g.hidden = g.getAttribute("data-when") !== (on ? "connected" : "available"); });
    var grid = $(on ? "#connected-grid" : "#available-grid");
    if (grid) { if (on) grid.appendChild(card); else grid.insertBefore(card, grid.firstElementChild); }
  };
  document.addEventListener("click", function (e) {
    var cc = e.target.closest("[data-connect-confirm]");
    if (cc) {
      var dlg = cc.closest("dialog"), email = $("[data-connect-email]", dlg), card = App.rowFor(dlg);
      if (!EMAIL_RE.test(email.value.trim())) { showFieldError(email, "Enter a valid email, like you@business.com."); email.focus(); return; }
      if (!card) return;
      App.setCourier(card, true); App.closeDialog(dlg);
      App.toast(card.getAttribute("data-name") + " connected · live rates are on at checkout");
      return;
    }
    var dc = e.target.closest("[data-courier-disconnect]");
    if (dc) {
      var c = dc.closest("[data-courier]");
      App.setCourier(c, false);
      App.toast(c.getAttribute("data-name") + " disconnected", { action: "Undo", onAction: function () { App.setCourier(c, true); } });
    }
  });

  /* =====================================================================
     MODULE 5 (Customers) behaviours
     ===================================================================== */
  var SEGMENTS = { "high-value": ["High value", "info"], "repeat": ["Repeat", "neutral"], "new": ["New", "success"], "at-risk": ["At risk", "danger"] };
  function setBadge(el, text, variant) { if (!el) return; ["success", "warning", "attention", "info", "danger", "neutral"].forEach(function (v) { el.classList.remove("badge--" + v); }); el.classList.add("badge--" + variant); el.textContent = text; }
  function pageState() { var p = new URLSearchParams(window.location.search); return p.get("state") || (window.location.hash || "").slice(1) || document.body.getAttribute("data-state"); }

  /* ---- Sortable tables ---------------------------------------------------------
     <table data-sort-table="#rows"> <th><button class="th-sort" data-sort="spend" data-sort-type="num">
     Rows carry data-sort-spend="2480". Clicking toggles ascending/descending
     and sets th[aria-sort]. The [data-filter-empty] row stays last.         */
  App.sortRows = function (body, key, type, sign) {
    var rows = $$("[data-row]", body), tail = $("[data-filter-empty]", body);
    rows.sort(function (a, b) {
      var x = a.getAttribute("data-sort-" + key) || "", y = b.getAttribute("data-sort-" + key) || "";
      if (type === "num") return sign * ((parseFloat(x) || 0) - (parseFloat(y) || 0));
      return sign * x.localeCompare(y, undefined, { numeric: true, sensitivity: "base" });
    });
    rows.forEach(function (r) { body.insertBefore(r, tail); });
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".th-sort[data-sort]");
    if (!b) return;
    var table = b.closest("table"), th = b.closest("th");
    var body = $(table.getAttribute("data-sort-table") || "tbody", table.getAttribute("data-sort-table") ? document : table);
    var dir = th.getAttribute("aria-sort") === "descending" ? "ascending" : "descending";
    if (!th.hasAttribute("aria-sort") && b.getAttribute("data-sort-type") !== "num") dir = "ascending";
    $$("th[aria-sort]", table).forEach(function (t) { t.removeAttribute("aria-sort"); });
    th.setAttribute("aria-sort", dir);
    App.sortRows(body, b.getAttribute("data-sort"), b.getAttribute("data-sort-type"), dir === "ascending" ? 1 : -1);
  });

  /* ---- Bulk extras ---------------------------------------------------------------
     [data-bulk-tag="high-value" data-bulk-tag-swap="high-value repeat new at-risk"] on a
     [data-bulk-action] button also re-tags the picked rows (chip filters + counts).
     [data-bulk-do] runs a non-status action: toast data-bulk-toast ("{n}" = "3 customers");
     data-bulk-do="remove" deletes the rows (Undo); data-bulk-dialog="id" opens a dialog
     for them first (the toast shows when that dialog's form is sent).       */
  App.downloadCSV = function (name, rows) {
    var csv = rows.map(function (r) { return r.map(function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","); }).join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  };
  /* ---- Files -----------------------------------------------------------------------
     App.downloadFile(name, text|bytes, mime)
     App.downloadPDF("INV-2041.pdf", { title, subtitle, from, meta: [["Issued", "20 Nov"]],
       columns: ["Item", "Qty", "Amount"], rows: [[...]], totals: [["Total", "$640.00"]], notes: [".."] })
       A real one-column A4 PDF (standard Helvetica, no library). The last column is right aligned.
     App.downloadICS("booking.ics", { uid, title, place, notes, date: "2026-12-02", start: "10:30", end: "11:30" })
     App.exportTable("file.csv", "#rows", { picked: true })  the rows that match the filters (all pages),
       or only the ticked ones. Uses the table header; cells can override with data-export="text".
       Returns the number of rows (0 = nothing downloaded).
     [data-export-table="#rows"][data-export-name="file.csv"] does that from a button.      */
  App.downloadFile = function (name, data, mime) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type: mime || "application/octet-stream" })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  };
  var WIN = { "€": 128, "‚": 130, "„": 132, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "™": 153, "−": 45, "×": 215 };
  var NARROW = { " ": 278, ".": 278, ",": 278, ":": 278, ";": 278, "'": 191, "|": 260, "!": 278, "/": 278, "(": 333, ")": 333, "-": 333, i: 222, j: 222, l: 222, t: 278, f: 278, r: 333, I: 278, m: 833, w: 722, M: 833, W: 944, "%": 889, "@": 1015, "·": 278 };
  function textWidth(t, size) { var n = 0; for (var i = 0; i < t.length; i++) n += NARROW[t[i]] || (/[A-Z&]/.test(t[i]) ? 690 : /[csxyzkvJ]/.test(t[i]) ? 500 : 556); return n * size / 1000; }
  function pdfText(t) {
    return String(t).replace(/[\s\S]/g, function (c) {
      var n = WIN[c] || c.charCodeAt(0);
      if (n > 255) { var base = c.normalize("NFD").charCodeAt(0); n = base < 256 ? base : 63; }
      return c === "(" || c === ")" || c === "\\" ? "\\" + c : n < 32 ? " " : n > 126 ? "\\" + n.toString(8) : String.fromCharCode(n);
    });
  }
  function wrap(t, size, width) {
    var out = [], line = "";
    String(t == null ? "" : t).split(/\s+/).forEach(function (w) {
      while (textWidth(w, size) > width && w.length > 1) { var k = w.length - 1; while (k > 1 && textWidth(w.slice(0, k), size) > width) k--; if (line) { out.push(line); line = ""; } out.push(w.slice(0, k)); w = w.slice(k); }
      if (line && textWidth(line + " " + w, size) > width) { out.push(line); line = w; } else line = line ? line + " " + w : w;
    });
    out.push(line); return out;
  }
  App.makePDF = function (doc) {
    var L = 56, R = 539, y = 780, pages = [], cur = [];
    function put(t, x, size, bold, grey) { cur.push("BT /F" + (bold ? 2 : 1) + " " + size + " Tf " + (grey ? "0.4 g" : "0.08 g") + " " + x.toFixed(1) + " " + y.toFixed(1) + " Td (" + pdfText(t) + ") Tj ET"); }
    function right(t, size, bold, grey) { put(t, R - textWidth(String(t), size) * (bold ? 1.04 : 1), size, bold, grey); }
    function rule() { cur.push("0.85 G 0.7 w " + L + " " + y.toFixed(1) + " m " + R + " " + y.toFixed(1) + " l S"); }
    function room(h) { if (y - h < 56) { pages.push(cur); cur = []; y = 780; } }
    [].concat(doc).forEach(function (doc, at) {                   // an array makes one file, each document on its own page
    if (at) { pages.push(cur); cur = []; y = 780; }
    put(doc.from || (window.AllinaxAccount && AllinaxAccount.real ? AllinaxAccount.me().business || "Your business" : "Bloom Studio"), L, 11, true); y -= 36;
    wrap(doc.title, 22, R - L).forEach(function (t) { put(t, L, 22, true); y -= 26; });
    if (doc.subtitle) wrap(doc.subtitle, 11, R - L).forEach(function (t) { put(t, L, 11, false, true); y -= 16; });
    y -= 12;
    (doc.meta || []).forEach(function (m) { room(18); put(m[0], L, 10, false, true); wrap(m[1], 10, R - L - 140).forEach(function (t, i) { if (i) { y -= 14; room(14); } put(t, L + 140, 10); }); y -= 18; });
    if (doc.rows && doc.rows.length) {
      var n = doc.rows[0].length, first = n > 1 ? (R - L) * (n === 2 ? 0.7 : 0.4) : R - L, step = n > 1 ? (R - L - first) / (n - 1) : 0;
      var draw = function (row, bold, grey) {
        var cells = row.map(function (c, i) { return wrap(c, 10, (i ? step : first) - 8); }), h = Math.max.apply(null, cells.map(function (c) { return c.length; }));
        room(h * 13 + 14);
        var top = y;
        cells.forEach(function (c, i) { y = top; c.forEach(function (t) { if (i && i === n - 1) right(t, 10, bold, grey); else put(t, i ? L + first + (i - 1) * step : L, 10, bold, grey); y -= 13; }); });
        y = top - h * 13 + 5; rule(); y -= 17;
      };
      y -= 14; if (doc.columns) draw(doc.columns, true, true);
      doc.rows.forEach(function (r) { draw(r); });
    }
    (doc.totals || []).forEach(function (t, i, all) { var b = i === all.length - 1; room(20); put(t[0], L + (R - L) * 0.55, b ? 12 : 10, b, !b); right(t[1], b ? 12 : 10, b); y -= 20; });
    if (doc.notes && doc.notes.length) { y -= 12; doc.notes.forEach(function (x) { wrap(x, 10, R - L).forEach(function (t) { room(14); put(t, L, 10, false, true); y -= 14; }); y -= 4; }); }
    });
    pages.push(cur);
    var objs = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"], kids = [];
    pages.forEach(function (c) {
      var body = c.join("\n"), id = objs.length + 1; kids.push(id + " 0 R");
      objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + (id + 1) + " 0 R >>", "<< /Length " + body.length + " >>\nstream\n" + body + "\nendstream");
    });
    objs[1] = "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + pages.length + " >>";
    var out = "%PDF-1.4\n", at = [];
    objs.forEach(function (o, i) { at.push(out.length); out += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
    var x = out.length;
    out += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + at.map(function (n) { return ("000000000" + n).slice(-10) + " 00000 n \n"; }).join("") + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + x + "\n%%EOF";
    return out;                                                   // ASCII only, so string length = byte length
  };
  App.downloadPDF = function (name, doc) { App.downloadFile(name, App.makePDF(doc), "application/pdf"); };
  /* App.makeZIP([{ name, data: text|Uint8Array }]) -> Uint8Array (stored, no compression); App.downloadZIP(name, files) */
  App.makeZIP = function (files) {
    var enc = new TextEncoder(), parts = [], dir = [], at = 0;
    function crc(b) { for (var c = -1, i = 0; i < b.length; i++) { c ^= b[i]; for (var k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return ~c >>> 0; }
    function rec(sizes, vals) { var o = []; vals.forEach(function (v, i) { for (var k = 0; k < sizes[i]; k++) o.push(v / Math.pow(256, k) & 255); }); return new Uint8Array(o); }
    function add(list, b) { list.push(b); return b.length; }
    files.forEach(function (f) {
      var n = enc.encode(f.name), d = typeof f.data === "string" ? enc.encode(f.data) : f.data, c = crc(d), from = at;
      at += add(parts, rec([4, 2, 2, 2, 2, 2, 4, 4, 4, 2, 2], [0x04034b50, 20, 0x800, 0, 0, 0x5D8A, c, d.length, d.length, n.length, 0])) + add(parts, n) + add(parts, d);
      dir.push(rec([4, 2, 2, 2, 2, 2, 2, 4, 4, 4, 2, 2, 2, 2, 2, 4, 4], [0x02014b50, 20, 20, 0x800, 0, 0, 0x5D8A, c, d.length, d.length, n.length, 0, 0, 0, 0, 0, from]), n);
    });
    var size = dir.reduce(function (t, b) { return t + b.length; }, 0);
    parts = parts.concat(dir, [rec([4, 2, 2, 2, 2, 4, 4, 2], [0x06054b50, 0, 0, files.length, files.length, size, at, 0])]);
    var out = new Uint8Array(at + size + 22), o = 0;
    parts.forEach(function (b) { out.set(b, o); o += b.length; });
    return out;
  };
  App.downloadZIP = function (name, files) { App.downloadFile(name, App.makeZIP(files), "application/zip"); };
  App.downloadICS = function (name, ev) {
    function t(v) { return String(v || "").replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n"); }
    function d(time) { return ev.date.replace(/-/g, "") + "T" + time.replace(":", "") + "00"; }
    App.downloadFile(name, ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AllinaX//Bookings//EN", "BEGIN:VEVENT", "UID:" + (ev.uid || Date.now()) + "@allinax", "DTSTAMP:" + new Date().toISOString().replace(/[-:]|\.\d+/g, ""),
      "DTSTART:" + d(ev.start), "DTEND:" + d(ev.end), "SUMMARY:" + t(ev.title), "LOCATION:" + t(ev.place), "DESCRIPTION:" + t(ev.notes), "END:VEVENT", "END:VCALENDAR", ""].join("\r\n"), "text/calendar;charset=utf-8");
  };
  App.exportTable = function (name, target, opts) {
    target = typeof target === "string" ? $(target) : target;
    var table = target.closest("table"), rows = $$("tr[data-row], tr[data-tags]", target);
    rows = rows.filter(function (r) { var c = $("[data-select-row]", r); return opts && opts.picked ? c && c.checked : !r.hidden; });
    if (!rows.length) return 0;
    var clean = function (el) {
      if (el.hasAttribute("data-export")) return el.getAttribute("data-export");
      var c = el.cloneNode(true); $$(".dropdown, .avatar, script", c).forEach(function (x) { x.remove(); });
      $$(".table__sub", c).forEach(function (x) { x.insertAdjacentText("beforebegin", " · "); });
      return c.textContent.replace(/\s+/g, " ").replace(/^[ ·]+|[ ·]+$/g, "");
    };
    var head = $$("thead th", table), use = head.map(function (h, i) { return clean(h) && !$("input, .visually-hidden", h) ? i : -1; }).filter(function (i) { return i > -1; });
    App.downloadCSV(name, [use.map(function (i) { return clean(head[i]); })].concat(rows.map(function (r) { return use.map(function (i) { return r.cells[i] ? clean(r.cells[i]) : ""; }); })));
    return rows.length;
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-export-table]"); if (!b) return;
    var file = b.getAttribute("data-export-name") || "export.csv", n = App.exportTable(file, b.getAttribute("data-export-table"), { picked: b.hasAttribute("data-export-picked") });
    App.toast(n ? n + (n === 1 ? " row" : " rows") + " exported to " + file : "Nothing to export. Clear the filters first.");
  });

  /* ---- Pagination --------------------------------------------------------------------
     <div class="pagination" data-pager="#rows" data-page-size="8">
       <span data-pager-info data-noun="bookings"></span><div class="pagination__pages"></div></div>
     Every row lives in #rows; rows outside the page get .is-off-page (display: none). It follows
     the chips, search and selects because App.refreshList / App.removeRow call App.repage. */
  App.repage = function (target, page) {
    var bar = target && target.id && $('[data-pager="#' + target.id + '"]');
    if (!bar) return;
    var size = +bar.getAttribute("data-page-size") || 8, rows = $$("[data-tags], [data-row]", target).filter(function (r) { return !r.hidden; });
    var pages = Math.max(1, Math.ceil(rows.length / size)); page = Math.min(pages, Math.max(1, page || bar._page || 1)); bar._page = page;
    $$(".is-off-page", target).forEach(function (r) { r.classList.remove("is-off-page"); });
    rows.forEach(function (r, i) { if (i < (page - 1) * size || i >= page * size) r.classList.add("is-off-page"); });
    var info = $("[data-pager-info]", bar), n = rows.length;
    if (info) info.textContent = n ? "Showing " + ((page - 1) * size + 1) + " – " + Math.min(n, page * size) + " of " + n + (info.hasAttribute("data-noun") ? " " + info.getAttribute("data-noun") : "") : "Nothing to show";
    var box = $(".pagination__pages", bar), list = [], had = document.activeElement && box.contains(document.activeElement) ? document.activeElement.getAttribute("data-pager-key") : null;
    for (var i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= (page < 3 || page > pages - 2 ? 2 : 1)) { if (list.length && i - list[list.length - 1] > 1) list.push(0); list.push(i); }
    function btn(to, label, key, off, cur) { return '<button class="btn btn--' + bar._btn + ' btn--md' + (cur ? " is-current" : "") + '" type="button" data-pager-to="' + to + '" data-pager-key="' + key + '"' + (off ? " disabled" : "") + (cur ? ' aria-current="page"' : "") + (+label ? ' aria-label="Page ' + label + '"' : "") + ">" + label + "</button>"; }
    if (!bar._btn) bar._btn = $(".btn--white", box) ? "white" : "ghost";   // keeps the look the page was designed with
    box.removeAttribute("data-chip-group");
    box.innerHTML = btn(page - 1, "Previous", "prev", page === 1) + list.map(function (p) { return p ? btn(p, p, "p" + p, false, p === page) : '<span class="c-muted" aria-hidden="true">…</span>'; }).join("") + btn(page + 1, "Next", "next", page === pages);
    if (had) { var f = $('[data-pager-key="' + had + '"]', box); if (!f || f.disabled) f = $(".is-current", box); f.focus(); }
    var scope = target.closest("[data-select-scope]"); if (scope) App.updateSelection(scope);
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-pager-to]"); if (!b) return;
    App.repage($(b.closest("[data-pager]").getAttribute("data-pager")), +b.getAttribute("data-pager-to"));
  });
  var refreshList = App.refreshList;
  App.refreshList = function (target) {
    var bar = target && target.id && $('[data-pager="#' + target.id + '"]'), key = target && target.getAttribute("data-filter-value");
    var n = refreshList(target);
    if (bar) { var sig = key + "|" + $$("[data-search],[data-filter-attr]").map(function (x) { return x.value; }).join("|"); App.repage(target, bar._sig != null && bar._sig !== sig ? 1 : 0); bar._sig = sig; }
    return n;
  };
  document.addEventListener("DOMContentLoaded", function () { $$("[data-pager]").forEach(function (b) { App.refreshList($(b.getAttribute("data-pager"))); }); });

  App.pickedRows = function (scope) {
    return $$("[data-select-row]", scope).filter(function (c) { return c.checked; }).map(function (c) { return c.closest("tr, [data-row]"); }).filter(function (r) { return !r.hidden; });
  };
  App.removeRows = function (rows, msg) {
    if (!rows.length) return;
    var spots = rows.map(function (r) { var c = $("[data-select-row]", r); if (c) c.checked = false; return { r: r, p: r.parentNode, n: r.nextSibling }; });
    var parent = spots[0].p;
    rows.forEach(function (r) { r.remove(); });
    function after() { if (parent.id) App.refreshList(parent); App.recount(); }
    after();
    App.toast(msg, { action: "Undo", onAction: function () { spots.slice().reverse().forEach(function (s) { s.p.insertBefore(s.r, s.n && s.n.parentNode === s.p ? s.n : null); }); after(); } });
  };
  function bulkLabel(scope, n) { var noun = scope.getAttribute("data-bulk-noun") || "item"; return n + " " + noun + (n === 1 ? "" : "s"); }
  document.addEventListener("click", function (e) {
    var act = e.target.closest("[data-bulk-tag]");
    if (!act) return;
    var scope = act.closest("[data-select-scope]"), rows = scope ? App.pickedRows(scope) : [];
    if (!rows.length) return;
    var swap = (act.getAttribute("data-bulk-tag-swap") || "").split(/\s+/), tag = act.getAttribute("data-bulk-tag");
    rows.forEach(function (r) {
      var tags = (r.getAttribute("data-tags") || "").split(/\s+/).filter(function (t) { return t && swap.indexOf(t) === -1; });
      tags.push(tag); r.setAttribute("data-tags", tags.join(" "));
    });
    var parent = rows[0].parentNode;
    setTimeout(function () { if (parent.id) App.refreshList(parent); App.recount(); }, 0);
  }, true); // capture: runs before the generic handler clears the selection
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-bulk-do]");
    if (!b) return;
    var scope = b.closest("[data-select-scope]"), rows = scope ? App.pickedRows(scope) : [];
    if (!rows.length) return;
    var msg = (b.getAttribute("data-bulk-toast") || "{n} updated").replace("{n}", bulkLabel(scope, rows.length));
    var dlgId = b.getAttribute("data-bulk-dialog"), dlg = dlgId && document.getElementById(dlgId);
    if (dlg) {
      if (rows.length === 1) { App.dialogRow = rows[0]; rows[0]._dlg = dlg.id; App.fillDialog(dlg, rows[0]); }
      else $$('[data-fill="first"]', dlg).forEach(function (el) { el.textContent = bulkLabel(scope, rows.length); });
      dlg._bulk = { scope: scope, msg: msg };
      App.openDialog(dlg.id, b);
      return;
    }
    if (b.getAttribute("data-bulk-do") === "remove") App.removeRows(rows, msg);
    else App.toast(msg);
    rows.forEach(function (r) { var c = $("[data-select-row]", r); if (c) c.checked = false; });
    App.updateSelection(scope);
  });
  /* [data-row-delete="{name} deleted"] inside a row (e.g. its "..." menu) removes it with Undo */
  document.addEventListener("click", function (e) {
    var d = e.target.closest("[data-row-delete]");
    if (!d) return;
    var row = d.closest("[data-row]");
    if (row) App.removeRow(row, d.getAttribute("data-row-delete").replace("{name}", row.getAttribute("data-name") || "Item"));
  });

  /* ---- Customers list: add / edit / import ---------------------------------------
     App.addCustomer({first,last,email,phone,source,subscribed,birthday,notes}) puts a
     new row (cloned from the first row) at the top of #customer-rows.
     dialog[data-customer-dialog] has two modes: "edit" (opened from a row via
     [data-row-dialog], or ?state=edit) and "add" ([data-customer-add], ?state=add).
     [data-mode-text="Edit text|Add text"] and [data-mode-only="add"] follow the mode. */
  function custList() { return document.getElementById("customer-rows"); }
  function custRows() { var l = custList(); return l ? $$("[data-row]", l) : []; }
  function findCustomer(by, email, phone) {
    email = (email || "").toLowerCase(); phone = (phone || "").replace(/\D/g, "");
    return custRows().filter(function (r) {
      var em = (r.getAttribute("data-email") || "").toLowerCase() === email && !!email;
      var ph = (r.getAttribute("data-phone") || "").replace(/\D/g, "") === phone && !!phone;
      return by === "Phone" ? ph : by === "Email" ? em : em || ph;
    })[0] || null;
  }
  function initials(f, l) { return ((f || "").charAt(0) + (l || "").charAt(0)).toUpperCase() || "?"; }
  function writeCustomer(row, d) {
    var name = (d.first + " " + (d.last || "")).trim();
    row.setAttribute("data-first", d.first); row.setAttribute("data-last", d.last || "");
    row.setAttribute("data-name", name); row.setAttribute("data-sort-name", name);
    row.setAttribute("data-email", d.email || ""); row.setAttribute("data-phone", d.phone || "");
    row.setAttribute("data-birthday", d.birthday || ""); row.setAttribute("data-source", d.source || "Added manually");
    row.setAttribute("data-notes", d.notes || ""); row.setAttribute("data-subscribed", d.subscribed ? "yes" : "no");
    var n = $('[data-cell="name"]', row); if (n) n.textContent = name;
    var em = $('[data-cell="email"]', row); if (em) em.textContent = d.email || d.phone || "No email";
    var av = $("[data-avatar]", row); if (av && av.classList.contains("avatar--initials")) av.textContent = initials(d.first, d.last);
    var cb = $("[data-select-row]", row); if (cb) cb.setAttribute("aria-label", "Select " + name);
    var dd = $("[data-dropdown-trigger]", row); if (dd) dd.setAttribute("aria-label", "Actions for " + name);
  }
  App.addCustomer = function (d) {
    var list = custList(), tpl = list && $("[data-row]", list) || (App._custTpl);
    if (!list || !tpl) return null;
    App._custTpl = App._custTpl || tpl.cloneNode(true);
    var max = custRows().reduce(function (m, r) { return Math.max(m, parseInt((r.getAttribute("data-id") || "").replace(/\D/g, ""), 10) || 0); }, 1042);
    var id = "CU-" + (max + 1), row = App._custTpl.cloneNode(true);
    row.id = "row-" + id.toLowerCase(); row.classList.remove("is-selected"); row.hidden = false; row.removeAttribute("data-search-hidden");
    row.setAttribute("data-id", id); row.setAttribute("data-sort-id", id);
    row.setAttribute("data-tags", "c new"); row.setAttribute("data-range", "none");
    row.setAttribute("data-sort-visit", "0000"); row.setAttribute("data-sort-spend", "0");
    var cells = row.children;
    cells[1].innerHTML = '<span class="t-medium"></span><span class="table__sub">Since Nov 2026</span>'; cells[1].firstChild.textContent = id;
    var av = $("[data-avatar]", row);
    if (!av.classList.contains("avatar--initials")) { var s = document.createElement("span"); av.replaceWith(s); av = s; }
    av.className = "avatar avatar--initials avatar--lilac"; av.setAttribute("data-avatar", "");
    cells[3].innerHTML = '<span class="t-medium">No visits yet</span><span class="table__sub">Added just now</span>';
    setBadge($("[data-status]", row), "New", "success"); setBadge($("[data-type]", row), "None yet", "neutral"); // TYPE: Both / Booked / Purchased
    row.removeAttribute("data-photo");
    cells[6].textContent = "$0.00";
    var cb = $("[data-select-row]", row); cb.checked = false;
    var dd = $("[data-dropdown]", row); if (dd) { dd._init = false; dd.classList.remove("is-open"); }
    $$('a[href^="cu-02-customer.html"]', row).forEach(function (a) { a.href = "cu-02-customer.html?id=" + id; });
    writeCustomer(row, d);
    list.insertBefore(row, list.firstElementChild);
    App.initDropdowns(row);
    App.refreshList(list); App.recount();
    return row;
  };
  function custForm(dlg) { return $("[data-customer-form]", dlg); }
  function ctrl(dlg, key) { return $('[data-key="' + key + '"]', dlg); }
  App.setCustomerMode = function (dlg, mode, row) {
    var photo = $("[data-customer-photo]", dlg), icon = $("[data-customer-icon]", dlg);
    if (photo) { // edit mode shows the customer's photo when there is one
      var pic = row && $("img[data-avatar], [data-avatar] img", row), src = row && (row.getAttribute("data-photo") || (pic && pic.getAttribute("src")));
      photo.hidden = !src; icon.hidden = !!src; if (src) photo.src = src;
    }
    dlg.setAttribute("data-mode", mode);
    $$("[data-mode-text]", dlg).forEach(function (el) { var t = el.getAttribute("data-mode-text").split("|"); el.textContent = mode === "add" ? t[1] : t[0]; });
    $$("[data-mode-only]", dlg).forEach(function (el) { el.hidden = el.getAttribute("data-mode-only") !== mode; });
    var form = custForm(dlg); form._tried = false;
    $$(".field input, .field select, .field textarea", form).forEach(function (c) { showFieldError(c, ""); });
  };
  function fillCustomer(dlg, d) {
    ["first", "last", "email", "phone", "notes"].forEach(function (k) { ctrl(dlg, k).value = d[k] || ""; });
    ctrl(dlg, "birthday").value = d.birthday || "Not set";
    ctrl(dlg, "source").value = d.source || "Added manually";
    ctrl(dlg, "subscribed").checked = !!d.subscribed;
    ctrl(dlg, "welcome").checked = !!d.welcome;
  }
  function openAdd(dlg, opener) {
    App.dialogRow = null; App.setCustomerMode(dlg, "add");
    fillCustomer(dlg, { source: "Added manually", subscribed: false, welcome: true });
    if (opener !== false) App.openDialog(dlg.id, opener);
  }
  $$("[data-customer-dialog]").forEach(function (dlg) {
    dlg.addEventListener("app:rowdialog", function (e) {
      var r = e.detail.row;
      App.setCustomerMode(dlg, "edit", r);
      fillCustomer(dlg, { first: r.getAttribute("data-first"), last: r.getAttribute("data-last"), email: r.getAttribute("data-email"), phone: r.getAttribute("data-phone"),
        birthday: r.getAttribute("data-birthday"), source: r.getAttribute("data-source"), notes: r.getAttribute("data-notes"), subscribed: r.getAttribute("data-subscribed") === "yes" });
    });
    custForm(dlg).addEventListener("app:submit", function (e) {
      e.preventDefault();
      var mode = dlg.getAttribute("data-mode") || "edit", row = mode === "edit" ? App.rowFor(dlg) : null;
      var d = {};
      ["first", "last", "email", "phone", "notes", "birthday", "source"].forEach(function (k) { d[k] = ctrl(dlg, k).value.trim(); });
      if (d.birthday === "Not set") d.birthday = "";
      d.subscribed = ctrl(dlg, "subscribed").checked;
      if (!d.email && !d.phone) { showFieldError(ctrl(dlg, "email"), "Add an email or a phone number."); ctrl(dlg, "email").focus(); return; }
      var dup = d.email && findCustomer("Email", d.email);
      if (dup && dup !== row) { showFieldError(ctrl(dlg, "email"), dup.getAttribute("data-name") + " already uses this email."); ctrl(dlg, "email").focus(); return; }
      App.closeDialog(dlg);
      if (row) { writeCustomer(row, d); App.toast("Changes saved for " + row.getAttribute("data-name")); return; }
      var added = App.addCustomer(d);
      var who = (d.first + " " + d.last).trim();
      if (added && App.customerAdded && App.customerAdded(added)) return;   // js/customers.js
      App.toast(who + " added" + (!(window.AllinaxAccount && AllinaxAccount.real) && ctrl(dlg, "welcome").checked && d.email ? ". The welcome email sends once email is connected." : ""), added ? { action: "View", duration: 5000, onAction: function () { window.location.href = "cu-02-customer.html?id=" + added.getAttribute("data-id"); } } : {});
    });
  });
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-customer-add]");
    if (!a) return;
    var dlg = $("[data-customer-dialog]");
    if (dlg) openAdd(dlg, a);
  });
  document.addEventListener("DOMContentLoaded", function () {
    var dlg = $("[data-customer-dialog]");
    if (dlg && pageState() === "add") openAdd(dlg, false);
    // CU-02 "Delete customer" returns here with ?removed=row-id
    var p = new URLSearchParams(window.location.search), gone = p.get("removed"), row = gone && document.getElementById(gone);
    if (row) {
      App.removeRow(row, row.getAttribute("data-name") + " deleted");
      p.delete("removed"); history.replaceState(null, "", window.location.pathname + (p.toString() ? "?" + p : ""));
    }
  });

  /* ---- CSV import (CU-04) --------------------------------------------------------
     dialog[data-import-dialog]: label.dropzone[data-dropzone] wraps input[data-import-file];
     drop or browse reads the file (FileReader) and parses the header row for
     name / first name / last name / email / phone. [data-import-run] adds the
     rows with App.addCustomer, matching duplicates by the chosen field.
     [data-import-sample] loads a built-in 6-row CSV for trying the flow.   */
  var SAMPLE_CSV = "First name,Last name,Email,Phone\nNoor,Haddad,noor.haddad@mail.com,+1 512 555 0201\nElla,Brooks,ella.brooks@mail.com,+1 512 555 0202\nKenji,Mori,kenji.mori@mail.com,\nDaniel,Okafor,daniel.okafor@mail.com,+1 512 555 0184\nLeo,Grant,,\nMaya,Costa,maya.costa@mail.com,+1 512 555 0206";
  function parseCSV(text) {
    var lines = text.replace(/\r/g, "").split("\n").filter(function (l) { return l.trim(); });
    if (lines.length < 2) return [];
    function cells(l) { var out = [], cur = "", q = false; for (var i = 0; i < l.length; i++) { var ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === "," && !q) { out.push(cur.trim()); cur = ""; } else cur += ch; } out.push(cur.trim()); return out; }
    var head = cells(lines[0]).map(function (h) { return h.toLowerCase(); });
    function col(names) { for (var i = 0; i < head.length; i++) if (names.indexOf(head[i]) > -1) return i; return -1; }
    var fi = col(["first name", "first", "firstname", "given name"]), li = col(["last name", "last", "lastname", "surname", "family name"]),
        ni = col(["name", "full name", "customer"]), ei = col(["email", "email address", "e-mail"]), pi = col(["phone", "phone number", "mobile", "tel"]);
    return lines.slice(1, 5001).map(function (l) {
      var c = cells(l), first = fi > -1 ? c[fi] : "", last = li > -1 ? c[li] : "";
      if (!first && ni > -1) { var parts = (c[ni] || "").split(/\s+/); first = parts.shift() || ""; last = parts.join(" "); }
      return { first: first, last: last, email: ei > -1 ? c[ei] || "" : "", phone: pi > -1 ? c[pi] || "" : "" };
    }).filter(function (r) { return r.first || r.email || r.phone; });
  }
  $$("[data-import-dialog]").forEach(function (dlg) {
    var zone = $("[data-dropzone]", dlg), input = $("[data-import-file]", dlg);
    var title = $("[data-dropzone-title]", dlg), hint = $("[data-dropzone-hint]", dlg);
    var T0 = title.textContent, H0 = hint.textContent;
    function reset() { dlg._rows = null; zone.classList.remove("has-file", "is-error", "is-over"); title.textContent = T0; hint.textContent = H0; input.value = ""; }
    function load(name, text) {
      var rows = parseCSV(text);
      zone.classList.remove("is-error");
      if (!rows.length) { dlg._rows = null; zone.classList.add("is-error"); title.textContent = name; hint.textContent = "No customers found. Check the file has a header row with name and email."; return; }
      dlg._rows = rows; zone.classList.add("has-file");
      title.textContent = name; hint.textContent = rows.length + " row" + (rows.length === 1 ? "" : "s") + " found · choose another file to replace";
    }
    function readFile(f) {
      if (!f) return;
      if (!/\.csv$/i.test(f.name) && f.type !== "text/csv") { zone.classList.add("is-error"); title.textContent = f.name; hint.textContent = "That isn't a CSV file. Export a .csv from your old tool and try again."; dlg._rows = null; return; }
      var rd = new FileReader(); rd.onload = function () { load(f.name, String(rd.result)); }; rd.readAsText(f);
    }
    input.addEventListener("change", function () { readFile(input.files[0]); });
    ["dragenter", "dragover"].forEach(function (t) { zone.addEventListener(t, function (e) { e.preventDefault(); zone.classList.add("is-over"); }); });
    ["dragleave", "drop"].forEach(function (t) { zone.addEventListener(t, function () { zone.classList.remove("is-over"); }); });
    zone.addEventListener("drop", function (e) { e.preventDefault(); readFile(e.dataTransfer.files[0]); });
    $("[data-import-sample]", dlg).addEventListener("click", function () { load("sample-customers.csv", SAMPLE_CSV); });
    dlg.addEventListener("close", reset);
    $("[data-import-run]", dlg).addEventListener("click", function () {
      if (!dlg._rows) { zone.classList.add("is-error"); hint.textContent = "Choose a CSV file first, or drop one here."; zone.focus && input.focus(); return; }
      var by = $("[data-import-match]", dlg).value, act = $("[data-import-action]", dlg).value;
      var skipNoEmail = $("[data-import-skip]", dlg).checked, mkt = $("[data-import-mkt]", dlg).checked;
      var added = 0, updated = 0, skipped = 0;
      dlg._rows.forEach(function (r) {
        if (skipNoEmail && !r.email && !r.phone) { skipped++; return; }
        var match = findCustomer(by, r.email, r.phone);
        if (match && act === "Skip the row") { skipped++; return; }
        if (match && act === "Update existing") {
          writeCustomer(match, { first: r.first || match.getAttribute("data-first"), last: r.last || match.getAttribute("data-last"), email: r.email || match.getAttribute("data-email"),
            phone: r.phone || match.getAttribute("data-phone"), birthday: match.getAttribute("data-birthday"), source: match.getAttribute("data-source"),
            notes: match.getAttribute("data-notes"), subscribed: match.getAttribute("data-subscribed") === "yes" || mkt });
          updated++; return;
        }
        if (App.addCustomer({ first: r.first || r.email.split("@")[0], last: r.last, email: r.email, phone: r.phone, source: "Imported", subscribed: mkt })) added++;
      });
      App.closeDialog(dlg);
      var parts = [added + " customer" + (added === 1 ? "" : "s") + " imported"];
      if (updated) parts.push(updated + " updated"); if (skipped) parts.push(skipped + " skipped");
      App.toast(parts.join(" · "));
    });
  });

  /* ---- Messages ------------------------------------------------------------------
     form[data-message-form] inside a dialog: keeps the message for [data-fill="first"] in
     "ax-message-drafts" (nothing can be sent before email is connected);
     when opened from the bulk bar it clears that selection afterwards.     */
  $$("[data-message-form]").forEach(function (form) {
    var dlg = form.closest("dialog");
    form.addEventListener("app:submit", function (e) {
      e.preventDefault();
      var who = ($('[data-fill="first"]', dlg) || {}).textContent || "customer";
      var bulk = dlg._bulk, to = bulk ? bulk.msg.replace(/^.*? to /, "") : who, row = !bulk && App.dialogRow, ok = true;
      try {
        var box = JSON.parse(localStorage.getItem("ax-message-drafts")), l = box && box.v === 1 && box.d || [];
        l.unshift({ to: row && row.getAttribute("data-name") || dlg.getAttribute("data-to") || (bulk ? App.pickedRows(bulk.scope).map(function (r) { return r.getAttribute("data-name"); }).join(", ").slice(0, 2000) : who), text: $("textarea", form).value.trim().slice(0, 4000), at: new Date().toISOString().slice(0, 16) });
        localStorage.setItem("ax-message-drafts", JSON.stringify({ v: 1, d: l.slice(0, 100) }));
      } catch (err) { ok = false; }
      App.closeDialog(dlg);
      App.toast(ok ? "Message for " + to + " saved. It sends once email is connected." : "This browser can't save the message. Check its storage settings.", { duration: 5000 });
      if (dlg._bulk) { $$("[data-select-row]", dlg._bulk.scope).forEach(function (c) { c.checked = false; }); App.updateSelection(dlg._bulk.scope); }
      form.reset(); form._tried = false;
    });
    dlg.addEventListener("close", function () { dlg._bulk = null; form.reset(); form._tried = false; $$(".field textarea", form).forEach(function (c) { showFieldError(c, ""); }); });
  });

  /* ---- Customer profile (CU-02) --------------------------------------------------
     [data-set-segment="high-value"] items re-label [data-profile-segment] and
     [data-profile-seg-badge]; [data-profile-mkt] toggles marketing consent
     (also [data-profile-mkt-badge]); textarea[data-autosave="Note saved"]
     confirms on change.                                                    */
  document.addEventListener("click", function (e) {
    var s = e.target.closest("[data-set-segment]");
    if (s) {
      var seg = SEGMENTS[s.getAttribute("data-set-segment")];
      setBadge($("[data-profile-segment]"), seg[0], seg[1]); setBadge($("[data-profile-seg-badge]"), seg[0], seg[1]);
      $("[data-profile-segment]").setAttribute("aria-label", "Segment: " + seg[0] + ". Change segment");
      if (App.customerChanged) App.customerChanged({ seg: s.getAttribute("data-set-segment") }, " moved to " + seg[0]);   // js/customers.js
      return;
    }
    var m = e.target.closest("[data-profile-mkt]");
    if (m) {
      var on = m.getAttribute("aria-pressed") !== "true";
      var apply = function (v) {
        m.setAttribute("aria-pressed", v ? "true" : "false");
        [m, $("[data-profile-mkt-badge]")].forEach(function (b) { setBadge(b, v ? "Subscribed" : "Unsubscribed", v ? "success" : "neutral"); });
      };
      apply(on);
      if (App.customerChanged) App.customerChanged({ subscribed: on }, on ? " subscribed to marketing" : " unsubscribed from marketing", function () { apply(!on); });
    }
  });
  $$("textarea[data-autosave]").forEach(function (t) {
    t.addEventListener("change", function () { if (App.customerChanged) App.customerChanged({ notes: t.value.trim() }, null, null, t.getAttribute("data-autosave")); });
  });

  App.init = function (root) {
    App.initNav(); App.initDropdowns(root); App.initDialogs(root); App.initTabs(root); App.initChips(root);
    App.initFilters(root); App.initNotifications(root); App.initForms(root); App.initCodeInputs(root);
    App.initStrength(root); App.initCountdowns(root); App.initPanels(root);
    App.initSelection(root); App.initListFilters(root);
  };
  function boot() { App.init(); App.initState(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

/* ---- Chart motion loader: adds css/motion.css + js/motion.js to every page (no page edits).
   motion.js animates charts, meters and progress bars into view; see that file. ---- */
(function () {
  var me = document.currentScript, src = me && me.src;
  if (!src || window.AppMotion || document.querySelector("script[data-motion]")) return;
  var base = src.replace(/js\/app\.js(\?.*)?$/, "");
  var link = document.createElement("link");
  link.rel = "stylesheet"; link.href = base + "css/motion.css"; link.setAttribute("data-motion", "");
  document.head.appendChild(link);
  var s = document.createElement("script");
  s.src = base + "js/motion.js"; s.async = false; s.setAttribute("data-motion", "");
  s.onerror = function () { document.documentElement.classList.remove("mo-pending"); }; // charts never stay hidden
  document.head.appendChild(s);

  /* An amount that still says $0.00 is selected when you click into it, so typing replaces it */
  document.addEventListener("click", function (e) {
    var i = e.target; if (i.tagName === "INPUT" && !i.readOnly && /^(text|)$/.test(i.getAttribute("type") || "") && /^[^\d]?0([.,]0+)?$/.test(i.value.trim()) && i.selectionStart === i.selectionEnd) i.select();
  });
})();
