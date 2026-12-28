/* AllinaX marketing site — interactions */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- page load ---------- */
  setTimeout(() => document.body.classList.add('loaded'), 60);

  /* ---------- nav ---------- */
  const nav = $('#nav');
  const onScroll = () => nav && nav.classList.toggle('scrolled', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  $$('[data-menu]').forEach((item) => {
    const btn = item.querySelector('button');
    let t;
    const open = (v) => { item.classList.toggle('open', v); btn.setAttribute('aria-expanded', v); };
    item.addEventListener('mouseenter', () => { clearTimeout(t); open(true); });
    item.addEventListener('mouseleave', () => { t = setTimeout(() => open(false), 120); });
    btn.addEventListener('click', () => open(!item.classList.contains('open')));
    document.addEventListener('keydown', (e) => e.key === 'Escape' && open(false));
  });

  const burger = $('#burger');
  burger && burger.addEventListener('click', () => {
    const v = !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', v);
    burger.setAttribute('aria-expanded', v);
    $('#sheet').setAttribute('aria-hidden', !v);
  });
  $$('#sheet a').forEach((a) => a.addEventListener('click', () => burger && burger.click()));

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  $$('[data-reveal]').forEach((el) => io.observe(el));

  /* ---------- count-up numbers ---------- */
  const countUp = (el, to, dur = 1400) => {
    if (reduce) { el.textContent = to; return; }
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const cio = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      countUp(e.target, +e.target.dataset.count);
      cio.unobserve(e.target);
    });
  }, { threshold: 0.6 });
  $$('[data-count]').forEach((el) => cio.observe(el));

  const rio = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const v = +e.target.dataset.ring;
      e.target.querySelector('.fg').style.strokeDashoffset = 302 * (1 - v / 100);
      rio.unobserve(e.target);
    });
  }, { threshold: 0.6 });
  $$('[data-ring]').forEach((el) => rio.observe(el));
  const gio = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('on'); gio.unobserve(e.target);
  }), { threshold: 0.6 });
  $$('[data-gauge]').forEach((el) => gio.observe(el));

  /* ---------- hero: typing placeholder ---------- */
  const typer = $('[data-typer]');
  const ideas = [
    'A bridal makeup studio in London',
    'Home bakery in Austin, sourdough and cakes',
    'Weekend fitness coaching in the park',
    'Handmade jute bags, shipped nationwide',
    'Math tutoring for O-levels, online',
    'Mobile car wash in Houston',
  ];
  if (typer && !reduce) {
    let i = 0, j = ideas[0].length, dir = -1, hold = 2200;
    const tick = () => {
      if (document.activeElement === typer || typer.value) { setTimeout(tick, 600); return; }
      const s = ideas[i];
      if (hold > 0) { hold -= 60; setTimeout(tick, 60); return; }
      j += dir;
      typer.placeholder = s.slice(0, Math.max(0, j)) || ' ';
      if (dir < 0 && j <= 0) { i = (i + 1) % ideas.length; dir = 1; }
      else if (dir > 0 && j >= ideas[i].length) { dir = -1; hold = 2200; }
      setTimeout(tick, dir < 0 ? 22 : 48);
    };
    setTimeout(tick, 1800);
  }

  /* ---------- hero: launch clock ---------- */
  const clock = $('#clock');
  if (clock) {
    const t = clock.querySelector('.t');
    const arc = clock.querySelectorAll('circle')[1];
    const total = 14 * 60 + 52;
    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    const run = () => {
      const t0 = performance.now(), dur = reduce ? 0 : 3200;
      const step = (now) => {
        const p = dur ? Math.min(1, (now - t0) / dur) : 1;
        const e = 1 - Math.pow(1 - p, 2.4);
        t.textContent = fmt(Math.round(total * e));
        arc.style.strokeDashoffset = 50.3 * (1 - e);
        if (p < 1) requestAnimationFrame(step); else clock.classList.add('done');
      };
      requestAnimationFrame(step);
    };
    setTimeout(run, 900);
  }

  /* ---------- hero: parallax depth ---------- */
  const stage = $('#stage');
  if (stage && fine && !reduce) {
    const pieces = $$('.piece', stage);
    let raf, tx = 0, ty = 0, cx = 0, cy = 0;
    const loop = () => {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      pieces.forEach((p) => {
        const d = +p.dataset.depth || 10;
        p.style.setProperty('--px', `${(cx * d).toFixed(2)}px`);
        p.style.setProperty('--py', `${(cy * d).toFixed(2)}px`);
      });
      if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) raf = requestAnimationFrame(loop); else raf = null;
    };
    document.querySelector('.hero').addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * -0.9;
      ty = ((e.clientY - r.top) / r.height - 0.5) * -0.9;
      if (!raf) raf = requestAnimationFrame(loop);
    });
    // after entrance completes, make the piece transform snappy for parallax
    setTimeout(() => pieces.forEach((p) => (p.style.transition = 'transform .25s linear, box-shadow .3s')), 2300);
  }

  /* ---------- generic single-select groups (demo affordances) ---------- */
  $$('[data-group]').forEach((g) => {
    const multi = g.dataset.group === 'multi';
    g.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.classList.contains('off')) return;
      if (multi) { b.classList.toggle('on'); return; }
      $$('button', g).forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
    });
  });
  $$('[data-sw]').forEach((s) => s.addEventListener('click', () => {
    s.classList.toggle('on');
    s.closest('.pay-opt').classList.toggle('on', s.classList.contains('on'));
  }));
  $$('[data-copy]').forEach((b) => b.addEventListener('click', () => {
    navigator.clipboard?.writeText(b.dataset.copy).catch(() => {});
    const o = b.textContent; b.textContent = 'Copied ✓';
    setTimeout(() => (b.textContent = o), 1400);
  }));

  /* ---------- cursor spotlight on cards ---------- */
  if (fine) {
    $$('.spot').forEach((c) => c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', `${e.clientX - r.left}px`);
      c.style.setProperty('--my', `${e.clientY - r.top}px`);
    }));
  }

  /* ---------- segmented toggle helper ---------- */
  const placeKnob = (wrap, btn) => {
    const knob = wrap.querySelector('.knob');
    knob.style.width = `${btn.offsetWidth}px`;
    knob.style.height = `${btn.offsetHeight}px`;
    knob.style.top = `${btn.offsetTop}px`;
    knob.style.left = '0px';
    knob.style.transform = `translateX(${btn.offsetLeft}px)`;
  };

  /* ---------- problem: 7 tools → 1 ---------- */
  const mt = $('#mergeToggle'), stack = $('#stack');
  if (mt) {
    const set = (v) => {
      $$('button', mt).forEach((b) => { const on = b.dataset.v == v; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      placeKnob(mt, $(`button[data-v="${v}"]`, mt));
      stack.classList.toggle('merged', v == 1);
      stack.closest('.problem-board')?.classList.toggle('is-merged', v == 1);
      $$('[data-flip]').forEach((el) => { el.textContent = el.dataset.flip.split('|')[v]; el.animate?.([{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.22,1,.36,1)' }); });
    };
    /* scroll drives the switch: the board pins while the page scrolls through a taller track */
    const track = $('#mergeTrack'), board = $('#mergeBoard');
    let cur = 0, ticking = false;
    const navH = () => ($('#nav')?.getBoundingClientRect().bottom || 80) + 12;
    const size = () => {
      const mb = $('#mbar'), mbH = mb && getComputedStyle(mb).display !== 'none' ? mb.offsetHeight + 16 : 0;
      const vh = innerHeight - mbH, bh = board.offsetHeight, top = navH();
      const pin = bh + top + 12 <= vh ? Math.max(top, (vh - bh) / 2 + top / 3) : vh - bh - 12;
      board.style.top = `${Math.round(pin)}px`;
      track.style.height = `${bh + Math.round(vh * 1.1)}px`;
    };
    const update = () => {
      ticking = false;
      const r = track.getBoundingClientRect(), pin = parseFloat(board.style.top) || 0;
      const run = track.offsetHeight - board.offsetHeight;
      const p = Math.min(1, Math.max(0, (pin - r.top) / run));
      board.style.setProperty('--mp', p.toFixed(3));
      const v = p >= 0.5 ? 1 : 0;
      if (v !== cur) { cur = v; set(v); }
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    /* the buttons still work: they scroll to the matching point instead of flipping in place */
    mt.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const r = track.getBoundingClientRect(), pin = parseFloat(board.style.top) || 0;
      const run = track.offsetHeight - board.offsetHeight;
      const target = scrollY + r.top - pin + run * (+b.dataset.v ? 0.78 : 0.12);
      scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' });
    });
    size(); update();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', () => { size(); update(); });
    requestAnimationFrame(() => set(cur));
    addEventListener('resize', () => placeKnob(mt, $('button.on', mt)));
  }

  /* ---------- tools board: entrance, pings, hub caption ---------- */
  if (stack) {
    const tools = $$('.tool', stack), say = $('#youSay');
    const lines = ['Copying a customer into 3 apps…', 'Which login was this one?', 'Did that deposit land?', 'Re-sending the invoice…', 'Updating the logo in 5 places…'];
    const badges = ['+1', '!', '2', 'Due', 'New', '3'];
    let li = 0, timer = 0, seen = false;
    const tick = () => {
      if (stack.classList.contains('merged') || document.hidden) return;
      const t = tools[Math.floor(Math.random() * tools.length)];
      if (t.querySelector('.ping')) return;
      const p = document.createElement('span');
      p.className = 'ping'; p.textContent = badges[Math.floor(Math.random() * badges.length)];
      t.appendChild(p); t.classList.add('nudge');
      setTimeout(() => { p.remove(); t.classList.remove('nudge'); }, 1950);
      if (say && Math.random() < 0.6) {
        say.classList.add('swap');
        setTimeout(() => { li = (li + 1) % lines.length; say.textContent = lines[li]; say.classList.remove('swap'); }, 360);
      }
    };
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        if (!seen) { seen = true; stack.classList.add('live'); }
        if (!reduce && !timer) timer = setInterval(tick, 1300);
      } else { clearInterval(timer); timer = 0; }
    }, { threshold: 0.25 }).observe(stack);
  }

  /* ---------- "With AllinaX" card: count up numbers on merge ---------- */
  if (stack) {
    const counters = $$('.one [data-count]', stack);
    counters.forEach((el) => { el.dataset.money = el.textContent.includes('$') ? '1' : ''; });
    const run = () => counters.forEach((el) => {
      const end = +el.dataset.count, money = el.dataset.money === '1';
      const fmt = (n) => (money ? '$' : '') + Math.round(n).toLocaleString('en-US');
      if (reduce) { el.textContent = fmt(end); return; }
      const t0 = performance.now() + 900, dur = 1200;
      const step = (now) => {
        const p = Math.min(1, Math.max(0, (now - t0) / dur));
        el.textContent = fmt(end * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      el.textContent = fmt(0); requestAnimationFrame(step);
    });
    let was = false;
    new MutationObserver(() => {
      const now = stack.classList.contains('merged');
      if (now && !was) run();
      was = now;
    }).observe(stack, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- launch hour: sticky steps ---------- */
  const panels = $$('#panels .panel');
  const steps = $$('#steps li');
  const fill = $('#stepsFill');
  const times = [0, 60, 180, 420, 600, 780];
  const mm = $('#mm'), ss = $('#ss');
  let cur = -1, shown = 0;
  const ring = $('#timerRing'), TICKS = 60, ticks = [];
  if (ring) {
    const NS = 'http://www.w3.org/2000/svg';
    for (let k = 0; k < TICKS; k++) {
      const a = (k / TICKS) * Math.PI * 2 - Math.PI / 2, long = k % 4 === 0;
      const r1 = long ? 76 : 80, r2 = 92;
      const l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', 100 + r1 * Math.cos(a)); l.setAttribute('y1', 100 + r1 * Math.sin(a));
      l.setAttribute('x2', 100 + r2 * Math.cos(a)); l.setAttribute('y2', 100 + r2 * Math.sin(a));
      const t = k / (TICKS - 1);
      l.style.setProperty('--on', `rgb(255,${Math.round(212 - 90 * t)},${Math.round(58 + 3 * t)})`);
      ring.appendChild(l); ticks.push(l);
    }
  }
  const paintRing = (v) => {
    const lit = Math.round((v / 900) * TICKS);
    ticks.forEach((l, k) => l.classList.toggle('lit', k < lit));
  };
  const nowEl = $('#timerNow'), nextEl = $('#timerNext'), bar = $('#timerBar');
  const animateClock = (target) => {
    const from = shown, t0 = performance.now(), dur = reduce ? 0 : 700;
    const step = (now) => {
      const p = dur ? Math.min(1, (now - t0) / dur) : 1;
      const v = Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3)));
      mm.textContent = String(Math.floor(v / 60)).padStart(2, '0');
      ss.textContent = String(v % 60).padStart(2, '0');
      paintRing(v);
      shown = v;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const setStep = (i) => {
    if (i === cur) return;
    cur = i;
    panels.forEach((p, k) => p.classList.toggle('on', k === i));
    steps.forEach((s, k) => { s.classList.toggle('on', k === i); s.classList.toggle('done', k < i); });
    if (fill && steps[i]) {
      const first = steps[0], li = steps[i];
      fill.style.height = `${li.offsetTop + li.offsetHeight / 2 - (first.offsetTop + first.offsetHeight / 2)}px`;
      fill.style.top = `${first.offsetTop + first.offsetHeight / 2}px`;
    }
    if (nowEl && steps[i]) {
      nowEl.textContent = $('.lbl', steps[i]).textContent;
      nowEl.animate?.([{ transform: 'translateY(6px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 400, easing: 'cubic-bezier(.22,1,.36,1)' });
      nextEl.textContent = steps[i + 1] ? `Next · ${$('.lbl', steps[i + 1]).textContent}` : 'Next · You are live';
      bar.style.width = `${((i + 1) / steps.length) * 100}%`;
    }
    animateClock(times[i]);
  };
  if (panels.length) {
    const onS = () => {
      const mid = innerHeight * 0.5;
      let best = 0, bd = Infinity;
      panels.forEach((p, k) => {
        const r = p.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bd) { bd = d; best = k; }
      });
      setStep(best);
    };
    addEventListener('scroll', onS, { passive: true });
    addEventListener('resize', onS);
    onS();
    steps.forEach((s) => s.addEventListener('click', () => {
      const p = panels[+s.dataset.i];
      scrollTo({ top: p.getBoundingClientRect().top + scrollY - innerHeight / 2 + p.offsetHeight / 2, behavior: reduce ? 'auto' : 'smooth' });
    }));
  }

  /* QR pattern (decorative, deterministic) */
  const qr = $('#qr');
  if (qr) {
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const finder = (r, c) => (r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3);
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
      const i = document.createElement('i');
      // finder squares: solid 3×3 corners; elsewhere a seeded pattern
      if (!finder(r, c) && rnd() > 0.5) i.className = 'o';
      qr.appendChild(i);
    }
  }

  /* ---------- brand lab: live theming ---------- */
  const presets = {
    sun:   { pri: '#ffd43a', on: '#121211', acc: '#ff7a3d', surf: '#fffbea', ink: '#121211' },
    clay:  { pri: '#c2643a', on: '#ffffff', acc: '#2f5d50', surf: '#fbf3ee', ink: '#2a1a12' },
    sage:  { pri: '#2f6b4f', on: '#ffffff', acc: '#e7b04b', surf: '#f1f5ef', ink: '#14231b' },
    night: { pri: '#1f2a5a', on: '#ffffff', acc: '#5f86e8', surf: '#eef1fa', ink: '#121733' },
  };
  const surf = $('#surfaces');
  const msEl = $('#ms');
  const flash = () => {
    if (!msEl) return;
    const v = (0.3 + Math.random() * 0.5).toFixed(1);
    msEl.textContent = `${v}s`;
    msEl.animate?.([{ color: '#2a9d63' }, { color: 'inherit' }], { duration: 900 });
  };
  const applyPreset = (k) => {
    const p = presets[k];
    surf.style.setProperty('--b-pri', p.pri);
    surf.style.setProperty('--b-on', p.on);
    surf.style.setProperty('--b-acc', p.acc);
    surf.style.setProperty('--b-surf', p.surf);
    surf.querySelector('.screen').style.color = p.ink;
    flash();
  };
  const presetBox = $('#presets');
  const selectPreset = (b, quiet) => {
    $$('#presets .preset').forEach((x) => x.classList.toggle('on', x === b));
    if (quiet) { applyPresetQuiet(b.dataset.p); return; }
    applyPreset(b.dataset.p);
  };
  const applyPresetQuiet = (k) => {
    const p = presets[k];
    ['pri', 'on', 'acc', 'surf'].forEach((n) => surf.style.setProperty(`--b-${n}`, p[n]));
    surf.querySelector('.screen').style.color = p.ink;
  };
  presetBox?.addEventListener('click', (e) => {
    const b = e.target.closest('.preset'); if (!b) return;
    selectPreset(b);
  });
  /* auto-cycle: start on the selected palette, move to the next one when its progress bar fills */
  if (presetBox && surf) {
    const start = $('.preset.on', presetBox) || $('.preset', presetBox);
    selectPreset(start, true);
    if (!reduce) {
      presetBox.classList.add('auto');
      presetBox.addEventListener('animationend', (e) => {
        if (e.animationName !== 'presetFill') return;
        const all = $$('.preset', presetBox), cur = $('.preset.on', presetBox);
        selectPreset(all[(all.indexOf(cur) + 1) % all.length]);
      });
      const lab = presetBox.closest('.controls') || presetBox;
      let hovering = false, visible = false;
      const sync = () => presetBox.classList.toggle('paused', hovering || !visible);
      lab.addEventListener('pointerenter', () => { hovering = true; sync(); });
      lab.addEventListener('pointerleave', () => { hovering = false; sync(); });
      lab.addEventListener('focusin', () => { hovering = true; sync(); });
      lab.addEventListener('focusout', () => { hovering = false; sync(); });
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; sync(); }, { threshold: 0.3 }).observe(surf);
      sync();
    }
  }
  const seg = $('#typeSeg');
  seg?.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    seg.dataset.v = b.dataset.v;
    $$('button', seg).forEach((x) => x.classList.toggle('on', x === b));
    const ed = b.dataset.v === '1';
    surf.classList.toggle('editorial', ed);
    surf.style.setProperty('--b-head', ed ? 'var(--serif)' : 'var(--font)');
    flash();
  });
  const nameIn = $('#bizname');
  nameIn?.addEventListener('input', () => {
    const v = nameIn.value.trim() || 'Your business';
    $$('[data-name]').forEach((n) => (n.textContent = v));
  });

  /* ---------- ledger: live entries ---------- */
  const entries = $('#entries');
  const totalEl = $('#ledgerTotal');
  if (entries) {
    const pool = [
      { n: 'Sofia Lindqvist', d: 'Booking · Signature facial', a: 120, src: 'b' },
      { n: 'Order #1043', d: 'Store · Rose facial oil ×2', a: 68, src: 's' },
      { n: 'Lucas Meyer', d: 'Invoice INV-2038 paid', a: 250, src: 'i' },
      { n: 'Amina Rahman', d: 'Booking · Deposit', a: 30, src: 'b' },
      { n: 'Order #1044', d: 'Store · Cash on delivery', a: 42, src: 's', cod: true },
      { n: 'Priya Nair', d: 'Booking · Brow lamination', a: 65, src: 'b' },
      { n: 'Hana Sato', d: 'Payment link · Gift card', a: 50, src: 's' },
      { n: 'Tomás Ruiz', d: 'Invoice INV-2046 paid', a: 160, src: 'i' },
    ];
    const colors = { b: '#fff4c2', s: '#ffe1d1', i: '#dff1e7' };
    const sums = { b: 760, s: 340, i: 184 };
    let total = 1284, k = 0;
    const money = (v) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const add = (e, animate = true) => {
      const li = document.createElement('li');
      li.className = 'entry';
      if (!animate) li.style.animation = 'none';
      const ini = e.n.startsWith('Order') ? '#' : e.n.split(' ').map((w) => w[0]).join('').slice(0, 2);
      const fee = e.cod ? 'pending collection' : `fee ${money(Math.round(e.a * 0.029 * 100) / 100 + 0.3)}`;
      li.innerHTML = `<span class="av" style="--c:${colors[e.src]}">${ini}</span><div><strong>${e.n}</strong><span>${e.d}</span></div><span class="amt">+${money(e.a)}<small>${fee}</small></span>`;
      entries.prepend(li);
      while (entries.children.length > 6) entries.lastElementChild.remove();
    };
    pool.slice(0, 4).reverse().forEach((e) => add(e, false));
    k = 4;
    let timer;
    const tickLedger = () => {
      const e = pool[k % pool.length]; k++;
      add(e);
      const from = total; total += e.a; sums[e.src] += e.a;
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / 900);
        totalEl.textContent = money(from + (total - from) * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      const map = { b: '#n-b', s: '#n-s', i: '#n-i' };
      $(map[e.src]).textContent = `$${sums[e.src].toLocaleString('en-US')}`;
      const sum = sums.b + sums.s + sums.i;
      const bars = $$('#split i');
      ['b', 's', 'i'].forEach((s, idx) => bars[idx].style.setProperty('--w', `${(sums[s] / sum) * 100}%`));
    };
    const lio = new IntersectionObserver((en) => {
      en.forEach((e) => {
        if (e.isIntersecting && !reduce) { tickLedger(); timer = setInterval(tickLedger, 2600); }
        else clearInterval(timer);
      });
    }, { threshold: 0.3 });
    lio.observe(entries);

    // source split bar: each segment grows in from the left, in turn, as the ledger card arrives
    const split = $('#split');
    if (split && !reduce && split.animate) {
      const splitIO = new IntersectionObserver(([en]) => {
        if (!en.isIntersecting) return;
        splitIO.disconnect();
        $$('i', split).forEach((seg, n) => seg.animate(
          [{ transform: 'scaleX(0)', transformOrigin: '0 50%' }, { transform: 'scaleX(1)', transformOrigin: '0 50%' }],
          { duration: 900, delay: 450 + n * 140, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' }
        ));
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }); // same trigger as the card's own reveal
      splitIO.observe(split.closest('[data-reveal]') || split);
    }
  }

  /* ---------- business health gauge: 48 ticks over a 270° arc ---------- */
  $$('.gauge[data-score]').forEach((g) => {
    const svg = $('svg', g);
    const score = +g.dataset.score, N = 48, on = Math.round((N * score) / 100);
    const mix = (a, b, t) => a.map((v, k) => Math.round(v + (b[k] - v) * t));
    const Y = [255, 212, 58], O = [255, 122, 61];
    let html = '';
    for (let i = 0; i < N; i++) {
      const ang = ((135 + (270 * i) / (N - 1)) * Math.PI) / 180;
      const x1 = 100 + Math.cos(ang) * 78, y1 = 100 + Math.sin(ang) * 78;
      const x2 = 100 + Math.cos(ang) * 94, y2 = 100 + Math.sin(ang) * 94;
      const c = i < on ? `rgb(${mix(Y, O, Math.min(1, i / (on * 0.8)))})` : '#dcdbd6';
      html += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" style="--i:${i}"/>`;
    }
    svg.innerHTML = html;
  });

  /* ---------- money card: dot-matrix stacked columns ---------- */
  // data-dots="b,s,i|b,s,i|..." = rows of 4 dots per segment, one group per day.
  // Rows are built top to bottom: invoices (green), store (peach), bookings (yellow).
  $$('.dotbars').forEach((el) => {
    const SEG = [['i', '#2a9d63'], ['s', '#ffb291'], ['b', '#ffd43a']];
    el.innerHTML = el.dataset.dots.split('|').map((day, col) => {
      const [b, s, i] = day.split(',').map(Number);
      const rows = { b, s, i };
      const total = b + s + i;
      let r = 0, html = '';
      SEG.forEach(([k, c]) => {
        for (let n = 0; n < rows[k]; n++, r++) {
          // --row counts from the bottom so dots fill upward
          html += `<i style="--c:${c};--col:${col};--row:${total - 1 - r}"></i>`.repeat(4);
        }
      });
      return `<span class="dotcol">${html}</span>`;
    }).join('');
  });

  /* ---------- hero Money card: count up, then live payments ---------- */
  const moneyCard = $('.hero-sky .p-money');
  if (moneyCard) {
    const numEl = $('.money-num', moneyCard), tag = $('.tag', moneyCard), lastCol = $$('.dotcol', moneyCard).pop();
    const textNode = [...numEl.childNodes].find((n) => n.nodeType === 3);
    const BASE = 2480;
    let total = BASE, shown = BASE, added = 0, raf = 0, timer = 0;
    const fmt = (n) => '$' + Math.round(n).toLocaleString('en-US');
    const tween = (to, dur) => {
      cancelAnimationFrame(raf);
      const from = shown, t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        shown = from + (to - from) * e; textNode.textContent = fmt(shown);
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const colours = ['#ffd43a', '#ffb291', '#2a9d63'];
    const pay = () => {
      if (document.hidden) return;
      if (added >= 4) {
        $$('.fresh', lastCol).forEach((d) => d.remove());
        added = 0; total = BASE; tween(BASE, 900);
        return;
      }
      const amt = [30, 45, 65, 85, 120][Math.floor(Math.random() * 5)];
      total += amt; tween(total, 900);
      const c = colours[Math.floor(Math.random() * 3)];
      for (let k = 0; k < 4; k++) {
        const d = document.createElement('i');
        d.className = 'fresh'; d.style.cssText = `--c:${c};--col:5;--row:0;opacity:1;transform:none;animation-delay:${k * 60}ms`;
        lastCol.prepend(d);
      }
      added++;
      const pop = document.createElement('span');
      pop.className = 'money-pop'; pop.textContent = `+$${amt}`;
      moneyCard.appendChild(pop); setTimeout(() => pop.remove(), 1850);
      tag.classList.remove('bump'); void tag.offsetWidth; tag.classList.add('bump');
    };
    if (!reduce && textNode) {
      setTimeout(() => { shown = 0; tween(BASE, 1400); }, 900);
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { if (!timer) timer = setInterval(pay, 3600); }
        else { clearInterval(timer); timer = 0; }
      }).observe(moneyCard);
    }
  }

  /* ---------- ledger wires: anchor each curve to its source card and the ledger ---------- */
  const wires = $('.wires');
  if (wires) {
    const flow = wires.closest('.flow');
    const srcs = $$('.src', flow);
    const ledger = $('.ledger', flow);
    const paths = $$('path', wires); // 3 base paths, then 3 pulses, in source order
    const drawWires = () => {
      const W = wires.clientWidth, H = wires.clientHeight;
      if (!W || !H) return;
      // Cards and ledger use offsetTop (relative to .flow, ignoring reveal transforms) so the
      // anchors are their resting positions. SVG has no offsetTop, so measure it against .flow.
      const top = wires.getBoundingClientRect().top - flow.getBoundingClientRect().top;
      const endY = ledger.offsetTop + ledger.offsetHeight / 2 - top;
      wires.setAttribute('viewBox', `0 0 ${W} ${H}`);
      srcs.forEach((s, i) => {
        const y = s.offsetTop + s.offsetHeight / 2 - top;
        const d = `M0 ${y.toFixed(1)} C ${W * 0.5} ${y.toFixed(1)}, ${W * 0.5} ${endY.toFixed(1)}, ${W} ${endY.toFixed(1)}`;
        paths[i]?.setAttribute('d', d);
        paths[i + 3]?.setAttribute('d', d);
      });
    };
    new ResizeObserver(drawWires).observe(flow);
    document.fonts?.ready.then(drawWires);
    drawWires();
  }

  /* ---------- AI answer typing ---------- */
  const aiText = $('#aiText');
  if (aiText) {
    const html = 'For a weekend bridal trial in London, <mark>Glow by Nadia</mark> is a well-reviewed option. Trials start from £35, with Saturday and Sunday slots you can book online with a small deposit. Customers mention long-lasting looks and on-time service.';
    const tokens = html.match(/<[^>]+>|[^<]/g);
    let started = false;
    const aio = new IntersectionObserver((en) => {
      if (!en[0].isIntersecting || started) return;
      started = true;
      let i = 0, out = '';
      const type = () => {
        if (reduce) { aiText.innerHTML = html; i = tokens.length; }
        while (i < tokens.length && tokens[i].startsWith('<')) out += tokens[i++];
        if (i < tokens.length) { out += tokens[i++]; aiText.innerHTML = out + (out.includes('<mark>') && !out.includes('</mark>') ? '</mark>' : ''); setTimeout(type, 14 + Math.random() * 22); }
        else { $('#aiCursor').style.display = 'none'; $('#cites').classList.add('show'); }
      };
      setTimeout(type, 500);
    }, { threshold: 0.5 });
    aio.observe($('#chat'));
  }

  /* ---------- personas ---------- */
  const personas = {
    pro: {
      eyebrow: 'Salon owners · coaches · tutors · cleaners',
      title: 'Fill the calendar. Get paid upfront.',
      body: 'List your services once. Customers pick a time and pay a deposit, and reminders go out at 24 hours and 1 hour. That means fewer no-shows and no more back-and-forth messages.',
      mods: ['Brand', 'Booking', 'Payments', 'Money'],
      job: 'Booked solid',
      meter: ['Paid upfront today', '4 of 6', 67],
      vis: `<div class="p-head"><span class="p-title">Today · 6 bookings</span><span class="tag">$640</span></div>
        <div class="pv-row"><span class="av" style="--c:#fff4c2">DO</span><div><strong>Daniel Okafor</strong><span>Deep tissue · 09:00</span></div><div class="r"><span class="tag">Paid</span></div></div>
        <div class="pv-row"><span class="av" style="--c:#ffe1d1">SM</span><div><strong>Sofia Marino</strong><span>Signature facial · 10:30</span></div><div class="r"><span class="tag sun">Deposit</span></div></div>
        <div class="pv-row"><span class="av" style="--c:#dff1e7">PN</span><div><strong>Priya Nair</strong><span>Brow lamination · 12:00</span></div><div class="r"><span class="tag ink">At venue</span></div></div>
        <div class="pv-row"><span class="av" style="--c:#e6e3ff">LF</span><div><strong>Lena Fischer</strong><span>Hydrafacial · 14:00</span></div><div class="r"><span class="tag">Paid</span></div></div>`,
    },
    maker: {
      eyebrow: 'Home bakers · clothing brands · handicrafts',
      title: 'Sell from your phone. Ship with confidence.',
      body: 'Add products from a photo and let AI write the description. Share one link on Instagram or Facebook, then pack, ship and send tracking. Stock updates automatically.',
      mods: ['Brand', 'Sell', 'Payments', 'Money'],
      job: 'Orders out the door',
      meter: ['Packed and shipped', '8 of 11', 73],
      vis: `<div class="p-head"><span class="p-title">Orders · to ship</span><span class="tag org">3 new</span></div>
        <div class="pv-row"><span class="av" style="--c:#ffe1d1">#</span><div><strong>Order #1042</strong><span>Jute tote ×2 · Toronto</span></div><div class="r"><span class="tag sun">COD</span></div></div>
        <div class="pv-row"><span class="av" style="--c:#fff4c2">#</span><div><strong>Order #1041</strong><span>Sourdough box · pickup</span></div><div class="r"><span class="tag">Paid</span></div></div>
        <div class="pv-row"><span class="av" style="--c:#dff1e7">#</span><div><strong>Order #1040</strong><span>Linen shirt, S · Austin</span></div><div class="r"><span class="tag vio">Shipped</span></div></div>
        <div class="pv-row"><span class="av" style="--c:#f0f0ec">!</span><div><strong>Low stock</strong><span>Rose facial oil · 4 left</span></div><div class="r"><span class="tag org">Reorder</span></div></div>`,
    },
    hybrid: {
      eyebrow: 'Photographers · cafés · studios',
      title: 'Book time and sell things from one page.',
      body: 'A photographer sells sessions and prints. A café takes table bookings and pre-orders. One page, one checkout, and every customer in one list.',
      mods: ['Brand', 'Booking', 'Sell', 'Payments', 'Money'],
      job: 'Everything in one link',
      meter: ['Weekly goal', '$2,898 of $3,500', 83],
      vis: `<div class="p-head"><span class="p-title">This week · by source</span><span class="tag">+18%</span></div>
        <div class="pv-row"><span class="av" style="--c:#fff4c2">◷</span><div><strong>Portrait sessions</strong><span>9 booked</span></div><div class="r mono">$1,260</div></div>
        <div class="pv-row"><span class="av" style="--c:#ffe1d1">▢</span><div><strong>Fine art prints</strong><span>14 orders</span></div><div class="r mono">$588</div></div>
        <div class="pv-row"><span class="av" style="--c:#dff1e7">✎</span><div><strong>Wedding invoice</strong><span>Deposit paid</span></div><div class="r mono">$900</div></div>
        <div class="pv-row"><span class="av" style="--c:#e6e3ff">♥</span><div><strong>Gift cards</strong><span>3 sold</span></div><div class="r mono">$150</div></div>`,
    },
    side: {
      eyebrow: 'Freelancers · weekend projects',
      title: 'Look professional on day one.',
      body: 'Test an idea on weekends without spending a fortune. Get a real brand, a clean page and branded invoices with pay links, plus automatic reminders when clients pay late.',
      mods: ['Brand', 'Money · Invoices', 'Payments'],
      job: 'Paid on time',
      meter: ['Collected this month', '$2,340 of $3,460', 68],
      vis: `<div class="p-head"><span class="p-title">Invoices</span><span class="tag sun">$1,120 due</span></div>
        <div class="pv-row"><span class="av" style="--c:#dff1e7">SL</span><div><strong>INV-2041 · Logo refresh</strong><span>Due Fri 12 Dec</span></div><div class="r"><span class="tag sun">Due soon</span></div></div>
        <div class="pv-row"><span class="av" style="--c:#ffe1d1">LM</span><div><strong>INV-2038 · Website copy</strong><span>Reminder sent</span></div><div class="r"><span class="tag org">Overdue</span></div></div>
        <div class="pv-row"><span class="av" style="--c:#e6e3ff">PN</span><div><strong>INV-2044 · Social kit</strong><span>Opened 2× today</span></div><div class="r"><span class="tag vio">Viewed</span></div></div>
        <div class="pv-row"><span class="av" style="--c:#fff4c2">TR</span><div><strong>QUO-118 → Invoice</strong><span>Converted in one click</span></div><div class="r"><span class="tag">Paid</span></div></div>`,
    },
  };
  const PHOTOS = { pro: 'pro-salon.jpg', maker: 'maker-pottery.jpg', hybrid: 'hybrid-bakery.jpg', side: 'side-desk.jpg' };
  /* expanding scene panels (07 · Who it's for) */
  const whoP = $('#whoPanels');
  if (whoP) {
    const MOD_ICO = { Brand: 'i-brand', Booking: 'i-cal', Payments: 'i-card', Money: 'i-wallet', Sell: 'i-bag' };
    const NAMES = { pro: 'Service pros', maker: 'Makers & sellers', hybrid: 'Hybrid businesses', side: 'Side hustlers' };
    const ALTS = { pro: 'A painted beauty salon interior in warm light', maker: 'A painted pottery studio with shelves of handmade ceramics', hybrid: 'A painted bakery and café with a sunny window', side: 'A painted home desk by a window with a laptop and plants' };
    whoP.innerHTML = Object.keys(personas).map((k, i) => {
      const p = personas[k];
      return `<div class="wp${i === 0 ? ' on' : ''}" data-k="${k}">
        <img src="assets/img/${PHOTOS[k]}" alt="${ALTS[k]}" loading="lazy">
        <button class="wp-tab" role="tab" id="wp-${k}" aria-controls="wpb-${k}" aria-selected="${i === 0}"><span class="wp-n">${i + 1}</span><span class="wp-name">${NAMES[k]}</span></button>
        <span class="wp-side" aria-hidden="true">${NAMES[k]}</span>
        <div class="wp-body wp-one" id="wpb-${k}" role="tabpanel" aria-labelledby="wp-${k}">
          <div class="wp-copy">
            <div class="wp-eyebrow">${p.eyebrow.split(' · ').map((t) => `<span>${t}</span>`).join('')}</div>
            <h3>${p.title}</h3><p>${p.body}</p>
            <div class="wp-foot">
              <div class="wp-mods">${p.mods.map((m) => `<span class="wp-mod"><svg><use href="#${MOD_ICO[m.split(' ')[0]] || 'i-check'}"/></svg>${m}</span>`).join('')}</div>
              <div class="wp-job"><span class="wp-job-ico"><svg><use href="#i-check"/></svg></span><div><small>The job to be done</small><b>${p.job}</b></div></div>
            </div>
          </div>
        </div>
      </div>`;
    }).join('');
    const open = (wp) => {
      $$('.wp', whoP).forEach((x) => { const on = x === wp; x.classList.toggle('on', on); $('.wp-tab', x).setAttribute('aria-selected', on); });
    };
    whoP.addEventListener('click', (e) => { const wp = e.target.closest('.wp'); if (wp && !wp.classList.contains('on')) open(wp); });
    if (matchMedia('(hover: hover) and (pointer: fine)').matches && innerWidth > 760) {
      let ht = 0, lockUntil = 0, cand = null;
      whoP.addEventListener('pointermove', (e) => {
        const wp = e.target.closest('.wp');
        if (wp === cand) return;
        cand = wp; clearTimeout(ht);
        if (!wp || wp.classList.contains('on')) return;
        ht = setTimeout(() => {
          if (cand !== wp) return;
          if (performance.now() < lockUntil) { cand = null; return; }
          open(wp); lockUntil = performance.now() + 650;
        }, 140);
      });
      whoP.addEventListener('pointerleave', () => { cand = null; });
      whoP.addEventListener('pointerleave', () => clearTimeout(ht));
    }
    whoP.addEventListener('keydown', (e) => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      const all = $$('.wp', whoP), i = all.findIndex((x) => x.classList.contains('on'));
      const n = all[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length];
      open(n); $('.wp-tab', n).focus(); e.preventDefault();
    });
    /* footer links like #who-maker open that panel */
    const fromHash = () => {
      const m = location.hash.match(/^#who-(pro|maker|hybrid|side)$/);
      if (!m) return;
      const wp = $(`.wp[data-k="${m[1]}"]`, whoP);
      if (wp) { open(wp); $('#who').scrollIntoView({ block: 'start' }); }
    };
    fromHash(); addEventListener('hashchange', fromHash);
    /* images above can shift the page while it loads: line up again once everything is in */
    if (/^#who-/.test(location.hash)) addEventListener('load', () => setTimeout(fromHash, 60), { once: true });
  }
  const tabs = $('#tabs'), pCopy = $('#pCopy'), pVis = $('#pVis');
  const renderPersona = (k) => {
    const p = personas[k];
    pCopy.innerHTML = `<span class="eyebrow">${p.eyebrow}</span><h3>${p.title}</h3><p>${p.body}</p>
      <div class="persona-mods">${p.mods.map((m) => `<span class="chip">${m}</span>`).join('')}</div>
      <div class="persona-job"><span>The job to be done:</span><b>${p.job}</b></div>`;
    pVis.innerHTML = p.vis;
    const ph = $('#pPhoto'), im = ph && $('img', ph), src = 'assets/img/' + PHOTOS[k];
    if (im && !im.src.endsWith(src)) {
      ph.classList.add('swap');
      const pre = new Image();
      pre.onload = () => { im.src = src; ph.classList.remove('swap'); };
      pre.src = src;
    }
  };
  if (tabs) {
    renderPersona('pro');
    const setTab = (b) => {
      $$('button', tabs).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
      placeKnob(tabs, b);
      [pCopy, pVis].forEach((el) => el.classList.add('out'));
      setTimeout(() => { renderPersona(b.dataset.k); [pCopy, pVis].forEach((el) => el.classList.remove('out')); }, 260);
    };
    tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.classList.contains('on')) setTab(b); });
    requestAnimationFrame(() => placeKnob(tabs, $('button.on', tabs)));
    addEventListener('resize', () => placeKnob(tabs, $('button.on', tabs)));
    document.fonts?.ready.then(() => { placeKnob(tabs, $('button.on', tabs)); mt && placeKnob(mt, $('button.on', mt)); });
  }

  /* ---------- story stats: count up when they scroll in ---------- */
  const statEls = $$('.story-stat strong');
  if (statEls.length) {
    const parts = statEls.map((el) => {
      const mm = el.textContent.trim().match(/^(\D*)([\d,]+)(.*)$/);
      return mm && { el, pre: mm[1], end: +mm[2].replace(/,/g, ''), post: mm[3], comma: mm[2].includes(',') };
    }).filter(Boolean);
    const paint = (p, n) => { p.el.textContent = p.pre + (p.comma ? Math.round(n).toLocaleString('en-US') : Math.round(n)) + p.post; };
    if (!reduce) {
      parts.forEach((p) => { p.el.style.fontVariantNumeric = 'tabular-nums'; paint(p, 0); });
      const io = new IntersectionObserver((ents) => ents.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        const p = parts.find((x) => x.el === e.target), t0 = performance.now(), dur = 1600;
        const step = (now) => {
          const k = Math.min(1, (now - t0) / dur);
          paint(p, p.end * (1 - Math.pow(1 - k, 4)));
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }), { threshold: 0.6 });
      parts.forEach((p) => io.observe(p.el));
    }
  }

  /* ---------- FAQ ---------- */
  $$('#faqList .qa button').forEach((b) => b.addEventListener('click', () => {
    const qa = b.closest('.qa');
    const open = !qa.classList.contains('open');
    $$('#faqList .qa').forEach((x) => { x.classList.remove('open'); x.querySelector('button').setAttribute('aria-expanded', 'false'); });
    if (open) { qa.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
  }));

  /* ---------- footer wordmark letters ---------- */
  const wm = $('#wordmark');
  if (wm) wm.innerHTML = [...wm.textContent].map((c) => `<span>${c}</span>`).join('');
  if (wm) {
    const fitWm = () => {
      wm.style.fontSize = '100px';
      const k = wm.children, w = k.length ? k[k.length - 1].getBoundingClientRect().right - k[0].getBoundingClientRect().left : 0;
      if (w) wm.style.fontSize = `${(100 * wm.clientWidth / w) * 0.975}px`;
    };
    fitWm();
    document.fonts?.ready.then(fitWm);
    let wt; addEventListener('resize', () => { clearTimeout(wt); wt = setTimeout(fitWm, 120); });
  }

  /* ---------- launch steps: set each step's UI on a scene ---------- */
  const scenePos = ['50% 70%', '20% 60%', '80% 55%', '35% 80%', '65% 40%', '50% 50%'];
  $$('.panel').forEach((panel, i) => {
    const card = $(':scope > .card', panel);
    if (!card) return;
    const scene = document.createElement('div');
    scene.className = 'scene photo';
    scene.dataset.pix = i % 2 ? '0.04,0.9,0.32,0.5' : '0.96,0.1,0.32,0.5';
    scene.dataset.cell = '8';
    scene.innerHTML = `<img src="assets/img/launch-field.jpg" alt="" loading="lazy" style="object-position:${scenePos[i % 6]}">`;
    card.before(scene);
    scene.appendChild(card);
  });
  /* every step scene matches the tallest one, so the frames line up */
  const scenes = $$('.panel > .scene');
  const evenScenes = () => {
    scenes.forEach((s) => s.style.removeProperty('--scene-h'));
    const h = Math.max(...scenes.map((s) => s.offsetHeight));
    scenes.forEach((s) => s.style.setProperty('--scene-h', `${h}px`));
  };
  if (scenes.length) {
    evenScenes();
    document.fonts?.ready.then(evenScenes);
    let et; addEventListener('resize', () => { clearTimeout(et); et = setTimeout(evenScenes, 120); });
  }

  /* ---------- pixel dissolve: parts of a photo resolve into a dot grid ---------- */
  // Value noise, so the dissolved edge drifts organically over time.
  const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const pixelate = (el) => {
    const img = $('img', el);
    if (!img) return;
    const cv = document.createElement('canvas');
    cv.className = 'pix';
    el.appendChild(cv);
    const ctx = cv.getContext('2d');
    const off = document.createElement('canvas');
    const octx = off.getContext('2d', { willReadFrequently: true });
    const cell = +el.dataset.cell || 10;
    const light = el.dataset.tone === 'light';
    const [cx, cy, rx, ry] = (el.dataset.pix || '0.8,0.9,0.4,0.35').split(',').map(Number);
    let W = 0, H = 0, cols = 0, rows = 0, data = null, t = Math.random() * 50, visible = false, raf = 0, last = 0;

    const sample = () => {
      const r = el.getBoundingClientRect();
      if (!r.width || !img.naturalWidth) return;
      W = r.width; H = r.height;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
      off.width = cols; off.height = rows;
      // replicate object-fit: cover + object-position
      const iw = img.naturalWidth, ih = img.naturalHeight, sc = Math.max(W / iw, H / ih);
      const dw = iw * sc, dh = ih * sc;
      const pos = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
      const dx = (W - dw) * (isNaN(pos[0]) ? 0.5 : pos[0]), dy = (H - dh) * (isNaN(pos[1]) ? 0.5 : pos[1]);
      octx.clearRect(0, 0, cols, rows);
      octx.drawImage(img, dx / cell, dy / cell, dw / cell, dh / cell);
      try { data = octx.getImageData(0, 0, cols, rows).data; } catch (e) { data = null; }
      draw();
    };

    const draw = () => {
      if (!data) return;
      ctx.clearRect(0, 0, W, H);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const nx = x / cols, ny = y / rows;
          const ex = (nx - cx) / rx, ey = (ny - cy) / ry;
          const field = 1 - (ex * ex + ey * ey);
          if (field < -0.6) continue;
          const n = noise(x * 0.16 + t * 0.35, y * 0.16 - t * 0.2) * 0.9 + noise(x * 0.5, y * 0.5 + t) * 0.25;
          const v = field + (n - 0.55) * 0.95;
          if (v <= 0) continue;
          const k = Math.min(1, v * 3.2);
          const i = (y * cols + x) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const px = x * cell, py = y * cell;
          // knock the photo back inside the dissolved area
          ctx.fillStyle = light ? `rgba(255,255,255,${0.7 * k})` : `rgba(10,48,120,${0.62 * k})`;
          ctx.fillRect(px, py, cell, cell);
          // the dot: brightness-driven size, a pale warm tint of the source colour
          const s = Math.max(1.5, cell * (0.3 + 0.42 * lum) * (0.6 + 0.4 * k));
          const m = light ? 0.97 : 0.74;
          ctx.fillStyle = `rgba(${Math.round(r + (250 - r) * m)},${Math.round(g + (250 - g) * m)},${Math.round(b + (255 - b) * m)},${0.5 + 0.5 * k})`;
          ctx.fillRect(px + (cell - s) / 2, py + (cell - s) / 2, s, s);
        }
      }
    };

    const loop = (now) => {
      if (!visible) return;
      raf = requestAnimationFrame(loop);
      if (now - last < 70) return; // ~14fps is plenty for a slow drift
      last = now; t += 0.06; draw();
    };
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) { el.classList.add('shown'); if (!reduce) { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); } }
    }, { rootMargin: '80px' }).observe(el);
    img.addEventListener('load', sample);
    if (img.complete) sample();
    let rt;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(sample, 150); });
  };
  $$('.photo[data-pix]').forEach(pixelate);

  /* ---------- CTA background video: lazy, crossfaded loop ---------- */
  const ctaVids = $$('.cta-vid');
  if (ctaVids.length === 2 && !reduce && 'IntersectionObserver' in window) {
    const XF = 1.1;
    let cur = 0, loaded = false, ok = null, switching = false, inView = false;
    const probe = (v) => {
      try {
        const c = document.createElement('canvas'); c.width = 8; c.height = 4;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(v, 0, 0, 8, 4);
        const d = x.getImageData(0, 0, 8, 4).data; let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
        return sum / (d.length / 4) / 3 > 10;
      } catch (e) { return true; }
    };
    const show = (v) => {
      if (ok === false) return;
      if (ok === null) {
        setTimeout(() => { ok = probe(v); if (ok) v.classList.add('on'); else ctaVids.forEach((x) => x.pause()); }, 350);
        return;
      }
      v.classList.add('on');
    };
    const start = () => {
      if (ok === false) return;
      if (!loaded) { ctaVids.forEach((v) => { v.src = v.dataset.src; v.load(); }); loaded = true; }
      const v = ctaVids[cur];
      v.play().then(() => show(v)).catch(() => {});
    };
    ctaVids.forEach((v, i) => v.addEventListener('timeupdate', () => {
      if (i !== cur || switching || !inView || !v.duration || v.currentTime < v.duration - XF) return;
      switching = true;
      const n = ctaVids[1 - i];
      n.currentTime = 0;
      n.play().then(() => {
        n.classList.add('on'); v.classList.remove('on'); cur = 1 - i;
        setTimeout(() => { v.pause(); switching = false; }, XF * 1000 + 120);
      }).catch(() => { switching = false; v.currentTime = 0; });
    }));
    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (inView) start(); else ctaVids.forEach((v) => v.pause());
    }, { rootMargin: '200px 0px' }).observe(ctaVids[0].closest('section'));
  }

  /* ---------- build demo ---------- */
  const dlg = $('#build');
  if (dlg && dlg.showModal) {
    const UK = /\b(london|manchester|birmingham|leeds|glasgow|edinburgh|bristol|liverpool|sheffield|cardiff|belfast|brighton|oxford|cambridge|uk|united kingdom|england|scotland|wales)\b/i;
    const CA = /\b(toronto|vancouver|montreal|montréal|calgary|ottawa|edmonton|winnipeg|halifax|victoria|quebec|québec|canada)\b/i;
    const CUR = { us: ['$', 1], uk: ['£', 0.8], ca: ['CA$', 1.35] };
    const kinds = [
      { re: /makeup|bridal|salon|beauty|hair|nail|spa|lash|brow|barber/i, c: ['#c2416b', '#fde4ec', '#f6b3c8', '#2b1d22'], o: [['Signature session', 120], ['Express touch-up', 45], ['Trial appointment', 65]] },
      { re: /bak|cake|cafe|café|coffee|food|kitchen|cater|sourdough|pastry|tiffin/i, c: ['#c96a1b', '#fdebd6', '#f3c48f', '#2a1c10'], o: [['Signature loaf', 9], ['Box of six pastries', 24], ['Custom celebration cake', 65]] },
      { re: /car|auto|detail|clean|wash|repair|plumb|electric|handyman|mov/i, c: ['#2f5fb3', '#e1ecff', '#9cc0ff', '#111a2e'], o: [['Full service', 180], ['Quick refresh', 60], ['Monthly plan', 140]] },
      { re: /candle|craft|handmade|pottery|jewel|art|soap|knit|textile|cloth|fashion|boutique/i, c: ['#a57400', '#fff3cf', '#ffe08a', '#2b2210'], o: [['Bestseller', 28], ['Gift set', 54], ['Custom order', 75]] },
      { re: /tutor|coach|teach|lesson|class|consult|yoga|fitness|trainer|music/i, c: ['#5b4fe0', '#e9e6ff', '#bdb6ff', '#17142e'], o: [['1:1 session', 60], ['Starter pack of 4', 220], ['Free intro call', 0]] },
      { re: /photo|video|film|design|studio|wedding/i, c: ['#1f6f5c', '#ddf3ec', '#9fd9c6', '#0f231d'], o: [['Half-day shoot', 450], ['Mini session', 150], ['Edit package', 90]] },
    ];
    const fallback = { c: ['#2a9d63', '#dff3e8', '#a6dcbf', '#10231a'], o: [['Main service', 80], ['Starter offer', 40], ['Premium package', 160]] };
    const title = (t) => t.replace(/\b([a-z])/g, (m) => m.toUpperCase());
    const parse = (raw) => {
      let t = raw.trim().replace(/[.!]+$/, '');
      t = t.replace(/^(i (want to |would like to )?(start|run|open|have|own)|i'm|i am|my|a|an|the)\s+/i, '').replace(/^(a|an|the)\s+/i, '');
      const m = t.match(/^(.*?)\s+(?:in|at|based in|from)\s+(.+?)(?:\s+(?:selling|that|for|with|who)\b.*)?$/i);
      let what = m ? m[1] : t;
      const where = m ? m[2] : '';
      what = what.replace(/\s+(selling|that|for|with|who)\b.*$/i, '').split(/\s+/).slice(0, 4).join(' ');
      const cur = UK.test(raw) ? 'uk' : CA.test(raw) ? 'ca' : 'us';
      return { what: title(what || 'My business'), where: where ? title(where) : 'Online', cur };
    };
    const els = { state: $('#buildState'), title: $('#buildTitle'), idea: $('#buildIdea'), steps: $$('#buildSteps li'), url: $('#buildUrl'), logo: $('#buildLogo'), name: $('#buildName'), where: $('#buildWhere'), offers: $('#buildOffers'), sw: $('#buildSwatches'), page: $('#miniPage') };
    let timers = [];
    const run = (raw) => {
      timers.forEach(clearTimeout); timers = [];
      const p = parse(raw), k = kinds.find((x) => x.re.test(raw)) || fallback;
      const slug = p.what.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28);
      dlg.classList.remove('ready');
      els.state.textContent = 'Building your business';
      els.title.textContent = p.what;
      els.idea.textContent = `“${raw}”`;
      els.steps.forEach((li) => li.classList.remove('on', 'done'));
      [els.name, els.where, els.url, els.logo].forEach((e) => e.classList.add('ph'));
      els.offers.innerHTML = '<div class="mini-offer ph">&nbsp;</div><div class="mini-offer ph">&nbsp;</div><div class="mini-offer ph">&nbsp;</div>';
      els.sw.innerHTML = '';
      els.page.style.setProperty('--brand', '#cfcdc6'); els.page.style.setProperty('--brand-soft', '#f1f0ec');
      const tasks = [
        () => {
          els.name.textContent = p.what; els.logo.textContent = p.what[0];
          els.page.style.setProperty('--brand', k.c[0]); els.page.style.setProperty('--brand-soft', k.c[1]);
          els.sw.innerHTML = k.c.map((c, i) => `<span style="background:${c};animation-delay:${i * 70}ms"></span>`).join('');
          [els.name, els.logo].forEach((e) => e.classList.remove('ph'));
        },
        () => {
          els.url.textContent = `${slug || 'my-business'}.allinax.com`; els.where.textContent = p.where;
          [els.url, els.where].forEach((e) => e.classList.remove('ph'));
        },
        () => {
          const [sym, rate] = CUR[p.cur];
          els.offers.innerHTML = k.o.map(([n, usd], i) => {
            const v = usd * rate, nice = v < 20 ? Math.round(v) : Math.round(v / 5) * 5;
            const price = usd === 0 ? 'Free' : `${sym}${nice}`;
            return `<div class="mini-offer" style="animation-delay:${i * 90}ms"><i></i>${n}<b>${price}</b></div>`;
          }).join('');
        },
        () => {},
      ];
      const gap = reduce ? 0 : 850;
      tasks.forEach((fn, i) => {
        timers.push(setTimeout(() => {
          els.steps.forEach((li, j) => { li.classList.toggle('on', j === i); li.classList.toggle('done', j < i); });
          timers.push(setTimeout(() => {
            fn(); els.steps[i].classList.remove('on'); els.steps[i].classList.add('done');
            if (i === tasks.length - 1) { dlg.classList.add('ready'); els.state.textContent = 'Your preview is ready'; if (dlg.scrollHeight > dlg.clientHeight + 8) dlg.scrollTo({ top: dlg.scrollHeight, behavior: reduce ? 'auto' : 'smooth' }); }
          }, gap * 0.8));
        }, 200 + i * gap));
      });
    };
    $$('form[data-build]').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('input', f);
      const raw = (inp.value || inp.getAttribute('placeholder') || 'A small business').trim();
      try { sessionStorage.setItem('ax-idea', raw); } catch (err) {}
      dlg.showModal();
      run(raw);
    }));
    $('#buildAgain').addEventListener('click', () => {
      dlg.close();
      const inp = $('#ask-hero');
      inp.value = '';
      inp.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      setTimeout(() => inp.focus({ preventScroll: true }), 350);
    });
    $$('[data-close]', dlg).forEach((b) => b.addEventListener('click', () => dlg.close()));
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => { timers.forEach(clearTimeout); timers = []; });
  }

  /* ---------- pricing: compare table plan picker (mobile) ---------- */
  const cmpPick = $('#cmpPick'), cmp = $('#cmp');
  if (cmpPick && cmp) {
    const pick = (b) => {
      $$('button', cmpPick).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
      cmp.dataset.c = b.dataset.c;
      placeKnob(cmpPick, b);
    };
    cmpPick.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(b); });
    const sync = () => cmpPick.offsetParent && placeKnob(cmpPick, $('button.on', cmpPick));
    requestAnimationFrame(sync); addEventListener('resize', sync); document.fonts?.ready.then(sync);
  }

  /* ---------- independent accordions (help centre) ---------- */
  $$('[data-acc] .qa button').forEach((b) => b.addEventListener('click', () => {
    const qa = b.closest('.qa'), v = !qa.classList.contains('open');
    qa.classList.toggle('open', v); b.setAttribute('aria-expanded', v);
  }));

  /* ---------- help centre search ---------- */
  const helpQ = $('#helpQ');
  if (helpQ) {
    const items = $$('#helpList .qa'), secs = $$('#helpList .help-sec'), empty = $('#helpEmpty');
    helpQ.addEventListener('input', () => {
      const q = helpQ.value.trim().toLowerCase();
      items.forEach((it) => { it.hidden = !!q && !it.textContent.toLowerCase().includes(q); });
      secs.forEach((s) => { s.hidden = !$$('.qa', s).some((it) => !it.hidden); });
      empty.hidden = secs.some((s) => !s.hidden);
    });
  }

  /* ---------- demo forms: validate, then show the success state (no backend yet) ---------- */
  $$('form[data-demo-form]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!f.checkValidity()) { f.classList.add('tried'); f.reportValidity(); return; }
    const ok = $('.form-ok', f);
    [...f.children].forEach((c) => { if (c !== ok) c.hidden = true; });
    ok.hidden = false;
  }));

  /* ---------- account pages (built by tools/auth.py). They talk to /api/auth (server/auth.mjs).
     In the plain website preview (port 5173) there is no API: any valid entry walks on to the sample dashboard. ---------- */
  const DEMO = location.port === '5173';
  const APP = DEMO ? 'http://localhost:5174/' : '/app/';
  const after = (def) => { const n = new URLSearchParams(location.search).get('next') || store.get('allinax.next'); store.set('allinax.next', ''); return !DEMO && /^\/app\/[\w-]+\.html(\?[^#]*)?$/.test(n) ? n : APP + def; };
  const post = async (path, body) => {
    try {
      const r = await fetch('/api/auth/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      return { ok: r.ok && !!j, status: r.status, code: j?.code || '', message: j?.message || '', body: j };
    } catch (_) { return { ok: false, status: 0, code: '', message: '' }; }
  };
  const say = (r) => r.status === 0 ? 'We can’t reach AllinaX. Check your connection and try again.'
    : r.status === 429 ? 'Too many tries. Wait a minute, then try again.'
    : r.code === 'EMAIL_NOT_SET_UP' ? 'We can’t email codes yet, so this isn’t available. Contact us and we’ll help.'
    : r.status === 404 ? 'Accounts open soon. Sign-in isn’t switched on yet.'
    : r.code === 'INVALID_EMAIL_OR_PASSWORD' ? 'That email and password don’t match.'
    : r.code === 'WEAK_PASSWORD' ? r.message
    : /^USER_ALREADY_EXISTS/.test(r.code) ? 'This email already has an account. Sign in instead.'
    : r.status >= 500 ? 'Something went wrong on our side. Try again in a moment.'
    : r.message || 'That didn’t work. Try again.';
  // one message line above the main button of the card
  const cardError = (f, msg) => {
    let p = $('.ac-problem', f);
    if (!p) { p = document.createElement('p'); p.className = 'ac-err ac-problem'; p.setAttribute('role', 'alert'); $('.ac-btn.sun', f).before(p); }
    p.textContent = msg; p.hidden = !msg;
  };
  const busy = (f, on) => { f.dataset.busy = on ? '1' : ''; $('.ac-btn.sun', f).disabled = on; };
  const STEPS = {
    'signin.html': async (v) => {
      const r = await post('sign-in/email', { email: v.email, password: v.password });
      if (r.code === 'EMAIL_NOT_VERIFIED') { const s = await post('email-otp/send-verification-otp', { email: v.email, type: 'email-verification' }); return s.ok ? 'verify-code.html?flow=signup' : s; }
      if (!r.ok) return r;
      if (!r.body.twoFactorRedirect) return home('hm-01-home.html');
      const s = await post('two-factor/send-otp', {}); return s.ok ? 'verify-code.html?flow=signin' : s;
    },
    'signup.html': async (v) => { const r = await post('sign-up/email', { name: v.name, email: v.email, password: v.password, accountType: v.role === 'customer' ? 'customer' : 'owner' }); return !r.ok ? r : r.body.token ? home('hm-02-launch.html') : 'verify-code.html?flow=signup'; },
    'forgot-password.html': async (v) => { const r = await post('email-otp/request-password-reset', { email: v.email }); return r.ok ? 'verify-code.html?flow=reset' : r; },
    'reset-password.html': async (v) => {
      const r = await post('email-otp/reset-password', { email: store.get('allinax.email'), otp: store.get('allinax.reset'), password: v.password });
      if (r.ok) { store.set('allinax.reset', ''); return 'signin.html?reset=1'; }
      return r.code === 'WEAK_PASSWORD' || !r.status || r.status >= 429 ? r : { ...r, message: 'That code has expired. Ask for a new one from “Forgot password?”.' };
    },
  };
  $$('[data-app]').forEach((a) => { a.href = APP; });
  /* ---- Who is signing in, and the demo ----
     The demo opens the sample data from the design. The app reads sessionStorage "axdemo" (app/js/demo.js), so it lasts
     as long as this tab and never mixes with a real account. Its login is public and works only here, not on the server. */
  const HOME = { owner: 'hm-01-home.html', customer: 'cp-02-portal.html', admin: 'ad-01-overview.html' };
  const DEMO_MAIL = /^(owner|customer|admin)@allinax\.demo$/i, DEMO_PW = 'Demo-2026';
  const openDemo = (role) => {
    try { Object.keys(sessionStorage).forEach((k) => { if (k.startsWith('demo:')) sessionStorage.removeItem(k); }); sessionStorage.setItem('axdemo', role); } catch (_) { /* private mode: portal and admin still open */ }
    location.href = APP + HOME[role];
  };
  const leaveDemo = () => { try { Object.keys(sessionStorage).forEach((k) => { if (k === 'axdemo' || k.startsWith('demo:')) sessionStorage.removeItem(k); }); } catch (_) { /* nothing kept */ } };
  // where a signed-in person belongs: customers have their own page, everyone else a dashboard
  const home = async (def) => {
    leaveDemo();
    const r = await fetch('/api/auth/get-session').then((x) => x.json()).catch(() => null);
    return r?.user?.accountType === 'customer' ? 'customer.html' : after(def);
  };
  const store = { get: (k) => { try { return sessionStorage.getItem(k) || ''; } catch (_) { return ''; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (_) { /* private mode */ } } };

  const strong = (v) => v.length >= 8 && /\d/.test(v) && /[^A-Za-z0-9]/.test(v);
  const problem = (inp) => {
    const v = inp.value.trim(), label = inp.labels[0].textContent;
    if (!v) return inp.dataset.match ? 'Repeat your new password.' : `${label} is required.`;
    if (inp.type === 'email' && !/^\S+@\S+\.\S+$/.test(v)) return 'Enter an email like you@business.com.';
    if ('strong' in inp.dataset && !strong(inp.value)) return 'Use 8 or more characters with a number and a symbol.';
    if (inp.dataset.match && inp.value !== inp.form.elements[inp.dataset.match].value) return 'The passwords do not match.';
    return '';
  };
  $$('form[data-account]').forEach((f) => {
    const inputs = $$('.ac-field input', f);
    const show = (inp) => {
      const msg = problem(inp), err = $(`#${inp.id}-e`);
      err.textContent = msg; err.hidden = !msg;
      if (msg) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
      return !msg;
    };
    inputs.forEach((inp) => inp.addEventListener('input', () => { if (inp.hasAttribute('aria-invalid')) show(inp); }));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const bad = inputs.filter((inp) => !show(inp));
      if (bad.length) { bad[0].focus(); return; }
      if (f.elements.email) store.set('allinax.email', f.elements.email.value.trim());
      const role = f.elements.role?.value || 'owner', mail = f.elements.email?.value.trim() || '', dm = DEMO_MAIL.exec(mail);
      if (dm && f.dataset.step === 'signin.html') { if (f.elements.password.value === DEMO_PW) openDemo(dm[1].toLowerCase()); else cardError(f, `The demo password is ${DEMO_PW}.`); return; }
      if (dm) { cardError(f, 'That’s the demo email. Use your own to create an account.'); return; }
      if (role === 'admin') { cardError(f, 'Super admin accounts are given by the AllinaX team. Use the demo login to look around.'); return; }
      if (DEMO) { if (role === 'customer') openDemo('customer'); else location.href = f.dataset.next; return; }
      if (f.dataset.busy) return;
      const v = Object.fromEntries(inputs.map((i) => [i.name, i.type === 'password' ? i.value : i.value.trim()]));
      v.role = role;
      const next = new URLSearchParams(location.search).get('next'); if (next) store.set('allinax.next', next);
      busy(f, true); cardError(f, '');
      STEPS[f.dataset.step](v).then((out) => { if (typeof out === 'string') location.href = out; else { busy(f, false); cardError(f, say(out)); } });
    });
  });
  /* role choice: the demo login and the words follow it */
  const roleInputs = $$('.ac-roles input');
  if (roleInputs.length) {
    const up = !!$('#acAdmin'), f = roleInputs[0].form, SUB = up
      ? { owner: 'Start free. You can set up your business in a few minutes.', customer: 'For people who book with or buy from a business on AllinaX.', admin: 'For the AllinaX team.' }
      : { owner: 'Sign in to manage your bookings, store and money in one place.', customer: 'Sign in to see your bookings, orders and invoices.', admin: 'For the AllinaX team that looks after every business.' };
    const paint = () => {
      const role = f.elements.role.value, off = up && role === 'admin';
      $('#acSub').textContent = SUB[role]; $('#demoEmail').textContent = `${role}@allinax.demo`; cardError(f, '');
      if (up) { $('#acAdmin').hidden = !off; $('#acFields').hidden = off; $('.ac-btn.sun', f).hidden = off; $$('.ac-or, .ac-social', f).forEach((x) => { x.hidden = off; }); }
    };
    const as = new URLSearchParams(location.search).get('as'); if (HOME[as]) roleInputs.find((i) => i.value === as).checked = true;
    roleInputs.forEach((i) => i.addEventListener('change', paint)); paint();
    addEventListener('pageshow', paint);
  }
  $$('[data-demo]').forEach((b) => b.addEventListener('click', () => openDemo(b.dataset.demo || b.closest('form').elements.role.value)));
  if (/\/demo\.html$/.test(location.pathname)) { const as = new URLSearchParams(location.search).get('as'); if (HOME[as]) openDemo(as); }
  if ($('#acCustomer') && !DEMO) {
    fetch('/api/auth/get-session').then((x) => x.json()).then((r) => {
      if (!r?.user) location.replace('signin.html?as=customer'); else if (r.user.accountType !== 'customer') location.replace(APP);
      else $('.ac-head h1').textContent = `Hi ${r.user.name.split(/\s+/)[0] || 'there'}`;
    }).catch(() => { $('#acSub').textContent = say({ status: 0 }); });
    $('#acSignOut').addEventListener('click', () => post('sign-out', {}).then((r) => { if (r.ok) location.href = 'signin.html?as=customer'; else $('#acSub').textContent = say(r); }));
  }
  if ($('#acNote') && new URLSearchParams(location.search).has('reset')) $('#acNote').hidden = false;
  if ($('form[data-step="reset-password.html"]') && !DEMO && !store.get('allinax.reset')) location.replace('forgot-password.html');
  $$('.ac-social a').forEach((a) => a.addEventListener('click', (e) => {
    if (DEMO) return; e.preventDefault();
    cardError(a.closest('form'), `${a.textContent.trim().replace('Continue with ', '')} sign-in isn’t connected yet. Use your email and password for now.`);
  }));
  addEventListener('pageshow', (e) => { if (e.persisted) $$('form[data-account], form[data-verify]').forEach((f) => busy(f, false)); });

  /* password strength */
  const meter = $('#acStrength');
  if (meter) $('#password').addEventListener('input', (e) => {
    const v = e.target.value;
    const n = !v ? 0 : v.length < 8 ? 1 : 2 + (/\d/.test(v) && /[^A-Za-z0-9]/.test(v) ? 1 : 0) + (strong(v) && v.length >= 12 && /[A-Z]/.test(v) && /[a-z]/.test(v) ? 1 : 0);
    meter.dataset.score = n;
    $('b', meter).textContent = ['Not set', 'Weak', 'Fair', 'Good', 'Strong'][n];
  });

  /* 6-digit code */
  const vf = $('form[data-verify]');
  if (vf) {
    const flow = new URLSearchParams(location.search).get('flow');
    const boxes = $$('#acCode input'), err = $('#codeErr'), sub = $('#acSub');
    const next = flow === 'reset' ? 'reset-password.html' : APP + (flow === 'signup' ? 'hm-02-launch.html' : 'hm-01-home.html');
    const email = store.get('allinax.email');
    if (!DEMO && flow !== 'signin' && !email) location.replace(flow === 'reset' ? 'forgot-password.html' : 'signin.html');
    const bad = (msg) => { err.textContent = msg; err.hidden = false; $('#acCode').classList.add('bad'); };
    const check = () => flow === 'reset' ? post('email-otp/check-verification-otp', { email, type: 'forget-password', otp: code() })
      : flow === 'signup' ? post('email-otp/verify-email', { email, otp: code() })
      : post('two-factor/verify-otp', { code: code(), trustDevice: true });
    const again = () => flow === 'reset' ? post('email-otp/request-password-reset', { email })
      : flow === 'signup' ? post('email-otp/send-verification-otp', { email, type: 'email-verification' }) : post('two-factor/send-otp', {});
    const code = () => boxes.map((b) => b.value).join('');
    const clearErr = () => { err.hidden = true; $('#acCode').classList.remove('bad'); };
    const fill = (from, digits) => {
      [...digits].slice(0, 6 - from).forEach((d, k) => { boxes[from + k].value = d; });
      boxes[Math.min(from + digits.length, 5)].focus();
      if (code().length === 6) vf.requestSubmit();
    };
    boxes.forEach((b, i) => {
      b.addEventListener('focus', () => b.select());
      b.addEventListener('input', () => { clearErr(); const d = b.value.replace(/\D/g, ''); b.value = ''; if (d) fill(i, d); });
      b.addEventListener('paste', (e) => { e.preventDefault(); clearErr(); const d = e.clipboardData.getData('text').replace(/\D/g, ''); if (d) fill(d.length >= 6 ? 0 : i, d); });
      b.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !b.value && i) { boxes[i - 1].value = ''; boxes[i - 1].focus(); e.preventDefault(); }
        if (e.key === 'ArrowLeft' && i) { boxes[i - 1].focus(); e.preventDefault(); }
        if (e.key === 'ArrowRight' && i < 5) { boxes[i + 1].focus(); e.preventDefault(); }
      });
    });
    vf.addEventListener('submit', (e) => {
      e.preventDefault();
      if (code().length < 6) { bad('Enter all 6 digits of the code.'); boxes.find((b) => !b.value).focus(); return; }
      if (DEMO) { location.href = next; return; }
      if (vf.dataset.busy) return;
      busy(vf, true);
      check().then((r) => {
        if (r.ok) { if (flow === 'reset') { store.set('allinax.reset', code()); location.href = next; } else home(flow === 'signup' ? 'hm-02-launch.html' : 'hm-01-home.html').then((u) => { location.href = u; }); return; }
        busy(vf, false);
        bad(r.code === 'INVALID_TWO_FACTOR_COOKIE' ? 'This sign-in has timed out. Go back and sign in again.'
          : /TOO_MANY|EXPIRED/.test(r.code) ? 'That code no longer works. Ask for a new one.'
          : /INVALID|NOT_FOUND/.test(r.code) ? 'That code isn’t right. Check it and try again.' : say(r));
        boxes.forEach((b) => { b.value = ''; }); boxes[0].focus();
      });
    });
    const ways = [sub.textContent, `Enter the 6-digit code we sent to ${store.get('allinax.email') || 'your email'}.`, 'Enter the 6-digit code from your authenticator app.'];
    let way = flow === 'reset' || !DEMO ? 1 : 0;
    if (!DEMO) { $('#acMethod').hidden = true; $('#acMethod').previousSibling.textContent = ''; }
    sub.textContent = ways[way];
    $('#acMethod').addEventListener('click', () => { way = (way + 1) % ways.length; sub.textContent = ways[way]; boxes[0].focus(); });
    let tick;
    const count = () => {
      let left = 42;
      const paint = () => { $('#acLeft').textContent = `0:${String(left).padStart(2, '0')}`; $('#acWait').hidden = left <= 0; $('#acAgain').hidden = left > 0; };
      clearInterval(tick); paint();
      tick = setInterval(() => { left--; paint(); if (left <= 0) clearInterval(tick); }, 1000);
    };
    $('#acResend').addEventListener('click', () => { if (DEMO) { count(); return; } again().then((r) => { if (r.ok) { clearErr(); count(); } else bad(say(r)); }); });
    count(); boxes[0].focus();
  }

  /* ---------- blog listing: topic filter, search, show more ---------- */
  const blogGrid = $('#blogGrid');
  if (blogGrid) {
    const cards = $$('.bl-card', blogGrid), chips = $$('.bl-chip');
    const q = $('#blogQ'), more = $('#blogMore'), empty = $('#blogEmpty'), count = $('#blogCount');
    let topic = 'all', expanded = false;
    const text = new Map(cards.map((c) => [c, c.textContent.toLowerCase()]));
    const render = () => {
      const term = (q?.value || '').trim().toLowerCase();
      const filtering = topic !== 'all' || !!term;
      let shown = 0, matches = 0;
      cards.forEach((c) => {
        const hit = (topic === 'all' || c.dataset.cat === topic) && (!term || text.get(c).includes(term));
        if (hit) matches++;
        const vis = hit && (filtering || expanded || !c.hasAttribute('data-more'));
        c.hidden = !vis; if (vis) shown++;
      });
      empty.hidden = matches > 0;
      more.parentElement.hidden = filtering || expanded || shown === matches;
      count.textContent = filtering ? `${matches} ${matches === 1 ? 'post' : 'posts'}` : '';
    };
    const setTopic = (t) => {
      topic = t;
      chips.forEach((b) => { const on = b.dataset.f === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      render();
    };
    chips.forEach((b) => b.addEventListener('click', () => setTopic(b.dataset.f)));
    q?.addEventListener('input', render);
    q?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#posts').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); } });
    more.addEventListener('click', () => { expanded = true; render(); });
    $('#blogReset')?.addEventListener('click', () => { if (q) q.value = ''; setTopic('all'); });
    const start = new URLSearchParams(location.search).get('topic');
    setTopic(start && cards.some((c) => c.dataset.cat === start) ? start : 'all');
  }

  /* ---------- blog article: reading progress, table of contents, share ---------- */
  const article = $('#articleBody');
  if (article) {
    const bar = $('#readBar');
    const prog = () => {
      const r = article.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight * 0.6)));
      bar.style.transform = `scaleX(${p})`;
    };
    addEventListener('scroll', prog, { passive: true }); addEventListener('resize', prog); prog();

    const links = $$('#toc a'), heads = links.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
    if (heads.length) {
      const spy = () => {
        let cur = heads[0];
        heads.forEach((h) => { if (h.getBoundingClientRect().top < innerHeight * 0.35) cur = h; });
        links.forEach((a) => a.classList.toggle('on', a.hash === '#' + cur.id));
      };
      addEventListener('scroll', spy, { passive: true }); spy();
    }

    const here = encodeURIComponent(location.href), title = encodeURIComponent(document.title);
    $$('[data-share]').forEach((el) => {
      const k = el.dataset.share;
      if (k === 'x') el.href = `https://twitter.com/intent/tweet?url=${here}&text=${title}`;
      if (k === 'in') el.href = `https://www.linkedin.com/sharing/share-offsite/?url=${here}`;
      if (k === 'mail') el.href = `mailto:?subject=${title}&body=${here}`;
      if (k === 'copy') el.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(location.href); } catch (_) { /* clipboard blocked: still show feedback */ }
        el.classList.add('copied'); setTimeout(() => el.classList.remove('copied'), 1600);
      });
    });
  }

  /* ---------- mobile sticky CTA ---------- */
  const mbar = $('#mbar'), heroEl = $('.hero'), ctaEl = $('#start');
  if (mbar && heroEl && ctaEl) {
    const link = $('a', mbar);
    let on = false;
    const check = () => {
      const show = heroEl.getBoundingClientRect().bottom < 0 && ctaEl.getBoundingClientRect().top > innerHeight - 40;
      if (show === on) return;
      on = show;
      mbar.classList.toggle('show', show);
      mbar.setAttribute('aria-hidden', String(!show));
      link.tabIndex = show ? 0 : -1;
    };
    addEventListener('scroll', check, { passive: true });
    addEventListener('resize', check);
    check();
  }
})();
