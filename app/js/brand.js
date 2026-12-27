/* ==========================================================================
   Brand module behaviours (BR-01 .. BR-08). Load after js/app.js (both deferred).
   Document-level delegation; page set-up runs on DOMContentLoaded (after App boot).

   Kit state: changes the owner makes are kept for the browser session in
   sessionStorage "allinax.brand" so every Brand page shows the same kit. A fresh
   session shows the Figma content exactly.

   Hooks
   - [data-download="Label"] ........ short loading state, then "Downloading Label" toast
   - [data-pref-toast="On|Off"] ..... checkbox/toggle confirms its new state in a toast
   - Upload dialog .................. dialog[data-upload-dialog] > label[data-logo-drop] > input[data-logo-file],
                                      [data-logo-preview] [data-logo-title] [data-logo-hint] [data-logo-filerow]
                                      [data-logo-clear] [data-logo-use]. PNG/SVG/JPG, max 5 MB, raster >= 64 px.
   - Overview ....................... [data-brand-logo] [data-brand-tagline] [data-kit-swatch] [data-kit-dot]
                                      [data-kit-fonts] [data-kit-heading] [data-kit-body] [data-health-step] [data-generate-assets]
   - Logo generator ................. [data-concepts] > [data-concept] (aria-pressed), [data-logo-name] [data-logo-wordmark]
                                      [data-logo-regenerate] [data-logo-apply] [data-credits]
   - Colours ........................ [data-colour] tiles (open #colour-dialog), [data-contrast="fg,bg"] rows,
                                      [data-palette] options with [data-palette-apply]
   - Typography ..................... [data-pair="Heading|Body"] (role=radio), [data-font-heading] [data-font-body], [data-type-scope]
   - Voice .......................... [data-char-count="#id"] [data-voice-desc] [data-rewrite] [data-traits] > [data-trait]
                                      [data-voice-avoid] [data-voice-post] [data-voice-tagline]
   - Guide .......................... [data-guide-section][data-pages] [data-guide-pages] [data-guide-format]
                                      [data-guide-pdf] [data-guide-zip] [data-guide-export-all]
   ========================================================================== */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY = "allinax.brand";
  function toast(m, o) { if (window.App && App.toast) App.toast(m, o); }
  function fieldError(ctrl, msg) { if (window.App && App.fieldError) App.fieldError(ctrl, msg); }

  /* ---- Session kit store ------------------------------------------------- */
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(patch) {
    var s = load(); Object.keys(patch).forEach(function (k) { s[k] = patch[k]; });
    try { sessionStorage.setItem(KEY, JSON.stringify(s)); }
    catch (e) { if (patch.logo) { delete s.logo; try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch (e2) {} } }
    return s;
  }

  /* ---- Fonts ------------------------------------------------------------- */
  var FONT_STACK = {
    "Bricolage Grotesque": "var(--font-display)", "Fraunces": '"Fraunces", Georgia, serif',
    "Space Grotesk": '"Space Grotesk", var(--font-sans)', "Geist": "var(--font-sans)",
    "Inter": '"Inter", var(--font-sans)', "DM Sans": '"DM Sans", var(--font-sans)'
  };
  function applyFonts(h, b) {
    $$("[data-type-scope]").forEach(function (sc) {
      sc.style.setProperty("--brand-heading", FONT_STACK[h] || FONT_STACK["Bricolage Grotesque"]);
      sc.style.setProperty("--brand-body", FONT_STACK[b] || FONT_STACK.Geist);
    });
    $$("[data-type-heading-name], [data-kit-heading]").forEach(function (n) { n.textContent = h; });
    $$("[data-type-body-name], [data-kit-body]").forEach(function (n) { n.textContent = b; });
    $$("[data-kit-fonts]").forEach(function (n) { n.textContent = h + " + " + b; });
    var ts = $('[data-health-step="type"] [data-step-sub]'); if (ts) ts.textContent = h + " + " + b;
  }

  /* ---- Colour maths ------------------------------------------------------ */
  function normHex(v) {
    v = String(v || "").trim().replace(/^#/, "");
    if (/^[0-9a-f]{3}$/i.test(v)) v = v.split("").map(function (c) { return c + c; }).join("");
    return /^[0-9a-f]{6}$/i.test(v) ? "#" + v.toUpperCase() : null;
  }
  function lum(hex) {
    var n = parseInt(hex.slice(1), 16), rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    var c = rgb.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function ratio(a, b) { var l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
  function grade(r) {
    if (r >= 7) return ["AAA", "success"]; if (r >= 4.5) return ["AA", "success"];
    if (r >= 3) return ["AA large", "attention"]; return ["Fails", "danger"];
  }
  function setBadge(el, text, kind) {
    if (!el) return;
    ["success", "warning", "attention", "info", "danger", "neutral"].forEach(function (k) { el.classList.remove("badge--" + k); });
    el.classList.add("badge--" + kind); el.textContent = text;
  }

  /* ---- Apply saved kit to any page --------------------------------------- */
  function applyKit(s) {
    if (s.logo) {
      $$("[data-brand-logo], [data-brand-logo-small]").forEach(function (img) { img.src = s.logo; });
      var ls = $('[data-health-step="logo"] [data-step-sub]'); if (ls) ls.textContent = "Uploaded logo · " + (s.logoName || "your file");
    } else if (s.concept) {
      var cs = $('[data-health-step="logo"] [data-step-sub]'); if (cs) cs.textContent = s.concept + " · mark and wordmark";
    }
    if (s.colours) {
      s.colours.forEach(function (c, i) {
        var sw = $('[data-kit-swatch="' + i + '"]');
        if (sw) { $(".kit-swatch__chip", sw).style.setProperty("--c", c.hex); $("[data-kit-hex]", sw).textContent = c.hex; }
        var dot = $('[data-kit-dot="' + i + '"]'); if (dot) dot.style.setProperty("--dot", c.hex);
        var tile = $('[data-colour="' + i + '"]');
        if (tile) { tile.setAttribute("data-hex", c.hex); $("[data-colour-chip]", tile).style.setProperty("--c", c.hex); $("[data-colour-hex]", tile).textContent = c.hex; $("[data-colour-name]", tile).textContent = c.name; }
      });
    }
    if (s.fonts) applyFonts(s.fonts[0], s.fonts[1]);
    if (s.tagline) $$("[data-brand-tagline]").forEach(function (t) { t.textContent = s.tagline; });
    if (s.assetsReady) markAssetsReady(false);
  }

  /* ---- Generic hooks ------------------------------------------------------ */
  document.addEventListener("click", function (e) {
    var d = e.target.closest("[data-download]");
    if (d) {
      if (d.classList.contains("is-loading")) return;
      d.classList.add("is-loading"); d.setAttribute("aria-busy", "true");
      setTimeout(function () { d.classList.remove("is-loading"); d.removeAttribute("aria-busy"); toast("Downloading " + d.getAttribute("data-download")); }, 600);
    }
  });
  document.addEventListener("change", function (e) {
    var t = e.target.closest && e.target.closest("[data-pref-toast]");
    if (!t) return;
    var m = t.getAttribute("data-pref-toast").split("|");
    toast(t.checked ? m[0] : (m[1] || m[0]));
  });

  /* ---- Upload logo dialog ------------------------------------------------- */
  var TYPES = { "image/png": "PNG", "image/svg+xml": "SVG", "image/jpeg": "JPG" };
  var EXT = { png: "PNG", svg: "SVG", jpg: "JPG", jpeg: "JPG" };
  var MAX = 5 * 1024 * 1024;
  function kb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function initUpload() {
    var dlg = $("[data-upload-dialog]"); if (!dlg) return;
    var drop = $("[data-logo-drop]", dlg), input = $("[data-logo-file]", dlg), prev = $("[data-logo-preview]", dlg);
    var icon = $("[data-logo-icon]", dlg), title = $("[data-logo-title]", dlg), hint = $("[data-logo-hint]", dlg);
    var row = $("[data-logo-filerow]", dlg), useBtn = $("[data-logo-use]", dlg);
    var HINT = hint.textContent, file = null, dataUrl = null;
    function reset() {
      file = null; dataUrl = null; input.value = "";
      drop.classList.remove("is-error", "has-file", "is-over"); prev.hidden = true; prev.removeAttribute("src");
      icon.hidden = false; title.textContent = "Drop your logo here"; hint.textContent = HINT; row.hidden = true;
    }
    function fail(msg) { reset(); drop.classList.add("is-error"); hint.textContent = msg; }
    function take(f) {
      if (!f) return;
      var type = TYPES[f.type] || EXT[(f.name.split(".").pop() || "").toLowerCase()];
      if (!type) return fail("That file type isn’t supported. Use PNG, SVG or JPG.");
      if (f.size > MAX) return fail("That file is " + kb(f.size) + ". Logos must be 5 MB or smaller.");
      var rd = new FileReader();
      rd.onload = function () {
        var url = rd.result;
        var done = function () {
          file = f; dataUrl = url;
          drop.classList.remove("is-error"); drop.classList.add("has-file");
          prev.src = url; prev.hidden = false; icon.hidden = true;
          title.textContent = "Looks good"; hint.textContent = "Drop another file to replace it";
          $("[data-logo-filename]", dlg).textContent = f.name; $("[data-logo-filemeta]", dlg).textContent = type + " · " + kb(f.size);
          row.hidden = false;
        };
        if (type === "SVG") return done();
        var img = new Image();
        img.onload = function () {
          if (img.naturalWidth < 64 || img.naturalHeight < 64) return fail("That image is " + img.naturalWidth + " × " + img.naturalHeight + " px. Use at least 64 × 64 px.");
          done();
        };
        img.onerror = function () { fail("We couldn’t read that image. Try another file."); };
        img.src = url;
      };
      rd.onerror = function () { fail("We couldn’t read that file. Try again."); };
      rd.readAsDataURL(f);
    }
    input.addEventListener("change", function () { take(input.files && input.files[0]); });
    ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("is-over"); }); });
    ["dragleave", "dragend"].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove("is-over"); }); });
    drop.addEventListener("drop", function (e) { e.preventDefault(); drop.classList.remove("is-over"); take(e.dataTransfer.files && e.dataTransfer.files[0]); });
    $("[data-logo-clear]", dlg).addEventListener("click", reset);
    dlg.addEventListener("close", function () { setTimeout(reset, 200); });
    useBtn.addEventListener("click", function () {
      if (!file) { drop.classList.add("is-error"); hint.textContent = "Choose a logo file first."; return; }
      var match = $("[data-logo-match]", dlg).checked;
      save({ logo: dataUrl, logoName: file.name, justUploaded: true, matchLogo: match,
        logoUse: $("[data-logo-use-as]", dlg).value, logoBg: $("[data-logo-bg]", dlg).value, removeBg: $("[data-logo-removebg]", dlg).checked });
      if (document.body.hasAttribute("data-brand-uploaded")) {
        App.closeDialog(dlg); applyKit(load()); save({ justUploaded: false });
        toast("Logo uploaded" + (match ? " · palette suggestions ready" : ""));
      } else {
        window.location.href = "br-08-upload.html";
      }
    });
  }

  /* ---- Overview: asset pack generation ----------------------------------- */
  function markAssetsReady(announce) {
    var step = $('[data-health-step="assets"]'); if (!step) return;
    step.classList.add("step--done");
    $("[data-step-sub]", step).textContent = "9 assets ready";
    var vh = $(".visually-hidden", step); if (vh) vh.textContent = "Done:";
    var b = $("[data-generate-assets]", step); if (b) b.remove();
    var c = $("[data-health-count]"); if (c) c.textContent = "5 of 5";
    if (announce) toast("Asset pack ready · 9 assets", { action: "View", onAction: function () { window.location.href = "br-06-asset.html"; } });
  }
  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-generate-assets]"); if (!g) return;
    g.textContent = "Generating…"; g.classList.add("is-loading"); g.setAttribute("aria-busy", "true");
    setTimeout(function () { save({ assetsReady: true }); markAssetsReady(true); }, 1200);
  });

  /* ---- Logo generator (BR-02) -------------------------------------------- */
  function initLogo() {
    var wrap = $("[data-concepts]"); if (!wrap) return;
    var nameIn = $("[data-logo-name]"), regen = $("[data-logo-regenerate]"), credits = 3;
    function selected() { return $('[data-concept][aria-pressed="true"]', wrap); }
    wrap.addEventListener("click", function (e) {
      var c = e.target.closest("[data-concept]"); if (!c) return;
      $$("[data-concept]", wrap).forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
    });
    $("[data-logo-wordmark]").addEventListener("change", function (e) { wrap.classList.toggle("no-wordmark", !e.target.checked); });
    nameIn.addEventListener("input", function () {
      var w = nameIn.value.trim().split(/\s+/)[0] || "Your brand";
      $$("[data-concept-word]", wrap).forEach(function (n) { n.textContent = w; });
      if (nameIn.value.trim()) fieldError(nameIn, "");
    });
    regen.addEventListener("click", function () {
      if (!nameIn.value.trim()) { fieldError(nameIn, nameIn.getAttribute("data-msg-required")); nameIn.focus(); return; }
      if (credits <= 0) { toast("No regenerations left today. Upload your own logo any time."); return; }
      regen.disabled = true; regen.textContent = "Generating…"; wrap.classList.add("is-generating"); wrap.setAttribute("aria-busy", "true");
      setTimeout(function () {
        var cards = $$("[data-concept]", wrap);
        for (var i = cards.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = cards[i]; cards[i] = cards[j]; cards[j] = t; }
        cards.forEach(function (c, k) { wrap.appendChild(c); c.setAttribute("aria-pressed", k === 0 ? "true" : "false"); });
        credits -= 1; $("[data-credits]").textContent = credits + " left";
        wrap.classList.remove("is-generating"); wrap.removeAttribute("aria-busy");
        regen.disabled = credits <= 0; regen.textContent = "Regenerate";
        toast("6 new concepts drafted · " + credits + (credits === 1 ? " regeneration" : " regenerations") + " left today");
      }, 1400);
    });
    $("[data-logo-apply]").addEventListener("click", function () {
      var c = selected(); if (!c) { toast("Pick a concept first"); return; }
      var label = "Concept " + c.getAttribute("data-concept") + " · " + c.getAttribute("data-concept-name");
      save({ concept: label, logo: null, logoName: null });
      toast(label + " is now your logo", { action: "View", onAction: function () { window.location.href = "br-01-brand.html"; } });
    });
  }

  /* ---- Colours (BR-03) ---------------------------------------------------- */
  function tileData() {
    return $$("[data-colour]").map(function (t) { return { hex: t.getAttribute("data-hex"), name: $("[data-colour-name]", t).textContent }; });
  }
  function recomputeContrast() {
    var cols = tileData(), worst = 99, fails = 0;
    $$("[data-contrast]").forEach(function (row) {
      var p = row.getAttribute("data-contrast").split(",");
      var fg = p[0] === "w" ? "#FFFFFF" : cols[+p[0]].hex, bg = cols[+p[1]].hex, r = ratio(fg, bg), g = grade(r);
      setBadge($("[data-contrast-badge]", row), r.toFixed(1) + " : 1 · " + g[0], g[1]);
      if (r < 4.5) fails++; worst = Math.min(worst, r);
    });
    var all = $("[data-contrast-all]");
    if (all) setBadge(all, fails ? fails + (fails === 1 ? " needs work" : " need work") : "All pass", fails ? "warning" : "success");
    var hs = $('[data-health-step="colours"] [data-step-sub]'); if (hs) hs.textContent = "5 colours · " + (fails ? "contrast needs work" : "AA contrast passed");
  }
  function setTile(i, hex, name) {
    var t = $('[data-colour="' + i + '"]'); if (!t) return;
    t.setAttribute("data-hex", hex); $("[data-colour-chip]", t).style.setProperty("--c", hex);
    $("[data-colour-hex]", t).textContent = hex; if (name) $("[data-colour-name]", t).textContent = name;
  }
  function persistColours() { save({ colours: tileData() }); }
  function initColours() {
    var dlg = $("[data-colour-dialog]"); if (!dlg) return;
    var form = $("[data-colour-form]", dlg), hexIn = $("[data-colour-hex-input]", dlg), picker = $("[data-colour-picker]", dlg);
    var nameIn = $("[data-colour-name-input]", dlg), current = null;
    function preview(hex) {
      $("[data-colour-preview]", dlg).style.setProperty("--c", hex);
      var ink = $("[data-cp-ink]", dlg), wh = $("[data-cp-white]", dlg);
      ink.style.setProperty("--c", hex); ink.style.color = "var(--color-ink)";
      wh.style.setProperty("--c", hex); wh.style.color = "var(--color-white)";
      $("[data-cp-ink-ratio]", dlg).textContent = ratio("#141414", hex).toFixed(1) + " : 1";
      $("[data-cp-white-ratio]", dlg).textContent = ratio("#FFFFFF", hex).toFixed(1) + " : 1";
    }
    var switcher = $("[data-colour-switch]", dlg), drafts = {};
    function key(t) { return t.getAttribute("data-colour"); }
    // Keep valid edits when moving to another colour, so one Save covers them all
    function stash() {
      var h = normHex(hexIn.value), n = nameIn.value.trim();
      if (current && h && n) drafts[key(current)] = [h, n];
    }
    function drawSwitch() {
      switcher.textContent = "";
      $$("[data-colour]").forEach(function (t) {
        var d = drafts[key(t)], b = document.createElement("button");
        b.type = "button"; b.className = "colour-switch__chip"; b.setAttribute("data-colour-pick", key(t));
        b.setAttribute("aria-label", d ? d[1] : $("[data-colour-name]", t).textContent);
        b.setAttribute("aria-pressed", t === current ? "true" : "false");
        b.style.setProperty("--c", d ? d[0] : t.getAttribute("data-hex"));
        switcher.appendChild(b);
      });
    }
    function show(t) {
      current = t;
      $$("[data-colour]").forEach(function (x) { x.setAttribute("aria-pressed", x === t ? "true" : "false"); });
      var d = drafts[key(t)], hex = d ? d[0] : t.getAttribute("data-hex"), name = d ? d[1] : $("[data-colour-name]", t).textContent;
      $("[data-colour-dialog-name]", dlg).textContent = name;
      nameIn.value = name; hexIn.value = hex; picker.value = hex.toLowerCase();
      fieldError(hexIn, ""); fieldError(nameIn, ""); preview(hex); drawSwitch();
    }
    function openFor(t, trigger) {
      drafts = {}; show(t);
      App.openDialog("colour-dialog", trigger);
      hexIn.focus(); hexIn.select();
    }
    $("[data-colour-tiles]").addEventListener("click", function (e) {
      var t = e.target.closest("[data-colour]"); if (t) openFor(t, t);
    });
    var editBtn = $("[data-colours-edit]");
    if (editBtn) editBtn.addEventListener("click", function () { openFor($("[data-colour]"), editBtn); });
    switcher.addEventListener("click", function (e) {
      var b = e.target.closest("[data-colour-pick]"); if (!b) return;
      var k = b.getAttribute("data-colour-pick");
      stash(); show($('[data-colour="' + k + '"]'));
      $('[data-colour-pick="' + k + '"]', switcher).focus();
    });
    hexIn.addEventListener("input", function () {
      var h = normHex(hexIn.value);
      if (h) { fieldError(hexIn, ""); picker.value = h.toLowerCase(); preview(h); }
      else if (hexIn.value.replace("#", "").length >= 6) fieldError(hexIn, "Use a hex value like #FFDD2D");
    });
    hexIn.addEventListener("blur", function () { if (hexIn.value && !normHex(hexIn.value)) fieldError(hexIn, "Use a hex value like #FFDD2D"); });
    picker.addEventListener("input", function () { var h = picker.value.toUpperCase(); hexIn.value = h; fieldError(hexIn, ""); preview(h); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var h = normHex(hexIn.value), n = nameIn.value.trim(), ok = true;
      if (!h) { fieldError(hexIn, hexIn.value ? "Use a hex value like #FFDD2D" : "Add a hex value"); ok = false; }
      if (!n) { fieldError(nameIn, nameIn.getAttribute("data-msg-required")); ok = false; }
      if (!ok || !current) return;
      stash();
      var changes = Object.keys(drafts).map(function (k) {
        var t = $('[data-colour="' + k + '"]');
        return { k: k, hex: drafts[k][0], name: drafts[k][1], prevHex: t.getAttribute("data-hex"), prevLabel: $("[data-colour-hex]", t).textContent, prevName: $("[data-colour-name]", t).textContent };
      }).filter(function (c) { return c.hex !== c.prevHex.toUpperCase() || c.name !== c.prevName; });
      App.closeDialog(dlg);
      if (!changes.length) { toast("No colours changed"); return; }
      changes.forEach(function (c) { setTile(c.k, c.hex, c.name); }); recomputeContrast(); persistColours();
      toast(changes.length === 1 ? changes[0].name + " colour updated to " + changes[0].hex : changes.length + " colours updated", { action: "Undo", onAction: function () {
        changes.forEach(function (c) { setTile(c.k, c.prevHex, c.prevName); $("[data-colour-hex]", $('[data-colour="' + c.k + '"]')).textContent = c.prevLabel; });
        recomputeContrast(); persistColours();
      } });
    });
    dlg.addEventListener("close", function () { $$("[data-colour]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); }); });

    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-palette-apply]"); if (!b) return;
      var opt = b.closest("[data-palette]"), hexes = opt.getAttribute("data-palette").split(",");
      var before = $$("[data-colour]").map(function (t) { return [t.getAttribute("data-hex"), $("[data-colour-hex]", t).textContent]; });
      var prevCurrent = $("[data-palette-current]").closest("[data-palette]");
      function apply(list, labels) { list.forEach(function (h, i) { setTile(i, h); if (labels) $("[data-colour-hex]", $('[data-colour="' + i + '"]')).textContent = labels[i]; }); recomputeContrast(); persistColours(); }
      function markCurrent(o) {
        var cur = $("[data-palette-current]"), btn = document.createElement("button");
        btn.className = "btn btn--secondary btn--md"; btn.type = "button"; btn.setAttribute("data-palette-apply", ""); btn.textContent = "Apply";
        cur.replaceWith(btn);
        var a = $("[data-palette-apply]", o); var badge = document.createElement("span");
        badge.className = "badge badge--success"; badge.setAttribute("data-palette-current", ""); badge.textContent = "Current";
        a.replaceWith(badge);
      }
      apply(hexes); markCurrent(opt);
      toast(opt.getAttribute("data-palette-name") + " palette applied", { action: "Undo", onAction: function () { apply(before.map(function (x) { return x[0]; }), before.map(function (x) { return x[1]; })); markCurrent(prevCurrent); } });
    });
  }

  /* ---- Typography (BR-04) ------------------------------------------------- */
  function initType() {
    var pairs = $("[data-pairs]"); if (!pairs) return;
    var hs = $("[data-font-heading]"), bs = $("[data-font-body]");
    function sync(h, b) {
      hs.value = h; bs.value = b; applyFonts(h, b); save({ fonts: [h, b] });
      var match = null;
      $$("[data-pair]", pairs).forEach(function (p) { var on = p.getAttribute("data-pair") === h + "|" + b; p.setAttribute("aria-checked", on ? "true" : "false"); if (on) match = p; });
      var cur = $("[data-pair-current]", pairs);
      if (match) { if (!cur) { cur = document.createElement("span"); cur.className = "badge badge--success"; cur.setAttribute("data-pair-current", ""); cur.textContent = "Current"; } match.appendChild(cur); }
      else if (cur) cur.remove();
      return match;
    }
    pairs.addEventListener("click", function (e) {
      var p = e.target.closest("[data-pair]"); if (!p || p.getAttribute("aria-checked") === "true") return;
      var prev = [hs.value, bs.value], v = p.getAttribute("data-pair").split("|");
      sync(v[0], v[1]);
      toast($(".t-body-m-medium", p).textContent + " applied", { action: "Undo", onAction: function () { sync(prev[0], prev[1]); } });
    });
    pairs.addEventListener("keydown", function (e) {
      if (["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].indexOf(e.key) < 0) return;
      var list = $$("[data-pair]", pairs), i = list.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); var n = list[(i + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length]; n.focus(); n.click();
    });
    [hs, bs].forEach(function (s) { s.addEventListener("change", function () { sync(hs.value, bs.value); toast((s === hs ? "Heading" : "Body") + " font set to " + s.value); }); });
  }

  /* ---- Voice (BR-05) ------------------------------------------------------ */
  var REWRITES = {
    shorter: ["AllinaX Studio makes gentle, five-minute skincare. Lightweight, fragrance-free and kind to every skin type.",
      "Simple, gentle skincare for a five-minute routine. Fragrance-free and made for all skin types."],
    friendlier: ["Hi, we’re AllinaX Studio! We make simple, gentle skincare for anyone who wants a routine that takes just five minutes. Every formula is light, fragrance-free and happy on all skin types.",
      "AllinaX Studio is skincare that keeps it easy: two steps, five minutes, zero fuss. Our formulas are lightweight, fragrance-free and made to suit every skin type."],
    regenerate: ["AllinaX Studio creates gentle skincare for busy mornings. Our lightweight, fragrance-free formulas fit a five-minute routine and work for every skin type.",
      "Skincare from AllinaX Studio is made to be simple: gentle, fragrance-free formulas that take five minutes and suit all skin types."]
  };
  var POSTS = {
    Warm: "New week, new routine. Two steps, five minutes, one happy face. Meet Hydra glow serum, now back in stock.",
    Expert: "Hydration first: Hydra glow serum layers under SPF in under a minute. Back in stock this week.",
    Playful: "Plot twist: your skincare routine now fits in a coffee break. Hydra glow serum is back!",
    Minimal: "Hydra glow serum. Two steps. Five minutes. Back in stock.",
    Bold: "Your five-minute glow is back. Hydra glow serum, restocked and ready."
  };
  function initVoice() {
    var desc = $("[data-voice-desc]"); if (!desc) return;
    var counter = $("[data-char-count]"), avoid = $("[data-voice-avoid]"), turn = {};
    function count() { var n = desc.value.length, max = +desc.getAttribute("maxlength"); counter.textContent = n + " / " + max; counter.classList.toggle("is-over", n >= max); }
    function checkAvoid() {
      var words = avoid.value.split(",").map(function (w) { return w.trim().toLowerCase(); }).filter(Boolean);
      var hit = words.filter(function (w) { return desc.value.toLowerCase().indexOf(w) > -1; })[0];
      if (!desc.value.trim()) return fieldError(desc, desc.getAttribute("data-msg-required"));
      fieldError(desc, hit ? "“" + hit + "” is on your words to avoid list." : "");
    }
    desc.addEventListener("input", function () { count(); checkAvoid(); });
    desc.addEventListener("change", function () { if (desc.value.trim()) { save({ description: desc.value }); toast("Description saved"); } });
    avoid.addEventListener("input", checkAvoid);
    $$("[data-voice-use], [data-voice-avoid]").forEach(function (i) { i.addEventListener("change", function () { toast("Voice saved"); }); });
    $("[data-voice-level]").addEventListener("change", function (e) { toast("Reading level set to " + e.target.value); });
    var tag = $("[data-voice-tagline]");
    tag.addEventListener("input", function () { if (tag.value.trim()) fieldError(tag, ""); });
    tag.addEventListener("change", function () {
      if (!tag.value.trim()) return fieldError(tag, tag.getAttribute("data-msg-required"));
      save({ tagline: tag.value.trim() }); toast("Tagline saved");
    });
    document.addEventListener("click", function (e) {
      var r = e.target.closest("[data-rewrite]"); if (!r) return;
      var k = r.getAttribute("data-rewrite"), prev = desc.value, btns = $$("[data-rewrite]");
      btns.forEach(function (b) { b.disabled = true; }); desc.classList.add("is-busy"); desc.setAttribute("aria-busy", "true");
      setTimeout(function () {
        turn[k] = ((turn[k] || 0) + 1) % REWRITES[k].length;
        desc.value = REWRITES[k][(turn[k] + REWRITES[k].length - 1) % REWRITES[k].length];
        desc.classList.remove("is-busy"); desc.removeAttribute("aria-busy"); btns.forEach(function (b) { b.disabled = false; });
        count(); checkAvoid(); save({ description: desc.value });
        var label = { shorter: "Made it shorter", friendlier: "Made it friendlier", regenerate: "New description drafted" }[k];
        toast(label, { action: "Undo", onAction: function () { desc.value = prev; count(); checkAvoid(); save({ description: prev }); } });
      }, 900);
    });
    var traits = $("[data-traits]"), post = $("[data-voice-post]");
    traits.addEventListener("click", function (e) {
      var t = e.target.closest("[data-trait]"); if (!t) return;
      var on = t.getAttribute("aria-pressed") === "true";
      if (!on && $$('[data-trait][aria-pressed="true"]', traits).length >= 3) { toast("Choose up to three traits. Turn one off first."); return; }
      t.setAttribute("aria-pressed", on ? "false" : "true");
      setBadge(t, t.getAttribute("data-trait"), on ? "neutral" : "attention");
      var picked = $$('[data-trait][aria-pressed="true"]', traits).map(function (x) { return x.getAttribute("data-trait"); });
      post.textContent = POSTS[picked[picked.length - 1]] || POSTS.Minimal;
      var hs = $('[data-health-step="voice"] [data-step-sub]'); if (hs) hs.textContent = picked.join(" and ").toLowerCase();
      save({ traits: picked });
    });
  }

  /* ---- Guide and export (BR-07) ------------------------------------------ */
  function initGuide() {
    var card = $("[data-guide-export]"); if (!card) return;
    var fmt = $("[data-guide-format]"), pdf = $("[data-guide-pdf]"), zip = $("[data-guide-zip]");
    function pages() { return 1 + $$("[data-guide-section]:checked", card).reduce(function (n, c) { return n + (+c.getAttribute("data-pages")); }, 0); }
    function sections() { return $$("[data-guide-section]:checked", card).filter(function (c) { return c.getAttribute("data-guide-section") !== "source"; }).length; }
    function refresh() {
      var n = pages();
      $$("[data-guide-pages]").forEach(function (el) { el.textContent = n; });
      var colOn = $('[data-guide-section="colours"]', card).checked;
      $$('[data-guide-page="colours"]').forEach(function (p) { p.classList.toggle("guide-page--off", !colOn); });
      pdf.disabled = fmt.value === "zip"; zip.disabled = fmt.value === "pdf";
    }
    function run(btn, msg) {
      if (!sections()) { toast("Turn on at least one section to export"); return; }
      btn.classList.add("is-loading"); btn.setAttribute("aria-busy", "true");
      setTimeout(function () { btn.classList.remove("is-loading"); btn.removeAttribute("aria-busy"); toast(msg()); }, 700);
    }
    var pdfMsg = function () { return "Downloading brand guide PDF · " + pages() + " pages"; };
    var zipMsg = function () { var s = sections(); return "Exporting ZIP · " + s + (s === 1 ? " section" : " sections") + ($('[data-guide-section="source"]', card).checked ? " + source files" : ""); };
    card.addEventListener("change", function (e) { if (e.target.matches("[data-guide-section], [data-guide-format]")) refresh(); });
    pdf.addEventListener("click", function () { run(pdf, pdfMsg); });
    zip.addEventListener("click", function () { run(zip, zipMsg); });
    var all = $("[data-guide-export-all]");
    if (all) all.addEventListener("click", function () {
      var v = fmt.value;
      run(all, function () { return v === "pdf" ? pdfMsg() : v === "zip" ? zipMsg() : "Exporting brand guide · PDF (" + pages() + " pages) + asset ZIP"; });
    });
    refresh();
  }

  /* ---- Boot ---------------------------------------------------------------- */
  function boot() {
    var s = load();
    applyKit(s);
    initUpload(); initLogo(); initColours(); initType(); initVoice(); initGuide();
    if (s.fonts) { var hs = $("[data-font-heading]"); if (hs) { hs.value = s.fonts[0]; $("[data-font-body]").value = s.fonts[1]; $$("[data-pair]").forEach(function (p) { p.setAttribute("aria-checked", p.getAttribute("data-pair") === s.fonts.join("|") ? "true" : "false"); }); var cur = $("[data-pair-current]"), m = $('[data-pair][aria-checked="true"]'); if (cur && m) m.appendChild(cur); else if (cur && !m) cur.remove(); } }
    if (s.colours && $("[data-contrast]")) recomputeContrast();
    if (s.description && $("[data-voice-desc]")) { $("[data-voice-desc]").value = s.description; $("[data-voice-desc]").dispatchEvent(new Event("input")); }
    if (s.tagline && $("[data-voice-tagline]")) $("[data-voice-tagline]").value = s.tagline;
    if (document.body.hasAttribute("data-brand-uploaded") && s.justUploaded) {
      save({ justUploaded: false });
      var ud = $("[data-upload-dialog]"); if (ud && ud.open) App.closeDialog(ud);
      setTimeout(function () { toast("Logo uploaded" + (s.matchLogo ? " · palette suggestions ready" : "")); }, 300);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
