/* ==========================================================================
   growth.js: Growth module behaviour (GR-01 .. GR-14). Load after app.js.
   Everything is wired by data attributes; each block exits early when its
   markup is not on the page.

   Saved work ............ localStorage "ax-growth" {v:1, seo, keywords, prompts, replies, requests, auto,
                           listings, gbp, photos, hours, posts, work}. Nothing saved = the Figma content.
                           Blog posts live in js/growth-blog.js (list, calendar and editor share one record per post).
   Stat graphics ......... [data-dot-cols][data-tip], [data-heat-grid], [data-score-bar]
   Cross-page toast ...... ?gr_toast=Message shows a toast once, then is removed
   GR-01 ................. [data-gr-scan], page scores follow saved SEO
   GR-02 ................. form[data-gr-seo]: live Google preview [data-serp], counters
                           [data-count-for][data-max], checks [data-check], score
   GR-03 / GR-12 ......... [data-gr-suggest-add], [data-gr-track], [data-gr-untrack], form[data-gr-add-keywords],
                           [data-gr-export="keywords"]
   GR-04 ................. [data-gr-runcheck], [data-gr-answer], [data-gr-prompts]
   GR-05 / GR-11 ......... [data-gr-chart] + [data-gr-period] dropdown (7/14/28 days), [data-gr-export="search|blog"]
   GR-06 / GR-13 ......... [data-gr-reply], [data-gr-replied], [data-gr-rating] filters, form[data-gr-request]
   GR-07 / GR-14 ......... [data-gr-listing], [data-gr-sync], [data-gr-profile], [data-gr-gbp-connect], [data-gr-photos]
   ========================================================================== */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  // A real account's Undo puts a whole saved list back, so only the newest one stays on offer
  function toast(msg, opts) { if (REAL && opts && opts.action) $$(".toast__action").forEach(function (b) { b.remove(); }); if (window.App && App.toast) App.toast(msg, opts); }
  function go(href, msg) { window.location.href = href + (msg ? (href.indexOf("?") > -1 ? "&" : "?") + "gr_toast=" + encodeURIComponent(msg) : ""); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var params = new URLSearchParams(window.location.search);

  var ACC = window.AllinaxAccount, REAL = !!(ACC && ACC.real);   // a real account's pages are drawn by js/growth-live.js

  /* ---- Saved work -------------------------------------------------------- */
  var KEY = "ax-growth", S = {};
  try { S = JSON.parse(localStorage.getItem(KEY)) || {}; if (S.v !== 1) S = {}; } catch (e) { S = {}; }
  S.v = 1;
  function keep() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
    catch (e) { toast("This browser’s storage is full, so the change was not kept. Try smaller images."); return false; }
  }
  function settings() { try { return JSON.parse(localStorage.getItem("ax-settings")) || {}; } catch (e) { return {}; } }
  function today() { var d = new Date(); return d.getDate() + " " + MONTHS[d.getMonth()]; }
  // One dialog per id, built from the shared dialog component
  function dialog(id, title, body, actions, opener) {
    var d = document.getElementById(id);
    if (!d) { d = document.createElement("dialog"); d.id = id; d.className = "dialog dialog--wide dialog--gr"; d.setAttribute("aria-labelledby", id + "-title"); document.body.appendChild(d); App.init(d); }
    d.innerHTML = '<div class="dialog__text"><h2 class="t-title-m" id="' + id + '-title">' + esc(title) + "</h2></div>" + body + '<div class="dialog__actions">' + actions + "</div>";
    App.openDialog(id, opener); return d;
  }
  function ask(title, text, label, yes, opener) {
    var d = dialog("gr-ask", title, '<p class="dialog__desc">' + esc(text) + "</p>", '<button class="btn btn--white" type="button" data-dialog-close>Cancel</button><button class="btn btn--dark" type="button" data-gr-yes>' + esc(label) + "</button>", opener);
    $("[data-gr-yes]", d).addEventListener("click", function () { App.closeDialog(d); yes(); });
  }
  window.Growth = { $: $, $$: $$, S: S, keep: keep, toast: toast, esc: esc, go: go, dialog: dialog, ask: ask, params: params, REAL: REAL, settings: settings };

  /* ---- Stat graphics --------------------------------------------------- */
  var DOTS = [4, 6, 5, 7, 6, 9, 8, 7, 9, 11, 9, 8, 10, 11];
  function renderDots(el) {
    var h = "";
    DOTS.forEach(function (n, i) { h += '<span class="dot-cols__col" style="left:' + (3.3 + 10 * i) + 'px;height:' + (n * 6 - 2.6) + 'px"></span>'; });
    var tip = el.getAttribute("data-tip");
    if (tip) h += '<span class="dot-cols__tip" style="left:104px">' + esc(tip) + "</span>";
    el.innerHTML = h;
  }
  var HEAT = ["12341x3412", "23x123x123", "341xx41x34", "4123xx23x1"];
  function renderHeat(el) {
    var h = "";
    HEAT.forEach(function (row, r) {
      row.split("").forEach(function (c, i) { h += '<span class="heat-grid__cell heat-grid__cell--' + c + '" style="left:' + (2 + 13.2 * i).toFixed(1) + 'px;top:' + (8 + 14 * r) + 'px"></span>'; });
    });
    el.innerHTML = h;
  }
  function renderHatch(bar) {
    if ($(".score-bar__hatch", bar)) return;
    var w = bar.offsetWidth || 780, frag = "";
    // +176: room for the bar to grow when the sidebar collapses (overflow is clipped)
    for (var x = -30; x < w + 176; x += 8) frag += '<span class="score-bar__hatch" style="left:' + x + 'px;top:-2.35px"></span>';
    bar.insertAdjacentHTML("afterbegin", frag);
  }

  /* ---- GR-01 Run new scan ---------------------------------------------- */
  function initScan() {
    var b = $("[data-gr-scan]"); if (!b) return;
    b.addEventListener("click", function () { toast("A new scan starts once the scan service is connected. Scores here follow the SEO changes you save."); });
    var seo = S.seo || {}, missing = Object.keys(PAGES).filter(function (n) { return !pageData(n).desc; }).length;
    $$(".gr-scores > div").forEach(function (row) {
      var n = $(".row-table__name", row).textContent, p = seo[n]; if (!p) return;
      var sc = seoScore(n, p), g = grade(sc), bar = $(".score-bar", row), fill = $(".score-bar__fill", row), badge = $(".badge", row);
      bar.className = "score-bar" + (g[0] === "Fair" ? " score-bar--fair" : g[0] === "Poor" ? " score-bar--poor" : "");
      fill.style.width = sc + "%"; fill.textContent = sc + "% " + g[0]; bar.setAttribute("aria-label", n + ": " + sc + "% " + g[0]);
      badge.className = "badge badge--" + (p.index === false ? "neutral" : g[1]); badge.textContent = p.index === false ? "Hidden from Google" : sc + " / 100";
    });
    var left = 4 - (3 - missing), main = $("[data-gr-fixes] .row-table__main"), tip = $(".tip-card h2");
    if (missing < 3 && main) {
      var t = left + (left === 1 ? " page" : " pages"); main.textContent = "Add meta descriptions to " + t; tip.textContent = "Your fastest win: add meta descriptions to " + t;
      var next = Object.keys(PAGES).filter(function (n) { return !pageData(n).desc; })[0];
      if (next) { $("[data-gr-fixes] a").href = "gr-02-page.html?page=" + next; $(".tip-card a").href = "gr-02-page.html?page=" + next + "&ai=1"; }
    }
  }

  /* ---- GR-02 Page SEO editor ------------------------------------------- */
  // Services is the designed page; the others are example content (not in Figma).
  var PAGES = {
    Home: { title: "AllinaX Studio | Skincare studio in Austin", desc: "Facials, peels and organic skincare in Austin. Book a visit or shop our face oils online.", url: "allinax.studio", kw: "skincare studio Austin", share: "AllinaX Studio", base: 88, sug: "Calm, caring skincare in Austin. Book a facial or shop our face oils online." },
    Services: { title: "Skincare treatments and facials | AllinaX Studio", desc: "Gentle facials, peels and skincare plans in Austin. Book online in under a minute.", url: "allinax.studio/services", kw: "facial in Austin", share: "Skincare treatments and facials", base: 74, sug: "Gentle facials, peels and skincare plans in Austin. Book online in under a minute and visit our calm studio." },
    Shop: { title: "Shop organic face oil and skincare | AllinaX Studio", desc: "", url: "allinax.studio/shop", kw: "organic face oil", share: "Shop AllinaX skincare", base: 61, sug: "Shop organic face oils and gentle skincare, made for every skin type. Free shipping over $50." },
    About: { title: "About AllinaX Studio", desc: "", url: "allinax.studio/about", kw: "skincare studio Austin", share: "About AllinaX Studio", base: 52, sug: "Meet the team behind AllinaX Studio, a calm skincare studio on Willow Street in Austin." },
    Contact: { title: "Contact", desc: "", url: "allinax.studio/contact", kw: "facial in Austin", share: "Contact AllinaX Studio", base: 38, sug: "Find AllinaX Studio in Austin. See opening hours, directions, phone and email, or book online." }
  };
  if (REAL) Object.keys(PAGES).forEach(function (n) { PAGES[n] = { title: "", desc: "", url: "", kw: "", share: "", base: 0, sug: "" }; });
  function pageData(n) { return Object.assign({}, PAGES[n], (S.seo || {})[n]); }
  function grade(n) { return n >= 70 ? ["Good", "success"] : n >= 50 ? ["Fair", "attention"] : ["Poor", "danger"]; }
  // The three checks that can run in the browser: title length, description length, keyword in title
  function seoChecks(d) {
    var tl = d.title.trim().length, dl = d.desc.trim().length, t = d.title.toLowerCase(), words = d.kw.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 3; });
    return {
      "title-len": tl >= 30 && tl <= 60 ? ["success", "Good"] : tl === 0 ? ["danger", "Missing"] : ["attention", tl < 30 ? "Too short" : "Too long"],
      "desc-len": dl >= 50 && dl <= 160 ? ["success", "Good"] : dl === 0 ? ["danger", "Missing"] : ["attention", dl < 50 ? "Too short" : "Too long"],
      "kw-title": words.length && words.some(function (w) { return t.indexOf(w) > -1; }) ? ["success", "Good"] : ["attention", "Missing"]
    };
  }
  function passed(d) { var c = seoChecks(d); return Object.keys(c).filter(function (k) { return c[k][0] === "success"; }).length; }
  function seoScore(n, d) { return Math.max(0, Math.min(100, PAGES[n].base + 9 * (passed(d) - passed(PAGES[n])))); }
  function initSeo() {
    var form = $("form[data-gr-seo]"); if (!form) return;
    var f = { page: $("#seo-page"), title: $("#seo-title"), desc: $("#seo-desc"), url: $("#seo-url"), kw: $("#seo-kw"), share: $("#seo-share") };
    var idx = $("#seo-index"), extra = { "kw-para": "Missing", alt: "2 missing", links: "Missing" };
    if (REAL) {
      ["kw-para", "alt", "links"].forEach(function (k) { $('[data-check="' + k + '"]', form).parentNode.remove(); });
      f.url.required = f.desc.required = false; form.querySelectorAll("input, textarea").forEach(function (x) { if (x.type !== "checkbox" && x.type !== "file") x.value = x.defaultValue = ""; }); f.url.placeholder = "yourname.com/page"; f.url.closest(".field").insertAdjacentHTML("beforeend", '<p class="field__hint">Leave it empty until your page is published.</p>');
      $(".t-title-s", $("[data-score-badge]").closest(".card")).textContent = "Page checks"; if (!params.get("page")) f.page.value = "Home";
    }
    function setBadge(el, kind, text) { el.className = "badge badge--" + kind; el.textContent = text; }
    function update() {
      $$("[data-count-for]", form).forEach(function (c) {
        var inp = document.getElementById(c.getAttribute("data-count-for")), max = +c.getAttribute("data-max");
        c.textContent = inp.value.length + " / " + max; c.classList.toggle("is-over", inp.value.length > max);
      });
      var url = f.url.value.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
      $('[data-serp="url"]').textContent = url.split("/").join(" › ") || (REAL ? "Not published yet" : "allinax.studio");
      $('[data-serp="title"]').textContent = f.title.value.trim() || "Add a page title";
      $('[data-serp="desc"]').textContent = f.desc.value.trim() || "Google will pick text from your page. Add a description to control what people see.";
      var now = { title: f.title.value, desc: f.desc.value, kw: f.kw.value }, res = seoChecks(now);
      if (!REAL) res["kw-para"] = ["attention", extra["kw-para"]]; if (!REAL) { res.alt = ["attention", extra.alt]; res.links = ["danger", extra.links]; }
      var good = 0;
      Object.keys(res).forEach(function (k) { var el = $('[data-check="' + k + '"]', form); setBadge(el, res[k][0], res[k][1]); if (res[k][0] === "success") good++; });
      if (REAL) { setBadge($("[data-score-badge]"), good === 3 ? "success" : "attention", good + " of 3"); $("[data-score-text]").textContent = good === 3 ? "All checks pass." : (3 - good) + (good === 2 ? " check" : " checks") + " left."; return; }
      var score = seoScore(f.page.value, now), left = 6 - good, gr = grade(score);
      setBadge($("[data-score-badge]"), gr[1], score + " / 100");
      $("[data-score-text]").textContent = gr[0] + ", " + (left ? left + (left === 1 ? " check" : " checks") + " left." : "all checks pass.");
    }
    function load(name) {
      if (!PAGES[name]) return;
      var d = pageData(name); idx.checked = d.index !== false;
      f.title.value = d.title; f.desc.value = d.desc; f.url.value = d.url; f.kw.value = d.kw; f.share.value = d.share;
      form._dirty = false; update();
    }
    form.addEventListener("input", function () { form._dirty = true; update(); });
    f.page.addEventListener("change", function () {
      var next = f.page.value, move = function () { f.page.value = form._page = next; load(next); };
      if (!form._dirty) return move();
      f.page.value = form._page; ask("Discard your changes?", "The changes to " + form._page + " have not been saved.", "Discard changes", move, f.page);
    });
    var want = params.get("page");
    if (want && PAGES[want]) f.page.value = want;
    form._page = f.page.value; if (REAL || want && PAGES[want] || (S.seo || {})[form._page]) load(form._page);
    var leave = $("[data-gr-discard]");
    leave.addEventListener("click", function (e) { if (!form._dirty) return; e.preventDefault(); ask("Discard your changes?", "The changes to " + form._page + " have not been saved.", "Discard changes", function () { window.location.href = leave.href; }, leave); });
    if (params.get("ai") && !REAL) {
      setTimeout(function () {
        if (!f.desc.value.trim() || f.page.value === "Services") {
          var old = f.desc.value;
          f.desc.value = PAGES[f.page.value].sug;
          form._dirty = true; update(); f.desc.focus();
          toast("Sample description added. AI writing starts once the AI service is connected.", { action: "Undo", onAction: function () { f.desc.value = old; update(); } });
        }
      }, 300);
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = null;
      [f.title, f.desc, f.url].forEach(function (c) {
        var msg = c.value.trim() || REAL && c !== f.title ? "" : c.getAttribute("data-label") + " is required.";
        App.fieldError(c, msg); if (msg && !bad) bad = c;
      });
      if (bad) { bad.focus(); return; }
      S.seo = S.seo || {};
      S.seo[f.page.value] = { title: f.title.value.trim(), desc: f.desc.value.trim(), url: f.url.value.trim(), kw: f.kw.value.trim(), share: f.share.value.trim(), index: idx.checked };
      if (keep()) go("gr-01-seo.html", "SEO saved for " + f.page.value);
    });
    update();
  }

  /* ---- GR-03 Keywords / GR-12 Add keywords ------------------------------ */
  function initKeywords() {
    var tracked = $("#tracked-list"); if (!tracked) return;
    var countEl = $("[data-gr-tracked]"), total = 24, sugList = $("#suggested-list");
    // Totals start from the sample numbers, not the page text: the number may still be counting up
    function setCount(n) {
      total = n;
      countEl.textContent = n;
      var tip = $(".dot-cols__tip", countEl.closest(".stat-card")); if (tip) tip.textContent = n;
    }
    function has(k) { return $$("[data-keyword]", tracked).some(function (r) { return r.getAttribute("data-keyword").toLowerCase() === k.toLowerCase(); }); }
    var K = S.keywords = S.keywords || { added: [], daily: [] };
    function store(k, vol, page, loc) { K.added = K.added.filter(function (x) { return x.k !== k; }); K.added.push({ k: k, vol: vol || null, page: page || null, loc: loc || null }); keep(); }
    function forget(k) { K.added = K.added.filter(function (x) { return x.k !== k; }); keep(); }
    function sugRow(k) { return $$("[data-suggestion]", sugList).filter(function (x) { return x.getAttribute("data-suggestion").toLowerCase() === k.toLowerCase(); })[0]; }
    function paintDaily(b) { var on = K.daily.indexOf(b.closest("[data-keyword]").getAttribute("data-keyword")) > -1; b.setAttribute("aria-pressed", on ? "true" : "false"); b.textContent = on ? "Tracking" : "Track"; }
    function addRow(k, vol) {
      var row = document.createElement("div");
      row.setAttribute("data-keyword", k); row.className = "is-new";
      row.innerHTML = '<span class="row-table__main">' + esc(k) + '</span><span class="row-table__meta">' + (vol ? esc(vol) + " / month" : "Volume pending") + '</span><span class="row-table__meta">Position –</span><span class="badge badge--neutral">New</span><button class="btn btn--white btn--md" type="button" data-gr-untrack aria-label="Stop tracking ' + esc(k) + '">Remove</button>';
      tracked.insertBefore(row, tracked.firstChild);
      return row;
    }
    function syncSugEmpty() { var e = $("[data-gr-sug-empty]"); if (e) e.hidden = $$("[data-suggestion]", sugList).some(function (r) { return !r.hidden; }); }
    document.addEventListener("click", function (e) {
      var add = e.target.closest("[data-gr-suggest-add]");
      if (add) {
        var srow = add.closest("[data-suggestion]"), k = srow.getAttribute("data-suggestion");
        var row = addRow(k, srow.getAttribute("data-volume")); srow.hidden = true; syncSugEmpty();
        setCount(total + 1); store(k, srow.getAttribute("data-volume"));
        toast("“" + k + "” is now tracked", { action: "Undo", onAction: function () { row.remove(); forget(k); srow.hidden = false; syncSugEmpty(); setCount(total - 1); } });
        return;
      }
      var tr = e.target.closest("[data-gr-track]");
      if (tr) {
        var name = tr.closest("[data-keyword]").getAttribute("data-keyword"), on = K.daily.indexOf(name) > -1;
        K.daily = on ? K.daily.filter(function (x) { return x !== name; }) : K.daily.concat(name);
        if (keep()) { paintDaily(tr); toast(on ? "Daily rank checks off for “" + name + "”" : "“" + name + "” is set for daily rank checks. They start once search data is connected."); }
        return;
      }
      var un = e.target.closest("[data-gr-untrack]");
      if (un) {
        var urow = un.closest("[data-keyword]"), kw = urow.getAttribute("data-keyword"), was = K.added.filter(function (x) { return x.k === kw; })[0], sg = sugRow(kw), nextRow = urow.nextSibling;
        urow.remove(); forget(kw); if (sg) sg.hidden = false; syncSugEmpty(); setCount(total - 1);
        toast("“" + kw + "” is no longer tracked", { action: "Undo", onAction: function () { tracked.insertBefore(urow, nextRow); K.added.push(was); keep(); if (sg) sg.hidden = true; syncSugEmpty(); setCount(total + 1); } });
        return;
      }
      var ex = e.target.closest('[data-gr-export="keywords"]');
      if (ex) {
        var rows = $$("[data-keyword]", tracked).map(function (x) {
          var k = x.getAttribute("data-keyword"), m = $$(".row-table__meta", x), a = K.added.filter(function (y) { return y.k === k; })[0];
          return [k, /\d/.test(m[0].textContent) ? m[0].textContent.replace(/[^\d]/g, "") : "", m[1].textContent.replace(/[^\d]/g, ""), $(".badge", x).textContent, a && a.page || "", a && a.loc || "Austin, United States", a || K.daily.indexOf(k) > -1 ? "Yes" : "No"];
        });
        App.downloadCSV("keywords.csv", [["Keyword", "Searches a month", "Position", "Change", "Page", "Location", "Daily checks"]].concat(rows));
        toast("Downloaded keywords.csv · " + rows.length + " keywords");
      }
    });
    K.added.forEach(function (x) { if (has(x.k)) return; addRow(x.k, x.vol).classList.remove("is-new"); var sr = sugRow(x.k); if (sr) sr.hidden = true; setCount(total + 1); });
    $$("[data-gr-track]", tracked).forEach(function (b) { if (K.daily.length) paintDaily(b); });
    syncSugEmpty();
    var form = $("form[data-gr-add-keywords]"); if (!form) return;
    var ta = $("#kw-lines", form), label = $("[data-gr-add-label]", form);
    function lines() {
      var seen = {};
      return ta.value.split(/\n|,/).map(function (s) { return s.trim().replace(/\s+/g, " "); }).filter(function (s) {
        var k = s.toLowerCase(); if (!s || seen[k]) return false; seen[k] = 1; return true;
      });
    }
    function upd() { var n = lines().length; label.textContent = n ? "Add " + n + (n === 1 ? " keyword" : " keywords") : "Add keywords"; if (n) App.fieldError(ta, ""); }
    ta.addEventListener("input", upd);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var list = lines();
      if (!list.length) { App.fieldError(ta, "Add at least one keyword, one per line."); ta.focus(); return; }
      var tooLong = list.filter(function (k) { return k.length > 80; });
      if (tooLong.length) { App.fieldError(ta, "Keep each keyword under 80 characters."); ta.focus(); return; }
      var added = [], skipped = 0;
      list.forEach(function (k) {
        if (has(k)) { skipped++; return; }
        var s = $$("[data-suggestion]", sugList).filter(function (r) { return r.getAttribute("data-suggestion").toLowerCase() === k.toLowerCase(); })[0];
        if (s) s.hidden = true;
        var row = addRow(k, s && s.getAttribute("data-volume")); row.setAttribute("data-page", $("#kw-page", form).value); store(k, s && s.getAttribute("data-volume"), $("#kw-page", form).value, $("#kw-loc", form).value);
        added.push({ row: row, sug: s });
      });
      syncSugEmpty();
      // "Suggest related keywords": bring suggestions that share a word with the new ones to the top
      if (form.elements.suggest.checked && added.length) {
        var words = added.map(function (a) { return a.row.getAttribute("data-keyword").toLowerCase(); }).join(" ").split(" ").filter(function (w) { return w.length > 3; });
        $$("[data-suggestion]", sugList).filter(function (x) { return words.some(function (w) { return x.getAttribute("data-suggestion").toLowerCase().indexOf(w) > -1; }); }).reverse().forEach(function (x) { sugList.insertBefore(x, sugList.firstChild); });
      }
      setCount(total + added.length);
      App.closeDialog(form.closest("dialog"));
      var msg = added.length ? added.length + (added.length === 1 ? " keyword" : " keywords") + " added to " + $("#kw-page", form).value : "No new keywords";
      if (skipped) msg += ". " + skipped + (skipped === 1 ? " was" : " were") + " already tracked";
      toast(msg + ".", added.length ? { action: "Undo", onAction: function () {
        added.forEach(function (a) { a.row.remove(); forget(a.row.getAttribute("data-keyword")); if (a.sug) a.sug.hidden = false; }); syncSugEmpty(); setCount(total - added.length);
      } } : null);
    });
    upd();
  }

  /* ---- GR-04 AI visibility --------------------------------------------- */
  // Stored sample answers for the five designed prompts. Real ones come from the AI services.
  var ANSWERS = {
    "Best facial in Austin": ["ChatGPT", "For a relaxing facial in Austin, people often recommend Glow Lab Austin for advanced treatments and AllinaX Studio on Willow Street for gentle facials in a calm setting. Both take bookings online."],
    "Gentle skincare studio near me": ["Gemini", "If you prefer gentle treatments, AllinaX Studio in Austin focuses on fragrance-free products and short routines. Skin Theory is another option with longer sessions."],
    "Where to buy organic face oil online": ["ChatGPT", "You can buy organic face oil from larger skincare shops and marketplaces. Look for cold-pressed oils, clear ingredient lists and small bottles that stay fresh."],
    "Affordable chemical peel Austin": ["Perplexity", "Glow Lab Austin and Skin Theory both list chemical peels with prices on their websites. Ask for a skin check first and compare aftercare advice."],
    "Skincare routine for sensitive skin": ["Perplexity", "Keep it short: a cream cleanser, a light fragrance-free serum and SPF in the morning. Add new products one at a time. Source: allinax.studio/blog/gentle-routine"]
  };
  function initAi() {
    var run = $("[data-gr-runcheck]"); if (!run) return;
    var list = $("[data-gr-answer]").closest(".row-table"), count = $("[data-gr-lastrun]").previousElementSibling, first = $$("[data-gr-answer]", list).map(function (b) { return b.getAttribute("data-gr-answer"); });
    var asDrawn = list.innerHTML, total = 20;
    function paint() {
      list.innerHTML = asDrawn; count.textContent = total;
      if (!S.prompts) return;
      var old = {}; $$("[data-gr-answer]", list).forEach(function (b) { old[b.getAttribute("data-gr-answer")] = b.parentNode; });
      list.textContent = "";
      S.prompts.forEach(function (p) {
        var row = old[p]; if (!row) { row = document.createElement("div"); row.innerHTML = '<span class="row-table__main">' + esc(p) + '</span><span class="badge badge--neutral">Not checked yet</span><button class="btn btn--white btn--md" type="button" data-gr-answer="' + esc(p) + '" data-gr-status="Not checked yet">View answer</button>'; }
        list.appendChild(row);
      });
      count.textContent = total + S.prompts.length - first.length;
    }
    paint();
    run.addEventListener("click", function () { toast("Checks start once the AI assistants are connected. Results here are samples."); });
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-gr-answer]");
      if (b) {
        var q = b.getAttribute("data-gr-answer"), st = b.getAttribute("data-gr-status"), a = ANSWERS[q], cls = { Mentioned: "success", Cited: "info", "Not mentioned": "danger" }[st] || "neutral";
        dialog("answer-dialog", q, '<div class="btn-row"><span class="badge badge--' + cls + '">' + esc(st) + "</span>" + (a ? '<span class="badge badge--neutral">Sample answer · ' + a[0] + "</span>" : "") + '</div><div class="inset-box"><p class="t-body-m">' + (a ? esc(a[1]) : "No answer yet. This question is asked the first time a check runs.") + '</p></div><p class="dialog__desc">' + (a ? "This is stored example text. Real answers show here once the AI assistants are connected." : "Checks start once the AI assistants are connected.") + "</p>",
          (st === "Not mentioned" ? '<a class="btn btn--white" href="gr-10-blog.html?new=' + encodeURIComponent(q) + '">Write a post on this</a>' : "") + '<button class="btn btn--dark" type="button" data-dialog-close>Close</button>', b);
        return;
      }
      var ed = e.target.closest("[data-gr-prompts]"); if (!ed) return;
      var d = dialog("prompts-dialog", "Change prompts", '<form class="col gap-9" novalidate id="prompts-form"><p class="dialog__desc">Questions your customers may ask an AI assistant. One per line, up to 20.</p><div class="field"><label class="field__label" for="prompt-lines">Prompts</label><textarea class="input gr-lines" id="prompt-lines" data-label="Prompts">' + esc((S.prompts || first).join("\n")) + "</textarea></div></form>",
        (S.prompts ? '<button class="btn btn--white" type="button" data-gr-prompts-reset>Reset</button>' : "") + '<button class="btn btn--white" type="button" data-dialog-close>Cancel</button><button class="btn btn--dark" type="submit" form="prompts-form">Save prompts</button>', ed);
      var ta = $("#prompt-lines", d);
      function set(v, msg) { var prev = S.prompts; if (v) S.prompts = v; else delete S.prompts; if (!keep()) return; paint(); App.closeDialog(d); toast(msg, { action: "Undo", onAction: function () { if (prev) S.prompts = prev; else delete S.prompts; keep(); paint(); } }); }
      $("form", d).addEventListener("submit", function (ev) {
        ev.preventDefault(); var seen = {}, l = ta.value.split("\n").map(function (x) { return x.trim().replace(/\s+/g, " "); }).filter(function (x) { var k = x.toLowerCase(); if (!x || seen[k]) return false; seen[k] = 1; return true; });
        var bad = !l.length ? "Add at least one prompt." : l.length > 20 ? "Keep it to 20 prompts. You have " + l.length + "." : l.some(function (x) { return x.length > 120; }) ? "Keep each prompt under 120 characters." : "";
        App.fieldError(ta, bad); if (bad) { ta.focus(); return; }
        set(l, l.length + (l.length === 1 ? " prompt saved" : " prompts saved"));
      });
      var rs = $("[data-gr-prompts-reset]", d); if (rs) rs.addEventListener("click", function () { set(null, "Prompts are back to the original list"); });
    });
  }

  /* ---- GR-05 / GR-11 charts --------------------------------------------- */
  var SERIES = [
    [32, 38, 41, 36, 44, 52, 47, 40, 43, 55, 61, 49, 46, 58, 64, 52, 48, 57, 66, 59, 54, 62, 70, 63, 58, 67, 72, 65],
    [20, 25, 27, 22, 28, 34, 29, 26, 29, 34, 39, 32, 29, 37, 42, 32, 31, 37, 41, 38, 35, 38, 44, 41, 36, 43, 47, 40],
    [10, 13, 13, 13, 14, 18, 15, 14, 14, 19, 20, 17, 15, 20, 20, 18, 15, 19, 21, 20, 17, 21, 22, 21, 19, 22, 23, 22]
  ];
  var COLORS = ["#5048C7", "#1790F0", "#6DB9FB"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dayLabel(i) { var d = new Date(2026, 10, 9 + i); return d.getDate() + " " + MONTHS[d.getMonth()]; }
  function initCharts() {
    $$("[data-gr-chart]").forEach(function (ch) {
      var mult = +ch.getAttribute("data-scale") / 25, label = ch.getAttribute("data-tip-label");
      var plot = $(".line-chart__plot", ch), hit = $("[data-gr-chart-hit]", ch);
      var marker = $(".line-chart__marker", ch), dot = $(".line-chart__dot", ch), tip = $(".line-chart__tip", ch), svg = $("svg", ch);
      var period = 28, start = 0, step = 1190 / 27;
      function y(v) { return 250 - 2.5 * v; }
      function place(i) {
        var x = (i - start) * step, v = SERIES[0][i];
        marker.style.left = (x - 0.5) + "px"; dot.style.left = (x - 6) + "px"; dot.style.top = (y(v) - 6) + "px";
        tip.textContent = label + ": " + (v * mult).toLocaleString("en-US"); tip.title = dayLabel(i);
        var tw = tip.offsetWidth, left = x - 6 - tw;
        if (left < 0) left = x + 12;
        tip.style.left = left + "px"; tip.style.top = Math.max(0, y(v) - 62) + "px";
      }
      function draw() {
        start = 28 - period; step = 1190 / (period - 1);
        ch.setAttribute("data-period", period);
        var xl = $$(".line-chart__xlabel", plot);
        if (period === 28) {
          [[0, "9 Nov"], [157.8, "13 Nov"], [334.59, "17 Nov"], [510.39, "21 Nov"], [685.19, "25 Nov"], [861.48, "29 Nov"], [1041.28, "3 Dec"]].forEach(function (p, k) { xl[k].style.left = p[0] + "px"; xl[k].textContent = p[1]; xl[k].hidden = false; });
        } else {
          var every = period === 7 ? 1 : 2;
          xl.forEach(function (el, k) {
            var i = k * every;
            if (i >= period) { el.hidden = true; return; }
            el.hidden = false; el.textContent = dayLabel(start + i); el.style.left = Math.min(i * step, 1150) + "px";
          });
          var ns = "http://www.w3.org/2000/svg", h = "<defs>";
          COLORS.forEach(function (c, s) { h += '<pattern id="gr-stripe-' + s + '-' + ch.id + '" width="5" height="10" patternUnits="userSpaceOnUse"><rect x="0" width="1" height="10" fill="' + c + '" opacity="0.35"/></pattern>'; });
          h += "</defs>";
          SERIES.forEach(function (ser, s) {
            var pts = ser.slice(start).map(function (v, i) { return (i * step).toFixed(2) + "," + y(v).toFixed(2); });
            h += '<polygon points="0,250 ' + pts.join(" ") + " 1190,250\" fill=\"url(#gr-stripe-" + s + "-" + ch.id + ')"/>';
            if (s === 0) h += '<polygon points="0,250 ' + pts.join(" ") + ' 1190,250" fill="#F1F0FD" opacity="0.6"/>';
            h += '<polyline points="' + pts.join(" ") + '" fill="none" stroke="' + COLORS[s] + '" stroke-width="1.5" stroke-linejoin="round"/>';
          });
          svg.setAttribute("xmlns", ns); svg.innerHTML = h;
        }
        var sub = $("[data-gr-chart-sub]", ch.closest(".card"));
        if (sub) sub.textContent = sub.textContent.replace(/last \d+ days/, "last " + period + " days");
        place(17 >= start ? 17 : 27);
      }
      ch.id = ch.id || "gr-chart-" + Math.random().toString(36).slice(2, 7);
      hit.addEventListener("mousemove", function (e) {
        var r = hit.getBoundingClientRect(), i = Math.round((e.clientX - r.left) / step);
        place(Math.max(start, Math.min(27, start + i)));
      });
      hit.setAttribute("tabindex", "0"); hit.setAttribute("role", "slider"); hit.setAttribute("aria-label", "Day in chart");
      hit.addEventListener("keydown", function (e) {
        var cur = hit._i == null ? 17 : hit._i;
        if (e.key === "ArrowRight") cur = Math.min(27, cur + 1); else if (e.key === "ArrowLeft") cur = Math.max(start, cur - 1); else return;
        e.preventDefault(); hit._i = cur; place(cur);
      });
      var dd = $("[data-gr-period]");
      if (dd) dd.addEventListener("app:select", function (e) { period = +e.detail.value; draw(); toast("Showing the last " + period + " days"); });
      draw();
      var ex = $("[data-gr-export]");
      if (ex) ex.addEventListener("click", function () {
        var names = $$(".line-chart__legend > span", ch).map(function (x) { return x.textContent.trim(); }), rows = [["Date"].concat(names)];
        for (var i = 28 - period; i < 28; i++) { var d = new Date(2026, 10, 9 + i), row = [d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2)]; SERIES.slice(0, names.length).forEach(function (se) { row.push(Math.round(se[i] * mult)); }); rows.push(row); }
        $$(".card .row-table").forEach(function (t) { rows.push([], [$(".t-title-s", t.closest(".card")).textContent, "Total"]); $$(":scope > div", t).forEach(function (x) { rows.push([$(".row-table__main", x).textContent, $(".row-table__meta", x).textContent]); }); });
        $$(".card .hbars").forEach(function (t) { rows.push([], [$(".t-title-s", t.closest(".card")).textContent, "Share"]); $$(".hbar__label", t).forEach(function (x) { rows.push([x.firstElementChild.textContent, x.lastElementChild.textContent]); }); });
        var file = ex.getAttribute("data-gr-export") === "blog" ? "blog-analytics.csv" : "search-performance.csv";
        App.downloadCSV(file, rows); toast("Downloaded " + file + " · last " + period + " days");
      });
    });
  }

  /* ---- GR-06 Reviews / GR-13 Request reviews ----------------------------- */
  function initReviews() {
    var list = $("#review-list"); if (!list) return;
    var awaiting = $("[data-gr-awaiting]");
    var OLD = { "Hannah K.": { t: "Thank you, Hannah! We are glad the reminder helped. See you next time.", d: "2 Dec" } };
    S.replies = S.replies || {};
    function answer(art, r, mine) {
      var a = $(".review__answer", art); if (!a) { a = document.createElement("div"); a.className = "review__answer"; art.appendChild(a); }
      a.innerHTML = "<span>Your reply · " + esc(r.d) + (mine ? " · not posted yet" : "") + "</span><span>" + esc(r.t) + "</span>";
    }
    function markReplied(art, r) {
      var btn = $(".review__head button", art);
      answer(art, r, true); btn.className = "btn btn--white btn--md"; btn.textContent = "Edit reply"; btn.setAttribute("data-gr-reply", "");
      if (/awaiting/.test(art.getAttribute("data-tags"))) { art.setAttribute("data-tags", art.getAttribute("data-tags").replace("awaiting", "replied")); awaiting.textContent = $$('article[data-tags*="awaiting"]', list).length; }
    }
    function closeBox(art) { var bx = $(".review__reply", art); if (bx) bx.remove(); var a = $(".review__answer", art); if (a) a.hidden = false; }
    $$("article", list).forEach(function (art) { var r = S.replies[art.getAttribute("data-name")]; if (r) markReplied(art, r); });
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-gr-reply]");
      if (b) {
        var art = b.closest("article"), full = art.getAttribute("data-name"), name = full.split(" ")[0];
        if ($(".review__reply", art)) { $("textarea", art).focus(); return; }
        var had = S.replies[full], box = document.createElement("form"), a0 = $(".review__answer", art);
        if (a0) a0.hidden = true;
        box.className = "review__reply"; box.noValidate = true;
        box.innerHTML = '<div class="field"><label class="field__label" for="reply-' + name + '">Your reply</label><textarea class="input" id="reply-' + name + '" data-label="Reply">' + esc(had ? had.t : "Thank you, " + name + "! We are glad you enjoyed your visit.") + '</textarea></div><div class="review__reply-actions"><button class="btn btn--white btn--md" type="button" data-reply-cancel>Cancel</button><button class="btn btn--dark btn--md" type="submit">Save reply</button></div>';
        art.appendChild(box); b.setAttribute("aria-expanded", "true");
        var ta = $("textarea", box); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
        return;
      }
      var c = e.target.closest("[data-reply-cancel]");
      if (c) { var a = c.closest("article"); closeBox(a); $("[data-gr-reply]", a).removeAttribute("aria-expanded"); $("[data-gr-reply]", a).focus(); return; }
      var rp = e.target.closest("[data-gr-replied]");
      if (rp) {
        var ar = rp.closest("article"), an = $(".review__answer", ar), open = !an || an.hidden;
        if (open) { answer(ar, OLD[ar.getAttribute("data-name")], false); $(".review__answer", ar).hidden = false; } else an.hidden = true;
        rp.setAttribute("aria-expanded", open ? "true" : "false");
      }
    });
    document.addEventListener("submit", function (e) {
      var box = e.target.closest(".review__reply"); if (!box) return;
      e.preventDefault();
      var ta = $("textarea", box), txt = ta.value.trim(), art = box.closest("article"), site = art.querySelector(".review__who span:last-child").textContent.split("· ")[1];
      if (txt.length < 2) { App.fieldError(ta, "Write a reply before saving."); ta.focus(); return; }
      var r = S.replies[art.getAttribute("data-name")] = { t: txt, d: today() };
      if (!keep()) return;
      closeBox(art); markReplied(art, r); $("[data-gr-reply]", art).removeAttribute("aria-expanded"); $("[data-gr-reply]", art).focus();
      toast("Reply saved. It posts once your " + (site === "Google" ? "Google account" : "business page") + " is connected.");
    });
    // Rating breakdown rows filter the list
    var ratings = $("[data-gr-ratings]"), sub = $("[data-gr-review-sub]"), subText = sub ? sub.textContent : "";
    function filter(row) {
      var on = row && row.getAttribute("aria-pressed") !== "true";
      $$("[data-gr-rating]", ratings).forEach(function (r) { r.setAttribute("aria-pressed", r === row && on ? "true" : "false"); });
      ratings.classList.toggle("is-filtered", !!on);
      var n = App.applyFilter(list, on ? row.getAttribute("data-gr-rating") : "all");
      sub.innerHTML = on ? "Showing " + n + " with " + esc(row.getAttribute("data-label")) + ' · <button class="link-btn" type="button" data-gr-rating-clear>Show all</button>' : esc(subText);
    }
    ratings.addEventListener("click", function (e) { var r = e.target.closest("[data-gr-rating]"); if (r) filter(r); });
    ratings.addEventListener("keydown", function (e) { var r = e.target.closest("[data-gr-rating]"); if (r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); filter(r); } });
    document.addEventListener("click", function (e) { if (e.target.closest("[data-gr-rating-clear]")) filter(null); });
    var auto = $("[data-gr-auto-reviews]");
    // Same switch as Settings > Notifications > Review requests ("c-review", off there by default)
    function setAuto(on) {
      S.auto = on; keep();
      try { var st = settings(); st.v = st.v || 1; st.fields = st.fields || {}; if (on) st.fields["c-review"] = true; else delete st.fields["c-review"]; localStorage.setItem("ax-settings", JSON.stringify(st)); } catch (err) { /* storage unavailable */ }
    }
    if (auto) {
      if ((settings().fields || {})["c-review"]) auto.checked = true; else if (S.auto !== undefined) auto.checked = S.auto;
      auto.addEventListener("change", function () { setAuto(auto.checked); toast(auto.checked ? "Saved. Requests go out after each visit once email is connected." : "Automatic review requests are off"); });
    }

    var form = $("form[data-gr-request]"); if (!form) return;
    var to = $("[data-gr-req-to]", form), custom = $("[data-gr-req-custom]", form), emails = $("#req-emails", form), label = $("[data-gr-req-label]", form);
    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    function parse() { return emails.value.split(/[\s,;]+/).filter(Boolean); }
    function count() { return to.value === "custom" ? parse().filter(function (m) { return EMAIL.test(m); }).length : +to.value; }
    function upd() {
      custom.hidden = to.value !== "custom";
      var n = count(); label.textContent = n ? "Send " + n + (n === 1 ? " request" : " requests") : "Send requests";
      if (form._tried) validate();
    }
    function validate() {
      var ok = true;
      if (to.value === "custom") {
        var all = parse(), bad = all.filter(function (m) { return !EMAIL.test(m); });
        var msg = !all.length ? "Add at least one customer email." : bad.length ? "Check " + bad[0] + ". Use an email like priya@example.com." : "";
        App.fieldError(emails, msg); if (msg) ok = false;
      }
      var m = $("#req-msg", form), mm = m.value.trim() ? "" : "Write a short message.";
      App.fieldError(m, mm); if (mm) ok = false;
      return ok;
    }
    to.addEventListener("change", upd); form.addEventListener("input", upd);
    form.addEventListener("submit", function (e) {
      e.preventDefault(); form._tried = true;
      if (!validate()) { var f = $(".field--error textarea, .field--error input", form); if (f) f.focus(); return; }
      var n = count(), a = $("[data-gr-req-auto]", form);
      S.requests = (S.requests || []).concat({ n: n, by: $("#req-by", form).value, d: today() }).slice(-20);
      if (!keep()) return;
      if (auto && a && a.checked) { auto.checked = true; setAuto(true); }
      App.closeDialog(form.closest("dialog")); waiting();
      var by = $("#req-by", form).value, svc = by === "Email only" ? "email is" : by === "SMS only" ? "SMS is" : "email and SMS are";
      toast(n + " review " + (n === 1 ? "request" : "requests") + " saved. They send once " + svc + " connected.");
    });
    form.closest("dialog").addEventListener("close", function () { form._tried = false; App.fieldError(emails, ""); });
    function waiting() {
      if (!S.requests || !S.requests.length) return;
      var p = $("[data-gr-req-waiting]", form), n = S.requests.reduce(function (t, x) { return t + x.n; }, 0);
      if (!p) { p = document.createElement("p"); p.className = "dialog__desc"; p.setAttribute("data-gr-req-waiting", ""); $(".dialog__text", form).appendChild(p); }
      p.textContent = n + (n === 1 ? " request is" : " requests are") + " saved and waiting for email and SMS to be connected.";
    }
    waiting(); upd();
  }

  /* ---- GR-07 Listings / GR-14 Connect GBP -------------------------------- */
  function initListings() {
    var box = $("[data-gr-listings]"); if (!box) return;
    var INFO = {
      "Google Maps": ["https://www.google.com/maps", "Google Maps"], "Apple Maps": ["https://maps.apple.com", "Apple Maps"], "Bing Places": ["https://www.bingplaces.com", "Bing Places"],
      Yelp: ["https://biz.yelp.com", "Yelp for Business", "Sign in on Yelp, open Business information and change the phone number to the one shown here."],
      Facebook: ["https://www.facebook.com/business", "Facebook", "Open your page on Facebook, choose Claim, and follow the steps to prove it is yours."],
      TripAdvisor: ["https://www.tripadvisor.com/Owners", "TripAdvisor", "Create a free listing on TripAdvisor with the details shown here."]
    };
    S.listings = S.listings || {};
    // Figma shows "4 of 6" while only 3 rows read Correct; count changes relative to that.
    function okRows() { return $$("[data-listing]", box).filter(function (r) { return r.querySelector(".badge--success"); }).length; }
    var base = okRows();
    function recount() {
      var n = $$("[data-listing]", box).length, ok = Math.min(n, 4 + okRows() - base);
      $("[data-gr-correct]").textContent = ok + " of " + n;
      $("[data-gr-correct-cap]").textContent = n - ok ? (n - ok) + " need fixing" : "All listings match";
      var b = $("[data-gr-correct-badge]"); b.textContent = ok + " of " + n + " correct"; b.className = "badge badge--" + (ok === n ? "success" : "attention");
      var tip = $(".dot-cols__tip", $("[data-gr-correct]").closest(".stat-card")); if (tip) tip.textContent = ok + " of";
    }
    $$("[data-listing]", box).forEach(function (row) { var b = $(".badge", row); row._old = { cls: b.className, txt: b.textContent, btn: $("button", row).getAttribute("data-gr-listing") }; });
    function paint(row) {
      var ok = S.listings[row.getAttribute("data-listing")] === "ok", o = row._old, b = $(".badge", row), btn = $("button", row), view = ok || o.btn === "view";
      b.className = ok ? "badge badge--success" : o.cls; b.textContent = ok ? "Correct" : o.txt; btn.textContent = view ? "View" : "Fix"; btn.setAttribute("data-gr-listing", view ? "view" : "fix");
    }
    function setOk(row, ok) { var n = row.getAttribute("data-listing"); if (ok) S.listings[n] = "ok"; else delete S.listings[n]; if (keep()) { paint(row); recount(); } }
    // Details + a public link; the change itself happens on the other site, then it is ticked off here
    function details(row, opener) {
      var n = row.getAttribute("data-listing"), i = INFO[n], f = settings().fields || {}, todo = $("button", row).getAttribute("data-gr-listing") === "fix", ticked = S.listings[n] === "ok";
      var kv = [["Business name", f["business-name"] || "AllinaX Studio"], ["Address", f.street ? f.street + (f.city ? ", " + f.city : "") : "214 Willow Street, Austin"], ["Phone", f["biz-phone"] || "+1 512 555 0142"], ["Status", $(".badge", row).textContent]];
      var d = dialog("listing-dialog", todo ? "Fix your " + n + " listing" : n + " listing", '<p class="dialog__desc">' + (todo ? esc(i[2]) + " Then mark it as fixed here." : "Your saved details. Live checks start once listings are connected.") + '</p><div class="inset-box inset-box--col">' + kv.map(function (x) { return "<div class=\"kv\"><span>" + x[0] + "</span><span>" + esc(x[1]) + "</span></div>"; }).join("") + "</div>",
        (ticked ? '<button class="btn btn--white" type="button" data-gr-mark="0">Needs fixing</button>' : "") + '<a class="btn btn--' + (todo ? "white" : "dark") + '" href="' + i[0] + '" target="_blank" rel="noopener noreferrer">Open ' + i[1] + "</a>" + (todo ? '<button class="btn btn--dark" type="button" data-gr-mark="1">Mark as fixed</button>' : '<button class="btn btn--white" type="button" data-dialog-close>Close</button>'), opener);
      var m = $("[data-gr-mark]", d);
      if (m) m.addEventListener("click", function () { var on = m.getAttribute("data-gr-mark") === "1"; setOk(row, on); App.closeDialog(d); toast(on ? n + " marked as correct" : n + " needs fixing again", { action: "Undo", onAction: function () { setOk(row, !on); } }); });
    }
    if (Object.keys(S.listings).length) { $$("[data-listing]", box).forEach(paint); recount(); }
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-gr-listing]");
      if (b) {
        var row = b.closest("[data-listing]");
        details(row, b);
        return;
      }
      if (e.target.closest("[data-gr-fix-yelp]")) {
        details($('[data-listing="Yelp"]', box), e.target.closest("[data-gr-fix-yelp]"));
        return;
      }
      if (e.target.closest("[data-gr-sync]")) {
        var bad = $$("[data-listing]", box).length - Math.min(6, 4 + okRows() - base);
        toast("Syncing starts once your listings are connected." + (bad ? " " + bad + (bad === 1 ? " still needs" : " still need") + " fixing." : "")); return;
      }
      if (e.target.closest("[data-gr-photos]")) { $("[data-gr-photo-input]").click(); return; }
      var opt = e.target.closest("[data-gr-profile]");
      if (opt) { $$("[data-gr-profile]").forEach(function (o) { o.setAttribute("aria-checked", o === opt ? "true" : "false"); }); return; }
      if (e.target.closest("[data-gr-gbp-switch]")) { toast("Google sign-in is not connected yet, so the account can’t be switched. This one is a sample."); return; }
      if (e.target.closest("[data-gr-gbp-connect]")) {
        var sel = $('[data-gr-profile][aria-checked="true"]'), before = S.gbp;
        S.gbp = { name: sel.getAttribute("data-gr-profile"), sync: $("[data-gr-gbp-sync]").checked };
        if (!keep()) return;
        App.closeDialog("connect-dialog"); paintGbp();
        toast("Profile chosen. It links once Google sign-in is connected.", { action: "Undo", onAction: function () { if (before) S.gbp = before; else delete S.gbp; keep(); paintGbp(); } });
      }
      var rm = e.target.closest("[data-gr-photo-remove]");
      if (rm) { var at = +rm.getAttribute("data-gr-photo-remove"), gone = S.photos.splice(at, 1)[0]; keep(); paintPhotos(); toast("Photo removed", { action: "Undo", onAction: function () { S.photos.splice(at, 0, gone); keep(); paintPhotos(); } }); }
    });
    var gb = $("[data-gr-gbp-badge]"), nm = $("[data-gr-gbp-name]"), g0 = { cls: gb.className, txt: gb.textContent, name: nm.textContent };
    function paintGbp() {
      var g = S.gbp; gb.className = g ? "badge badge--attention" : g0.cls; gb.textContent = g ? "Waiting for sign-in" : g0.txt; nm.textContent = g ? g.name : g0.name;
      $$("[data-gr-profile]").forEach(function (o) { o.setAttribute("aria-checked", o.getAttribute("data-gr-profile") === (g ? g.name : g0.name) ? "true" : "false"); }); $("[data-gr-gbp-sync]").checked = !g || g.sync;
    }
    if (S.gbp) paintGbp();
    var pstat = $$(".stat-card").filter(function (c) { return /Photos added/.test(c.textContent); })[0], p0 = 12, c0 = $(".stat-card__caption", pstat).textContent;
    function paintPhotos() {
      var l = S.photos || [], w = $("[data-gr-thumbs]"), n = p0 + l.length;
      if (!w && l.length) { w = document.createElement("div"); w.className = "gr-thumbs"; w.setAttribute("data-gr-thumbs", ""); $("[data-gr-photos]").parentNode.after(w); }
      if (w) { w.hidden = !l.length; w.innerHTML = l.map(function (p, i) { return '<span class="gr-thumb"><img src="' + esc(p.src) + '" alt="' + esc(p.name) + '"><button class="btn btn--ghost btn--sm" type="button" data-gr-photo-remove="' + i + '" aria-label="Remove ' + esc(p.name) + '">Remove</button></span>'; }).join(""); }
      $(".t-num-l", pstat).textContent = n; $(".stat-card__caption", pstat).textContent = l.length ? (n < 20 ? "Add " + (20 - n) + " more" : "All 20 added") : c0;
    }
    if (S.photos && S.photos.length) paintPhotos();
    var opts = $(".profile-opts");
    if (opts) opts.addEventListener("keydown", function (e) {
      if (["ArrowDown", "ArrowUp"].indexOf(e.key) < 0) return;
      e.preventDefault(); var all = $$("[data-gr-profile]"), i = all.indexOf(document.activeElement);
      var n = all[(i + (e.key === "ArrowDown" ? 1 : all.length - 1)) % all.length]; n.click(); n.focus();
    });
    var pi = $("[data-gr-photo-input]");
    if (pi) pi.addEventListener("change", function () {
      var files = Array.prototype.slice.call(pi.files), room = 8 - (S.photos || []).length; pi.value = "";
      if (!files.length) return;
      if (room <= 0) { toast("You can keep 8 photos here until Google is connected."); return; }
      Promise.all(files.slice(0, room).map(function (f) { return shrink(f, 320).then(function (src) { return { name: f.name, src: src }; }, function () { return null; }); })).then(function (l) {
        l = l.filter(Boolean); if (!l.length) { toast("That file is not an image we can read."); return; }
        var old = S.photos || []; S.photos = old.concat(l);
        if (!keep()) { S.photos = old; return; }
        paintPhotos(); toast(l.length + (l.length === 1 ? " photo" : " photos") + " saved here. Uploads start once Google is connected.");
      });
    });
    var hs = $("[data-gr-hours-sync]");
    if (hs) {
      if (S.hours === false) hs.checked = false;
      hs.addEventListener("change", function () { S.hours = hs.checked; keep(); toast(hs.checked ? "Saved. Hours reach every listing once they are connected." : "Saved. Hour changes will go to Google only."); });
    }
  }
  // Reads an image file and returns a small copy that fits in browser storage
  function shrink(file, max) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), i = new Image();
      i.onload = function () { var k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"), x = c.getContext("2d"); c.width = Math.max(1, i.naturalWidth * k); c.height = Math.max(1, i.naturalHeight * k); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL("image/jpeg", 0.8)); };
      i.onerror = function () { URL.revokeObjectURL(u); no(); }; i.src = u;
    });
  }
  Object.assign(window.Growth, { shrink: shrink, PAGES: Object.keys(PAGES), pageData: pageData, seoChecks: seoChecks });

  /* ---- Boot ------------------------------------------------------------------ */
  function boot() {
    $$("[data-dot-cols]").forEach(renderDots);
    $$("[data-heat-grid]").forEach(renderHeat);
    $$("[data-score-bar]").forEach(renderHatch);
    if (REAL) initSeo(); else { initScan(); initSeo(); initKeywords(); initAi(); initCharts(); initReviews(); initListings(); }
    var msg = params.get("gr_toast");
    if (msg) {
      setTimeout(function () { toast(msg); }, 150);
      params.delete("gr_toast");
      history.replaceState(null, "", window.location.pathname + (params.toString() ? "?" + params : "") + window.location.hash);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
