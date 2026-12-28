/* ==========================================================================
   home.js: Home overlays. Load right after shell.js and BEFORE app.js
   (no defer), so app.js wires the panels and dialog it adds.

   - Ask AI panel (HM-03) ........ [data-panel-open="ask-ai"]     state "ask-ai"
   - Review your AI offer (HM-04)  [data-dialog-open="ai-offer"]  state "ai-offer"
   - Review AI drafts (HM-05) .... [data-panel-open="ai-drafts"]  state "ai-drafts"
   State = ?state=x, #x or body[data-state="x"], as for dialogs (App.initState).

   The answers and drafts are samples: nothing is sent to an AI service. Publishing the
   offer and adding drafts is done by js/home-live.js (real discount, products, services).
   ========================================================================== */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var ACC = window.AllinaxAccount || {}, REAL = !!ACC.real;                 // a real account has no AI and no samples: see js/home-real.js
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function icon(name, extra) { return '<span class="icon ' + (extra || "") + " i-" + name + '" aria-hidden="true"></span>'; }
  var CLOSE = '<button class="panel__close" type="button" data-panel-close aria-label="Close">' + icon("x-20", "icon--20") + "</button>";

  /* ---- Ask AI (HM-03) ---------------------------------------------------- */
  var ANSWERS = [
    { q: "How can I fill my quiet afternoons?", match: /quiet|afternoon|empty|free slot|fill/i, sources: ["Bookings", "Customers"],
      text: "Thursdays after 4 pm are your quietest time: 3 of 8 slots are usually free. A 15% offer for those slots could bring in about $210 more a week.",
      actions: [{ label: "Create offer", offer: true }, { label: "Message regulars", ask: "Draft a message to my regulars about the offer" }] },
    { q: "Who hasn’t booked in 60 days?", match: /60 days|hasn.t booked|haven.t booked|inactive|lapsed/i, sources: ["Customers"],
      text: "12 regulars haven’t booked in 60 days. Most of them came for facials. I can draft a short win-back message with a 10% code.",
      actions: [{ label: "Draft message", ask: "Draft a win-back message" }, { label: "Show list", href: "cu-01-customers.html" }] },
    { q: "Draft a message to my regulars about the offer", match: /message.*(regular|offer)|email.*regular/i, sources: ["Customers"], copy: true,
      text: "Hi! We have a few quiet spots on Thursdays after 4 pm. Book one this month and get 15% off any service. See you soon, Bloom Studio" },
    { q: "Draft a win-back message", match: /win.?back|draft.*message|write.*(message|email)/i, sources: ["Customers"], copy: true,
      text: "Hi! It has been a while since your last visit. Here is 10% off your next facial, valid for 30 days. We would love to see you again. Bloom Studio" },
    { q: "What sold best this week?", match: /sold|best|top.*(product|seller)|sell/i, sources: ["Store"],
      text: "The store made $2,760 in the last 7 days. Hydra glow serum was your best seller. Rose Facial Oil is down to 4 left, so reorder it soon.",
      actions: [{ label: "Open inventory", href: "st-05-inventory.html" }, { label: "See orders", href: "st-03-orders.html" }] },
    { q: "Draft an Instagram post", match: /instagram|post|caption|social/i, sources: ["Bookings", "Store"], copy: true,
      text: "Your Thursday glow-up is waiting. We have a few spots left after 4 pm this week. Tap the link in our bio to book your facial. #BloomStudio #GlowSimplified" },
    { q: "Forecast next month", match: /forecast|next month|predict|expect/i, sources: ["Money", "Bookings"],
      text: "If the last 7 days ($9,384, up 12.4%) are typical, next month could bring in about $40,000. Filling your Thursday afternoons would add about $840.",
      actions: [{ label: "Open reports", href: "mn-16-reports.html" }] }
  ];
  var FALLBACK = { text: "I can only answer sample questions until AI is connected. Try asking about quiet times, best sellers, customers who stopped booking, or next month.", sources: [] };

  function answerHTML(a) {
    var src = (a.sources || []).map(function (s) { return '<span class="badge">' + s + "</span>"; }).join("");
    var acts = (a.actions || []).map(function (x, i) {
      var c = 'class="btn btn--md ' + (i ? "btn--surface" : "btn--primary") + '"';
      if (x.href) return "<a " + c + ' href="' + x.href + '">' + x.label + "</a>";
      return "<button " + c + ' type="button" ' + (x.offer ? "data-ai-offer" : 'data-ai-ask="' + esc(x.ask) + '"') + ">" + x.label + "</button>";
    }).join("");
    if (a.copy) acts = '<button class="btn btn--md btn--primary" type="button" data-ai-copy>Copy text</button>';
    return '<p class="ask-ai__text">' + esc(a.text) + "</p>" +
      (src ? '<div class="ask-ai__sources"><span class="t-body-s c-muted">Based on</span>' + src + "</div>" : "") +
      (acts ? '<div class="ask-ai__actions">' + acts + "</div>" : "");
  }
  function pair(a) { return '<p class="ask-ai__q">' + esc(a.q) + '</p><div class="ask-ai__a">' + answerHTML(a) + "</div>"; }

  var askReal = !REAL ? "" :
    '<div class="panel-scrim panel-scrim--ai" data-panel-scrim="ask-ai"></div>' +
    '<section class="panel panel--ai" id="ask-ai" role="dialog" aria-modal="true" aria-labelledby="ask-ai-title">' +
      '<div class="panel__header"><h2 class="panel__title t-card-title" id="ask-ai-title">Ask AI</h2>' + CLOSE + "</div>" +
      '<p class="t-body-m c-body">AI is not connected yet. Until then, pick a question and it is looked up in your saved records.</p>' +
      '<div class="ask-ai__thread" data-ai-thread aria-live="polite"></div>' +
      '<div class="ask-ai__suggestions">' + ["What is booked today?", "Who hasn’t booked in 60 days?", "What sold best in 30 days?", "What is still unpaid?"].map(function (q) {
        return '<button class="ask-ai__pill" type="button" data-ai-ask="' + q + '">' + q + "</button>"; }).join("") + "</div></section>";
  var askPanel = REAL ? askReal :
    '<div class="panel-scrim panel-scrim--ai" data-panel-scrim="ask-ai"></div>' +
    '<section class="panel panel--ai" id="ask-ai" role="dialog" aria-modal="true" aria-labelledby="ask-ai-title">' +
      '<div class="panel__header"><h2 class="panel__title t-card-title" id="ask-ai-title">Ask AI</h2>' + CLOSE + "</div>" +
      '<p class="t-body-s c-muted">Answers use your bookings, store, money and customers.</p>' +
      '<div class="ask-ai__thread" data-ai-thread aria-live="polite">' + pair(ANSWERS[0]) + pair(ANSWERS[1]) + "</div>" +
      '<div class="ask-ai__suggestions">' + ["What sold best this week?", "Draft an Instagram post", "Forecast next month"].map(function (q) {
        return '<button class="ask-ai__pill" type="button" data-ai-ask="' + q + '">' + q + "</button>"; }).join("") + "</div>" +
      '<form data-ai-form><label class="input ask-ai__input">' + icon("search", "icon--flip-x") +
        '<input class="input__control" type="text" autocomplete="off" placeholder="Ask anything about your business" aria-label="Ask anything about your business"></label></form>' +
    "</section>";

  function ask(q) {
    var thread = $("[data-ai-thread]");
    var a = REAL ? HomeReal.answer(q) : ANSWERS.filter(function (x) { return x.q.toLowerCase() === q.toLowerCase(); })[0] ||
            ANSWERS.filter(function (x) { return x.match.test(q); })[0] || FALLBACK;
    var bubble = document.createElement("p"); bubble.className = "ask-ai__q"; bubble.textContent = q;
    var card = document.createElement("div"); card.className = "ask-ai__a is-thinking";
    card.innerHTML = '<p class="ask-ai__text">' + (REAL ? "Looking at your records…" : "Looking at your business…") + '</p>';
    thread.appendChild(bubble); thread.appendChild(card);
    thread.scrollTop = thread.scrollHeight;
    setTimeout(function () {
      card.classList.remove("is-thinking"); card.innerHTML = answerHTML(a);
      thread.scrollTop = bubble.offsetTop - thread.offsetTop;
    }, 600);
  }

  /* ---- AI offer (HM-04) --------------------------------------------------- */
  function select(id, label, opts) {
    return '<div class="field"><label class="field__label" for="' + id + '">' + label + '</label><select class="input select" id="' + id + '">' +
      opts.map(function (o) { return "<option>" + o + "</option>"; }).join("") + "</select></div>";
  }
  function toggle(title, sub) {
    return '<label class="toggle-row"><input class="toggle" type="checkbox" checked aria-label="' + title + '"><span class="toggle-row__text"><span class="toggle-row__title">' + title + '</span><span class="toggle-row__sub">' + sub + "</span></span></label>";
  }
  var offerDialog =
    '<dialog class="dialog" id="ai-offer" data-state-open="ai-offer" aria-labelledby="ai-offer-title">' +
      '<span class="dialog__icon dialog__icon--lilac">' + icon("sparkles-26", "icon--26 icon--flip-y") + "</span>" +
      '<div class="dialog__text"><h2 class="t-title-m" id="ai-offer-title">' + (REAL ? "Create an offer" : "Review your AI offer") + "</h2>" +
      '<p class="dialog__desc">' + (REAL ? "AI is not connected yet, so nothing is drafted for you. Fill in the details and the offer is saved as a discount." : "Drafted from your bookings: Thursdays after 4 pm are quiet. It could earn about $210 more a week. Check the details, then publish.") + "</p></div>" +
      '<form class="stack dialog__form" data-ai-offer-form novalidate>' +
        '<div class="field"><label class="field__label" for="ao-name">Offer name</label><input class="input" id="ao-name" type="text" value="' + (REAL ? "" : "Quiet afternoon offer") + '"><p class="field__hint" hidden></p></div>' +
        '<div class="form-row form-row--16"><div class="field"><label class="field__label" for="ao-pct">Discount (%)</label><input class="input" id="ao-pct" type="text" inputmode="numeric" value="' + (REAL ? "" : "15") + '"><p class="field__hint" hidden></p></div>' +
        select("ao-applies", "Applies to", REAL ? ["All services"] : ["All services", "Facials", "Massage", "Lash and brow"]) + "</div>" +
        '<div class="form-row form-row--16">' + select("ao-days", "Days", REAL ? ["Every day", "Every weekday", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"] : ["Thursdays", "Mondays", "Tuesdays", "Wednesdays", "Fridays", "Every weekday"]) +
        select("ao-time", "Time", REAL ? ["All day", "Before 11:00 am", "12:00 to 2:00 pm", "After 4:00 pm"] : ["After 4:00 pm", "Before 11:00 am", "12:00 to 2:00 pm", "All day"]) + "</div>" +
        '<div class="ai-offer__toggles">' + (REAL ? "" : toggle("Email regular customers", "Sends the offer to 42 customers who booked in the last 90 days")) + toggle("End after 4 weeks", REAL ? "Turns off by itself" : "Turns off by itself on 21 Jan 2027") + "</div>" +
        '<div class="dialog__actions"><button class="btn btn--white" type="button" data-ai-offer-later>Edit later</button><button class="btn btn--dark" type="submit">Publish offer</button></div>' +
      "</form></dialog>";

  function fieldError(input, msg) {
    var f = input.closest(".field"), h = $(".field__hint", f);
    f.classList.toggle("field--error", !!msg);
    if (msg) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
    h.hidden = !msg; h.textContent = msg || "";
  }
  function publishOffer() {
    var name = $("#ao-name"), pct = $("#ao-pct"), v = pct.value.trim().replace(/%$/, "");
    var badName = !name.value.trim(), badPct = !/^\d+$/.test(v) || +v < 1 || +v > 100;
    fieldError(name, badName ? "Enter a name for the offer" : "");
    fieldError(pct, badPct ? "Enter a whole number from 1 to 100" : "");
    if (badName || badPct) { (badName ? name : pct).focus(); return; }
    App.closeDialog("ai-offer");
    var box = $$("#ai-offer .toggle");
    HomeLive.offer({ name: name.value.trim(), pct: +v, applies: $("#ao-applies").value, days: $("#ao-days").value, time: $("#ao-time").value, email: !REAL && box[0].checked, ends: box[box.length - 1].checked });
  }

  /* ---- AI drafts (HM-05) --------------------------------------------------- */
  var DRAFTS = REAL ? [] : [
    { group: "Services", name: "Hydrafacial", meta: "60 min · Three-step cleanse and hydrate", price: 150, alt: { name: "Glow facial", meta: "50 min · Cleanse, mask and LED light", price: 130 } },
    { group: "Services", name: "Brow lamination", meta: "45 min · Lift, set and tint", price: 65, alt: { name: "Brow shape and tint", meta: "30 min · Shape, tint and finish", price: 45 } },
    { group: "Products", name: "Hydra glow serum", meta: "30 ml · Skincare · 120 in stock", price: 38, img: "assets/img/store/p-hydra-glow.jpg", alt: { name: "Daily glow serum", meta: "30 ml · Skincare · 120 in stock", price: 36 } },
    { group: "Products", name: "Vitamin C brightening serum", meta: "30 ml · Skincare · 80 in stock", price: 44, img: "assets/img/store/p-vitamin-c.jpg", alt: { name: "Vitamin C day serum", meta: "30 ml · Skincare · 80 in stock", price: 42 } }
  ];
  DRAFTS.forEach(function (d) { d.on = true; });
  function money(n) { return "$" + (n % 1 ? n.toFixed(2) : n); }

  var draftsPanel =
    '<div class="panel-scrim panel-scrim--ai" data-panel-scrim="ai-drafts"></div>' +
    '<section class="panel panel--ai panel--drafts" id="ai-drafts" role="dialog" aria-modal="true" aria-labelledby="ai-drafts-title">' +
      '<div class="panel__header"><h2 class="t-title-s" id="ai-drafts-title">Review AI drafts</h2><span class="badge badge--info" data-draft-total></span><span class="flex-1"></span>' + CLOSE + "</div>" +
      '<p class="t-body-m c-body">AI drafted these from your brand and business description. Untick anything you do not want, edit the details, then add them to your store and booking page.</p>' +
      '<div class="drafts" data-drafts></div>' +
      '<div class="drafts__foot"><p class="t-body-s c-muted">You can change everything later in Store and Bookings.</p>' +
      '<div class="btn-row"><button class="btn btn--white" type="button" data-drafts-redo>Ask AI to redo</button><button class="btn btn--primary btn--icon-left" type="button" data-drafts-add>' + icon("plus") + "<span></span></button></div></div>" +
    "</section>";

  function draftHTML(d, i) {
    var tile = d.img ? '<img class="draft__thumb" src="' + d.img + '" alt="">' : '<span class="draft__tile">' + icon("sparkles-20", "icon--20 icon--flip-y") + "</span>";
    var form = !d.editing ? "" :
      '<form class="draft__form" data-draft-form novalidate><div class="field"><label class="field__label" for="dr-n' + i + '">Name</label><input class="input" id="dr-n' + i + '" name="name" value="' + esc(d.name) + '"><p class="field__hint" hidden></p></div>' +
      '<div class="field"><label class="field__label" for="dr-m' + i + '">Details</label><input class="input" id="dr-m' + i + '" name="meta" value="' + esc(d.meta) + '"></div>' +
      '<div class="field"><label class="field__label" for="dr-p' + i + '">Price ($)</label><input class="input" id="dr-p' + i + '" name="price" inputmode="decimal" value="' + d.price + '"><p class="field__hint" hidden></p></div>' +
      '<div class="dialog__actions"><button class="btn btn--surface btn--md" type="button" data-draft-cancel>Cancel</button><button class="btn btn--dark btn--md" type="submit">Save</button></div></form>';
    return '<div class="draft' + (d.on ? "" : " is-off") + '" data-draft="' + i + '"><div class="draft__row">' +
      '<input class="checkbox checkbox--ink" type="checkbox"' + (d.on ? " checked" : "") + ' aria-label="Add ' + esc(d.name) + '">' + tile +
      '<div class="draft__text"><span class="t-body-m-medium c-ink">' + esc(d.name) + '</span><span class="draft__meta">' + esc(d.meta) + "</span></div>" +
      '<span class="draft__price t-body-m-medium c-ink">' + money(d.price) + "</span>" +
      (d.editing ? "" : '<button class="btn btn--surface btn--md" type="button" data-draft-edit aria-label="Edit ' + esc(d.name) + '">Edit</button>') + "</div>" + form + "</div>";
  }
  function renderDrafts() {
    var box = $("[data-drafts]"), html = "";
    ["Services", "Products"].forEach(function (g) {
      var rows = DRAFTS.filter(function (d) { return d.group === g && !d.added; });
      if (rows.length) html += '<h3 class="t-overline c-muted">' + g + " · " + rows.length + "</h3>" + rows.map(function (d) { return draftHTML(d, DRAFTS.indexOf(d)); }).join("");
    });
    box.innerHTML = html || '<p class="t-body-m c-muted">All drafts are added. Ask AI to redo to get new ones.</p>';
    countDrafts();
  }
  function countDrafts() {
    var left = DRAFTS.filter(function (d) { return !d.added; }).length, n = DRAFTS.filter(function (d) { return d.on && !d.added; }).length;
    $("[data-draft-total]").textContent = left + (left === 1 ? " draft" : " drafts");
    var add = $("[data-drafts-add]");
    add.disabled = !n; $("span:last-child", add).textContent = "Add " + n + (n === 1 ? " item" : " items");
  }

  if (REAL) draftsPanel =
    '<div class="panel-scrim panel-scrim--ai" data-panel-scrim="ai-drafts"></div>' +
    '<section class="panel panel--ai panel--drafts" id="ai-drafts" role="dialog" aria-modal="true" aria-labelledby="ai-drafts-title">' +
      '<div class="panel__header"><h2 class="t-title-s" id="ai-drafts-title">AI drafts</h2><span class="flex-1"></span>' + CLOSE + "</div>" +
      ACC.emptyCard({ title: "AI is not connected yet", text: "There are no drafts. Add your services and products yourself for now.", actions: [{ label: "Add service", href: "bk-06-service.html?new=1", primary: true }, { label: "Add product", href: "st-02-product.html?new=1" }] }) + "</section>";

  /* ---- Mount, then page state (runs before app.js) --------------------------- */
  var mount = document.createElement("div");
  mount.innerHTML = askPanel + draftsPanel + offerDialog;
  while (mount.firstChild) document.body.appendChild(mount.firstChild);
  if (!REAL) renderDrafts();
  var state = new URLSearchParams(location.search).get("state") || location.hash.slice(1) || document.body.getAttribute("data-state");
  if (state === "ask-ai" || state === "ai-drafts") document.body.setAttribute("data-panel-autoopen", state);

  /* ---- Events ------------------------------------------------------------------- */
  document.addEventListener("click", function (e) {
    var t = e.target, el;
    if ((el = t.closest("[data-ai-ask]"))) { ask(el.getAttribute("data-ai-ask")); return; }
    if (t.closest("[data-ai-offer]")) {
      var opener = $("#ask-ai")._opener;
      App.closePanel("ask-ai"); App.openDialog("ai-offer", opener, { focusDialog: true }); return;
    }
    if ((el = t.closest("[data-ai-copy]"))) {
      var text = $(".ask-ai__text", el.closest(".ask-ai__a")).textContent;
      var ok = function () { App.toast("Text copied"); }, no = function () { App.toast("Could not copy. Select the text and copy it yourself."); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, no); else no();
      return;
    }
    if (t.closest("[data-ai-offer-later]")) { App.closeDialog("ai-offer"); App.toast("Your changes stay here until you leave this page"); return; }
    if ((el = t.closest("[data-draft-edit]"))) {
      var i = el.closest("[data-draft]").getAttribute("data-draft");
      DRAFTS.forEach(function (d, k) { d.editing = k === +i; }); renderDrafts(); $("#dr-n" + i).focus(); return;
    }
    if ((el = t.closest("[data-draft-cancel]"))) {
      var c = +el.closest("[data-draft]").getAttribute("data-draft"); DRAFTS[c].editing = false; renderDrafts();
      $('[data-draft="' + c + '"] [data-draft-edit]').focus(); return;
    }
    if (t.closest("[data-drafts-redo]")) {
      var box = $("[data-drafts]"), btn = t.closest("[data-drafts-redo]");
      box.classList.add("is-thinking"); btn.disabled = true; $("[data-drafts-add]").disabled = true;
      setTimeout(function () {
        DRAFTS.forEach(function (d) {
          var old = { name: d.name, meta: d.meta, price: d.price };
          d.name = d.alt.name; d.meta = d.alt.meta; d.price = d.alt.price; d.alt = old; d.on = true; d.added = d.editing = false;
        });
        box.classList.remove("is-thinking"); btn.disabled = false; renderDrafts(); App.toast("4 other sample drafts are ready");
      }, 800);
      return;
    }
    if (t.closest("[data-drafts-add]")) {
      var picked = DRAFTS.filter(function (d) { return d.on && !d.added; });
      picked.forEach(function (d) { d.added = true; d.editing = false; });
      renderDrafts(); App.closePanel("ai-drafts");
      HomeLive.addDrafts(picked);
    }
  });
  document.addEventListener("change", function (e) {
    var row = e.target.matches(".draft .checkbox") && e.target.closest("[data-draft]");
    if (!row) return;
    DRAFTS[+row.getAttribute("data-draft")].on = e.target.checked;
    row.classList.toggle("is-off", !e.target.checked); countDrafts();
  });
  document.addEventListener("submit", function (e) {
    if (e.target.matches("[data-ai-form]")) {
      e.preventDefault();
      var input = $("input", e.target), q = input.value.trim();
      if (q) { ask(q); input.value = ""; } else input.focus();
    }
    if (e.target.matches("[data-ai-offer-form]")) { e.preventDefault(); publishOffer(); }
    if (e.target.matches("[data-draft-form]")) {
      e.preventDefault();
      var f = e.target.elements, i = +e.target.closest("[data-draft]").getAttribute("data-draft"), p = f.price.value.trim().replace(/^\$/, "");
      var badName = !f.name.value.trim(), badPrice = !/^\d+(\.\d{1,2})?$/.test(p);
      fieldError(f.name, badName ? "Enter a name" : ""); fieldError(f.price, badPrice ? "Enter a price, like 45 or 45.50" : "");
      if (badName || badPrice) { (badName ? f.name : f.price).focus(); return; }
      var d = DRAFTS[i]; d.name = f.name.value.trim(); d.meta = f.meta.value.trim(); d.price = +p; d.editing = false; renderDrafts();
      $('[data-draft="' + i + '"] [data-draft-edit]').focus();
    }
  });
})();
