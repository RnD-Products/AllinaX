/* ==========================================================================
   Brand module behaviours (BR-01 .. BR-08). Load after js/app.js (both deferred).
   Document-level delegation; page set-up runs on DOMContentLoaded (after App boot).

   Kit state: changes the owner makes are kept in this browser (localStorage "ax-brand", see
   js/brand-assets.js, which also draws every file). Nothing saved = the Figma content exactly.

   Hooks
   - [data-download="Name (type)"] .. makes and downloads the real file(s) of that asset; "Asset pack" = all nine as a ZIP
   - [data-pref="key"] .............. toggle kept in the kit; [data-pref-toast="On|Off"] confirms the new state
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
                                      [data-guide-pdf] [data-guide-zip] [data-guide-export-all] [data-guide-preview] [data-guide-link]
   ========================================================================== */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var K = window.BrandKit, load = K.load;
  function toast(m, o) { if (REAL && o && o.action) $$(".toast__action").forEach(function (b) { b.remove(); }); if (window.App && App.toast) App.toast(m, o); }
  function fieldError(ctrl, msg) { if (window.App && App.fieldError) App.fieldError(ctrl, msg); }

  function save(patch) {
    var ok = K.save(patch);
    if (!ok) toast("That didn’t fit in this browser’s storage. Try a smaller logo file.");
    return ok;
  }
  // Something slow is running: the button shows it, and says so if it fails
  function busy(btn, job) {
    if (btn.classList.contains("is-loading")) return Promise.resolve();
    btn.classList.add("is-loading"); btn.setAttribute("aria-busy", "true");
    var end = function () { btn.classList.remove("is-loading"); btn.removeAttribute("aria-busy"); };
    return job().then(function (x) { end(); return x; }, function () { end(); toast("The file couldn’t be made. Try again."); });
  }

  /* ---- A real account: only saved choices show, with steps towards a full kit ---- */
  var REAL = K.REAL, ACC = window.AllinaxAccount;
  function hasLogo(s) { return !!(s.logo || s.concept); }
  function bizName() { var s = load(); return s.name || ACC.me().business || ""; }
  // Saves the business name where the whole app reads it (Settings > Business) when there is none yet
  function saveName(name) {
    if (name === ACC.me().business) return save({ name: null });
    if (ACC.me().business) return save({ name: name });
    var st; try { st = JSON.parse(localStorage.getItem("ax-settings")); } catch (e) { st = null; }
    st = st || { v: 1 }; st.fields = st.fields || {}; st.fields["business-name"] = name;
    try { localStorage.setItem("ax-settings", JSON.stringify(st)); return true; } catch (e) { toast("This browser is not letting us save."); return false; }
  }
  // Undo for real accounts: put the whole saved kit back and redraw the page
  function restore(before) { return function () { try { if (before.v) localStorage.setItem("ax-brand", JSON.stringify(before)); else localStorage.removeItem("ax-brand"); } catch (e) { return; } window.location.reload(); }; }
  function steps(s) {
    var tr = (s.traits || []).join(" and ");
    return [["Business name", bizName(), "Add your name", "br-02-create.html"], ["Logo", s.logo ? "Uploaded logo · " + (s.logoName || "your file") : s.concept ? s.concept.name + " · " + (s.wordmark === false ? "mark only" : "mark and wordmark") : "", "Upload one or pick a ready-made mark", "br-02-create.html"],
      ["Colours", s.colours ? "5 colours" : "", "Choose your palette", "br-03-colours.html"], ["Typography", s.fonts ? s.fonts.join(" + ") : "", "Pick a font pair", "br-04-typography.html"], ["Voice", s.description ? (tr || "Description") + " · written" : "", "Describe your business", "br-05-voice.html"]];
  }
  function realOverview() {
    var s = load(), k = K.kit(), e = ACC.esc, st = steps(s), n = st.filter(function (x) { return x[1]; }).length, any = hasLogo(s) || s.colours || s.fonts || s.description || s.tagline || s.traits;
    var split = $(".content > .split"), left = $(".col", split), right = $$(".col", split)[1], next = st.filter(function (x) { return !x[1]; })[0];
    var go = function (label, href) { return [{ label: label, href: href }]; };
    left.innerHTML = !any ? ACC.emptyPage({ icon: "i-sparkles-30", lilac: true, title: "Create your brand", text: "Choose a logo, colours, fonts and a voice. We use them on your files and brand guide.", actions: [{ label: "Upload logo", attrs: 'data-dialog-open="upload-dialog"' }, { label: "Start with a logo", href: "br-02-create.html", primary: true }] }) :
      '<section class="card card--lg" aria-label="Brand preview"><div class="card-head"><div class="card-head__text card-head__text--loose"><h2 class="t-title-s">Brand preview</h2><p class="card-head__sub">Built from the choices you saved.</p></div></div><div class="brand-hero" data-brand-hero><div class="brand-hero__logo">' + (hasLogo(s) ? '<img class="brand-mark brand-mark--44" width="44" height="44" alt="" data-brand-logo>' : "") + '<span class="t-title-m">' + e(k.name) + '</span></div><div class="brand-hero__copy">' + (s.tagline ? '<p class="t-display use-heading">' + e(s.tagline) + "</p>" : "") + (s.description ? '<p class="t-body-l use-body">' + e(s.description) + "</p>" : "") + '</div><div class="palette-row">' + (s.colours ? [0, 1, 2, 3, 4].map(function (i) { return '<span class="palette-dot" data-kit-dot="' + i + '"></span>'; }).join("") : "") + (s.fonts ? '<span class="font-pill t-mono-s" data-kit-fonts></span>' : "") + "</div></div></section>" +
      '<div class="kit-row"><section class="card card--lg" aria-label="Colours"><div class="card-head"><div class="card-head__text"><h2 class="t-title-s">Colours</h2></div>' + (s.colours ? '<span class="badge badge--neutral">5 colours</span>' : "") + "</div>" + (s.colours ? '<div class="kit-swatches">' + s.colours.map(function (c, i) { return '<a class="kit-swatch" href="br-03-colours.html" data-kit-swatch="' + i + '" aria-label="' + e(c.name) + '"><span class="kit-swatch__chip"></span><span class="t-mono-s" data-kit-hex></span></a>'; }).join("") + "</div>" : ACC.emptyCard({ text: "No colours saved yet.", actions: go("Choose colours", "br-03-colours.html") })) +
      '</section><section class="card card--lg" aria-label="Typography"><div class="card-head"><div class="card-head__text"><h2 class="t-title-s">Typography</h2></div>' + (s.fonts ? '<span class="badge badge--neutral">2 fonts</span>' : "") + "</div>" + (s.fonts ? '<a class="type-sample" href="br-04-typography.html"><span class="t-num-l use-heading">Aa</span><span class="type-sample__names"><span class="t-body-m-medium" data-kit-heading></span><span class="t-body-s c-muted">Headings and numbers</span><span class="t-body-m-medium" data-kit-body></span><span class="t-body-s c-muted">Body and interface</span></span></a>' : ACC.emptyCard({ text: "No fonts saved yet.", actions: go("Choose fonts", "br-04-typography.html") })) + "</section></div>";
    right.innerHTML = '<section class="card card--lg" aria-label="Brand kit"><div class="card-head"><div class="card-head__text card-head__text--loose"><h2 class="t-title-s">Brand kit</h2><p class="card-head__sub">' + (next ? "Five steps, in any order." : "Your kit is complete.") + '</p></div><span class="badge badge--' + (next ? "neutral" : "success") + '">' + n + ' of 5</span></div><ol class="step-list">' + st.map(function (x) {
      return '<li class="step' + (x[1] ? " step--done" : "") + '"><span class="step__dot">' + (x[1] ? '<span class="icon icon--14 i-check-14" aria-hidden="true"></span><span class="visually-hidden">Done:</span>' : "") + '</span><span class="step__text"><span class="t-body-m-medium">' + x[0] + '</span><span class="t-body-s c-muted">' + e(x[1] || x[2]) + '</span></span><a class="btn btn--' + (x === next ? "dark" : "white") + ' btn--sm" href="' + x[3] + '" aria-label="' + (x[1] ? "Edit " : "Add ") + x[0].toLowerCase() + '">' + (x[1] ? "Edit" : "Add") + "</a></li>";
    }).join("") + "</ol></section>" + (hasLogo(s) ? '<div class="card card--lg" aria-label="Quick actions"><div class="card-head"><div class="card-head__text"><h2 class="t-title-s">Quick actions</h2></div></div><div class="quick-actions"><button class="btn btn--white btn--block" type="button" data-download="Asset pack (9 files, ZIP)">Download asset pack</button><a class="btn btn--white btn--block" href="br-07-brand.html">Export brand guide</a><button class="btn btn--white btn--block" type="button" data-remove-logo>Remove logo</button></div></div>' : "");
    realHeader(s);
  }
  // Files and the guide need a logo first
  function realHeader(s) { $$('.page-header [data-download], .page-header a[href^="br-07"], .page-header [data-guide-export-all]').forEach(function (b) { b.hidden = !hasLogo(s); }); }
  function realPage() {
    var s = load(), k = K.kit(), no = (/br-(\d\d)/.exec(window.location.pathname) || [])[1], sub = function (label, title, text) { var c = $('.card[aria-label="' + label + '"]'); if (title) $("h2", c).textContent = title; if (text) $(".card-head__sub", c).textContent = text; return c; };
    realHeader(s);
    if (no === "01" || no === "08") realOverview();
    if (no === "02") {
      sub("Logo concepts", "Ready-made marks", "Pick the one that feels most like you, or upload your own logo.");
      sub("Describe your logo", "Your logo", "Your name sits next to the mark."); sub("AI credits").remove();
      $("[data-logo-style]").closest(".field").hidden = $("[data-logo-idea]").closest(".field").hidden = true; $("[data-logo-regenerate]").remove();
      var nm = $("[data-logo-name]"); nm.value = nm.defaultValue = bizName(); nm.setAttribute("data-msg-required", "Add your business name first");
      $$("[data-concept]").forEach(function (c) { c.setAttribute("aria-pressed", "false"); }); $$("[data-concept-word]").forEach(function (x) { x.textContent = k.word; }); $(".shape-mono").textContent = k.word.charAt(0).toUpperCase();
    }
    if (no === "03") {
      sub("AI palette suggestions", "Palette ideas", "Ready-made palettes to start from.");
      var first = $('[data-palette-name="Current"]'); first.setAttribute("data-palette-name", "Starter"); $(".palette-option__name", first).textContent = "Starter";
      if (!s.colours) { sub("Palette", null, "A starter palette. Use it as it is, or change any colour."); setBadge($(".badge", sub("Palette")), "Not saved yet", "neutral"); $(".colour-edit").insertAdjacentHTML("afterbegin", '<button class="btn btn--dark btn--md" type="button" data-colours-keep>Use these colours</button>'); }
    }
    if (no === "04") {
      $(".specimen .t-display").textContent = k.tagline || k.name; $(".specimen .t-body-l").textContent = k.description || "This is how a paragraph looks on your page, invoices and emails.";
      ["Display", "Headings stand out", "Titles name things", "Body text is easy to read", "Captions add small details"].forEach(function (t, i) { $$(".scale-row > :last-child")[i].textContent = t; });
      if (!s.fonts) {
        $("[data-pair-current]").remove(); $$("[data-pair]").forEach(function (p) { p.setAttribute("aria-checked", "false"); }); setBadge($(".badge", sub("Type pairing")), "Not saved yet", "neutral"); sub("Type pairing", null, "Pick a font pair to save your choice.");
        $$("[data-font-heading], [data-font-body]").forEach(function (x) { x.insertAdjacentHTML("afterbegin", '<option value="" disabled>Choose a font</option>'); x.value = ""; });
      }
    }
    if (no === "05") {
      var d = $("[data-voice-desc]"); d.value = d.defaultValue = ""; d.placeholder = "What you do, who it is for and what makes it yours"; $("[data-char-count]").textContent = "0 / 300"; setBadge($("[data-desc-badge]"), "Not written yet", "neutral"); sub("Business description", null, "Used in your brand guide.");
      ["tagline", "use", "avoid"].forEach(function (x) { var i = $("[data-voice-" + x + "]"); i.value = i.defaultValue = ""; }); $("[data-voice-use]").placeholder = $("[data-voice-avoid]").placeholder = "Separate words with commas";
      $$('[data-rewrite="friendlier"], [data-rewrite="regenerate"]').forEach(function (b) { b.remove(); });
      $$("[data-trait]").forEach(function (t) { t.setAttribute("aria-pressed", "false"); setBadge(t, t.getAttribute("data-trait"), "neutral"); });
      sub("Sample post", "Example post", "A general example of the last trait you picked."); $("[data-voice-post]").textContent = k.post || NOTRAIT; if (!hasLogo(s)) $("[data-brand-logo-small]").remove();
    }
    if ((no === "06" || no === "07") && !hasLogo(s)) {
      while ($(".content .tabs").nextSibling) $(".content .tabs").nextSibling.remove();
      $(".content").insertAdjacentHTML("beforeend", ACC.emptyPage({ icon: no === "06" ? "i-package-30" : "i-sparkles-30", lilac: true, title: no === "06" ? "No assets yet" : "No brand guide yet", text: "Add your logo first. " + (no === "06" ? "We then make your logo files, social images, business card and email signature." : "We then build a PDF guide with your logo, colours, fonts and voice."), actions: [{ label: "Upload logo", attrs: 'data-dialog-open="upload-dialog"' }, { label: "Choose a logo", href: "br-02-create.html", primary: true }] }));
    } else if (no === "07") sub("Share your guide", null, "Download the PDF and send it to anyone.").querySelectorAll(".field, .dialog__actions").forEach(function (x) { if (x.matches(".field")) x.outerHTML = '<p class="t-body-s c-muted">Not published yet. A share link shows here once your page is live.</p>'; else x.remove(); });
  }
  var NOTRAIT = "Pick a trait to see an example.";
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-remove-logo]")) return;
    var before = load(); if (!save({ logo: null, logoName: null, logoUse: null, concept: null, logo2: null, logoPalette: null })) return;
    realOverview(); applyKit(load()); toast("Logo removed", { action: "Undo", onAction: restore(before) });
  });

  /* ---- Fonts ------------------------------------------------------------- */
  var FONT_STACK = {
    "Bricolage Grotesque": "var(--font-display)", "Fraunces": '"Fraunces", Georgia, serif',
    "Space Grotesk": '"Space Grotesk", var(--font-sans)', "Geist": "var(--font-sans)",
    "Inter": '"Inter", var(--font-sans)', "DM Sans": '"DM Sans", var(--font-sans)'
  };
  function applyFonts(h, b) {
    K.linkFonts([h, b]);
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
  function paint(el, bg) { if (el) { el.style.background = bg; el.style.color = K.on(bg); } }
  function setText(sel, t) { $$(sel).forEach(function (n) { n.textContent = t; }); }
  function marks(sel, src) { $$(sel).forEach(function (i) { i.src = src; i.style.objectFit = "contain"; if (load().logo) i.style.borderRadius = "0"; }); }
  function applyKit(s) {
    var k = K.kit(); if (REAL) s = Object.assign({}, s, { name: k.name, colours: k.colours, fonts: k.fonts, tagline: k.tagline || k.name, concept: k.concept });
    if (REAL) { $$(".asset-tile[data-asset='Instagram post'] .t-mono-s").forEach(function (n) { n.hidden = !k.tagline; }); setText("[data-asset='Facebook cover'] .t-body-s", k.line || k.name); }
    var sub = function (n, t) { var el = $('[data-health-step="' + n + '"] [data-step-sub]'); if (el) el.textContent = t; };
    if (s.logo || s.concept || s.colours) {
      K.markSrc(k).then(function (src) { marks('[data-brand-logo], [data-brand-logo-small], .asset-tile:not([data-asset="Logo, white"]) .asset-tile__preview img, .guide-page--cover img', src); });
      K.markSrc(k, true).then(function (src) { marks('[data-asset="Logo, white"] .asset-tile__preview img', src); });
    }
    if (s.logo) sub("logo", "Uploaded logo · " + (s.logoName || "your file"));
    else if (s.concept) sub("logo", "Concept " + s.concept.n + " · " + (k.wordmark ? "mark and wordmark" : "mark only"));
    if (s.name) { setText("[data-brand-name], .voice-post__head .t-body-m-medium, [data-asset='Instagram post'] .t-mono-s", s.name); setText(".asset-tile[data-asset^='Logo,'] .asset-logo .t-title-s", k.word); setText(".guide-page--cover .t-mono-s", s.name + " · " + new Date().getFullYear()); }
    if (s.name || k.person !== "Maya Chen") { setText(".asset-bizcard .t-body-s, .asset-signature .t-body-m-medium", k.person); setText(".asset-signature .t-body-s", "Owner · " + k.name); }
    if (s.wordmark === false || s.logo && k.logoUse === "Primary logo") $$(".asset-tile[data-asset^='Logo,'] .asset-logo .t-title-s").forEach(function (n) { n.hidden = true; });
    if (s.colours) {
      s.colours.forEach(function (c, i) {
        var sw = $('[data-kit-swatch="' + i + '"]');
        if (sw) { $(".kit-swatch__chip", sw).style.setProperty("--c", c.hex); $("[data-kit-hex]", sw).textContent = c.hex; }
        var dot = $('[data-kit-dot="' + i + '"]'); if (dot) dot.style.setProperty("--dot", c.hex);
        if ($('[data-colour="' + i + '"]')) setTile(i, c.hex, c.name);
        $$(".guide-page__bar").forEach(function (b, n) { if (n === i) b.style.setProperty("--c", c.hex); });
      });
      var h = s.colours.map(function (c) { return c.hex; });
      $$(".asset-tile__preview--ink, .asset-bizcard").forEach(function (e) { paint(e, h[0]); });
      $$(".asset-tile__preview--yellow, .guide-page--cover, .brand-hero--yellow").forEach(function (e) { paint(e, h[1]); });
      $$(".asset-tile__preview--lilac").forEach(function (e) { paint(e, h[3]); });
    }
    // Hero background: a light version of Calm, or the full colour when "Soft tints" is off
    var hero = $(".brand-hero:not(.brand-hero--yellow)");
    if (hero && (s.colours || s.tints === false)) { var calm = k.colours[3].hex; if (s.tints === false) paint(hero, calm); else hero.style.background = "color-mix(in srgb, " + calm + " 50%, var(--color-white))"; }
    if (s.fonts) {
      applyFonts(s.fonts[0], s.fonts[1]);
      setText(".guide-page > .t-body-m-medium", s.fonts[0]); setText(".guide-page > .guide-page__body", s.fonts[1]);
      $$(".guide-page .t-title-m, .guide-page .t-title-l, .guide-page .t-num-xl, .guide-page > .t-body-m-medium, .asset-tile__preview .t-title-m, .asset-tile__preview .t-title-s").forEach(function (n) { if (!s.docFonts && s.docFonts !== undefined && n.closest('[data-asset="Invoice header"]')) return; n.style.fontFamily = FONT_STACK[s.fonts[0]]; });
      $$(".guide-page__body, .asset-tile__preview .t-body-s").forEach(function (n) { n.style.fontFamily = FONT_STACK[s.fonts[1]]; });
    }
    if (s.tagline) { setText("[data-brand-tagline]", s.tagline); setText("[data-asset='Instagram post'] .asset-tile__preview .t-title-m", s.tagline); }
    if (s.traits || s.description) {
      var n = (k.description.match(/[.!?](\s|$)/g) || [1]).length, tr = k.traits.join(" and ").toLowerCase();
      sub("voice", (tr ? tr.charAt(0).toUpperCase() + tr.slice(1) + " · " : "") + n + (n === 1 ? " sentence" : " sentences"));
    }
    if (s.assetsReady) markAssetsReady(false);
  }

  /* ---- Generic hooks ------------------------------------------------------ */
  function single(a) { return a.length === 1 ? a[0].name : null; }
  function fetchPack(btn) {
    return busy(btn, function () { return K.pack().then(function (files) { App.downloadZIP("brand-assets.zip", files); toast("Downloaded brand-assets.zip · 9 assets"); return true; }); });
  }
  document.addEventListener("click", function (e) {
    var d = e.target.closest("[data-download]"); if (!d) return;
    var name = d.getAttribute("data-download").replace(/ \(.*$/, "");
    if (name === "Asset pack") return fetchPack(d);
    busy(d, function () {
      return K.asset(name).then(function (files) {
        var one = single(files), zip = name.toLowerCase().replace(/[^a-z]+/g, "-") + ".zip";
        if (one) App.downloadFile(one, files[0].data, files[0].mime); else App.downloadZIP(zip, files);
        toast("Downloaded " + (one || zip));
      });
    });
  });
  document.addEventListener("change", function (e) {
    var t = e.target.closest && e.target.closest("[data-pref-toast]");
    if (!t) return;
    var m = t.getAttribute("data-pref-toast").split("|"), p = {};
    if (t.hasAttribute("data-pref")) { p[t.getAttribute("data-pref")] = t.checked ? null : false; if (!save(p)) return; }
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
      var build = $("[data-logo-match]", dlg).checked, use = $("[data-logo-use-as]", dlg).value, name = file.name;
      busy(useBtn, function () {
        return K.readLogo(dataUrl, { bg: $("[data-logo-bg]", dlg).value, removeBg: $("[data-logo-removebg]", dlg).checked }).then(function (r) {
          var before = load(), second = use === "Secondary logo", follow = build && !second && before.matchLogo !== false, names = K.kit().colours;
          var patch = second ? { logo2: r.src } : { logo: r.src, logoName: name, logoUse: use, concept: null };
          if (build) patch.logoPalette = r.palette;
          if (follow) { patch.colours = r.palette.map(function (h, i) { return { hex: h, name: names[i].name }; }); patch.palette = "From your logo"; }
          if (!save(patch)) return;
          App.closeDialog(dlg);
          if (REAL) { if ($("[data-colours-keep]") || !$("[data-brand-hero], .empty-state--page, [data-colour], [data-guide-export], .asset-grid")) { setTimeout(function () { window.location.href = "br-01-brand.html"; }, 300); return; } if (/br-0[67]/.test(window.location.pathname) && !hasLogo(before)) { window.location.reload(); return; } if (/br-0[18]/.test(window.location.pathname)) realOverview(); else realHeader(load()); }
          applyKit(load()); if (window.BrandPalettes) window.BrandPalettes();
          if ($("[data-contrast]")) recomputeContrast();
          toast(second ? "Secondary logo saved. It shows in your brand guide." : "Logo saved" + (follow ? " · palette built from it" : ""), { action: "Undo", onAction: REAL ? restore(before) : function () {
            var back = {}; ["logo2", "logo", "logoName", "logoUse", "concept", "logoPalette", "colours", "palette"].forEach(function (x) { back[x] = before[x] || null; });
            save(back); window.location.reload();
          } });
        });
      });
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
    g.textContent = "Generating…";
    busy(g, function () { return K.pack(); }).then(function (files) { if (!files) { g.textContent = "Generate"; return; } if (save({ assetsReady: true })) markAssetsReady(true); });
  });

  /* ---- Logo generator (BR-02) -------------------------------------------- */
  function initLogo() {
    var wrap = $("[data-concepts]"); if (!wrap) return;
    var nameIn = $("[data-logo-name]"), regen = $("[data-logo-regenerate]"), s0 = load(), form0 = s0.logoForm || {};
    function selected() { return $('[data-concept][aria-pressed="true"]', wrap); }
    var FORM = { name: nameIn, style: $("[data-logo-style]"), idea: $("[data-logo-idea]") };
    function keep() { var f = {}; Object.keys(FORM).forEach(function (n) { f[n] = FORM[n].value.trim(); }); return save({ logoForm: f }); }
    if (s0.name) nameIn.value = s0.name;
    Object.keys(form0).forEach(function (n) { if (form0[n] || n === "idea") FORM[n].value = form0[n]; });
    if (s0.wordmark === false) { $("[data-logo-wordmark]").checked = false; wrap.classList.add("no-wordmark"); }
    if (s0.concept) $$("[data-concept]", wrap).forEach(function (x) { x.setAttribute("aria-pressed", +x.getAttribute("data-concept") === s0.concept.n ? "true" : "false"); });
    wrap.addEventListener("click", function (e) {
      var c = e.target.closest("[data-concept]"); if (!c) return;
      $$("[data-concept]", wrap).forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
    });
    $("[data-logo-wordmark]").addEventListener("change", function (e) { wrap.classList.toggle("no-wordmark", !e.target.checked); });
    nameIn.addEventListener("input", function () {
      var w = nameIn.value.trim().split(/\s+/)[0] || "Your brand"; if (REAL) w = K.shortName(nameIn.value.trim() || "Your business");
      $$("[data-concept-word]", wrap).forEach(function (n) { n.textContent = w; });
      $(".shape-mono", wrap).textContent = w.charAt(0).toUpperCase();
      if (nameIn.value.trim()) fieldError(nameIn, "");
    });
    if (nameIn.value !== nameIn.defaultValue) nameIn.dispatchEvent(new Event("input"));
    Object.keys(FORM).forEach(function (n) { FORM[n].addEventListener("change", function () { if (REAL) { if (nameIn.value.trim() && nameIn.value.trim() !== bizName() && saveName(nameIn.value.trim())) toast("Business name saved"); return; } if (nameIn.value.trim()) keep(); }); });
    $("[data-logo-form]").addEventListener("submit", function (e) { e.preventDefault(); });
    if (regen) regen.addEventListener("click", function () {
      if (!nameIn.value.trim()) { fieldError(nameIn, nameIn.getAttribute("data-msg-required")); nameIn.focus(); return; }
      if (keep()) toast("Description saved. New concepts start once the AI service is connected. No credit was used.");
    });
    $("[data-logo-apply]").addEventListener("click", function () {
      var c = selected(); if (!c) { toast("Pick a concept first"); return; }
      if (!nameIn.value.trim()) { fieldError(nameIn, nameIn.getAttribute("data-msg-required")); nameIn.focus(); return; }
      var label = "Concept " + c.getAttribute("data-concept") + " · " + c.getAttribute("data-concept-name"), name = nameIn.value.trim();
      if (!save({ concept: { n: +c.getAttribute("data-concept"), name: c.getAttribute("data-concept-name") }, logo: null, logoName: null, logoUse: null,
        name: REAL ? load().name : name === K.DEFAULTS.name ? null : name, wordmark: $("[data-logo-wordmark]").checked ? null : false })) return;
      if (REAL) { if (!saveName(name)) return; realHeader(load()); }
      toast(label + " is now your logo", { action: "View", onAction: function () { window.location.href = "br-01-brand.html"; } });
    });
  }

  /* ---- Colours (BR-03) ---------------------------------------------------- */
  function tileData() {
    return $$("[data-colour]").map(function (t) { return { hex: t.getAttribute("data-hex"), name: $("[data-colour-name]", t).textContent }; });
  }
  var asDrawn = null;
  function recomputeContrast() {
    var cols = tileData(), worst = 99, fails = 0, rows = $$("[data-contrast]"), plain = !REAL && cols.every(function (c, i) { return c.hex.toUpperCase() === K.DEFAULTS.colours[i].hex && c.name === K.DEFAULTS.colours[i].name; });
    if (!asDrawn) asDrawn = rows.map(function (x) { return [x.firstElementChild.textContent, $("[data-contrast-badge]", x).textContent]; });
    if (plain) { rows.forEach(function (x, i) { x.firstElementChild.textContent = asDrawn[i][0]; setBadge($("[data-contrast-badge]", x), asDrawn[i][1], "success"); }); setBadge($("[data-contrast-all]"), "All pass", "success"); return; }
    $$("[data-contrast]").forEach(function (row) {
      var p = row.getAttribute("data-contrast").split(",");
      var fg = p[0] === "w" ? "#FFFFFF" : cols[+p[0]].hex, bg = cols[+p[1]].hex, r = ratio(fg, bg), g = grade(r);
      row.firstElementChild.textContent = (p[0] === "w" ? "White" : cols[+p[0]].name) + " on " + cols[+p[1]].name;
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
  function persistColours() {
    var c = tileData(), same = !REAL && c.every(function (x, i) { return x.hex.toUpperCase() === K.DEFAULTS.colours[i].hex && x.name === K.DEFAULTS.colours[i].name; });
    save({ colours: same ? null : c }); if (REAL && $("[data-colours-keep]")) { $("[data-colours-keep]").remove(); setBadge($('.card[aria-label="Palette"] .badge'), "5 colours", "info"); } syncPalettes();
  }
  // One badge says which palette is in use; every other one can be applied
  function syncPalettes() {
    var now = tileData().map(function (c) { return c.hex.toUpperCase(); }).join(), list = $("[data-palette]"), lp = load().logoPalette, own = $("[data-palette-own]");
    if (!list) return;
    if (lp && !own) {
      own = document.createElement("div"); own.className = "palette-option"; own.setAttribute("data-palette-own", ""); own.setAttribute("data-palette-name", "From your logo");
      own.innerHTML = '<svg class="palette-option__dots" width="116" height="28" viewBox="0 0 116 28" aria-hidden="true">' + [14, 36, 58, 80, 102].map(function (x) { return '<circle cx="' + x + '" cy="14" r="14"/>'; }).join("") + '</svg><span class="t-body-m-medium palette-option__name">From your logo</span><span data-palette-current></span>';
      list.parentNode.appendChild(own);
    }
    if (lp) { own.setAttribute("data-palette", lp.join()); $$("circle", own).forEach(function (c, i) { c.setAttribute("fill", lp[i]); }); }
    var hit = false;
    $$("[data-palette]").forEach(function (o) {
      var on = !hit && (!REAL || !!load().colours) && o.getAttribute("data-palette").toUpperCase() === now, old = $("[data-palette-current], [data-palette-apply]", o), el; if (on) hit = true;
      if (!old) return;
      if (o.getAttribute("data-palette-name") === "Current") $(".palette-option__name", o).textContent = on ? "Current" : "Original";
      if (old.hasAttribute("data-palette-current") && old.className && on || old.hasAttribute("data-palette-apply") && !on) return;
      el = document.createElement(on ? "span" : "button");
      if (on) { el.className = "badge badge--success"; el.setAttribute("data-palette-current", ""); el.textContent = "Current"; }
      else { el.className = "btn btn--secondary btn--md"; el.type = "button"; el.setAttribute("data-palette-apply", ""); el.textContent = "Apply"; }
      old.replaceWith(el);
    });
  }
  window.BrandPalettes = syncPalettes;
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
    document.addEventListener("click", function (e) { if (!e.target.closest("[data-colours-keep]")) return; var was = load(); persistColours(); toast("Colours saved", { action: "Undo", onAction: restore(was) }); });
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
      var was = load(); changes.forEach(function (c) { setTile(c.k, c.hex, c.name); }); recomputeContrast(); persistColours();
      toast(changes.length === 1 ? changes[0].name + " colour updated to " + changes[0].hex : changes.length + " colours updated", { action: "Undo", onAction: REAL ? restore(was) : function () {
        changes.forEach(function (c) { setTile(c.k, c.prevHex, c.prevName); $("[data-colour-hex]", $('[data-colour="' + c.k + '"]')).textContent = c.prevLabel; });
        recomputeContrast(); persistColours();
      } });
    });
    dlg.addEventListener("close", function () { $$("[data-colour]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); }); });

    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-palette-apply]"); if (!b) return;
      var opt = b.closest("[data-palette]"), hexes = opt.getAttribute("data-palette").split(",");
      var before = $$("[data-colour]").map(function (t) { return [t.getAttribute("data-hex"), $("[data-colour-hex]", t).textContent]; });
      function apply(list, labels) { list.forEach(function (h, i) { setTile(i, h); if (labels) $("[data-colour-hex]", $('[data-colour="' + i + '"]')).textContent = labels[i]; }); recomputeContrast(); persistColours(); }
      var was = load(); apply(hexes);
      toast(opt.getAttribute("data-palette-name") + " palette applied", { action: "Undo", onAction: REAL ? restore(was) : function () { apply(before.map(function (x) { return x[0]; }), before.map(function (x) { return x[1]; })); } });
    });
  }

  /* ---- Typography (BR-04) ------------------------------------------------- */
  function initType() {
    var pairs = $("[data-pairs]"); if (!pairs) return;
    var hs = $("[data-font-heading]"), bs = $("[data-font-body]");
    function sync(h, b) {
      if (REAL) { h = h || K.DEFAULTS.fonts[0]; b = b || K.DEFAULTS.fonts[1]; setBadge($('.card[aria-label="Type pairing"] .badge'), "2 fonts", "info"); }
      hs.value = h; bs.value = b; applyFonts(h, b); save({ fonts: !REAL && h === "Bricolage Grotesque" && b === "Geist" ? null : [h, b] });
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
      var was = load(); sync(v[0], v[1]);
      toast($(".t-body-m-medium", p).textContent + " applied", { action: "Undo", onAction: REAL ? restore(was) : function () { sync(prev[0], prev[1]); } });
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
  var POSTS = K.POSTS;
  var SAMPLES = REAL ? [] : REWRITES.shorter.concat(REWRITES.friendlier, REWRITES.regenerate, K.DEFAULTS.description);
  function initVoice() {
    var desc = $("[data-voice-desc]"); if (!desc) return;
    var counter = $("[data-char-count]"), avoid = $("[data-voice-avoid]"), turn = {};
    function count() { var n = desc.value.length, max = +desc.getAttribute("maxlength"); counter.textContent = n + " / " + max; counter.classList.toggle("is-over", n >= max); }
    function checkAvoid() {
      var words = avoid.value.split(",").map(function (w) { return w.trim().toLowerCase(); }).filter(Boolean), both = (desc.value + " " + $("[data-voice-tagline]").value).toLowerCase();
      var hit = words.filter(function (w) { return both.indexOf(w) > -1; })[0];
      if (!desc.value.trim()) return fieldError(desc, desc.getAttribute("data-msg-required"));
      fieldError(desc, hit ? "“" + hit + "” is on your words to avoid list." : "");
    }
    desc.addEventListener("input", function () { count(); checkAvoid(); });
    desc.addEventListener("change", function () { if (desc.value.trim() && save({ description: desc.value })) { badge(); toast("Description saved"); } });
    function badge() { var b = $("[data-desc-badge]"), own = SAMPLES.indexOf(desc.value) < 0; setBadge(b, own ? "Your text" : desc.value === K.DEFAULTS.description ? "AI drafted" : "Sample text", own ? "neutral" : "info"); }
    avoid.addEventListener("input", checkAvoid);
    [["use", "[data-voice-use]"], ["avoid", "[data-voice-avoid]"], ["level", "[data-voice-level]"]].forEach(function (f) {
      var el = $(f[1]), s = load(); if (s[f[0]] !== undefined) el.value = s[f[0]];
      el.addEventListener("change", function () { var p = {}; p[f[0]] = el.value.trim(); if (save(p)) toast(f[0] === "level" ? "Reading level set to " + el.value : "Voice saved"); });
    });
    var tag = $("[data-voice-tagline]");
    tag.addEventListener("input", function () { if (tag.value.trim()) fieldError(tag, ""); checkAvoid(); });
    tag.addEventListener("change", function () {
      if (!tag.value.trim()) return fieldError(tag, tag.getAttribute("data-msg-required"));
      save({ tagline: tag.value.trim() }); toast("Tagline saved");
    });
    document.addEventListener("click", function (e) {
      var r = e.target.closest("[data-rewrite]"); if (!r) return;
      var k = r.getAttribute("data-rewrite"), prev = desc.value, next, label;
      if (SAMPLES.indexOf(prev) > -1) {
        // Known sample text: step through the stored samples
        var set = REWRITES[k]; next = set[(turn[k] || 0) % set.length]; turn[k] = (turn[k] || 0) + 1;
        if (next === prev) next = set[turn[k]++ % set.length];
        label = { shorter: "Shorter sample used", friendlier: "Friendlier sample used", regenerate: "Another sample used" }[k];
      } else if (k === "shorter") {
        next = (prev.trim().match(/^[\s\S]*?[.!?](?=\s|$)/) || [prev.trim()])[0];
        if (next && next === prev.trim()) { toast("It’s already one sentence."); return; }
        if (!next) { toast("Write a description first."); return; } label = "Kept the first sentence";
      } else { toast("Rewriting your own text starts once the AI service is connected. Nothing changed."); return; }
      var set2 = function (v) { desc.value = v; count(); checkAvoid(); save({ description: v === K.DEFAULTS.description ? null : v }); badge(); };
      set2(next); toast(label, { action: "Undo", onAction: function () { set2(prev); } });
    });
    var traits = $("[data-traits]"), post = $("[data-voice-post]");
    var kt = load().traits;
    if (kt) { $$("[data-trait]", traits).forEach(function (t) { var on = kt.indexOf(t.getAttribute("data-trait")) > -1; t.setAttribute("aria-pressed", on ? "true" : "false"); setBadge(t, t.getAttribute("data-trait"), on ? "attention" : "neutral"); }); post.textContent = K.kit().post || NOTRAIT; }
    if (load().description) { desc.value = load().description; count(); badge(); }
    if (load().tagline) tag.value = load().tagline;
    if (load().avoid || load().description || load().tagline) checkAvoid();
    traits.addEventListener("click", function (e) {
      var t = e.target.closest("[data-trait]"); if (!t) return;
      var on = t.getAttribute("aria-pressed") === "true";
      if (!on && $$('[data-trait][aria-pressed="true"]', traits).length >= 3) { toast("Choose up to three traits. Turn one off first."); return; }
      t.setAttribute("aria-pressed", on ? "false" : "true");
      setBadge(t, t.getAttribute("data-trait"), on ? "neutral" : "attention");
      var picked = $$('[data-trait][aria-pressed="true"]', traits).map(function (x) { return x.getAttribute("data-trait"); });
      post.textContent = POSTS[picked[picked.length - 1]] || (REAL ? NOTRAIT : POSTS.Minimal);
      save({ traits: picked });
    });
  }

  /* ---- Full guide preview: the same pages the PDF holds ------------------- */
  function initPreview(keys, getPDF) {
    var open = $("[data-guide-preview]"); if (!open) return;
    var d = document.createElement("dialog"), pages = [], at = 0;
    d.className = "dialog dialog--guide"; d.id = "guide-dialog"; d.setAttribute("aria-labelledby", "guide-title");
    d.innerHTML = '<div class="dialog__text"><h2 class="t-title-m" id="guide-title">Brand guide</h2><p class="dialog__desc" aria-live="polite" data-gp-count></p></div><div class="guide-view" data-gp-view></div>' +
      '<div class="dialog__actions guide-view__actions"><button class="btn btn--secondary" type="button" data-gp-step="-1">Previous</button><button class="btn btn--secondary" type="button" data-gp-step="1">Next</button><span class="guide-page__spacer"></span><button class="btn btn--white" type="button" data-dialog-close>Close</button><button class="btn btn--dark" type="button" data-gp-pdf>Download PDF</button></div>';
    document.body.appendChild(d); App.init(d);
    function show() {
      var p = pages[at], v = $("[data-gp-view]", d); v.textContent = ""; v.appendChild(p.canvas);
      p.canvas.setAttribute("role", "img"); p.canvas.setAttribute("aria-label", p.texts.map(function (t) { return t.t; }).join(". "));
      $("[data-gp-count]", d).textContent = "Page " + (at + 1) + " of " + pages.length + " · " + p.title;
      $('[data-gp-step="-1"]', d).disabled = at === 0; $('[data-gp-step="1"]', d).disabled = at === pages.length - 1;
    }
    function step(n) { if (pages[at + n]) { at += n; show(); } }
    open.addEventListener("click", function () { busy(open, function () { return K.guide(keys()).then(function (p) { pages = p; at = 0; show(); App.openDialog("guide-dialog", open); }); }); });
    d.addEventListener("click", function (e) { var b = e.target.closest("[data-gp-step]"); if (b) step(+b.getAttribute("data-gp-step")); });
    d.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); });
    $("[data-gp-pdf]", d).addEventListener("click", function (e) { busy(e.currentTarget, getPDF); });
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
    function keys() { return $$("[data-guide-section]:checked", card).map(function (c) { return c.getAttribute("data-guide-section"); }); }
    function none() { if (sections()) return false; toast("Turn on at least one section to export"); return true; }
    function getPDF() {
      return K.guide(keys()).then(function (p) { App.downloadFile("brand-guide.pdf", K.pdf(p), "application/pdf"); toast("Downloaded brand-guide.pdf · " + p.length + (p.length === 1 ? " page" : " pages")); });
    }
    function notes(k) { return "Description\n" + k.description + "\n\nTagline\n" + k.tagline + "\n\nVoice\n" + k.traits.join(", ") + "\n\nWords to use\n" + k.use + "\n\nWords to avoid\n" + k.avoid + "\n\nReading level\n" + k.level + "\n"; }
    function getZIP() {
      var on = keys(), has = function (n) { return on.indexOf(n) > -1; }, k = K.kit(), files = [];
      return K.pack().then(function (all) {
        all.forEach(function (f) { var logo = /^(logo|favicon)/.test(f.name); if (has(logo ? "logos" : "assets")) files.push({ name: (logo ? "logos/" : "assets/") + f.name, data: f.data }); });
        if (has("colours")) files.push({ name: "colours-and-fonts.css", data: ":root {\n" + k.colours.map(function (c, i) { return "  --brand-" + ["primary", "accent", "warm", "calm", "fresh"][i] + ": " + c.hex + "; /* " + c.name.replace(/\*\//g, "") + " */"; }).join("\n") + '\n  --brand-heading: "' + k.fonts[0] + '", sans-serif;\n  --brand-body: "' + k.fonts[1] + '", sans-serif;\n}\n' });
        if (has("voice")) files.push({ name: "voice.txt", data: notes(k) });
        return has("source") ? K.logoSVGs() : [];
      }).then(function (src) { files = files.concat(src); return fmt.value === "both" ? K.guide(on) : null; }).then(function (p) {
        if (p) files.unshift({ name: "brand-guide.pdf", data: K.pdf(p) });
        App.downloadZIP("brand-guide.zip", files); toast("Downloaded brand-guide.zip · " + files.length + (files.length === 1 ? " file" : " files"));
      });
    }
    var saved = load().guide;
    if (saved) { fmt.value = saved.format; $$("[data-guide-section]", card).forEach(function (c) { c.checked = saved.sections.indexOf(c.getAttribute("data-guide-section")) > -1; }); }
    card.addEventListener("change", function (e) { if (e.target.matches("[data-guide-section], [data-guide-format]")) { refresh(); save({ guide: { format: fmt.value, sections: keys() } }); } });
    pdf.addEventListener("click", function () { if (!none()) busy(pdf, getPDF); });
    zip.addEventListener("click", function () { if (!none()) busy(zip, getZIP); });
    var all = $("[data-guide-export-all]");
    if (all) all.addEventListener("click", function () { if (!none()) busy(all, fmt.value === "pdf" ? getPDF : getZIP); });
    initPreview(keys, getPDF);
    var link = $("[data-guide-link]");
    if (link) link.addEventListener("click", function () {
      var done = function () { toast("Link copied. The page opens once your site is published."); }, input = $("#gd-link");
      var hand = function () { input.focus(); input.select(); try { document.execCommand("copy"); done(); } catch (e) { toast("Select the link and copy it."); } };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText("https://" + input.value).then(done, hand); else hand();
    });
    refresh();
  }

  /* ---- Boot ---------------------------------------------------------------- */
  function boot() {
    var s = load();
    if (REAL) realPage();
    applyKit(s);
    initUpload(); initLogo(); initColours(); initType(); initVoice(); initGuide();
    if (s.fonts) { var hs = $("[data-font-heading]"); if (hs) { hs.value = s.fonts[0]; $("[data-font-body]").value = s.fonts[1]; $$("[data-pair]").forEach(function (p) { p.setAttribute("aria-checked", p.getAttribute("data-pair") === s.fonts.join("|") ? "true" : "false"); }); var cur = $("[data-pair-current]"), m = $('[data-pair][aria-checked="true"]'); if (cur && m) m.appendChild(cur); else if (cur && !m) cur.remove(); } }
    $$("[data-pref]").forEach(function (t) { if (s[t.getAttribute("data-pref")] === false) t.checked = false; });
    if ((REAL || s.colours) && $("[data-contrast]")) recomputeContrast();
    if ((REAL || s.colours || s.logoPalette) && $("[data-palette]")) syncPalettes();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
