/* ==========================================================================
   Brand kit: saved state plus the real files made from it. Load before js/brand.js.
   State: localStorage "ax-brand" {v:1, ...only what the owner changed}. Nothing saved = Figma content.

   BrandKit.load() / save(patch) ......... read / merge (a null value removes the key); save returns false when storage is full
   BrandKit.kit() ........................ defaults + saved values, used by every page and file
   BrandKit.markSVG(kit, white) .......... the logo mark as an SVG string (default mark, concept 1 to 6)
   BrandKit.markSrc(kit, white) .......... Promise of an image address for the mark (uploaded logo included)
   BrandKit.readLogo(src, opts) .......... Promise {src, palette}: shrinks, clears a plain backdrop, reads colours
   BrandKit.asset(name) .................. Promise [{name, data, mime}] for one of the 9 assets
   BrandKit.pack() ....................... Promise of all 9 assets' files
   BrandKit.guide(sections) .............. Promise [{title, canvas, texts}] of guide pages (canvas is what the PDF shows)
   BrandKit.pdf(pages) ................... Uint8Array PDF: one picture per page with a selectable text layer
   Files are drawn with canvas and the brand fonts; no server is involved.
   ========================================================================== */
(function () {
  "use strict";
  var KEY = "ax-brand";
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : {}; } catch (e) { return {}; } }
  function save(patch) {
    var s = load(); s.v = 1;
    Object.keys(patch).forEach(function (k) { if (patch[k] === null || patch[k] === undefined) delete s[k]; else s[k] = patch[k]; });
    try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; }
  }

  /* ---- The kit: Figma defaults plus saved changes -------------------------- */
  var D = {
    name: "AllinaX Studio", tagline: "Glow, simplified.", line: "Skincare that fits a five-minute routine.",
    colours: [{ hex: "#141414", name: "Primary" }, { hex: "#FFDD2D", name: "Accent" }, { hex: "#FF8A4C", name: "Warm" }, { hex: "#C9C6F4", name: "Calm" }, { hex: "#2FA876", name: "Fresh" }],
    fonts: ["Bricolage Grotesque", "Geist"], traits: ["Warm", "Expert"], use: "glow, gentle, daily", avoid: "miracle, anti-aging", level: "Friendly · grade 7",
    description: "AllinaX Studio makes simple, gentle skincare for people who want a routine that takes five minutes. Every formula is lightweight, fragrance-free and suitable for all skin types."
  };
  // A real account starts with its own name and nothing else; the colours and fonts are starter suggestions until saved
  var ACC = window.AllinaxAccount, REAL = !!(ACC && ACC.real);
  if (REAL) { D.name = ACC.me().business || "Your business"; D.tagline = D.line = D.use = D.avoid = D.description = ""; D.traits = []; }
  var POSTS = {
    Warm: "New week, new routine. Two steps, five minutes, one happy face. Meet Hydra glow serum, now back in stock.",
    Expert: "Hydration first: Hydra glow serum layers under SPF in under a minute. Back in stock this week.",
    Playful: "Plot twist: your skincare routine now fits in a coffee break. Hydra glow serum is back!",
    Minimal: "Hydra glow serum. Two steps. Five minutes. Back in stock.",
    Bold: "Your five-minute glow is back. Hydra glow serum, restocked and ready."
  };
  if (REAL) POSTS = {
    Warm: "New week, fresh start. Come and say hello, we would love to see you.",
    Expert: "Not sure where to begin? Tell us what you need and we will suggest the right option.",
    Playful: "Plot twist: this week has room for something nice. Go on, pick a time.",
    Minimal: "Open this week. Book online.",
    Bold: "Your week. Your time. Book it now."
  };
  function shortName(n) { var w = n.split(/\s+/); return n.length <= 16 ? n : /^(the|a|an)$/i.test(w[0]) && w[1] ? w[0] + " " + w[1] : w[0]; }
  function person() {
    if (REAL) return ACC.me().full;
    try { var f = (JSON.parse(localStorage.getItem("ax-settings")) || {}).fields || {}; return ((f["first-name"] || "Maya") + " " + (f["last-name"] || "Chen")).trim(); }
    catch (e) { return "Maya Chen"; }
  }
  function kit() {
    var s = load(), k = {};
    Object.keys(D).forEach(function (n) { k[n] = s[n] !== undefined ? s[n] : D[n]; });
    k.logo = s.logo || null; k.logoUse = s.logoUse || "Primary logo"; k.logo2 = s.logo2 || null; k.concept = s.concept || null;
    k.wordmark = s.wordmark !== false; k.docFonts = s.docFonts !== false; k.tints = s.tints !== false;
    k.word = REAL ? shortName(k.name) : k.name.split(/\s+/)[0]; k.person = person();
    if (REAL) { k.line = k.tagline; if (!k.logo && !k.concept) k.concept = { n: 6, name: "Monogram" }; }
    k.post = POSTS[k.traits[k.traits.length - 1] === "Expert" && !s.traits ? "Warm" : k.traits[k.traits.length - 1]] || POSTS.Minimal;
    if (REAL && !k.traits.length) k.post = "";
    return k;
  }

  /* ---- Colour helpers ------------------------------------------------------ */
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function hex(r, g, b) { return "#" + [r, g, b].map(function (x) { return ("0" + Math.round(x).toString(16)).slice(-2); }).join("").toUpperCase(); }
  function lum(h) { var c = rgb(h).map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  var INK = "#141414", WHITE = "#FFFFFF", BODY = "#5B5854";
  function on(bg) { return ratio(INK, bg) >= ratio(WHITE, bg) ? INK : WHITE; }

  /* ---- Marks --------------------------------------------------------------- */
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function markInner(k, white) {
    var c = k.colours.map(function (x) { return white ? WHITE : x.hex; }), hole = white ? k.colours[0].hex : null, n = k.concept && k.concept.n;
    var circle = function (x, y, r, f) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"/>'; };
    if (n === 1) return circle(32, 32, 32, white ? WHITE : "#5048C7") + circle(32, 32, 13.7, hole || c[1]);
    if (n === 2) return '<path d="M32 0H59.4A4.6 4.6 0 0 1 64 4.6V32A32 32 0 0 1 32 64H4.6A4.6 4.6 0 0 1 0 59.4V32A32 32 0 0 1 32 0Z" fill="' + c[4] + '"/>';
    if (n === 3) return '<path d="M4.9 0H32A32 32 0 0 1 32 64A32 32 0 0 1 0 32V4.9A4.9 4.9 0 0 1 4.9 0Z" fill="' + c[3] + '"/>';
    if (n === 4) return circle(20, 32, 20, c[0]) + (white ? circle(44, 32, 22, hole) : "") + circle(44, 32, 20, c[2]);
    if (n === 5) return '<rect x="6" y="28" width="14" height="32" rx="7" fill="' + c[1] + '"/><rect x="25" y="2" width="14" height="58" rx="7" fill="' + c[0] + '"/><rect x="44" y="17" width="14" height="43" rx="7" fill="' + c[2] + '"/>';
    if (n === 6) return '<rect width="64" height="64" rx="18" fill="' + c[0] + '"/><text x="32" y="43" text-anchor="middle" font-family="Bricolage Grotesque, Arial, sans-serif" font-size="32" fill="' + (hole || on(c[0])) + '">' + esc(k.word.charAt(0).toUpperCase()) + "</text>";
    return circle(32, 32, 32, c[0]) + circle(32, 32, 13.44, hole || c[1]);
  }
  function markSVG(k, white) { return '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">' + markInner(k, white) + "</svg>"; }
  function dataURI(svg) { return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); }
  function image(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
  function box(img) { return [img.naturalWidth || img.width || 512, img.naturalHeight || img.height || 512]; }
  function canvasOf(img, max) {
    var b = box(img), s = Math.min(max / Math.max(b[0], b[1]), /^data:image\/svg/.test(img.src || "") ? 99 : 1), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(b[0] * s)); c.height = Math.max(1, Math.round(b[1] * s));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c;
  }
  function silhouette(img) { var c = canvasOf(img, 1024), x = c.getContext("2d"); x.globalCompositeOperation = "source-in"; x.fillStyle = WHITE; x.fillRect(0, 0, c.width, c.height); return c; }
  function markSrc(k, white) {
    if (!k.logo) return Promise.resolve(dataURI(markSVG(k, white)));
    return white ? image(k.logo).then(function (i) { return silhouette(i).toDataURL("image/png"); }) : Promise.resolve(k.logo);
  }

  /* ---- Read an uploaded logo ----------------------------------------------- */
  function palette(px, current) {
    var seen = {}, list, out = [];
    for (var i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 128) continue;
      var key = (px[i] >> 5) + "," + (px[i + 1] >> 5) + "," + (px[i + 2] >> 5), b = seen[key] || (seen[key] = [0, 0, 0, 0]);
      b[0] += px[i]; b[1] += px[i + 1]; b[2] += px[i + 2]; b[3]++;
    }
    list = Object.keys(seen).map(function (n) { var b = seen[n]; return { c: [b[0] / b[3], b[1] / b[3], b[2] / b[3]], n: b[3] }; }).sort(function (a, b) { return b.n - a.n; });
    var total = list.reduce(function (t, x) { return t + x.n; }, 0);
    list.forEach(function (x) {
      if (out.length >= 5 || x.n < total * 0.01) return;
      if (out.every(function (o) { return Math.hypot(o[0] - x.c[0], o[1] - x.c[1], o[2] - x.c[2]) > 60; })) out.push(x.c);
    });
    var hexes = out.map(function (c) { return hex(c[0], c[1], c[2]); }), res = current.slice();
    // The darkest readable colour becomes Primary; the rest fill Accent, Warm, Calm, Fresh in order of use
    var dark = hexes.slice().sort(function (a, b) { return lum(a) - lum(b); })[0];
    if (dark && ratio(dark, WHITE) >= 4.5) { res[0] = dark; hexes.splice(hexes.indexOf(dark), 1); }
    hexes.filter(function (h) { return h !== "#FFFFFF"; }).slice(0, 4).forEach(function (h, n) { res[n + 1] = h; });
    return res;
  }
  function clearBackdrop(c) {
    var x = c.getContext("2d"), w = c.width, h = c.height, im = x.getImageData(0, 0, w, h), p = im.data;
    var corners = [0, w - 1, (h - 1) * w, h * w - 1], o = corners[0] * 4;
    var near = function (i) { return p[i + 3] > 8 && Math.abs(p[i] - p[o]) + Math.abs(p[i + 1] - p[o + 1]) + Math.abs(p[i + 2] - p[o + 2]) < 48; };
    var base = [p[o], p[o + 1], p[o + 2]];
    if (!corners.every(function (n) { return p[n * 4 + 3] > 250 && near(n * 4); })) return false;
    var done = new Uint8Array(w * h), stack = [];
    for (var a = 0; a < w; a++) stack.push(a, (h - 1) * w + a);
    for (var b = 0; b < h; b++) stack.push(b * w, b * w + w - 1);
    while (stack.length) {
      var n = stack.pop(); if (done[n]) continue; done[n] = 1;
      var i = n * 4, d = Math.abs(p[i] - base[0]) + Math.abs(p[i + 1] - base[1]) + Math.abs(p[i + 2] - base[2]);
      if (d >= 48) continue;
      p[i + 3] = 0; if (n % w) stack.push(n - 1); if (n % w < w - 1) stack.push(n + 1); if (n >= w) stack.push(n - w); if (n < w * (h - 1)) stack.push(n + w);
    }
    x.putImageData(im, 0, 0); return true;
  }
  function readLogo(src, o) {
    return image(src).then(function (img) {
      var svg = /^data:image\/svg/.test(src), c = canvasOf(img, 1024), cleared = o.removeBg && clearBackdrop(c);
      var s = document.createElement("canvas"); s.width = s.height = 96; s.getContext("2d").drawImage(c, 0, 0, 96, 96);
      var pal = palette(s.getContext("2d").getImageData(0, 0, 96, 96).data, kit().colours.map(function (x) { return x.hex; }));
      var bg = { White: WHITE, Ink: INK }[o.bg];
      if (bg) {
        var pad = Math.round(Math.max(c.width, c.height) * 0.12), f = document.createElement("canvas"), x;
        f.width = c.width + pad * 2; f.height = c.height + pad * 2; x = f.getContext("2d"); x.fillStyle = bg; x.fillRect(0, 0, f.width, f.height); x.drawImage(c, pad, pad); c = f;
      }
      var out = svg && !cleared && !bg && src.length < 3e5 ? src : c.toDataURL("image/png");
      if (out.length > 1.4e6) { var i2 = document.createElement("canvas"), k = 512 / Math.max(c.width, c.height); i2.width = c.width * k; i2.height = c.height * k; i2.getContext("2d").drawImage(c, 0, 0, i2.width, i2.height); out = i2.toDataURL("image/png"); }
      return { src: out, palette: pal };
    });
  }

  /* ---- Drawing -------------------------------------------------------------- */
  var OPT = { Fraunces: "Fraunces:opsz,wght@9..144,300..500", Inter: "Inter:wght@400;500", "Space Grotesk": "Space+Grotesk:wght@300..500", "DM Sans": "DM+Sans:wght@400;500" };
  function linkFonts(fonts) {
    var need = fonts.filter(function (f) { return OPT[f]; });
    if (!need.length || document.querySelector('link[href*="Fraunces"], link[data-brand-fonts="' + need.join() + '"]')) return Promise.resolve();
    var l = document.createElement("link"); l.rel = "stylesheet"; l.setAttribute("data-brand-fonts", need.join());
    l.href = "https://fonts.googleapis.com/css2?" + need.map(function (f) { return "family=" + OPT[f]; }).join("&") + "&display=swap";
    return new Promise(function (ok) { l.onload = l.onerror = ok; setTimeout(ok, 4000); document.head.appendChild(l); });
  }
  var MONO = "Geist Mono", ready = {};
  function prepare(k) {
    return linkFonts(k.fonts).then(function () {
      var wait = k.fonts.concat(MONO, D.fonts).map(function (f) { return Promise.all(["400", "500"].map(function (w) { return document.fonts.load(w + ' 40px "' + f + '"', "AaGgé·"); })).catch(function () {}); });
      return Promise.race([Promise.all(wait), new Promise(function (ok) { setTimeout(ok, 5000); })]);
    }).then(function () { return Promise.all([markSrc(k).then(image), markSrc(k, true).then(image), k.logo2 ? image(k.logo2) : null]); })
      .then(function (m) { ready = { mark: m[0], white: m[1], second: m[2] }; return k; });
  }
  function Pen(k, w, h, bg, scale) {
    var c = document.createElement("canvas"), x, texts = [], s = scale || 1; c.width = Math.round(w * s); c.height = Math.round(h * s); x = c.getContext("2d"); x.scale(s, s);
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
    var pen = {
      canvas: c, ctx: x, texts: texts, w: w, h: h,
      font: function (size, f, weight) { x.font = (weight || (f === "h" ? 400 : f === "s" ? 500 : 400)) + " " + size + 'px "' + (f === "h" ? k.fonts[0] : f === "m" ? MONO : f === "p" ? "Arial" : k.fonts[1]) + '", Arial, sans-serif'; },
      text: function (t, tx, ty, size, f, col, o) {
        o = o || {}; pen.font(size, f, o.weight); x.fillStyle = col || INK; x.textBaseline = "alphabetic"; x.textAlign = "left";
        var lines = [], cur = "", lh = o.lh || size * 1.35;
        String(t).split("\n").forEach(function (para) {
          cur = ""; para.split(" ").forEach(function (word) { var n = cur ? cur + " " + word : word; if (o.max && cur && x.measureText(n).width > o.max) { lines.push(cur); cur = word; } else cur = n; }); lines.push(cur);
        });
        lines.forEach(function (l, i) {
          var lw = x.measureText(l).width, lx = o.align === "center" ? tx - lw / 2 : o.align === "right" ? tx - lw : tx;
          x.fillText(l, lx, ty + i * lh); texts.push({ t: l, x: lx, y: ty + i * lh, size: size, w: lw });
        });
        return ty + lines.length * lh;
      },
      width: function (t, size, f) { pen.font(size, f); return x.measureText(t).width; },
      rect: function (rx, ry, rw, rh, r, col, line) { x.beginPath(); x.roundRect(rx, ry, rw, rh, r || 0); if (line) { x.strokeStyle = col; x.lineWidth = line; x.stroke(); } else { x.fillStyle = col; x.fill(); } },
      pic: function (img, ix, iy, iw, ih, left) { var b = box(img), q = Math.min(iw / b[0], ih / b[1]), dw = b[0] * q, dh = b[1] * q; x.drawImage(img, left ? ix : ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh); return dw; },
      mark: function (ix, iy, size, white) { return pen.pic(white ? ready.white : ready.mark, ix, iy, size, size); },
      // The full logo: mark + wordmark, or an uploaded primary logo on its own. Returns its width; dry run with draw = false.
      lockup: function (ix, iy, height, white, draw) {
        var img = white ? ready.white : ready.mark, alone = !k.wordmark || k.logo && k.logoUse === "Primary logo";
        if (alone) { var b = box(img), aw = Math.min(height * b[0] / b[1], height * 5); if (draw !== false) pen.pic(img, ix, iy, aw, height); return aw; }
        var tw = pen.width(k.word, height * 0.62, "h"), gap = height * 0.28;
        if (draw !== false) { pen.mark(ix, iy, height, white); pen.text(k.word, ix + height + gap, iy + height * 0.72, height * 0.62, "h", white ? WHITE : INK); }
        return height + gap + tw;
      }
    };
    return pen;
  }
  function bytes(canvas, type, q) { var s = atob(canvas.toDataURL(type || "image/png", q).split(",")[1]), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }

  /* ---- PDF: a picture per page plus an invisible, selectable text layer ------ */
  var WIN = { "€": 128, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "™": 153 };
  function pdfStr(t) { return String(t).replace(/[\s\S]/g, function (c) { var n = WIN[c] || c.charCodeAt(0); return n > 255 || n < 32 ? "?" : /[()\\]/.test(c) ? "\\" + c : n > 126 ? "\\" + n.toString(8) : c; }); }
  function pdf(pages) {
    var enc = new TextEncoder(), parts = [], at = 0, off = [], put = function (d) { var b = typeof d === "string" ? enc.encode(d) : d; parts.push(b); at += b.length; };
    var obj = function (n, head, body) { off[n] = at; put(n + " 0 obj\n" + head); if (body) { put("\nstream\n"); put(body); put("\nendstream"); } put("\nendobj\n"); };
    var kids = pages.map(function (p, i) { return 4 + i * 3 + " 0 R"; }).join(" "), total = 3 + pages.length * 3;
    put("%PDF-1.4\n"); obj(1, "<</Type/Catalog/Pages 2 0 R>>"); obj(2, "<</Type/Pages/Kids[" + kids + "]/Count " + pages.length + ">>");
    obj(3, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>");
    pages.forEach(function (p, i) {
      var n = 4 + i * 3, u = p.unit || 1, W = p.w * u, H = p.h * u, jpg = bytes(p.canvas, "image/jpeg", 0.92), f = function (v) { return (v * u).toFixed(2); };
      obj(n, "<</Type/Page/Parent 2 0 R/MediaBox[0 0 " + W.toFixed(2) + " " + H.toFixed(2) + "]/Resources<</Font<</F1 3 0 R>>/XObject<</Im " + (n + 1) + " 0 R>>>>/Contents " + (n + 2) + " 0 R>>");
      obj(n + 1, "<</Type/XObject/Subtype/Image/Width " + p.canvas.width + "/Height " + p.canvas.height + "/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length " + jpg.length + ">>", jpg);
      var body = "q " + W.toFixed(2) + " 0 0 " + H.toFixed(2) + " 0 0 cm /Im Do Q\nBT 3 Tr\n" + p.texts.map(function (t) { return "/F1 " + f(t.size) + " Tf 1 0 0 1 " + f(t.x) + " " + f(p.h - t.y) + " Tm (" + pdfStr(t.t) + ") Tj"; }).join("\n") + "\nET";
      obj(n + 2, "<</Length " + enc.encode(body).length + ">>", body);
    });
    var x = at; put("xref\n0 " + (total + 1) + "\n0000000000 65535 f \n" + off.slice(1).map(function (o) { return ("000000000" + o).slice(-10) + " 00000 n \n"; }).join("") + "trailer\n<</Size " + (total + 1) + "/Root 1 0 R>>\nstartxref\n" + x + "\n%%EOF");
    var out = new Uint8Array(at), o = 0; parts.forEach(function (b) { out.set(b, o); o += b.length; }); return out;
  }

  /* ---- The nine assets ------------------------------------------------------ */
  function logoSVG(k, white) {
    var alone = !k.wordmark || k.logo && k.logoUse === "Primary logo", h = 64, col = white ? WHITE : INK, src = white ? ready.white : ready.mark, b = box(src);
    var inner = k.logo ? '<image width="' + (alone ? h * b[0] / b[1] : h) + '" height="64" href="' + esc(src.src) + '"/>' : markInner(k, white);
    if (alone) { var w = k.logo ? h * b[0] / b[1] : 64; return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="64" viewBox="0 0 ' + w + ' 64">' + inner + "</svg>"; }
    var tw = Math.ceil(Pen(k, 1, 1).width(k.word, 40, "h")) + 84;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + tw + '" height="64" viewBox="0 0 ' + tw + ' 64">' + inner + '<text x="82" y="46" font-family="' + esc(k.fonts[0]) + ', Arial, sans-serif" font-size="40" fill="' + col + '">' + esc(k.word) + "</text></svg>";
  }
  function logoPNG(k, white) { var w = Pen(k, 1, 1).lockup(0, 0, 320, white, false), p = Pen(k, w + 8, 320); p.lockup(0, 0, 320, white); return p.canvas; }
  function insta(k, s) {
    var bg = k.colours[1].hex, p = Pen(k, 1080, 1080, bg, s), c = on(bg), size = 132, big = k.tagline || k.name;
    while (size > 60 && p.width(big, size, "h") > 920) size -= 6;
    p.mark(500, 250, 80, c === WHITE); var y = p.text(big, 540, 560, size, "h", c, { max: 920, align: "center", lh: size * 1.1 });
    if (k.tagline) p.text(k.name, 540, Math.max(y + 10, 660), 34, "m", c, { align: "center" }); return p;
  }
  function cover(k, s) { var bg = k.colours[3].hex, p = Pen(k, 1640, 624, bg, s), c = on(bg); p.mark(760, 170, 120, c === WHITE); p.text(k.line || k.name, 820, 400, 52, "b", c, { align: "center", max: 1400 }); if (k.line) p.text(k.name, 820, 470, 28, "m", c, { align: "center" }); return p; }
  function card(k, s) { var bg = k.colours[0].hex, p = Pen(k, 1050, 600, bg, s), c = on(bg); p.mark(90, 90, 120, c === WHITE && !k.logo && !k.concept ? false : c === WHITE); p.text(k.person, 90, 420, 60, "h", c); p.text("Owner · " + k.name, 90, 480, 32, "b", c); p.text(k.tagline, 90, 526, 28, "b", c); return p; }
  function sign(k, s) { var p = Pen(k, 640, 220, WHITE, s); p.text(k.person, 32, 62, 28, "s"); p.text("Owner · " + k.name, 32, 98, 20, "b", BODY); p.mark(32, 126, 56); return p; }
  function header(k, s) {
    var p = Pen(k, 1600, 300, WHITE, s), w = p.lockup(80, 95, 110, false); p.text("Invoice", 1520, 178, 84, k.docFonts ? "h" : "p", INK, { align: "right" });
    p.rect(0, 288, 1600, 12, 0, k.colours[1].hex); return p;
  }
  function ico(canvas) { var png = bytes(canvas), a = new Uint8Array(22 + png.length), v = new DataView(a.buffer); v.setUint16(2, 1, true); v.setUint16(4, 1, true); a[6] = a[7] = 64; v.setUint16(10, 1, true); v.setUint16(12, 32, true); v.setUint32(14, png.length, true); v.setUint32(18, 22, true); a.set(png, 22); return a; }
  function markPNG(k, size) { var p = Pen(k, size, size); p.mark(0, 0, size); return p.canvas; }
  function signHTML(k) {
    return '<!doctype html><html lang="en"><meta charset="utf-8"><title>Email signature</title><body><table cellpadding="0" cellspacing="0" style="font-family:' + "'" + esc(k.docFonts ? k.fonts[1] : "Arial") + "'" + ',Arial,sans-serif;color:#141414"><tr><td style="font-size:16px;font-weight:500">' + esc(k.person) +
      '</td></tr><tr><td style="font-size:13px;color:#5b5854;padding:4px 0 8px">Owner · ' + esc(k.name) + '</td></tr><tr><td><img src="' + markPNG(k, 80).toDataURL("image/png") + '" width="40" height="40" alt="' + esc(k.name) + '"></td></tr></table></body></html>';
  }
  var PNG = "image/png", SVG = "image/svg+xml", MAKE = {
    "Logo, full colour": function (k) { return [{ name: "logo-full-colour.png", data: bytes(logoPNG(k)), mime: PNG }, { name: "logo-full-colour.svg", data: logoSVG(k), mime: SVG }]; },
    "Logo, white": function (k) { return [{ name: "logo-white.png", data: bytes(logoPNG(k, true)), mime: PNG }, { name: "logo-white.svg", data: logoSVG(k, true), mime: SVG }]; },
    "Logo mark": function (k) { return [{ name: "logo-mark.png", data: bytes(markPNG(k, 1024)), mime: PNG }]; },
    "Favicon": function (k) { return [{ name: "favicon.ico", data: ico(markPNG(k, 64)), mime: "image/x-icon" }]; },
    "Instagram post": function (k) { return [{ name: "instagram-post.png", data: bytes(insta(k).canvas), mime: PNG }]; },
    "Facebook cover": function (k) { return [{ name: "facebook-cover.png", data: bytes(cover(k).canvas), mime: PNG }]; },
    "Business card": function (k) { var p = card(k); p.unit = 252 / 1050; return [{ name: "business-card.pdf", data: pdf([p]), mime: "application/pdf" }]; },
    "Email signature": function (k) { return [{ name: "email-signature.html", data: signHTML(k), mime: "text/html" }, { name: "email-signature.png", data: bytes(sign(k, 2).canvas), mime: PNG }]; },
    "Invoice header": function (k) { return [{ name: "invoice-header.png", data: bytes(header(k).canvas), mime: PNG }]; }
  };
  function asset(name) { return prepare(kit()).then(function (k) { return MAKE[name](k); }); }
  function pack() { return prepare(kit()).then(function (k) { return Object.keys(MAKE).reduce(function (l, n) { return l.concat(MAKE[n](k)); }, []); }); }

  /* ---- The guide ------------------------------------------------------------- */
  var W = 842, H = 595, M = 56;
  function guide(sections) {
    return prepare(kit()).then(function (k) {
      var pages = [], names = k.colours, year = new Date().getFullYear();
      function page(title, bg, draw, bare) {
        var p = Pen(k, W, H, bg || WHITE, 2), c = on(bg || WHITE);
        if (!bare) { p.text(title, M, 92, 32, "h", c); p.text(k.name, M, H - 32, 10, "m", c === INK ? BODY : c); p.text(String(pages.length + 1), W - M, H - 32, 10, "m", c === INK ? BODY : c, { align: "right" }); }
        draw(p, c); p.title = title; pages.push(p);
      }
      function scaled(p, src, x, y, w) { var h = w * src.h / src.w; p.ctx.drawImage(src.canvas, x, y, w, h); p.rect(x, y, w, h, 0, "#E6E6E3", 1); return h; }
      page("Brand guide", names[1].hex, function (p, c) { p.mark(M, M, 72, c === WHITE); p.text("Brand guide", M, 430, 72, "h", c); p.text(k.name + " · " + year, M, 476, 16, "m", c); p.text(k.tagline, M, 506, 16, "b", c); }, true);
      if (sections.indexOf("logos") > -1) {
        page("Logo, full colour", null, function (p) { p.rect(M, 130, W - M * 2, 300, 16, "#F4F4F2"); var w = p.lockup(0, 0, 90, false, false); p.lockup((W - w) / 2, 235, 90); p.text("Use the full colour logo on white and light backgrounds.", M, 470, 14, "b", BODY); if (ready.second) { p.text("Secondary logo", W - M - 170, 470, 12, "m", BODY); p.pic(ready.second, W - M - 60, 446, 60, 60); } });
        page("Logo, white", null, function (p) { var bg = lum(names[0].hex) < 0.4 ? names[0].hex : INK; p.rect(M, 130, W - M * 2, 300, 16, bg); var w = p.lockup(0, 0, 90, true, false); p.lockup((W - w) / 2, 235, 90, true); p.text("Use the white logo on dark colours and photos.", M, 470, 14, "b", BODY); });
        page("Logo mark", null, function (p) {
          p.rect(M, 130, 340, 300, 16, "#F4F4F2"); p.mark(M + 100, 210, 140); p.rect(M + 65, 175, 210, 210, 0, "#85857F", 1);
          p.text("Clear space", 440, 160, 18, "h"); p.text("Keep a quarter of the mark's width free on every side.", 440, 186, 14, "b", BODY, { max: 340 });
          p.text("Smallest size", 440, 250, 18, "h"); p.text("16 px on screen, 6 mm in print.", 440, 276, 14, "b", BODY, { max: 340 }); [48, 32, 16].forEach(function (s, i) { p.mark(440 + [0, 68, 120][i], 300 + (48 - s) / 2, s); });
          p.text("Please don't", 440, 390, 18, "h"); p.text("Stretch, tilt or recolour the logo.", 440, 416, 14, "b", BODY, { max: 340 });
        });
      }
      if (sections.indexOf("colours") > -1) {
        page("Colours", null, function (p) {
          var w = (W - M * 2 - 4 * 14) / 5; names.forEach(function (c, i) { var x = M + i * (w + 14); p.rect(x, 130, w, 220, 16, c.hex); if (lum(c.hex) > 0.85) p.rect(x, 130, w, 220, 16, "#E6E6E3", 1); p.text(c.name, x, 382, 16, "s", INK, { max: w }); p.text(c.hex, x, 406, 12, "m", BODY); p.text("RGB " + rgb(c.hex).join(" "), x, 426, 10, "m", BODY); });
        });
        page("Colour contrast", null, function (p) {
          [[names[0], names[1]], [{ name: "White", hex: WHITE }, names[0]], [names[0], names[2]], [names[0], names[3]]].forEach(function (r, i) {
            var y = 130 + i * 92, n = ratio(r[0].hex, r[1].hex); p.rect(M, y, 300, 76, 14, r[1].hex); p.text("Readable text", M + 24, y + 47, 22, "h", r[0].hex);
            p.text(r[0].name + " on " + r[1].name, 400, y + 34, 16, "s"); p.text(n.toFixed(1) + " : 1 · " + (n >= 7 ? "AAA" : n >= 4.5 ? "AA" : n >= 3 ? "Large text only" : "Not for text"), 400, y + 58, 12, "m", BODY);
          });
        });
        page("Typography", null, function (p) {
          p.text("Aa", M, 220, 120, "h"); p.text(k.fonts[0], M, 262, 18, "h"); p.text("Headings and numbers", M, 286, 13, "b", BODY); p.text("Aa", M, 410, 90, "b"); p.text(k.fonts[1], M, 450, 18, "b"); p.text("Body and interface", M, 474, 13, "b", BODY);
          [["Display · 48", 48, "h", k.tagline || k.name], ["Heading · 30", 30, "h", REAL ? "Headings stand out" : "Skin that glows"], ["Title · 22", 22, "h", REAL ? "Titles name things" : "Hydra glow serum"], ["Body · 16", 16, "b", REAL ? "Body text is easy to read" : "Suitable for all skin types"], ["Caption · 12", 12, "b", REAL ? "Captions add small details" : "30 ml · Free shipping over $50"]].reduce(function (y, r) { p.text(r[0], 360, y, 10, "m", BODY); return p.text(r[3], 360, y + r[1] + 6, r[1], r[2], INK, { max: 430 }) + 16; }, 140);
        });
      }
      if (sections.indexOf("voice") > -1) {
        page("Who we are", null, function (p) { var y = p.text(k.tagline || k.name, M, 180, 44, "h", INK, { max: W - M * 2, lh: 50 }); p.text(k.description || "No description yet.", M, y + 10, 20, "b", BODY, { max: 640, lh: 30 }); });
        page("How we sound", null, function (p) {
          p.text("Voice", M, 150, 12, "m", BODY); p.text(k.traits.join(", ") || "Not set", M, 184, 26, "h", INK, { max: 330 }); p.text("Reading level", M, 250, 12, "m", BODY); p.text(k.level, M, 276, 16, "b");
          p.text("Words to use", M, 326, 12, "m", BODY); p.text(k.use || "None", M, 352, 16, "b", INK, { max: 330 }); p.text("Words to avoid", M, 422, 12, "m", BODY); p.text(k.avoid || "None", M, 448, 16, "b", INK, { max: 330 });
          p.rect(430, 130, W - M - 430, 330, 16, "#F4F4F2"); p.mark(454, 154, 36); p.text(k.name, 502, 178, 15, "s"); p.text(k.post || "Pick a voice trait to see an example post.", 454, 226, 17, "b", INK, { max: 280, lh: 26 });
        });
      }
      if (sections.indexOf("assets") > -1) {
        page("Social", null, function (p) { scaled(p, insta(k), M, 130, 300); scaled(p, cover(k), 386, 130, 400); p.text("Instagram post · 1080 × 1080 px", M, 456, 11, "m", BODY); p.text("Facebook cover · 1640 × 624 px", 386, 308, 11, "m", BODY); });
        page("Print and documents", null, function (p) { scaled(p, card(k), M, 130, 300); scaled(p, header(k), 386, 130, 400); p.text("Business card · 3.5 × 2 in", M, 328, 11, "m", BODY); p.text("Invoice header · 1600 × 300 px", 386, 232, 11, "m", BODY); });
        page("Email and files", null, function (p) {
          scaled(p, sign(k, 2), M, 130, 300); p.text("Email signature", M, 262, 11, "m", BODY);
          [["Logo, full colour", "PNG, SVG"], ["Logo, white", "PNG, SVG"], ["Logo mark", "PNG 1024 px"], ["Favicon", "ICO 64 px"], ["Instagram post", "PNG"], ["Facebook cover", "PNG"], ["Business card", "PDF"], ["Email signature", "HTML, PNG"], ["Invoice header", "PNG"]].forEach(function (r, i) { p.text(r[0], 420, 146 + i * 36, 15, "s"); p.text(r[1], W - M, 146 + i * 36, 11, "m", BODY, { align: "right" }); p.rect(420, 158 + i * 36, W - M - 420, 1, 0, "#E6E6E3"); });
        });
      }
      return pages;
    });
  }

  window.BrandKit = { REAL: REAL, shortName: shortName, DEFAULTS: D, POSTS: POSTS, load: load, save: save, kit: kit, on: on, lum: lum, ratio: ratio, markSVG: markSVG, markSrc: markSrc, linkFonts: linkFonts, readLogo: readLogo,
    asset: asset, pack: pack, guide: guide, pdf: pdf, logoSVGs: function () { return prepare(kit()).then(function (k) { return [{ name: "source/logo.svg", data: logoSVG(k) }, { name: "source/logo-white.svg", data: logoSVG(k, true) }].concat(k.logo ? [] : [{ name: "source/mark.svg", data: markSVG(k) }]); }); } };
})();
