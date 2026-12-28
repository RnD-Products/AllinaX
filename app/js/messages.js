/* ==========================================================================
   messages.js: owner inbox (MS-01) and open conversation (MS-02).
   Both pages share one layout; body[data-conversation="id"] or ?c=id opens a
   conversation, no id shows "No conversation selected".
   Replies, status changes, unsent text and new conversations are saved in this
   browser (localStorage "ax-messages" { v: 1, c: conversations, d: unsent text });
   nothing is sent until email is connected. Customers beyond the samples come from
   js/bookings-data.js (search in "New message").
   To change the sample data, edit CUSTOMERS and CONVERSATIONS.
   ========================================================================== */
(function () {
  "use strict";
  var root = document.querySelector("[data-ms]");
  if (!root) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var ACC = window.AllinaxAccount || {}, REAL = !!ACC.real;           // a real account starts with no conversations; customers come from BK

  /* ---- Sample data ---------------------------------------------------------- */
  var CUSTOMERS = REAL ? {} : {
    sofia:  { name: "Sofia Lindqvist", email: "sofia.l@mail.com", img: "assets/img/portal/avatar-sofia-portal.png", about: "Customer since Oct 2026 · 2 bookings · 1 order", tag: ["New", "info"] },
    priya:  { name: "Priya Nair", email: "priya.nair@mail.com", img: "assets/img/avatar-priya.png", about: "Customer since Nov 2026 · 1 booking", tag: ["New", "info"] },
    daniel: { name: "Daniel Okafor", email: "daniel.okafor@mail.com", img: "assets/img/avatar-daniel.png", about: "Customer since Jan 2025 · 21 bookings · 2 orders", tag: ["High value", "info"] },
    amina:  { name: "Amina Rahman", email: "amina.r@mail.com", img: "assets/img/customers/amina.jpg", about: "Customer since Aug 2025 · 6 bookings", tag: ["Repeat", "neutral"] },
    lucas:  { name: "Lucas Meyer", email: "lucas.m@mail.com", img: "assets/img/customers/lucas.jpg", about: "Customer since Apr 2025 · 3 orders", tag: ["At risk", "danger"] },
    marcus: { name: "Marcus Bell", email: "marcus.bell@mail.com", initials: "MB", about: "Customer since Feb 2025 · 5 bookings", tag: ["At risk", "danger"] },
    hana:   { name: "Hana Sato", email: "hana.sato@mail.com", img: "assets/img/customers/hana.jpg", about: "Customer since Jun 2024 · 9 bookings · 5 orders", tag: ["Repeat", "neutral"] },
    elena:  { name: "Elena Rossi", email: "elena.rossi@mail.com", initials: "ER", about: "Customer since Nov 2026 · 1 order", tag: ["New", "info"], list: true },
    noah:   { name: "Noah Williams", email: "noah.williams@mail.com", initials: "NW", about: "Customer since Nov 2026 · 1 booking", tag: ["New", "info"], list: true },
    grace:  { name: "Grace Kim", email: "grace.kim@mail.com", initials: "GK", about: "Customer since Nov 2026", tag: ["New", "info"], list: true }
  };
  var PAGE = { order: "st-04-order.html", booking: "bk-03-booking.html", invoice: "mn-06-invoice.html" };
  function link(c) { return (c.linked && c.linked.href) || PAGE[c.type] + "?id=" + encodeURIComponent(c.ref.replace("#", "")); }
  function profile(id) { if (REAL) return "cu-02-customer.html?id=" + encodeURIComponent(id); if (CUSTOMERS[id].list) return "cu-01-customers.html"; var b = window.BK && BK.customerByName(CUSTOMERS[id].name); return "cu-02-customer.html" + (b ? "?id=" + b.id : ""); }
  var ICON = { order: "package", booking: "calendar", invoice: "file", general: "message" };
  /* linked.rows: [icon, label, value, badge type] */
  var CONVERSATIONS = REAL ? [] : [
    { id: "priya", type: "booking", ref: "BK-1088", sub: "Booking BK-1088 · add-on request", time: "Mon", preview: "You: Happy to add the scalp massage.", status: "replied",
      linked: { title: "About booking BK-1088", meta: "Hydrating facial · Sat 5 Dec · 11:00", badge: ["Confirmed", "success"], rows: [["calendar", "Booking", "BK-1088"], ["check-circle-16", "Status", "Confirmed", "success"], ["sparkles", "Service", "Hydrating facial"], ["clock", "When", "Sat 5 Dec · 11:00"], ["user", "With", "Maya Chen"]] },
      draft: "Hi Priya! Yes, the scalp massage is on your booking. See you on Saturday at 11:00.",
      msgs: [["Mon 30 Nov", "them", "Hi! Can I add a scalp massage to my facial on Saturday?", "14:20"], ["Mon 30 Nov", "you", "Happy to add the scalp massage. It takes 15 more minutes.", "14:32"]] },
    { id: "sofia", type: "order", ref: "#1042", sub: "Order #1042 · delivery question", time: "10:22", preview: "When will my order arrive?", status: "replied",
      linked: { title: "About order #1042", meta: "Face oil 30 ml + Gift set · ordered Wed 25 Nov", badge: ["Shipped", "warning"], rows: [["package", "Order", "#1042"], ["check-circle-16", "Status", "Shipped", "warning"], ["shopping-bag", "Items", "Face oil 30 ml + Gift set"], ["calendar", "Ordered", "Wed 25 Nov"], ["wallet", "Total", "$86.00"], ["clock", "Arriving", "by Thu 3 Dec"]] },
      draft: "Hi Sofia! Happy to help. I will message you as soon as your order is out for delivery.",
      msgs: [["Tue 1 Dec", "them", "Hi! Could you tell me when order #1042 will arrive?", "10:05"], ["Tue 1 Dec", "them", "Also, could you add a short gift note? It is for my sister.", "10:06"],
        ["Tue 1 Dec", "you", "Hi Sofia! It shipped on Friday and should reach you by Thursday 3 Dec. Gift note added.", "10:12"],
        ["Tue 1 Dec", "them", "That’s great, thank you so much! Could the note say: Happy birthday, Elin. Love, Sofia?", "10:15"],
        ["Tue 1 Dec", "you", "Done! The note now says exactly that. Here’s your tracking link too, if you’d like to follow the parcel.", "10:18"],
        ["Tue 1 Dec", "them", "Perfect. Does someone need to sign for it?", "10:20"],
        ["Tue 1 Dec", "you", "No signature needed. The courier will leave it at the door and send you a photo.", "10:22 · Read"]] },
    { id: "amina", type: "booking", ref: "BK-1074", sub: "Booking BK-1074 · time change", time: "Sun", preview: "Could I move Friday to 3 pm?", status: "replied",
      linked: { title: "About booking BK-1074", meta: "Signature facial · Fri 4 Dec · 15:00", badge: ["Confirmed", "success"], rows: [["calendar", "Booking", "BK-1074"], ["check-circle-16", "Status", "Confirmed", "success"], ["sparkles", "Service", "Signature facial"], ["clock", "When", "Fri 4 Dec · 15:00"], ["user", "With", "Maya Chen"]] },
      draft: "Hi Amina! You are booked for 3 pm on Friday. See you then.",
      msgs: [["Sun 29 Nov", "them", "Could I move Friday to 3 pm?", "17:45"], ["Sun 29 Nov", "you", "Yes, 3 pm is free. I have moved your facial.", "18:02"]] },
    { id: "daniel", type: "order", ref: "#1031", sub: "Order #1031 · refund", time: "Fri", preview: "Thanks, the refund came through.", status: "closed",
      linked: { title: "About order #1031", meta: "Cleansing balm · ordered Sat 7 Nov", badge: ["Refunded", "neutral"], rows: [["package", "Order", "#1031"], ["check-circle-16", "Status", "Refunded", "neutral"], ["shopping-bag", "Items", "Cleansing balm"], ["calendar", "Ordered", "Sat 7 Nov"], ["wallet", "Total", "$34.00"]] },
      draft: "Hi Daniel! Glad it is sorted. Message me any time if you need something else.",
      msgs: [["Thu 26 Nov", "them", "The cleansing balm arrived with a cracked lid. Can I get a refund?", "09:12"], ["Thu 26 Nov", "you", "Sorry about that, Daniel. I have sent the refund to your card. It can take a day to show.", "09:40"], ["Fri 27 Nov", "them", "Thanks, the refund came through.", "11:03"]] },
    { id: "lucas", type: "booking", ref: "BK-1052", sub: "Booking BK-1052 · confirmation", time: "Wed", preview: "Thanks, see you on Wednesday!", status: "closed",
      linked: { title: "About booking BK-1052", meta: "Deep tissue massage · Wed 2 Dec · 13:00", badge: ["Confirmed", "success"], rows: [["calendar", "Booking", "BK-1052"], ["check-circle-16", "Status", "Confirmed", "success"], ["sparkles", "Service", "Deep tissue massage"], ["clock", "When", "Wed 2 Dec · 13:00"], ["user", "With", "Jonas Weber"]] },
      draft: "Hi Lucas! See you on Wednesday at 13:00.",
      msgs: [["Wed 25 Nov", "them", "Is my massage next week still on?", "12:10"], ["Wed 25 Nov", "you", "Yes, Wednesday 2 Dec at 13:00 with Jonas.", "12:25"], ["Wed 25 Nov", "them", "Thanks, see you on Wednesday!", "12:27"]] },
    { id: "marcus", type: "invoice", ref: "INV-2041", sub: "Invoice INV-2041 · payment", time: "Nov 28", preview: "Paid by bank transfer today.", status: "closed",
      linked: { title: "About invoice INV-2041", meta: "Issued Fri 20 Nov · $640.00", badge: ["Paid", "success"], rows: [["file-text", "Invoice", "INV-2041"], ["check-circle-16", "Status", "Paid", "success"], ["calendar", "Issued", "Fri 20 Nov"], ["wallet", "Total", "$640.00"]] },
      draft: "Hi Marcus! Your payment is in. Thank you.",
      msgs: [["Sat 28 Nov", "them", "Paid by bank transfer today.", "16:18"], ["Sat 28 Nov", "you", "Thank you, Marcus. I can see it. All settled.", "16:40"]] },
    /* linked.href: these three have no record of their own in the sample, so their buttons open the list */
    { id: "elena", type: "order", ref: "#1056", sub: "Order #1056 · gift note", time: "Nov 27", preview: "Could you add a handwritten gift note?", status: "replied",
      linked: { title: "About order #1056", meta: "Gift note", badge: ["Open", "info"], href: "st-03-orders.html", label: "View orders", rows: [["package", "Order", "#1056"], ["shopping-bag", "Topic", "Gift note"]] },
      draft: "Hi Elena! Your gift note is written and packed with the order.",
      msgs: [["Fri 27 Nov", "them", "Could you add a handwritten gift note?", "11:20"], ["Fri 27 Nov", "you", "Of course, Elena. Tell me what it should say and I will write it today.", "11:34"]] },
    { id: "noah", type: "booking", ref: "BK-1066", sub: "Booking BK-1066 · confirmation", time: "Nov 25", preview: "See you Saturday at 10:30!", status: "closed",
      linked: { title: "About booking BK-1066", meta: "Sat 28 Nov · 10:30", badge: ["Completed", "neutral"], href: "bk-02-bookings.html", label: "View bookings", rows: [["calendar", "Booking", "BK-1066"], ["clock", "When", "Sat 28 Nov · 10:30"]] },
      draft: "Hi Noah! It was lovely to see you. Book again any time.",
      msgs: [["Wed 25 Nov", "you", "Hi Noah! Your booking is confirmed for Saturday at 10:30.", "09:50"], ["Wed 25 Nov", "them", "See you Saturday at 10:30!", "10:02"]] },
    { id: "grace", type: "invoice", ref: "INV-2033", sub: "Invoice INV-2033 · receipt", time: "Nov 22", preview: "Thanks, got the receipt.", status: "closed",
      linked: { title: "About invoice INV-2033", meta: "Receipt sent", badge: ["Paid", "success"], href: "mn-04-invoices.html", label: "View invoices", rows: [["file-text", "Invoice", "INV-2033"], ["check-circle-16", "Status", "Paid", "success"]] },
      draft: "Hi Grace! You are welcome. Message me if you need another copy.",
      msgs: [["Sun 22 Nov", "them", "Hi! Could you send me the receipt for my invoice?", "15:05"], ["Sun 22 Nov", "you", "Here it is, Grace. It is in your email too.", "15:21"], ["Sun 22 Nov", "them", "Thanks, got the receipt.", "15:24"]] }
  ];
  var STATUS = { "new": ["New", "info"], open: ["Open", "info"], replied: ["Replied", "success"], closed: ["Closed", "neutral"] };

  /* ---- Saved state ------------------------------------------------------------- */
  var KEY = "ax-messages", saved = {}, drafts = {}, full = false;
  try { var had = JSON.parse(localStorage.getItem(KEY)); if (had && had.v === 1) { saved = had.c || {}; drafts = had.d || {}; } } catch (e) { saved = {}; }
  function known(id) {                                                // a customer outside the samples, from the customer list
    if (Object.prototype.hasOwnProperty.call(CUSTOMERS, id)) return true;
    var b = window.BK && /^CU-/.test(id || "") && BK.customer(id); if (!b) return false;
    var mine = BK.history(b).length;
    CUSTOMERS[id] = { name: b.name, email: b.email || "No email yet", initials: BK.initials(b.name), about: mine ? mine + (mine === 1 ? " booking" : " bookings") : "No bookings yet", tag: mine > 1 ? ["Repeat", "neutral"] : ["New", "info"] };
    return true;
  }
  Object.keys(saved).forEach(function (id) {
    var c = byId(id), s = saved[id];
    if (!c && known(id)) { c = newConversation(id); CONVERSATIONS.unshift(c); }
    if (c) { c.status = s.status; c.before = s.before; c.time = s.time; c.preview = s.preview; c.msgs = s.msgs; c.at = s.at; }
  });
  CONVERSATIONS = CONVERSATIONS.map(function (c, i) { return [c, i]; }).sort(function (a, b) { return (b[0].at || 0) - (a[0].at || 0) || a[1] - b[1]; }).map(function (x) { return x[0]; });
  function store() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, c: saved, d: drafts })); full = false; } catch (e) { full = true; } }
  function save(c) { saved[c.id] = { status: c.status, before: c.before, time: c.time, preview: c.preview, msgs: c.msgs, at: c.at }; store(); }
  function byId(id) { return CONVERSATIONS.filter(function (c) { return c.id === id; })[0]; }
  function newConversation(id) { return { id: id, type: "general", ref: "", sub: "New conversation", time: "", preview: "", status: "open", msgs: [], draft: "Hi " + first(id) + "! I hope you are well. Is there anything I can help with?" }; }
  function first(id) { return CUSTOMERS[id].name.split(" ")[0]; }

  /* ---- Drawing -------------------------------------------------------------------- */
  var view = { tab: "all", filter: "all", q: "", find: "", open: null, draftFor: null, attached: [] };
  function icon(name, cls) { return '<span class="icon i-' + name + " " + (cls || "") + '" aria-hidden="true"></span>'; }
  function badge(b) { return '<span class="badge badge--' + b[1] + '">' + esc(b[0]) + "</span>"; }
  function avatar(id, size) {
    var c = CUSTOMERS[id], k = size ? " ms-avatar--" + size : "";
    return c.img ? '<img class="avatar ms-avatar' + k + '" src="' + c.img + '" alt="">' : '<span class="avatar avatar--initials ms-avatar' + k + '" aria-hidden="true">' + esc(c.initials) + "</span>";
  }
  function topic(type, size) {
    var n = size || 18;
    return '<span class="cpm-topic cpm-topic--' + type + '">' + icon(ICON[type] + "-" + n, "icon--" + n) + "</span>";
  }
  function inTab(c) { return view.tab === "all" || c.type === view.tab; }
  function inFilter(c, f) { return f === "all" || (f === "unread" ? c.status === "new" : c.status === "closed"); }
  function inSearch(c) {
    if (!view.q) return true;
    var hay = [CUSTOMERS[c.id].name, CUSTOMERS[c.id].email, c.ref, c.sub, c.preview].concat(c.msgs.map(function (m) { return m[2]; })).join(" ").toLowerCase();
    return hay.indexOf(view.q.toLowerCase()) > -1;
  }

  function drawList() {
    var base = CONVERSATIONS.filter(function (c) { return inTab(c) && inSearch(c) && c.msgs.length; });
    $$("[data-ms-tab]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-ms-tab") === view.tab)); });
    $$("[data-ms-filter]").forEach(function (b) {
      var f = b.getAttribute("data-ms-filter");
      b.setAttribute("aria-pressed", String(f === view.filter));
      $(".chip__count", b).textContent = base.filter(function (c) { return inFilter(c, f); }).length;
    });
    var rows = base.filter(function (c) { return inFilter(c, view.filter); });
    $("[data-ms-rows]").innerHTML = rows.map(function (c) {
      return '<a class="cpm-row ms-row' + (c.status === "new" ? " is-unread" : "") + '" href="ms-02-conversation.html?c=' + c.id + '" data-ms-open="' + c.id + '"' + (view.open === c.id ? ' aria-current="true"' : "") + ">" + topic(c.type) +
        '<span class="cpm-row__text"><span class="cpm-row__line"><span class="cpm-row__title">' + esc(CUSTOMERS[c.id].name) + '</span><span class="cpm-row__time">' + esc(c.at && dayOf(c.at) !== "Today" ? dayOf(c.at) : c.time) + "</span></span>" +
        '<span class="cpm-row__line"><span class="cpm-row__preview">' + esc((c.ref ? c.ref + " · " : "") + c.preview) + "</span>" + badge(STATUS[c.status]) + "</span></span></a>";
    }).join("") || '<p class="cpm-none">' + (REAL && !any() ? "No conversations yet." : "No conversations match.") + "</p>";
    if (REAL) emptyInbox();
  }
  function any() { return CONVERSATIONS.some(function (c) { return c.msgs.length; }); }
  function emptyInbox() {                                              // nothing to filter or search until the first conversation
    var has = any(), box = $("[data-ms-empty]"), people = window.BK ? BK.customers().length : 0;
    $(".cpm-chips").hidden = !has; $("[data-ms-search-toggle]").hidden = !has; $$('[data-ms-tab="order"], [data-ms-tab="booking"]').forEach(function (b) { b.hidden = true; });
    $(".t-title-m", box).textContent = has ? "No conversation selected" : "No messages yet";
    $(".t-body-m", box).textContent = has ? "Choose a conversation to read it, or write to any customer." : people ? "Write to a customer and the conversation is kept here." : "Add a customer first. Then you can write to them here.";
    var act = $("[data-ms-start]", box); if (act) act.remove();
    box.insertAdjacentHTML("beforeend", people ? '<button class="btn btn--primary" type="button" data-dialog-open="ms-new" data-ms-start>New message</button>' : '<a class="btn btn--primary" href="cu-03-add.html" data-ms-start>Add customer</a>');
  }

  function mark(text) {
    var t = esc(text);
    if (!view.find) return t;
    var q = esc(view.find).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return t.replace(new RegExp("(&(?:amp|lt|gt|quot);)|(" + q + ")", "gi"), function (m, ent, hit) { return hit ? "<mark>" + hit + "</mark>" : m; });
  }
  function dayOf(at) { var d = new Date(at); return d.toDateString() === new Date().toDateString() ? "Today" : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", ""); }
  function drawMessages(c) {
    var html = "", day = "", group = null;
    function end() { if (group) { html += "</div>"; group = null; } }
    if (c.linked) html += '<div class="cpm-pinned"><div class="cpm-pin">' + topic(c.type) + '<div class="cpm-pin__text"><p class="cpm-pin__title">' + c.linked.title + '</p><p class="t-body-s c-muted">' + c.linked.meta + "</p></div>" + badge(c.linked.badge) + '<a class="btn btn--primary btn--md" href="' + link(c) + '">' + linkedLabel(c) + "</a></div></div>";
    if (!c.msgs.length) html += '<p class="ms-start">Write the first message to ' + esc(first(c.id)) + ".</p>";
    c.msgs.map(function (m) { return m[5] ? [dayOf(m[5])].concat(m.slice(1)) : m; }).forEach(function (m, i, all) {
      if (m[0] !== day) { end(); day = m[0]; html += '<p class="cpm-day">' + day + "</p>"; }
      if (group !== m[1]) { end(); group = m[1]; html += '<div class="cpm-group' + (group === "you" ? " cpm-group--you" : "") + '"><p class="cpm-label">' + (group === "you" ? "You" : esc(CUSTOMERS[c.id].name)) + "</p>"; }
      var next = all[i + 1], last = !next || next[1] !== m[1] || next[0] !== m[0];
      var face = last ? (group === "you" ? (REAL ? ACC.avatar("cpm-msg__avatar") : '<img class="cpm-msg__avatar" src="assets/img/avatar-maya.png" alt="">') : avatar(c.id, 32).replace('class="', 'class="cpm-msg__avatar ')) : "";
      var files = (m[4] || []).map(function (a) {
        var inner = topic(a.type === "file" ? "general" : a.type).replace("i-message-18", a.type === "file" ? "i-file-18" : "i-message-18") + "<span>" + esc(a.label) + "</span>";
        return PAGE[a.type] ? '<a class="cpm-card" href="' + PAGE[a.type] + (a.ref ? "?id=" + encodeURIComponent(a.ref) : "") + '">' + inner + "</a>" : '<span class="cpm-card">' + inner + "</span>";
      });
      var parts = (m[2] ? ['<div class="cpm-bubble">' + mark(m[2]) + "</div>"] : []).concat(files);
      parts.forEach(function (p, k) {
        var f = k === parts.length - 1 ? face : "";
        html += '<div class="cpm-msg">' + (group === "you" ? p + f : f + p) + "</div>";
      });
      html += '<p class="cpm-meta">' + m[3] + "</p>";
    });
    end();
    $("[data-ms-body]").innerHTML = html;
  }

  function newBooking(id) { var m = profile(id).split("?id=")[1]; return "bk-04-new.html" + (m ? "?customer=" + m : ""); }
  function linkedLabel(c) { return c.type === "general" ? "" : (c.linked && c.linked.label) || "View " + c.type; }
  function drawThread() {
    var c = view.open && (byId(view.open) || view.fresh);
    root.classList.toggle("is-open", !!c);
    $("[data-ms-empty]").hidden = !!c; $("[data-ms-thread]").hidden = !c; $("[data-ms-details]").hidden = !c;
    if (!c) return;
    var who = CUSTOMERS[c.id], closed = c.status === "closed", mail = esc("mailto:" + who.email);
    $("[data-ms-avatar]").innerHTML = avatar(c.id);
    $("[data-ms-name]").textContent = who.name; $("[data-ms-sub]").textContent = c.sub;
    $("[data-ms-state]").innerHTML = badge(closed ? STATUS.closed : STATUS.open);
    $("[data-ms-linked-btn]").innerHTML = c.linked ? '<a class="cpm-ibtn" href="' + link(c) + '" aria-label="' + linkedLabel(c) + '" data-tooltip="' + linkedLabel(c) + '">' + icon(ICON[c.type] + "-20", "icon--20" + (c.type === "order" ? " icon--flip-y" : "")) + "</a>" : "";
    var t = $(".cpm-thread__actions > [data-ms-close-toggle]"), label = closed ? "Reopen" : "Mark as closed";
    t.innerHTML = icon(closed ? "message-20" : "check-20", "icon--20"); t.setAttribute("aria-label", label); t.setAttribute("data-tooltip", label);
    drawMessages(c);
    var input = $("[data-ms-input]"); input.placeholder = "Reply to " + first(c.id) + "…"; input.setAttribute("aria-label", "Reply to " + who.name);

    function item(attrs, ic, text, cls) { return "<" + (attrs.indexOf("href") === 0 ? "a" : 'button type="button"') + ' class="dropdown__item ' + (cls || "") + '" role="menuitem" ' + attrs + ">" + ic + text + "</" + (attrs.indexOf("href") === 0 ? "a" : "button") + ">"; }
    var customerLink = 'href="' + profile(c.id) + '"';
    $('[data-ms-menu="more"]').innerHTML =
      item("data-ms-details-toggle", icon("info"), "Customer details", "cpm-details-item") +
      (c.linked ? item('href="' + link(c) + '"', icon(c.type === "invoice" ? "file-text" : ICON[c.type], c.type === "order" ? "icon--flip-y" : ""), linkedLabel(c), "cpm-phone-item") : "") +
      item("data-ms-find-toggle", icon("search", "icon--flip-x"), "Search in conversation", "cpm-phone-item") +
      item(customerLink, icon("user"), "View customer") +
      (c.msgs.some(function (m) { return m[1] === "them"; }) ? item("data-ms-unread", icon("message"), "Mark as unread") : "");
    ["order", "booking"].forEach(function (type) {
      if (REAL) {
        var rec = type === "booking" ? (window.BK ? BK.all().filter(function (b) { return b.cu === c.id && b.status !== "cancelled"; }).slice(-5).reverse().map(function (b) { return [b.id, "Booking " + b.id + " · " + b.service]; }) : [])
          : (App.store && App.store.orders ? App.store.orders().filter(function (o) { return o.cu ? o.cu === c.id : o.email ? o.email === who.email : o.name === who.name; }).slice(0, 5).map(function (o) { return [String(o.id), "Order #" + o.id]; }) : []);
        if (rec.length) { $('[data-ms-menu="' + type + '"]').innerHTML = rec.map(function (r) { return item('data-ms-share="' + type + '" data-ref="' + esc(r[0]) + '" data-label="' + esc(r[1]) + '"', icon(ICON[type], type === "order" ? "icon--flip-y" : ""), esc(r[1])); }).join(""); return; }
      }
      var own = CONVERSATIONS.filter(function (x) { return x.id === c.id && x.type === type && !x.linked.href; });
      $('[data-ms-menu="' + type + '"]').innerHTML = own.map(function (x) {
        return item('data-ms-share="' + type + '" data-ref="' + esc(x.ref.replace("#", "")) + '" data-label="' + esc((type === "order" ? "Order " : "Booking ") + x.ref + " · " + x.linked.rows[2][2]) + '"', icon(ICON[type], type === "order" ? "icon--flip-y" : ""), (type === "order" ? "Order " : "Booking ") + x.ref);
      }).join("") || item(type === "order" ? 'href="st-03-orders.html"' : 'href="bk-04-new.html"', icon(type === "order" ? "package" : "plus", type === "order" ? "icon--flip-y" : ""), type === "order" ? "No open orders. See all orders" : "No open bookings. Create one");
    });

    var rows = c.linked ? '<div class="cpm-linked"><h3 class="t-overline c-muted">Linked ' + c.type + '</h3><dl>' + c.linked.rows.map(function (r) {
      return '<div class="cpm-prop">' + icon(r[0], /package|sparkles/.test(r[0]) ? "icon--flip-y" : "") + "<dt>" + r[1] + "</dt><dd>" + (r[3] ? badge([r[2], r[3]]) : r[2]) + "</dd></div>";
    }).join("") + '</dl><a class="cpm-linked__link" href="' + link(c) + '">' + icon("arrow-up-right-16") + linkedLabel(c) + "</a></div>" : "";
    var d = $("[data-ms-details]");
    d.innerHTML =
      '<button class="cpm-ibtn cpm-details__close" type="button" aria-label="Close details" data-ms-details-toggle>' + icon("x-20", "icon--20") + "</button>" +
      '<div class="cpm-profile">' + avatar(c.id, 72) + '<div class="cpm-profile__text"><h2 class="t-title-m">' + esc(who.name) + '</h2><p class="t-body-s c-muted">' + who.about + '</p><p class="ms-badge-row">' + badge(who.tag) + "</p></div>" +
      '<div class="cpm-profile__actions">' +
        (REAL && !/@/.test(who.email) ? "" : '<a class="cpm-round" href="' + mail + '" aria-label="Email" data-tooltip="Email">' + icon("mail-20", "icon--18") + "</a>") +
        '<a class="cpm-round" href="' + newBooking(c.id) + '" aria-label="New booking" data-tooltip="New booking">' + icon("calendar-20", "icon--18") + "</a>" +
        '<a class="cpm-round" href="' + profile(c.id) + '" aria-label="View customer" data-tooltip="View customer">' + icon("user-20", "icon--18") + "</a>" +
        '<div class="dropdown" data-dropdown><button class="cpm-round" type="button" aria-label="More" data-tooltip="More" data-dropdown-trigger>' + icon("more-20", "icon--18") + '</button><div class="dropdown__menu" role="menu">' +
          item('href="mn-05-invoice.html"', icon("file-text"), "Create invoice") + (REAL && !/@/.test(who.email) ? "" : item('data-ms-copy="' + esc(who.email) + '"', icon("mail"), "Copy email address")) + "</div></div></div></div>" + rows +
      '<div class="cpm-help"><h3 class="t-overline c-muted">Actions</h3><div>' +
        '<a class="cpm-help__row" href="' + profile(c.id) + '">' + icon("user-18", "icon--18") + "<span>View customer</span>" + icon("chevron-right-16") + "</a>" +
        '<button class="cpm-help__row" type="button" data-ms-close-toggle>' + icon(closed ? "message-18" : "check-circle-18", "icon--18") + "<span>" + label + "</span>" + icon("chevron-right-16") + "</button></div></div>";
    App.initDropdowns(root);
  }
  function drawAttached() {
    var box = $("[data-ms-attached]"); box.hidden = !view.attached.length;
    box.innerHTML = view.attached.map(function (a, i) { return '<span class="cpm-attach__chip">' + esc(a.label) + '<button type="button" aria-label="Remove ' + esc(a.label) + '" data-ms-detach="' + i + '">' + icon("x-9") + "</button></span>"; }).join("");
  }
  function grow() { var t = $("[data-ms-input]"); t.style.height = "22px"; t.style.height = Math.min(t.scrollHeight, 132) + "px"; }
  function toEnd() { var b = $("[data-ms-body]"); b.scrollTop = b.scrollHeight; }

  /* ---- Opening and closing ------------------------------------------------------------ */
  function keepDraft() { if (!view.open) return; var v = $("[data-ms-input]").value; if ((drafts[view.open] || "") === v) return; if (v.trim()) drafts[view.open] = v; else delete drafts[view.open]; store(); }
  function show(id, push) {
    var input = $("[data-ms-input]");
    keepDraft();
    view.open = id; view.find = ""; view.attached = []; $("[data-ms-find]").hidden = true; root.classList.remove("is-details");
    view.fresh = id && !byId(id) ? newConversation(id) : null;
    var c = id && byId(id);
    if (c && c.status === "new") { c.status = "open"; save(c); }
    if (push) history.pushState({ c: id }, "", id ? "ms-02-conversation.html?c=" + id : "ms-01-messages.html");
    drawList(); drawThread(); drawAttached();
    input.value = (id && drafts[id]) || "";
    if (id) { $("[data-ms-composer]").classList.remove("is-error"); grow(); toEnd(); }
  }
  function fromURL() {
    var id = new URLSearchParams(location.search).get("c") || (!REAL && /ms-02/.test(location.pathname) ? "sofia" : null);
    return known(id) ? id : null;
  }
  window.addEventListener("popstate", function () { show(fromURL(), false); });

  function now() { var d = new Date(); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function send() {
    if (!view.open) return;
    var input = $("[data-ms-input]"), text = input.value.trim(), form = $("[data-ms-composer]");
    if (!text && !view.attached.length) { form.classList.add("is-error"); input.focus(); App.toast("Write a message first"); return; }
    var c = byId(view.open);
    if (!c) { c = view.fresh; view.fresh = null; CONVERSATIONS.push(c); }
    var t = now(); c.msgs.push(["Today", "you", text, t + " · Saved", view.attached.slice(), Date.now()]);
    c.status = "replied"; c.before = null; c.time = t; c.at = Date.now(); delete drafts[c.id]; c.preview = "You: " + (text || view.attached[0].label).replace(/\s+/g, " ");
    CONVERSATIONS.splice(CONVERSATIONS.indexOf(c), 1); CONVERSATIONS.unshift(c);
    save(c); input.value = ""; view.attached = []; view.find = "";
    drawAttached(); drawList(); drawThread(); grow(); toEnd(); input.focus();
    App.toast(full ? "This browser's storage is full, so this reply won't be kept" : "Reply saved. " + first(c.id) + " gets it once email is connected.");
  }
  function toggleClosed() {
    if (!view.open) return;
    var c = byId(view.open);
    if (!c) { App.toast("Send a message first"); return; }
    var was = c.status, wasBefore = c.before;
    if (was === "closed") { c.status = wasBefore || (c.msgs[c.msgs.length - 1][1] === "you" ? "replied" : "open"); c.before = null; }
    else { c.before = was; c.status = "closed"; }
    save(c); drawList(); drawThread();
    App.toast(was === "closed" ? "Conversation reopened" : "Conversation closed", { action: "Undo", onAction: function () { c.status = was; c.before = wasBefore; save(c); drawList(); drawThread(); } });
  }
  function toggleFind(on) {
    if (!view.open) return;
    var bar = $("[data-ms-find]"); bar.hidden = !on; view.find = ""; $("input", bar).value = ""; $("[data-ms-find-count]").textContent = "";
    $(".cpm-thread__actions > [data-ms-find-toggle]").setAttribute("aria-expanded", String(on));
    drawMessages(byId(view.open) || view.fresh); if (on) $("input", bar).focus();
  }

  /* ---- New message picker ----------------------------------------------------------------- */
  function drawPicker(q) {
    q = (q || "").trim().toLowerCase();
    if ((q || REAL) && window.BK) BK.customers().filter(function (b) { return (b.name + " " + (b.email || "")).toLowerCase().indexOf(q) > -1 && !Object.keys(CUSTOMERS).some(function (id) { return REAL ? id === b.id : CUSTOMERS[id].name === b.name; }); }).slice(0, REAL ? 50 : 20).forEach(function (b) { known(b.id); });
    $("[data-ms-pick]").innerHTML = Object.keys(CUSTOMERS).filter(function (id) { return (REAL || q || !/^CU-/.test(id) || byId(id)) && (CUSTOMERS[id].name + " " + CUSTOMERS[id].email).toLowerCase().indexOf(q) > -1; })
      .sort(function (a, b) { return CUSTOMERS[a].name < CUSTOMERS[b].name ? -1 : 1; })
      .map(function (id) { return '<button class="ms-pick__item" type="button" data-ms-pick-id="' + id + '">' + avatar(id) + '<span class="ms-pick__text"><span class="t-body-m-medium">' + esc(CUSTOMERS[id].name) + '</span><span class="t-body-s c-muted">' + esc(CUSTOMERS[id].email) + "</span></span></button>"; })
      .join("") || '<p class="cpm-none">' + (REAL && !q ? "No customers yet." : "No customers match.") + "</p>";
  }

  if (REAL) {
    var ban = $(".cpm-banner p"), pen = $("[data-ms-write]"); if (ban) ban.textContent = "Email is not connected yet. Messages you write are saved here and reach customers once it is.";
    if (pen) { pen.setAttribute("aria-label", "Start with a greeting"); pen.setAttribute("data-tooltip", "Start with a greeting"); }
  }

  /* ---- Events --------------------------------------------------------------------------------- */
  document.addEventListener("click", function (e) {
    var t = e.target, el;
    if ((el = t.closest("[data-ms-open]"))) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); if (view.open !== el.getAttribute("data-ms-open")) show(el.getAttribute("data-ms-open"), true); return; }
    if (t.closest("[data-ms-back]")) { e.preventDefault(); var was = view.open; show(null, true); var r = $('[data-ms-open="' + was + '"]'); if (r) r.focus(); return; }
    if ((el = t.closest("[data-ms-tab]"))) { view.tab = el.getAttribute("data-ms-tab"); drawList(); return; }
    if ((el = t.closest("[data-ms-filter]"))) { view.filter = el.getAttribute("data-ms-filter"); drawList(); return; }
    if ((el = t.closest("[data-ms-search-toggle]"))) {
      var box = $("[data-ms-search]"); box.hidden = !box.hidden; el.setAttribute("aria-expanded", String(!box.hidden));
      if (box.hidden) { $("input", box).value = ""; view.q = ""; drawList(); } else $("input", box).focus();
      return;
    }
    if (t.closest("[data-ms-close-toggle]")) { toggleClosed(); return; }
    if (t.closest("[data-ms-find-toggle]")) { toggleFind($("[data-ms-find]").hidden); return; }
    if (t.closest("[data-ms-find-close]")) { toggleFind(false); return; }
    if (t.closest("[data-ms-details-toggle]")) { root.classList.toggle("is-details"); return; }
    if (t.closest("[data-ms-unread]")) { var c = byId(view.open); if (!c) return; c.status = "new"; save(c); show(null, true); App.toast("Marked as unread"); return; }
    if (t.closest("[data-ms-write]")) {
      var input = $("[data-ms-input]"), cur = byId(view.open) || view.fresh; if (!cur) return;
      if (input.value.trim()) { App.toast("Clear your text first to get a suggested reply"); input.focus(); return; }
      input.value = cur.draft; $("[data-ms-composer]").classList.remove("is-error"); grow(); input.focus(); return;
    }
    if (t.closest("[data-ms-file]")) { if (!view.open) return; $("[data-ms-file-input]").click(); return; }
    if ((el = t.closest("[data-ms-share]"))) {
      var a = { type: el.getAttribute("data-ms-share"), label: el.getAttribute("data-label"), ref: el.getAttribute("data-ref") };
      if (!view.attached.some(function (x) { return x.label === a.label; })) view.attached.push(a);
      drawAttached(); $("[data-ms-input]").focus(); return;
    }
    if ((el = t.closest("[data-ms-detach]"))) { view.attached.splice(+el.getAttribute("data-ms-detach"), 1); drawAttached(); $("[data-ms-input]").focus(); return; }
    if ((el = t.closest("[data-ms-copy]"))) {
      var mail = el.getAttribute("data-ms-copy"), ok = function () { App.toast("Email address copied"); }, no = function () { App.toast("Copying is blocked here. The address is " + mail); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(mail).then(ok, no); else no();
      return;
    }
    if (t.closest('[data-dialog-open="ms-new"]')) { $("[data-ms-pick-search]").value = ""; drawPicker(""); return; }
    if ((el = t.closest("[data-ms-pick-id]"))) {
      var dlg = $("#ms-new"); dlg._opener = null; App.closeDialog(dlg);
      show(el.getAttribute("data-ms-pick-id"), true); $("[data-ms-input]").focus();
    }
  });
  $("[data-ms-search] input").addEventListener("input", function () { view.q = this.value.trim(); drawList(); });
  $("[data-ms-find] input").addEventListener("input", function () {
    view.find = this.value.trim(); if (!view.open) return; drawMessages(byId(view.open) || view.fresh);
    var hits = $$("mark", $("[data-ms-body]"));
    $("[data-ms-find-count]").textContent = view.find ? hits.length + (hits.length === 1 ? " match" : " matches") : "";
    if (hits[0]) hits[0].scrollIntoView({ block: "nearest" });
  });
  $("[data-ms-pick-search]").addEventListener("input", function () { drawPicker(this.value); });
  $("[data-ms-composer]").addEventListener("submit", function (e) { e.preventDefault(); send(); });
  $("[data-ms-input]").addEventListener("input", function () { $("[data-ms-composer]").classList.remove("is-error"); grow(); clearTimeout(view.t); view.t = setTimeout(keepDraft, 400); });
  window.addEventListener("pagehide", keepDraft);
  /* Enter sends, Shift+Enter adds a line (touch keyboards always add a line) */
  $("[data-ms-input]").addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && window.matchMedia("(pointer: fine)").matches) { e.preventDefault(); send(); }
  });
  $("[data-ms-file-input]").addEventListener("change", function () {
    Array.prototype.forEach.call(this.files, function (f) { view.attached.push({ type: "file", label: f.name }); });
    this.value = ""; drawAttached(); $("[data-ms-input]").focus();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!$("[data-ms-find]").hidden) toggleFind(false);
    root.classList.remove("is-details");
  });

  show(fromURL(), false);
})();
