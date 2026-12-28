/* ==========================================================================
   help.js: Help and support (AU-10). Loaded after app.js.
   - Guides dialog ....... [data-guides]; ?guide=domain opens one guide
   - Start a chat ........ goes to the message form (there is no live chat yet)
   - System status ....... says what is true: no monitoring is connected
   - Your requests ....... samples plus the ones saved in this browser
                           (localStorage "ax-support" { v: 1, list }); nothing is emailed yet
   - Search .............. filters the popular questions and lists matching guides
   ========================================================================== */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* id: [title, short text, steps, link, link label] */
  var GUIDES = {
    booking: ["Add a booking", "For phone and walk-in customers", ["Open Bookings and choose New booking.", "Pick the customer, or add a new one.", "Choose the service, team member, day and time. Only free times are shown.", "Check the summary and choose Create booking."], "bk-04-new.html", "New booking"],
    service: ["Set up a service", "Price, length and who does it", ["Open Bookings, then Services.", "Choose New service, or open one to edit it.", "Set the name, length, price and the team members who offer it.", "Turn on online booking so customers can book it themselves, then save."], "bk-05-services.html", "Open services"],
    deposit: ["Take a deposit", "Protect your time from no-shows", ["Open Bookings, then Policies.", "Turn on deposits and choose a fixed amount or a percentage.", "Set how late a customer can cancel and still get the deposit back.", "Save. New bookings follow these rules."], "bk-08-policies.html", "Open policies"],
    product: ["Add a product", "Photos, price and stock", ["Open Store and choose Add product.", "Add a name, a photo and a price.", "Enter a SKU and how many you have in stock.", "Choose Publish to show it in your store, or save it as a draft."], "st-02-product.html?new=1", "Add a product"],
    order: ["Pack and ship an order", "From paid to delivered", ["Open Store, then Orders, and open the order.", "Print the packing slip and pack the items.", "Choose the courier and add the tracking number.", "Mark the order as shipped, then as delivered when it arrives."], "st-03-orders.html", "Open orders"],
    invoice: ["Create an invoice", "Bill a customer for your work", ["Open Money, then Invoices, and choose New invoice.", "Pick the customer and add each item with its price.", "Check the tax and the due date.", "Save it, or download the PDF to send yourself."], "mn-05-invoice.html", "New invoice"],
    payouts: ["Find your payouts", "See what is on its way to your bank", ["Open Money, then Payouts.", "The top cards show the next payout and its date.", "Open a payout to see the sales inside it."], "mn-09-payouts.html", "Open payouts"],
    domain: ["Connect your own domain", "Use an address you already own", ["Open Business page, then Domain, and choose Connect a domain.", "Type your domain, like yourstudio.com, and pick where you bought it.", "Sign in at that company in another tab and open its DNS settings.", "Add the records shown on the Domain page. Copy each value exactly.", "Come back and check the records. DNS changes can take up to 48 hours to spread."], "bp-04-domain.html", "Open domain"],
    team: ["Add a team member", "Give people the right access", ["Open Settings, then Team.", "Choose Invite and enter their name and email.", "Pick a role. Staff see their own work, managers see more.", "Save the invite."], "se-03-team.html", "Open team"],
    export: ["Export your customers", "Get a CSV file", ["Open Customers.", "Filter the list, or tick the customers you want.", "Choose Export. A CSV file downloads to your computer."], "cu-01-customers.html", "Open customers"]
  };
  function link(id) { var g = GUIDES[id]; return '<button class="faq-row" type="button" data-guide="' + id + '"><span>' + esc(g[0]) + '</span><span class="icon icon--24 i-arrow-right-24 icon--arrow-r" aria-hidden="true"></span></button>'; }
  function openList() { App.makeDialog({ id: "guides", title: "Guides", desc: "Short steps for the main tasks.", body: '<div class="help-guides">' + Object.keys(GUIDES).map(link).join("") + "</div>", actions: [["Close"]] }); }
  function openGuide(id, back) {
    var g = GUIDES[id], opener = document.activeElement;
    App.makeDialog({ id: "guide", title: g[0], desc: g[1], body: '<ol class="help-steps">' + g[2].map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>",
      actions: [[back ? "All guides" : "Close", "white", function () { if (back) setTimeout(openList, 0); }], [g[4], "dark", function () { location.href = g[3]; }]] });
    void opener;
  }

  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-guide]");
    if (g) { var d = g.closest("dialog"); if (d) App.closeDialog(d); openGuide(g.getAttribute("data-guide"), !!d); return; }
    if (e.target.closest("[data-guides]")) { openList(); return; }
    if (e.target.closest("[data-status]")) App.makeDialog({ id: "status", title: "System status", desc: "Live monitoring is not connected yet, so we can’t show the status of each service here. If something is not working, tell us and include what you were doing.",
      actions: [["Close"], ["Report a problem", "dark", function () { setTimeout(function () { toForm("Something else"); }, 0); }]] });
    if (e.target.closest("#start-chat")) { toForm(); App.toast("Live chat is not open yet. Leave us a message here instead."); }
  });
  function toForm(topic) {
    var t = $("#topic"); if (topic) { t.value = topic; t.dispatchEvent(new Event("change", { bubbles: true })); }
    $("#contact-form").scrollIntoView({ block: "center" }); (topic ? $("#message") : t).focus();
  }

  /* ---- Search --------------------------------------------------------------------- */
  var input = $("#help-search"), faq = $("#faq"), empty = $("#faq-empty"), asked = $$(".faq-row", faq);
  input.addEventListener("input", function () {
    var q = input.value.trim().toLowerCase(), shown;
    $$("[data-guide]", faq).forEach(function (b) { b.remove(); });
    asked.forEach(function (r) { r.hidden = !!q && r.textContent.toLowerCase().indexOf(q) < 0; });
    if (q) empty.insertAdjacentHTML("beforebegin", Object.keys(GUIDES).filter(function (id) { var g = GUIDES[id]; return (g[0] + " " + g[1] + " " + g[2].join(" ")).toLowerCase().indexOf(q) > -1; }).map(link).join(""));
    shown = $$(".faq-row", faq).filter(function (r) { r.style.borderBottom = r.style.paddingBottom = ""; return !r.hidden; });
    empty.hidden = shown.length > 0;
    if (shown.length) { var l = shown[shown.length - 1]; l.style.borderBottom = "0"; l.style.paddingBottom = "0"; }
  });

  /* ---- Your requests ----------------------------------------------------------------- */
  var KEY = "ax-support", sent = [];
  try { var had = JSON.parse(localStorage.getItem(KEY)); if (had && had.v === 1) sent = had.list || []; } catch (e) { sent = []; }
  var REAL = !!(window.AllinaxAccount && AllinaxAccount.real);
  var SAMPLES = REAL ? [] : [
    { title: "Payout for 4 Dec has not arrived", badge: "success", status: "Replied · 2 h ago", thread: [["You", "My payout for 4 Dec is not in my bank account yet. Can you check it?"], ["AllinaX support", "Your bank received the payout this morning. It can take until the end of the day to show in your account."]] },
    { title: "My custom domain will not connect", badge: "attention", status: "Open · reply within 4 h", thread: [["You", "I added the DNS records for my domain, but it still says not connected."]] },
    { title: "How do I export my customer list?", badge: "neutral", status: "Solved · 18 Nov", thread: [["You", "How do I export my customer list?"], ["AllinaX support", "Go to Settings, then Data and privacy, and choose Export customers. You get a CSV file."]] }
  ];
  var list = $("#request-list"), requests = [];
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function draw() {
    requests = sent.concat(SAMPLES); list.textContent = "";
    if (REAL && !requests.length) list.innerHTML = AllinaxAccount.emptyCard({ title: "No requests yet", text: "Messages you write to support are kept here." });
    requests.forEach(function (r, i) {
      var b = el("button", "request-row"); b.type = "button"; b.setAttribute("data-request", i);
      b.appendChild(el("span", "request-row__title", r.title)); b.appendChild(el("span", "badge badge--" + r.badge, r.status));
      var ic = el("span", "icon icon--24 i-arrow-right-24 icon--arrow-r"); ic.setAttribute("aria-hidden", "true"); b.appendChild(ic); list.appendChild(b);
    });
  }
  function store() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, list: sent })); return true; } catch (e) { return false; } }
  list.addEventListener("click", function (e) {
    var b = e.target.closest("[data-request]"); if (!b) return;
    var r = requests[+b.getAttribute("data-request")], box = $("#request-dialog-thread"), bd = $("#request-dialog-badge");
    $("#request-dialog-title").textContent = r.title; bd.className = "badge badge--" + r.badge; bd.textContent = r.status; box.textContent = "";
    r.thread.forEach(function (m) { var d = el("div", "stack gap-1"); d.appendChild(el("span", "t-body-s c-muted", m[0])); d.appendChild(el("p", "t-body-m c-ink", m[1])); box.appendChild(d); });
    App.openDialog("request-dialog", b);
  });
  $("#contact-form").addEventListener("app:submit", function (e) {
    e.preventDefault();
    var text = $("#message").value.trim().replace(/[ \t]+/g, " "), line = text.split("\n")[0];
    sent.unshift({ title: line.length > 80 ? line.slice(0, 79).trim() + "…" : line, badge: "attention", status: "Saved · not sent yet", thread: [["You · " + $("#topic").value, text.slice(0, 4000)]] });
    var ok = store(); draw(); this.reset();
    App.toast(ok ? "Saved in Your requests. It goes to support once email is connected." : "This browser could not save your message. Copy it before you leave", { action: "View", onAction: function () { var r = $("[data-request]", list); r.scrollIntoView({ block: "center" }); r.focus(); }, duration: 6000 });
  });
  draw();
  if (REAL) {                                                          // email is not connected, so no reply time is promised
    $(".page-title .t-body-m").textContent = "Find answers fast, or leave us a message.";
    $("#start-chat").closest(".support-card").querySelector("p").textContent = "Live chat is not open yet. Leave a message instead.";
    $("#contact-form .card__subtitle").textContent = "Write down what you need. It goes to support once email is connected."; $(".au10-send p").textContent = "Your message is saved in Your requests below.";
    $("#requests .card__subtitle").textContent = "Saved on your account. They go to support once email is connected.";
  }

  var g = new URLSearchParams(location.search).get("guide");
  if (g && Object.prototype.hasOwnProperty.call(GUIDES, g)) { if (document.readyState === "complete") openGuide(g); else window.addEventListener("load", function () { openGuide(g); }); }
})();
