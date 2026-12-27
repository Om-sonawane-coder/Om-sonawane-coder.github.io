const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();

/* ---------- Menu ---------- */
{
  const btn = $('menu-btn'), menu = $('menu');
  const set = open => {
    menu.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open);
    btn.textContent = open ? 'Close' : 'Menu';
  };
  btn.onclick = () => set(!menu.classList.contains('open'));
  menu.onclick = e => { if (e.target.closest('a')) set(false); };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.classList.contains('open')) { set(false); btn.focus(); }
  });
}

/* ---------- Particles that form shapes ---------- */
const DISPLAY = 'Anybody, "Arial Black", Arial';
const small = matchMedia('(max-width: 900px)');
// Each shape is drawn in a 400 x 400 box, then sampled into points.
const SHAPES = {
  om(c) { c.font = `900 235px ${DISPLAY}`; c.fillText('OM', 200, 210, 390); },
  backend(c) { c.font = `900 330px ${DISPLAY}`; c.fillText('{ }', 200, 205, 390); },
  ai(c) {
    const layers = [[50, [110, 200, 290]], [150, [65, 155, 245, 335]], [250, [65, 155, 245, 335]], [350, [155, 245]]];
    c.lineWidth = 3;
    layers.slice(1).forEach(([x, ys], i) => ys.forEach(y => layers[i][1].forEach(y0 => {
      c.beginPath(); c.moveTo(layers[i][0], y0); c.lineTo(x, y); c.stroke();
    })));
    layers.forEach(([x, ys]) => ys.forEach(y => { c.beginPath(); c.arc(x, y, 25, 0, 7); c.fill(); }));
  },
  cloud(c) {
    [[125, 235, 75], [200, 165, 98], [288, 225, 82]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); });
    c.fillRect(125, 220, 165, 90);
    c.clearRect(184, 215, 32, 90);
    c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.moveTo(145, 232); c.lineTo(200, 160); c.lineTo(255, 232); c.fill();
  },
  data(c) { [[40, 130], [125, 210], [210, 165], [295, 320]].forEach(([x, h]) => c.fillRect(x, 370 - h, 65, h)); },
  at(c) { c.font = `900 340px ${DISPLAY}`; c.fillText('@', 200, 205, 390); },
  check(c) { c.lineWidth = 70; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(70, 215); c.lineTo(160, 305); c.lineTo(335, 105); c.stroke(); }
};

function particles(canvas, { count, first, place, explode }) {
  const ctx = canvas.getContext('2d'), host = canvas.parentElement;
  const COLORS = ['#12131a', '#1f4dff', '#f0421c'];
  const mouse = { x: -999, y: -999 };
  let W, H, dots = [], rings = [], shape = first, box, visible = true, raf = 0;

  function sample(name) {
    const o = document.createElement('canvas'); o.width = o.height = 400;
    const c = o.getContext('2d', { willReadFrequently: true });
    c.textAlign = 'center'; c.textBaseline = 'middle';
    SHAPES[name](c);
    const px = c.getImageData(0, 0, 400, 400).data, pts = [];
    for (let y = 0; y < 400; y += 3) for (let x = 0; x < 400; x += 3) if (px[(y * 400 + x) * 4 + 3] > 128) pts.push([x, y]);
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
    return pts;
  }
  function aim() {
    const pts = sample(shape);
    box = place(W, H);
    dots.forEach((d, i) => {
      const p = pts[i % pts.length];
      d.tx = box.x + (p[0] - 200 + Math.random() * 3) * box.size / 400;
      d.ty = box.y + (p[1] - 200 + Math.random() * 3) * box.size / 400;
      if (calm) { d.x = d.tx; d.y = d.ty; }
    });
    if (calm) draw(0);
  }
  function resize() {
    const r = host.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (r.width === W && r.height === H) return;
    W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!dots.length) dots = Array.from({ length: small.matches ? count / 2 : count }, (_, i) => ({
      x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, s: 2 + Math.random() * 3.6,
      k: .012 + Math.random() * .022, c: i % 10 < 5 ? 0 : i % 10 < 8 ? 1 : 2
    }));
    aim();
  }
  // `out` (0 to 1) flings the shape apart as the visitor scrolls away.
  function draw(out) {
    ctx.clearRect(0, 0, W, H);
    COLORS.forEach((color, c) => {
      ctx.fillStyle = color;
      for (const d of dots) if (d.c === c) {
        const far = out * (1 + d.k * 90), s = d.s * (1 + out * 2.5);
        ctx.fillRect(d.x + (d.x - box.x) * far, d.y + (d.y - box.y) * far, s, s);
      }
    });
    rings = rings.filter(r => r.a > .03);
    ctx.strokeStyle = COLORS[0];
    for (const r of rings) {
      ctx.globalAlpha = r.a; ctx.lineWidth = 9 * r.a;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke();
      r.r += 17; r.a *= .93;
    }
    ctx.globalAlpha = 1;
  }
  let last = 0;
  function frame(now) {
    // Keep the same speed on 120 and 144 Hz screens.
    if (now - last < 13) { raf = visible ? requestAnimationFrame(frame) : 0; return; }
    last = now;
    for (const d of dots) {
      d.vx += (d.tx - d.x) * d.k; d.vy += (d.ty - d.y) * d.k;
      const dx = d.x - mouse.x, dy = d.y - mouse.y, q = dx * dx + dy * dy;
      if (q < 12000) { const f = (1 - q / 12000) * 3.4 / (Math.sqrt(q) + 1); d.vx += dx * f; d.vy += dy * f; }
      d.vx *= .86; d.vy *= .86; d.x += d.vx; d.y += d.vy;
    }
    draw(explode ? Math.max(0, Math.min(1, scrollY / H)) ** 1.5 * 1.6 : 0);
    raf = visible ? requestAnimationFrame(frame) : 0;
  }
  function blast(x, y) {
    if (calm) return;
    rings.push({ x, y, r: 10, a: 1 });
    for (const d of dots) {
      const dx = d.x - x, dy = d.y - y, q = Math.hypot(dx, dy) + 1, f = 95 * Math.exp(-q / 260);
      d.vx += dx / q * f + (Math.random() - .5) * f * .5; d.vy += dy / q * f + (Math.random() - .5) * f * .5;
    }
  }
  function show(next) {
    shape = next;
    if (!calm) dots.forEach(d => { d.vx += (Math.random() - .5) * 60; d.vy += (Math.random() - .5) * 60; });
    aim();
  }

  const move = e => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; };
  const away = () => { mouse.x = mouse.y = -999; };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerleave', away);
  host.addEventListener('pointercancel', away);
  host.addEventListener('click', e => {
    if (e.target.closest('a, button')) return;
    const r = canvas.getBoundingClientRect();
    blast(e.clientX - r.left, e.clientY - r.top);
  });
  host.addEventListener('pointerup', e => { if (e.pointerType === 'touch') away(); });

  resize();
  new ResizeObserver(resize).observe(host);
  fontsReady.then(aim);
  if (!calm) new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(frame);
  }).observe(host);
  return { show, blast, middle: () => blast(box.x, box.y), isVisible: () => visible };
}

/* ---------- Hero ---------- */
{
  const hero = $('top');
  const LINES = {
    om: "I'm a software developer building Python backends and AI-powered applications.",
    backend: 'I design and maintain REST APIs in Django and FastAPI, backed by PostgreSQL.',
    ai: 'I build computer vision and NLP features with OpenCV, TensorFlow and Scikit-learn.',
    cloud: 'I containerize services with Docker and deploy them to AWS, with CI/CD through GitHub.',
    data: 'I build React and Tailwind CSS interfaces, and Power BI dashboards with DAX.'
  };
  const field = particles($('field'), {
    count: 3400, first: 'om', explode: true,
    place: (W, H) => small.matches
      ? { x: W / 2, y: H * .22, size: Math.min(W * .86, H * .42) }
      : { x: W * .71, y: H * .39, size: Math.min(W * .5, H * .74) }
  });
  let mode = 'om';
  function show(next) {
    mode = next;
    hero.dataset.now = next;
    $('line').textContent = LINES[next];
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === next));
    field.show(next);
  }
  // Tour each shape once, unless the visitor takes over.
  let tour = calm ? [] : ['backend', 'ai', 'cloud', 'data', 'om'];
  const tick = setInterval(() => {
    if (!tour.length) return clearInterval(tick);
    if (field.isVisible() && !document.hidden) show(tour.shift());
  }, 3600);
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    tour = []; show(mode === b.dataset.mode ? 'om' : b.dataset.mode);
  });
}

/* ---------- Name: letters widen towards the pointer ---------- */
{
  const h1 = $('name'), lines = [...h1.children];
  lines.forEach(s => { s.innerHTML = [...s.textContent].map(ch => `<i>${ch}</i>`).join(''); });
  const letters = [...h1.querySelectorAll('i')].map(el => ({ el, w: 100, to: 100 }));
  const setWidth = l => { l.el.style.fontVariationSettings = `"wdth" ${l.w.toFixed(1)}`; };
  let raf = 0, lastW = 0;

  function fit() {
    const avail = h1.clientWidth;
    if (avail === lastW) return;
    lastW = avail;
    letters.forEach(l => { l.w = l.to = 100; setWidth(l); });
    const size = parseFloat(getComputedStyle(h1).fontSize);
    const left = Math.min(...lines.map(s => s.getBoundingClientRect().left));
    const right = Math.max(...lines.map(s => s.getBoundingClientRect().right));
    h1.style.fontSize = Math.min(size * avail * .985 / (right - left), innerHeight * .36) + 'px';
  }
  function step() {
    let busy = false;
    for (const l of letters) {
      l.w += (l.to - l.w) * .16;
      if (Math.abs(l.to - l.w) > .3) busy = true;
      setWidth(l);
    }
    raf = busy ? requestAnimationFrame(step) : 0;
  }
  const go = () => { if (!raf) raf = requestAnimationFrame(step); };
  fontsReady.then(() => {
    lastW = 0; fit();
    if (!calm) letters.forEach((l, i) => l.el.animate(
      [{ transform: `translateY(130%) rotate(${i % 2 ? 30 : -30}deg)` }, { transform: 'translateY(-8%) rotate(0deg)', offset: .72 }, { transform: 'none' }],
      { duration: 900, delay: 350 + i * 45, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' }));
  });
  addEventListener('resize', fit);

  if (!calm && matchMedia('(hover: hover)').matches) {
    $('top').addEventListener('pointermove', e => {
      const boxes = letters.map(l => l.el.getBoundingClientRect());
      const near = boxes.map(b => {
        const d = Math.hypot((b.left + b.right) / 2 - e.clientX, ((b.top + b.bottom) / 2 - e.clientY) * .8);
        return Math.exp(-d * d / (2 * 210 * 210));
      });
      // Keep the average width at 100 so the name always fills the line.
      const mean = near.reduce((a, b) => a + b) / near.length;
      letters.forEach((l, i) => { l.to = Math.max(50, Math.min(150, 100 + (near[i] - mean) * 85)); });
      go();
    });
    $('top').addEventListener('pointerleave', () => { letters.forEach(l => { l.to = 100; }); go(); });
  }
}

/* ---------- Scroll: statement, tapes, stacked cards, progress ---------- */
if (!calm) {
  const p = $('statement'), root = document.documentElement;
  const MARKS = { '10.00_CGPA,': 'var(--lime)', 'top_1%': 'var(--peach)', 'Python_backend': 'var(--sky)', 'Team_Lead': 'var(--lilac)' };
  p.innerHTML = p.textContent.replace(/(10\.00|top|Python|Team) (CGPA,|1%|backend|Lead)/g, '$1_$2').split(' ')
    .map(w => `<span${MARKS[w] ? ` class="mark" style="--m:${MARKS[w]}"` : ''}>${w.replace('_', '\u00a0')}</span>`).join(' ');
  const words = [...p.children], cards = [...document.querySelectorAll('.card')];
  const inners = cards.map(c => c.firstElementChild);
  const tapes = [...document.querySelectorAll('.tape p')], strip = document.querySelector('.tapes');
  const jobs = [...document.querySelectorAll('.jobs article')];
  const clamp = v => Math.max(0, Math.min(1, v));
  let queued = false;
  const update = () => {
    queued = false;
    const vh = innerHeight, wide = innerWidth > 900;
    root.style.setProperty('--p', clamp(scrollY / (root.scrollHeight - vh)));

    const r = p.getBoundingClientRect();
    const done = (vh * .82 - r.top) / (r.height + vh * .25) * words.length;
    words.forEach((w, i) => w.classList.toggle('dim', i > done));

    const s = strip.getBoundingClientRect();
    if (s.top < vh && s.bottom > 0) {
      const t = (vh - s.top) / (vh + s.height);
      tapes[0].style.transform = `translateX(${-t * 38}%)`;
      tapes[1].style.transform = `translateX(${-42 + t * 38}%)`;
    }

    // Cards swing in, then shrink back as the next one lands on them.
    const stacked = getComputedStyle(cards[0]).position === 'sticky';
    const tops = cards.map(c => c.getBoundingClientRect().top);
    inners.forEach((el, i) => {
      const side = i % 2 ? 1 : -1;
      const enter = clamp((tops[i] - (stacked ? 84 : vh * .45)) / (stacked ? vh : vh * .55));
      const next = tops[i + 1];
      const under = stacked && next !== undefined ? clamp(1 - (next - 84) / vh) : 0;
      el.style.transform = enter || under
        ? `rotate(${side * enter * (wide ? 9 : 4) - side * under * 2.5}deg) scale(${1 - enter * .1 - under * .1})` : '';
    });

    jobs.forEach((el, i) => {
      const e = clamp((el.getBoundingClientRect().top - vh * .5) / (vh * .5));
      el.style.translate = e ? `${(i ? 1 : -1) * e * (wide ? 38 : 14)}% 0` : '';
    });
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();

  // Certificates are dealt onto the page like cards.
  const deal = new IntersectionObserver(entries => entries.filter(e => e.isIntersecting).forEach(({ target }, i) => {
    deal.unobserve(target);
    target.animate([{ transform: 'translate(-40vw, 60vh) rotate(-50deg)' }, { transform: 'none' }], { duration: 700, delay: i * 90, easing: 'cubic-bezier(.2, .9, .3, 1)', fill: 'backwards' });
  }));
  document.querySelectorAll('.certs li').forEach(li => deal.observe(li));

  // Headings tumble in, letter by letter, the first time they are seen.
  const seen = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    seen.unobserve(target);
    target.querySelectorAll('i').forEach((el, i) => el.animate(
      [{ transform: `translateY(1.1em) rotate(${i % 2 ? 24 : -24}deg) scale(.4)`, opacity: 0 }, { transform: 'translateY(-.12em) rotate(0deg) scale(1.06)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }],
      { duration: 620, delay: i * 22, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' }));
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('h2').forEach(h => {
    const text = h.textContent;
    h.setAttribute('aria-label', text);
    h.innerHTML = text.split(' ').map(w => `<span aria-hidden="true">${[...w].map(ch => `<i>${ch}</i>`).join('')}</span>`).join(' ');
    seen.observe(h);
  });
}

/* ---------- Pointer: a tag that says what you can do, and buttons that lean in ---------- */
if (!calm && matchMedia('(hover: hover)').matches) {
  const tag = document.createElement('div');
  tag.id = 'tag'; tag.setAttribute('aria-hidden', 'true');
  document.body.append(tag);
  let btn = null;
  document.addEventListener('pointermove', e => {
    const control = e.target.closest('.btn, a:not([data-tag])');
    const zone = control ? null : e.target.closest('[data-tag]');
    tag.classList.toggle('on', !!zone);
    if (zone) tag.textContent = zone.dataset.tag;
    tag.style.translate = `${Math.min(e.clientX + 16, innerWidth - tag.offsetWidth - 10)}px ${e.clientY + 18}px`;

    const b = e.target.closest('.btn');
    if (btn && btn !== b) { btn.style.removeProperty('--x'); btn.style.removeProperty('--y'); }
    btn = b;
    if (b) {
      const r = b.getBoundingClientRect();
      b.style.setProperty('--x', `${(e.clientX - r.left - r.width / 2) * .22}px`);
      b.style.setProperty('--y', `${(e.clientY - r.top - r.height / 2) * .3}px`);
    }
  });
  document.documentElement.addEventListener('pointerleave', () => tag.classList.remove('on'));
}

/* ---------- Demo: face check-in ---------- */
{
  const box = $('face'), btn = $('scan-btn'), log = $('log');
  btn.onclick = () => {
    btn.disabled = true; btn.textContent = 'Scanning';
    box.classList.remove('done'); box.classList.add('scanning');
    setTimeout(() => {
      box.classList.replace('scanning', 'done');
      const li = document.createElement('li'), who = document.createElement('span'), when = document.createElement('span');
      who.textContent = 'Visitor checked in';
      when.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      li.append(who, when); log.prepend(li);
      while (log.children.length > 2) log.lastChild.remove();
      btn.disabled = false; btn.textContent = 'Check in again';
    }, calm ? 200 : 1500);
  };
}

/* ---------- Demo: fake or reliable ---------- */
{
  const ROUNDS = [
    ['Miracle leaf cures every disease overnight, doctors stunned!', true, 'It promises a cure for everything and names no source.'],
    ['City library to open on Sundays from next month, council confirms', false, 'A modest claim with a named source you can check.'],
    ['Share this before it gets deleted: free laptops for all students', true, 'Pressure to share fast is a classic warning sign.'],
    ['Exam timetable revised after heavy rain, university notice says', false, 'It points to an official notice you can look up.'],
    ['Scientists admit the Moon will vanish next Friday', true, 'A huge claim, with unnamed scientists and no evidence.']
  ];
  const clip = $('clip'), head = $('headline'), verdict = $('verdict'), fake = $('fake-btn'), real = $('real-btn');
  let n = 0, score = 0, busy = false, over = false, start = null;
  const load = () => { head.textContent = ROUNDS[n][0]; clip.style.transform = ''; };
  function answer(saysFake) {
    if (busy) return;
    if (over) { n = score = 0; over = false; fake.textContent = 'Looks fake'; real.hidden = false; verdict.textContent = 'Fake or reliable?'; load(); return; }
    busy = true;
    const [, isFake, why] = ROUNDS[n], right = saysFake === isFake;
    if (right) score++;
    verdict.textContent = `${right ? 'Right' : 'Not quite'}, this one looks ${isFake ? 'fake' : 'reliable'}. ${why}`;
    const dir = saysFake ? -1 : 1;
    const next = () => {
      n++; busy = false;
      if (n < ROUNDS.length) return load();
      over = true; clip.style.transform = '';
      head.textContent = `You got ${score} of ${ROUNDS.length}.`;
      fake.textContent = 'Play again'; real.hidden = true;
    };
    if (calm) return next();
    clip.animate([{ transform: clip.style.transform || 'none', opacity: 1 }, { transform: `translateX(${dir * 70}%) rotate(${dir * 14}deg)`, opacity: 0 }], { duration: 320, easing: 'ease-in' }).onfinish = () => {
      next();
      clip.animate([{ transform: 'scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220 });
    };
  }
  fake.onclick = () => answer(true);
  real.onclick = () => answer(false);
  clip.onpointerdown = e => { if (!busy && !over) { start = e.clientX; clip.setPointerCapture(e.pointerId); } };
  clip.onpointermove = e => { if (start !== null) { const d = e.clientX - start; clip.style.transform = `translateX(${d}px) rotate(${d / 22}deg)`; } };
  clip.onpointerup = e => {
    if (start === null) return;
    const d = e.clientX - start; start = null;
    if (Math.abs(d) > 80) answer(d < 0); else clip.style.transform = '';
  };
  clip.onpointercancel = () => { start = null; clip.style.transform = ''; };
  load();
}

/* ---------- Tilt: project screenshot and resume ---------- */
if (!calm) for (const t of document.querySelectorAll('.tilt, .sheet')) {
  const img = t.firstElementChild;
  t.onpointermove = e => {
    const r = t.getBoundingClientRect();
    img.style.transform = `rotateY(${((e.clientX - r.left) / r.width - .5) * 22}deg) rotateX(${(.5 - (e.clientY - r.top) / r.height) * 18}deg) scale(1.03)`;
  };
  t.onpointerleave = () => { img.style.transform = ''; };
}
/* ---------- Skills: labels with real physics ---------- */
if (window.Matter && !calm) fontsReady.then(() => {
  const { Engine, Bodies, Body, Composite } = Matter;
  const pit = $('pit'), list = $('skill-list'), tidy = $('tidy');
  const FILL = ['#d3e2ff', '#ffd9cc', '#ddf59a', '#e7dcff', '#ffffff', '#ffefa8'];
  // Broad terms stay in the tidy list so the box doesn't overfill.
  const SKIP = ['HTML5', 'CSS3', 'JWT Authentication', 'Microservices', 'Machine Learning', 'Computer Vision', 'pgAdmin', 'Agile/Scrum', 'Data Visualization'];
  const groups = [...list.querySelectorAll('dd')].map(d => d.textContent.split(', ').filter(s => !SKIP.includes(s)));
  const engine = Engine.create();
  let pills = [], walls = [], width = 0, raf = 0, visible = false, held = null;

  function build() {
    if (pit.hidden || pit.clientWidth === width) return;
    width = pit.clientWidth;
    const h = pit.clientHeight, o = { isStatic: true };
    Composite.clear(engine.world, false);
    pit.textContent = '';
    walls = [Bodies.rectangle(width / 2, h + 50, width * 2, 100, o), Bodies.rectangle(-50, h / 2 - 1000, 100, h + 3000, o), Bodies.rectangle(width + 50, h / 2 - 1000, 100, h + 3000, o)];
    pills = groups.flatMap((names, g) => names.map(name => {
      const el = document.createElement('div');
      el.className = 'pill'; el.textContent = name; el.style.background = FILL[g];
      pit.append(el);
      const w = el.offsetWidth, hh = el.offsetHeight;
      const body = Bodies.rectangle(w / 2 + Math.random() * Math.max(1, width - w), -Math.random() * h * 1.6 - 40, w, hh, { chamfer: { radius: hh / 2 - 1 }, restitution: .45, friction: .25, angle: (Math.random() - .5) * .9 });
      const p = { el, body, w, h: hh };
      el.onpointerdown = e => { held = { p, x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); };
      el.onpointermove = e => { if (held && held.p === p) { held.x = e.clientX; held.y = e.clientY; } };
      el.onpointerup = el.onpointercancel = () => { held = null; };
      return p;
    }));
    Composite.add(engine.world, [...walls, ...pills.map(p => p.body)]);
  }
  // Click an empty spot and everything nearby is thrown away from it.
  if (!calm) pit.onpointerdown = e => {
    if (e.target !== pit) return;
    const r = pit.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    for (const { body } of pills) {
      const dx = body.position.x - x, dy = body.position.y - y, q = Math.hypot(dx, dy) + 1, f = 34 * Math.exp(-q / 420);
      Body.setVelocity(body, { x: dx / q * f, y: dy / q * f - f * .6 });
      Body.setAngularVelocity(body, (Math.random() - .5) * .5);
    }
  };
  let last = 0;
  function step(now) {
    if (now - last < 13) { raf = visible && !pit.hidden ? requestAnimationFrame(step) : 0; return; }
    last = now;
    if (held) {
      const r = pit.getBoundingClientRect(), b = held.p.body;
      const x = Math.max(10, Math.min(width - 10, held.x - r.left)), y = Math.max(-40, Math.min(r.height - 10, held.y - r.top));
      const cap = v => Math.max(-32, Math.min(32, v * .3));
      Body.setVelocity(b, { x: cap(x - b.position.x), y: cap(y - b.position.y) });
    }
    Engine.update(engine, 1000 / 60);
    for (const { el, body, w, h } of pills) el.style.transform = `translate(${body.position.x - w / 2}px, ${body.position.y - h / 2}px) rotate(${body.angle}rad)`;
    raf = visible && !pit.hidden ? requestAnimationFrame(step) : 0;
  }
  const play = on => {
    pit.hidden = !on; list.classList.toggle('sr', on);
    tidy.textContent = on ? 'Tidy up' : 'Mix them up';
    if (on) { width = 0; build(); if (!raf) raf = requestAnimationFrame(step); }
  };
  tidy.hidden = false;
  tidy.onclick = () => play(pit.hidden);
  play(true);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(step); }).observe(pit);
  addEventListener('resize', build);
});

/* ---------- Contact ---------- */
{
  const mail = $('email'), address = mail.textContent;
  const field = particles($('field2'), {
    count: 2400, first: 'at', explode: false,
    place: (W, H) => small.matches
      ? { x: W / 2, y: 180, size: Math.min(W * .74, 290) }
      : { x: W * .8, y: H * .33, size: Math.min(W * .34, H * .56) }
  });
  let back = 0;
  mail.innerHTML = [...address].map(ch => `<i aria-hidden="true">${ch}</i>`).join('');
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(address);
      $('copied').textContent = 'Email copied.';
      field.show('check'); field.middle();
      clearTimeout(back); back = setTimeout(() => field.show('at'), 3200);
      if (!calm) [...mail.children].forEach((el, i) => el.animate([{ transform: 'none' }, { transform: 'translateY(-.3em)' }, { transform: 'none' }], { duration: 380, delay: i * 18, easing: 'ease-out' }));
    } catch {
      $('copied').textContent = "Couldn't copy. Please use the address above.";
    }
  };
}
