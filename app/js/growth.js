/* ==========================================================================
   growth.js: Growth module behaviour (GR-01 .. GR-14). Load after app.js.
   Everything is wired by data attributes; each block exits early when its
   markup is not on the page.

   Stat graphics ......... [data-dot-cols][data-tip], [data-heat-grid], [data-score-bar]
   Cross-page toast ...... ?gr_toast=Message shows a toast once, then is removed
   GR-01 ................. [data-gr-scan]
   GR-02 ................. form[data-gr-seo]: live Google preview [data-serp], counters
                           [data-count-for][data-max], checks [data-check], score
   GR-03 / GR-12 ......... [data-gr-suggest-add], [data-gr-track], form[data-gr-add-keywords]
   GR-04 ................. [data-gr-runcheck], [data-gr-answer]
   GR-05 / GR-11 ......... [data-gr-chart] + [data-gr-period] dropdown (7/14/28 days)
   GR-06 / GR-13 ......... [data-gr-reply], [data-gr-rating] filters, form[data-gr-request]
   GR-07 / GR-14 ......... [data-gr-listing], [data-gr-sync], [data-gr-profile], [data-gr-gbp-connect]
   GR-08 ................. [data-gr-cal] week navigation, filters, [data-post] -> #schedule-dialog
   GR-09 ................. [data-gr-import], edits saved by GR-10 (sessionStorage "gr-post")
   GR-10 ................. form[data-gr-post]: toolbar [data-cmd], status, score, image
   ========================================================================== */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function toast(msg, opts) { if (window.App && App.toast) App.toast(msg, opts); }
  function go(href, msg) { window.location.href = href + (msg ? (href.indexOf("?") > -1 ? "&" : "?") + "gr_toast=" + encodeURIComponent(msg) : ""); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var params = new URLSearchParams(window.location.search);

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
    b.addEventListener("click", function () {
      var label = b.lastChild.textContent;
      b.classList.add("is-busy"); b.lastChild.textContent = "Scanning…";
      setTimeout(function () { b.classList.remove("is-busy"); b.lastChild.textContent = label; toast("Scan complete. 18 pages checked, 9 fixes open."); }, 1400);
    });
  }

  /* ---- GR-02 Page SEO editor ------------------------------------------- */
  // Services is the designed page; the others are example content (not in Figma).
  var PAGES = {
    Home: { title: "AllinaX Studio | Skincare studio in Austin", desc: "Facials, peels and organic skincare in Austin. Book a visit or shop our face oils online.", url: "allinax.studio", kw: "skincare studio Austin", share: "AllinaX Studio" },
    Services: { title: "Skincare treatments and facials | AllinaX Studio", desc: "Gentle facials, peels and skincare plans in Austin. Book online in under a minute.", url: "allinax.studio/services", kw: "facial in Austin", share: "Skincare treatments and facials" },
    Shop: { title: "Shop organic face oil and skincare | AllinaX Studio", desc: "", url: "allinax.studio/shop", kw: "organic face oil", share: "Shop AllinaX skincare" },
    About: { title: "About AllinaX Studio", desc: "", url: "allinax.studio/about", kw: "skincare studio Austin", share: "About AllinaX Studio" },
    Contact: { title: "Contact", desc: "", url: "allinax.studio/contact", kw: "facial in Austin", share: "Contact AllinaX Studio" }
  };
  function initSeo() {
    var form = $("form[data-gr-seo]"); if (!form) return;
    var f = { page: $("#seo-page"), title: $("#seo-title"), desc: $("#seo-desc"), url: $("#seo-url"), kw: $("#seo-kw"), share: $("#seo-share") };
    var extra = { "kw-para": "Missing", alt: "2 missing", links: "Missing" };
    function setBadge(el, kind, text) { el.className = "badge badge--" + kind; el.textContent = text; }
    function update() {
      $$("[data-count-for]", form).forEach(function (c) {
        var inp = document.getElementById(c.getAttribute("data-count-for")), max = +c.getAttribute("data-max");
        c.textContent = inp.value.length + " / " + max; c.classList.toggle("is-over", inp.value.length > max);
      });
      var url = f.url.value.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
      $('[data-serp="url"]').textContent = url.split("/").join(" › ") || "allinax.studio";
      $('[data-serp="title"]').textContent = f.title.value.trim() || "Add a page title";
      $('[data-serp="desc"]').textContent = f.desc.value.trim() || "Google will pick text from your page. Add a description to control what people see.";
      var tl = f.title.value.trim().length, dl = f.desc.value.trim().length;
      var words = f.kw.value.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 3; });
      var t = f.title.value.toLowerCase();
      var res = {
        "title-len": tl >= 30 && tl <= 60 ? ["success", "Good"] : tl === 0 ? ["danger", "Missing"] : ["attention", tl < 30 ? "Too short" : "Too long"],
        "desc-len": dl >= 50 && dl <= 160 ? ["success", "Good"] : dl === 0 ? ["danger", "Missing"] : ["attention", dl < 50 ? "Too short" : "Too long"],
        "kw-title": words.length && words.some(function (w) { return t.indexOf(w) > -1; }) ? ["success", "Good"] : ["attention", "Missing"],
        "kw-para": ["attention", extra["kw-para"]], alt: ["attention", extra.alt], links: ["danger", extra.links]
      };
      var good = 0;
      Object.keys(res).forEach(function (k) { var el = $('[data-check="' + k + '"]', form); setBadge(el, res[k][0], res[k][1]); if (res[k][0] === "success") good++; });
      var score = Math.min(100, 47 + 9 * good), left = 6 - good;
      var grade = score >= 70 ? "Good" : score >= 50 ? "Fair" : "Poor";
      setBadge($("[data-score-badge]"), score >= 70 ? "success" : score >= 50 ? "attention" : "danger", score + " / 100");
      $("[data-score-text]").textContent = grade + ", " + (left ? left + (left === 1 ? " check" : " checks") + " left." : "all checks pass.");
    }
    function load(name) {
      var d = PAGES[name]; if (!d) return;
      f.title.value = d.title; f.desc.value = d.desc; f.url.value = d.url; f.kw.value = d.kw; f.share.value = d.share;
      form._dirty = false; update();
    }
    form.addEventListener("input", function () { form._dirty = true; update(); });
    f.page.addEventListener("change", function () {
      if (form._dirty && !window.confirm("Discard unsaved changes to this page?")) { f.page.value = form._page; return; }
      form._page = f.page.value; load(f.page.value);
    });
    var want = params.get("page");
    if (want && PAGES[want]) { f.page.value = want; load(want); }
    form._page = f.page.value;
    if (params.get("ai")) {
      setTimeout(function () {
        if (!f.desc.value.trim() || f.page.value === "Services") {
          var old = f.desc.value;
          f.desc.value = "Gentle facials, peels and skincare plans in Austin. Book online in under a minute and visit our calm studio.";
          form._dirty = true; update(); f.desc.focus();
          toast("AI wrote a meta description", { action: "Undo", onAction: function () { f.desc.value = old; update(); } });
        }
      }, 300);
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = null;
      [f.title, f.desc, f.url].forEach(function (c) {
        var msg = c.value.trim() ? "" : c.getAttribute("data-label") + " is required.";
        App.fieldError(c, msg); if (msg && !bad) bad = c;
      });
      if (bad) { bad.focus(); return; }
      go("gr-01-seo.html", "SEO saved for " + f.page.value);
    });
    update();
  }

  /* ---- GR-03 Keywords / GR-12 Add keywords ------------------------------ */
  function initKeywords() {
    var tracked = $("#tracked-list"); if (!tracked) return;
    var countEl = $("[data-gr-tracked]"), sugList = $("#suggested-list");
    function setCount(n) {
      countEl.textContent = n;
      var tip = $(".dot-cols__tip", countEl.closest(".stat-card")); if (tip) tip.textContent = n;
    }
    function has(k) { return $$("[data-keyword]", tracked).some(function (r) { return r.getAttribute("data-keyword").toLowerCase() === k.toLowerCase(); }); }
    function addRow(k, vol) {
      var row = document.createElement("div");
      row.setAttribute("data-keyword", k); row.className = "is-new";
      row.innerHTML = '<span class="row-table__main">' + esc(k) + '</span><span class="row-table__meta">' + (vol ? esc(vol) + " / month" : "Checking volume") + '</span><span class="row-table__meta">Position –</span><span class="badge badge--neutral">New</span><button class="btn btn--white btn--md" type="button" data-gr-track>Track</button>';
      tracked.insertBefore(row, tracked.firstChild);
      return row;
    }
    function syncSugEmpty() { var e = $("[data-gr-sug-empty]"); if (e) e.hidden = $$("[data-suggestion]", sugList).some(function (r) { return !r.hidden; }); }
    document.addEventListener("click", function (e) {
      var add = e.target.closest("[data-gr-suggest-add]");
      if (add) {
        var srow = add.closest("[data-suggestion]"), k = srow.getAttribute("data-suggestion");
        var row = addRow(k, srow.getAttribute("data-volume")); srow.hidden = true; syncSugEmpty();
        setCount(+countEl.textContent + 1);
        toast("“" + k + "” is now tracked", { action: "Undo", onAction: function () { row.remove(); srow.hidden = false; syncSugEmpty(); setCount(+countEl.textContent - 1); } });
        return;
      }
      var tr = e.target.closest("[data-gr-track]");
      if (tr) {
        var name = tr.closest("[data-keyword]").getAttribute("data-keyword");
        toast("Daily rank checks on for “" + name + "”", { action: "View", onAction: function () { window.location.href = "gr-05-search.html"; } });
      }
    });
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
        var row = addRow(k, s && s.getAttribute("data-volume")); row.setAttribute("data-page", $("#kw-page", form).value);
        added.push({ row: row, sug: s });
      });
      syncSugEmpty();
      setCount(+countEl.textContent + added.length);
      App.closeDialog(form.closest("dialog"));
      var msg = added.length ? added.length + (added.length === 1 ? " keyword" : " keywords") + " added to " + $("#kw-page", form).value : "No new keywords";
      if (skipped) msg += ". " + skipped + (skipped === 1 ? " was" : " were") + " already tracked";
      toast(msg + ".", added.length ? { action: "Undo", onAction: function () {
        added.forEach(function (a) { a.row.remove(); if (a.sug) a.sug.hidden = false; }); syncSugEmpty(); setCount(+countEl.textContent - added.length);
      } } : null);
    });
    upd();
  }

  /* ---- GR-04 AI visibility --------------------------------------------- */
  function initAi() {
    var run = $("[data-gr-runcheck]");
    if (run) run.addEventListener("click", function () {
      run.classList.add("is-busy"); run.textContent = "Checking…";
      setTimeout(function () {
        run.classList.remove("is-busy"); run.textContent = "Run check";
        var c = $("[data-gr-lastrun]"); if (c) c.textContent = "Last run just now";
        toast("Check complete. 20 prompts asked across 5 AI assistants.");
      }, 1600);
    });
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-gr-answer]"); if (!b) return;
      toast("Answer preview for “" + b.getAttribute("data-gr-answer") + "” (" + b.getAttribute("data-gr-status").toLowerCase() + ") is not designed yet");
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
    });
  }

  /* ---- GR-06 Reviews / GR-13 Request reviews ----------------------------- */
  function initReviews() {
    var list = $("#review-list"); if (!list) return;
    var awaiting = $("[data-gr-awaiting]");
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-gr-reply]");
      if (b) {
        var art = b.closest("article");
        if ($(".review__reply", art)) { $("textarea", art).focus(); return; }
        var name = art.getAttribute("data-name").split(" ")[0];
        var box = document.createElement("form");
        box.className = "review__reply"; box.noValidate = true;
        box.innerHTML = '<div class="field"><label class="field__label" for="reply-' + name + '">Your reply</label><textarea class="input" id="reply-' + name + '" data-label="Reply">Thank you, ' + esc(name) + '! We are glad you enjoyed your visit.</textarea></div><div class="review__reply-actions"><button class="btn btn--white btn--md" type="button" data-reply-cancel>Cancel</button><button class="btn btn--dark btn--md" type="submit">Post reply</button></div>';
        art.appendChild(box); b.setAttribute("aria-expanded", "true");
        var ta = $("textarea", box); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
        return;
      }
      var c = e.target.closest("[data-reply-cancel]");
      if (c) { var a = c.closest("article"); c.closest("form").remove(); $("[data-gr-reply]", a).focus(); }
    });
    document.addEventListener("submit", function (e) {
      var box = e.target.closest(".review__reply"); if (!box) return;
      e.preventDefault();
      var ta = $("textarea", box), txt = ta.value.trim();
      if (txt.length < 2) { App.fieldError(ta, "Write a reply before posting."); ta.focus(); return; }
      var art = box.closest("article"), btn = $("[data-gr-reply]", art);
      box.remove();
      var ans = document.createElement("div"); ans.className = "review__answer";
      ans.innerHTML = "<span>Your reply · just now</span><span>" + esc(txt) + "</span>";
      art.appendChild(ans);
      btn.className = "btn btn--white btn--md"; btn.textContent = "Replied"; btn.removeAttribute("data-gr-reply"); btn.removeAttribute("aria-expanded"); btn.setAttribute("data-toast", "Reply posted just now");
      art.setAttribute("data-tags", art.getAttribute("data-tags").replace("awaiting", "replied"));
      if (awaiting) awaiting.textContent = Math.max(0, +awaiting.textContent - 1);
      toast("Reply posted to " + (art.querySelector(".review__who span:last-child").textContent.split("· ")[1] || "Google"));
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
    if (auto) auto.addEventListener("change", function () { toast(auto.checked ? "Review requests go out 2 hours after each booking" : "Automatic review requests are off"); });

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
      if (auto && a && a.checked) auto.checked = true;
      App.closeDialog(form.closest("dialog"));
      toast(n + " review " + (n === 1 ? "request" : "requests") + " sent by " + $("#req-by", form).value.toLowerCase());
    });
    form.closest("dialog").addEventListener("close", function () { form._tried = false; App.fieldError(emails, ""); });
    upd();
  }

  /* ---- GR-07 Listings / GR-14 Connect GBP -------------------------------- */
  function initListings() {
    var box = $("[data-gr-listings]"); if (!box) return;
    var MSG = { Yelp: "Yelp updated with your phone number", Facebook: "Facebook page claimed", TripAdvisor: "TripAdvisor listing created" };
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
    function fix(row) {
      var name = row.getAttribute("data-listing"), badge = $(".badge", row), btn = $("button", row);
      var old = { cls: badge.className, txt: badge.textContent };
      badge.className = "badge badge--success"; badge.textContent = "Correct";
      btn.textContent = "View"; btn.setAttribute("data-gr-listing", "view"); recount();
      toast(MSG[name] || name + " fixed", { action: "Undo", onAction: function () { badge.className = old.cls; badge.textContent = old.txt; btn.textContent = "Fix"; btn.setAttribute("data-gr-listing", "fix"); recount(); } });
    }
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-gr-listing]");
      if (b) {
        var row = b.closest("[data-listing]");
        if (b.getAttribute("data-gr-listing") === "fix") fix(row); else toast("Opening your " + row.getAttribute("data-listing") + " listing");
        return;
      }
      if (e.target.closest("[data-gr-fix-yelp]")) {
        var y = $('[data-listing="Yelp"]', box);
        if ($(".badge--success", y)) toast("Your Yelp phone number already matches"); else fix(y);
        return;
      }
      if (e.target.closest("[data-gr-sync]")) {
        var s = e.target.closest("[data-gr-sync]"); s.classList.add("is-busy");
        setTimeout(function () { s.classList.remove("is-busy"); var bad = 6 - parseInt($("[data-gr-correct]").textContent, 10); toast("Synced 6 listings." + (bad ? " " + bad + " still need fixing." : "")); }, 1200);
        return;
      }
      if (e.target.closest("[data-gr-photos]")) { $("[data-gr-photo-input]").click(); return; }
      var opt = e.target.closest("[data-gr-profile]");
      if (opt) { $$("[data-gr-profile]").forEach(function (o) { o.setAttribute("aria-checked", o === opt ? "true" : "false"); }); return; }
      if (e.target.closest("[data-gr-gbp-switch]")) { toast("Google account switching opens a Google sign-in window"); return; }
      if (e.target.closest("[data-gr-gbp-connect]")) {
        var sel = $('[data-gr-profile][aria-checked="true"]'), verified = sel.getAttribute("data-verified") === "true";
        var gb = $("[data-gr-gbp-badge]"), nm = $("[data-gr-gbp-name]"), prev = { cls: gb.className, txt: gb.textContent, name: nm.textContent };
        gb.className = "badge badge--" + (verified ? "success" : "attention"); gb.textContent = verified ? "Connected" : "Needs verification";
        nm.textContent = sel.getAttribute("data-gr-profile");
        App.closeDialog("connect-dialog");
        var sync = $("[data-gr-gbp-sync]").checked;
        toast((verified ? "Connected to " : "Linked, verification needed for ") + sel.getAttribute("data-gr-profile") + (sync ? ". Hours and photos will sync." : ""), {
          action: "Undo", onAction: function () { gb.className = prev.cls; gb.textContent = prev.txt; nm.textContent = prev.name; } });
      }
    });
    var opts = $(".profile-opts");
    if (opts) opts.addEventListener("keydown", function (e) {
      if (["ArrowDown", "ArrowUp"].indexOf(e.key) < 0) return;
      e.preventDefault(); var all = $$("[data-gr-profile]"), i = all.indexOf(document.activeElement);
      var n = all[(i + (e.key === "ArrowDown" ? 1 : all.length - 1)) % all.length]; n.click(); n.focus();
    });
    var pi = $("[data-gr-photo-input]");
    if (pi) pi.addEventListener("change", function () { if (pi.files.length) toast(pi.files.length + (pi.files.length === 1 ? " photo" : " photos") + " added to your Google profile"); pi.value = ""; });
    var hs = $("[data-gr-hours-sync]");
    if (hs) hs.addEventListener("change", function () { toast(hs.checked ? "Hours now update every connected listing" : "Hours update Google only"); });
  }

  /* ---- GR-08 Blog calendar ------------------------------------------------ */
  var MONTHS_L = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function initCalendar() {
    var cal = $("[data-gr-cal]"); if (!cal) return;
    var BASE = new Date(2026, 11, 7), TODAY = new Date(2026, 11, 12), offset = 0;
    var posts = $$("[data-post]", cal), filt = { status: "all", author: "all" };
    posts.forEach(function (p) { p._week = 0; });
    function fmtRange(a, b) {
      return a.getMonth() === b.getMonth() ? a.getDate() + " – " + b.getDate() + " " + MONTHS_L[a.getMonth()] + " " + a.getFullYear()
        : a.getDate() + " " + MONTHS_L[a.getMonth()].slice(0, 3) + " – " + b.getDate() + " " + MONTHS_L[b.getMonth()].slice(0, 3) + " " + b.getFullYear();
    }
    function render() {
      var start = new Date(BASE); start.setDate(start.getDate() + offset * 7);
      var end = new Date(start); end.setDate(end.getDate() + 6);
      $("[data-cal-range]", cal).textContent = fmtRange(start, end);
      var mid = new Date(start); mid.setDate(mid.getDate() + 3);
      $("[data-cal-month]", cal).textContent = MONTHS_L[mid.getMonth()] + " " + mid.getFullYear();
      $$("[data-head]", cal).forEach(function (h, i) {
        var d = new Date(start); d.setDate(d.getDate() + i);
        $(".bc-head__num", h).textContent = d.getDate();
        var today = d.getTime() === TODAY.getTime();
        h.classList.toggle("is-today", today); $$(".bc-col", cal)[i].classList.toggle("is-today", today);
      });
      var n = 0;
      posts.forEach(function (p) {
        var vis = p._week === offset && (filt.status === "all" || p.getAttribute("data-status") === filt.status) &&
          (filt.author === "all" || (" " + p.getAttribute("data-authors") + " ").indexOf(" " + filt.author + " ") > -1);
        p.hidden = !vis; if (p._week === offset) n++;
      });
      var b = $("[data-cal-count]", cal); b.textContent = n + " this week";
    }
    cal.addEventListener("click", function (e) {
      var nav = e.target.closest("[data-cal-nav]");
      if (nav) { offset += +nav.getAttribute("data-cal-nav"); render(); return; }
      if (e.target.closest("[data-cal-today]")) { offset = 0; render(); return; }
      var v = e.target.closest("[data-cal-view]");
      if (v && v.getAttribute("data-cal-view") !== "week") { toast(v.textContent + " view is not designed yet. Showing the week."); return; }
      var p = e.target.closest("[data-post]"); if (p) openSchedule(p);
    });
    var sd = $("[data-gr-cal-status]"), ad = $("[data-gr-cal-author]");
    if (sd) sd.addEventListener("app:select", function (e) { filt.status = e.detail.value; $("[data-dropdown-label]", sd).textContent = filt.status === "all" ? "Status" : e.detail.item.textContent; render(); });
    if (ad) ad.addEventListener("app:select", function (e) { filt.author = e.detail.value; render(); });
    var mv = $("[data-cal-month-view]");
    if (mv) mv.addEventListener("click", function () { toast("Month view is not designed yet. Showing the week."); });

    // Drag-free scheduling: post -> dialog with day / time / status
    var dlg = $("#schedule-dialog"), form = $("form[data-gr-schedule]"), cur = null;
    function mins(t) { var a = t.split(":"); return +a[0] * 60 + +a[1]; }
    function hhmm(m) { return ("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + m % 60).slice(-2); }
    function openSchedule(p) {
      cur = p;
      $("[data-sched-title]", dlg).textContent = "Move “" + p.getAttribute("data-title") + "”";
      $("[data-sched-day]", dlg).value = p.getAttribute("data-day");
      var st = $("[data-sched-time]", dlg); st.value = p.getAttribute("data-start");
      if (st.value !== p.getAttribute("data-start")) st.selectedIndex = 0;
      $("[data-sched-status]", dlg).value = p.getAttribute("data-status");
      $("[data-sched-open]", dlg).href = "gr-10-blog.html?post=" + encodeURIComponent(p.getAttribute("data-title"));
      App.openDialog("schedule-dialog", p);
    }
    function apply(p, day, start, status) {
      var len = mins(p.getAttribute("data-end")) - mins(p.getAttribute("data-start"));
      p.setAttribute("data-day", day); p.setAttribute("data-start", start); p.setAttribute("data-end", hhmm(mins(start) + len));
      p.setAttribute("data-status", status);
      p.classList.remove("bc-post--published", "bc-post--draft", "bc-post--idea");
      if (status !== "scheduled") p.classList.add("bc-post--" + status);
      $(".bc-post__time", p).textContent = start + " – " + p.getAttribute("data-end");
      p.style.top = Math.round((mins(start) - 480) / 60 * 88 + 2) + "px";
      $$(".bc-col", cal)[day].appendChild(p);
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!cur) return;
      var p = cur, prev = [p.getAttribute("data-day"), p.getAttribute("data-start"), p.getAttribute("data-status"), p.style.top];
      var day = +$("[data-sched-day]", form).value, time = $("[data-sched-time]", form).value, status = $("[data-sched-status]", form).value;
      apply(p, day, time, status);
      App.closeDialog(dlg); render();
      var dname = $$("[data-head]", cal)[day].textContent.replace(/(\D+)(\d+)/, "$1 $2");
      toast("“" + p.getAttribute("data-title") + "” moved to " + dname + ", " + time, { action: "Undo", onAction: function () { apply(p, +prev[0], prev[1], prev[2]); p.style.top = prev[3]; render(); } });
    });
    render();
  }

  /* ---- GR-09 Blog posts ---------------------------------------------------- */
  function initPosts() {
    var list = $("#post-list"); if (!list) return;
    var BK = { published: ["success", "Published"], scheduled: ["info", "Scheduled"], draft: ["attention", "Draft"] };
    try {
      var saved = JSON.parse(sessionStorage.getItem("gr-post") || "null");
      if (saved) {
        var row = $$("[data-post-title]", list).filter(function (r) { return r.getAttribute("data-post-title") === saved.original; })[0];
        if (!row) {
          row = document.createElement("div");
          row.innerHTML = '<span class="row-table__stack"><span></span><span></span></span><span class="badge"></span><a class="btn btn--secondary btn--md">Edit</a>';
          list.insertBefore(row, list.firstChild);
        }
        row.setAttribute("data-post-title", saved.title); row.setAttribute("data-tags", saved.status);
        var sp = $$(".row-table__stack span", row); sp[0].textContent = saved.title;
        sp[1].textContent = saved.author + " · " + (saved.status === "draft" ? (saved.date ? saved.date.split(",")[0].replace(/ 20\d\d/, "") : "Not scheduled") : saved.date.split(",")[0].replace(/ 20\d\d/, ""));
        var b = $(".badge", row); b.className = "badge badge--" + BK[saved.status][0]; b.textContent = BK[saved.status][1];
        $("a", row).href = "gr-10-blog.html?post=" + encodeURIComponent(saved.title);
        row.classList.add("is-new");
        sessionStorage.removeItem("gr-post");
      }
    } catch (err) { /* storage unavailable */ }
    var imp = $("[data-gr-import]"), inp = $("[data-gr-import-input]");
    if (imp && inp) {
      imp.addEventListener("click", function () { inp.click(); });
      inp.addEventListener("change", function () { if (inp.files[0]) toast("Importing posts from " + inp.files[0].name + ". New drafts appear here when ready."); inp.value = ""; });
    }
  }

  /* ---- GR-10 Blog post editor ---------------------------------------------- */
  var POSTS = {
    "Gentle skincare routine guide": { status: "published", date: "3 Dec 2026, 9:00 AM", author: "Maya Chen", kw: "gentle skincare routine" },
    "Winter skin care checklist": { status: "scheduled", date: "8 Dec 2026, 9:00 AM", author: "Maya Chen", kw: "winter skin care" },
    "Face oil 101": { status: "draft", date: "10 Dec 2026, 9:00 AM", author: "Sofia Lindqvist", kw: "organic face oil" },
    "Peel FAQ": { status: "scheduled", date: "15 Dec 2026, 9:00 AM", author: "Maya Chen", kw: "chemical peel" },
    "Holiday gift ideas": { status: "scheduled", date: "17 Dec 2026, 9:00 AM", author: "Sofia Lindqvist", kw: "skincare gift" },
    "Year in review": { status: "draft", date: "", author: "Maya Chen", kw: "" }
  };
  var DATE_RE = /^\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) 20\d\d, \d{1,2}:\d\d (AM|PM)$/;
  function initEditor() {
    var form = $("form[data-gr-post]"); if (!form) return;
    var title = $("#post-title"), status = $("[data-post-status]"), date = $("#post-date"), kw = $("#post-kw"), desc = $("#post-desc"), body = $("[data-post-body]");
    var heading = $("[data-post-heading]"), meta = $("[data-post-meta]"), badge = $("[data-post-badge]"), score = $("[data-post-score]"), publish = $("[data-post-publish]");
    var original = title.value, savedOnce = false;
    var name = params.get("post"), fresh = params.get("new");
    if (name && POSTS[name]) {
      var d = POSTS[name]; title.value = original = name; status.value = d.status; date.value = d.date; $("#post-author").value = d.author; kw.value = d.kw;
      if (name !== "Winter skin care checklist") { desc.value = ""; body.innerHTML = "<p>Start writing your post here.</p>"; }
    } else if (fresh) {
      original = "";
      title.value = fresh === "1" ? "" : fresh; status.value = "draft"; date.value = ""; kw.value = params.get("keyword") || ""; desc.value = "";
      body.innerHTML = "<p>Start writing your post here.</p>";
      meta.textContent = "New draft · not saved yet";
    }
    if (params.get("keyword") && !fresh) { kw.value = params.get("keyword"); }
    function setBadge(el, k, t) { el.className = "badge badge--" + k; el.textContent = t; }
    function upd() {
      heading.textContent = title.value.trim() || "Untitled post";
      var st = status.value;
      setBadge(badge, st === "published" ? "success" : st === "scheduled" && savedOnce ? "info" : "attention", st === "published" ? "Published" : st === "scheduled" && savedOnce ? "Scheduled" : "Draft");
      publish.textContent = st === "scheduled" ? "Schedule" : st === "draft" ? "Publish" : "Update";
      if (st === "scheduled" && !savedOnce && !fresh) publish.textContent = "Publish";
      // Search and AI score: keyword in title, in body, meta length, title length
      var k = kw.value.trim().toLowerCase(), t = title.value.toLowerCase(), b = body.textContent.toLowerCase(), dl = desc.value.trim().length, tl = title.value.trim().length;
      var s = 46 + (k ? 10 : 0) + (k && t.indexOf(k) > -1 ? 15 : 0) + (k && b.indexOf(k.split(" ")[0]) > -1 ? 6 : 0) + (dl >= 50 && dl <= 160 ? 10 : dl ? 4 : 0) + (tl >= 20 && tl <= 60 ? 0 : -6);
      s = Math.max(0, Math.min(100, s));
      setBadge(score, s >= 70 ? "success" : s >= 50 ? "attention" : "danger", s + " / 100");
    }
    form.addEventListener("input", upd); status.addEventListener("change", upd);
    // Toolbar
    var tools = $(".editor-tools"), imgIn = $("[data-gr-inline-image]");
    tools.addEventListener("mousedown", function (e) { if (e.target.closest("[data-cmd]")) e.preventDefault(); });
    tools.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cmd]"); if (!b) return;
      var c = b.getAttribute("data-cmd");
      if (c !== "ai" && c !== "image" && !body.contains(window.getSelection().anchorNode)) { body.focus(); }
      if (c === "bold") document.execCommand("bold");
      else if (c === "italic") document.execCommand("italic");
      else if (c === "h2") document.execCommand("formatBlock", false, "h2");
      else if (c === "list") document.execCommand("insertUnorderedList");
      else if (c === "link") {
        var sel = window.getSelection();
        if (!sel.toString()) { toast("Select some text first, then add a link"); return; }
        var url = window.prompt("Link address", "https://allinax.studio/services");
        if (url) document.execCommand("createLink", false, url);
      } else if (c === "image") imgIn.click();
      else if (c === "ai") {
        var p = document.createElement("p");
        var topic = (kw.value.trim() || title.value.trim() || "your routine").toLowerCase();
        p.textContent = "Finish with a richer moisturiser at night. Look for ceramides and squalane, and keep " + topic + " simple: cleanse, hydrate, protect.";
        body.appendChild(p); upd();
        toast("AI added a paragraph", { action: "Undo", onAction: function () { p.remove(); upd(); } });
      }
      upd();
    });
    imgIn.addEventListener("change", function () {
      var f = imgIn.files[0]; if (!f) return;
      var fig = document.createElement("p"); var im = document.createElement("img");
      im.src = URL.createObjectURL(f); im.alt = f.name; im.style.maxWidth = "100%"; im.style.borderRadius = "12px";
      fig.appendChild(im); body.appendChild(fig); imgIn.value = ""; toast("Image added to the post");
    });
    // Featured image
    var choose = $("[data-post-choose]"), file = $("[data-post-file]"), img = $("[data-post-image]");
    choose.addEventListener("click", function () { file.click(); });
    file.addEventListener("change", function () {
      var f = file.files[0]; if (!f) return;
      var old = img.src, oldCls = img.className;
      img.src = URL.createObjectURL(f); img.className = "is-user"; img.alt = "Featured image: " + f.name;
      toast("Featured image updated", { action: "Undo", onAction: function () { img.src = old; img.className = oldCls; } });
      file.value = "";
    });
    function store(st) {
      try { sessionStorage.setItem("gr-post", JSON.stringify({ original: original, title: title.value.trim(), status: st, date: date.value.trim(), author: $("#post-author").value })); } catch (err) { /* ignore */ }
    }
    function validTitle() {
      var m = title.value.trim() ? "" : "Add a title before saving."; App.fieldError(title, m); if (m) title.focus(); return !m;
    }
    $("[data-post-save]").addEventListener("click", function () {
      if (!validTitle()) return;
      store("draft");
      go("gr-09-blog.html", "Draft saved: " + title.value.trim());
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validTitle()) return;
      var st = status.value === "draft" ? "published" : status.value;
      if (st === "scheduled") {
        var v = date.value.trim(), m = !v ? "Pick a publish date to schedule this post." : DATE_RE.test(v) ? "" : "Use a date like 8 Dec 2026, 9:00 AM.";
        App.fieldError(date, m); if (m) { date.focus(); return; }
      }
      if (st === "published" && !date.value.trim()) date.value = "10 Dec 2026, 9:00 AM";
      store(st); savedOnce = true;
      go("gr-09-blog.html", st === "scheduled" ? "“" + title.value.trim() + "” scheduled for " + date.value.trim() : "“" + title.value.trim() + "” published");
    });
    if (params.get("ai")) setTimeout(function () { $('[data-cmd="ai"]').click(); }, 300);
    upd();
  }

  /* ---- Boot ------------------------------------------------------------------ */
  function boot() {
    $$("[data-dot-cols]").forEach(renderDots);
    $$("[data-heat-grid]").forEach(renderHeat);
    $$("[data-score-bar]").forEach(renderHatch);
    initScan(); initSeo(); initKeywords(); initAi(); initCharts(); initReviews(); initListings(); initCalendar(); initPosts(); initEditor();
    var msg = params.get("gr_toast");
    if (msg) {
      setTimeout(function () { toast(msg); }, 150);
      params.delete("gr_toast");
      history.replaceState(null, "", window.location.pathname + (params.toString() ? "?" + params : "") + window.location.hash);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
