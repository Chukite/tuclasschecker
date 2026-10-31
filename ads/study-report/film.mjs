/** STUDY REPORT / IN FOCUS — kinetic launch film, reference-led second cut.
 * Time is the only animation input. Browser and offline frames share this file.
 * The supplied logo is unchanged; all student numbers are illustrative. */
export const FILM = Object.freeze({
  width: 1920, height: 1080, duration: 30, fps: 60,
  title: 'Study Report — In focus', revision: 'Kinetic cut 02', posterTime: 11.8,
});
export const CHAPTERS = Object.freeze([
  { time: 0, end: 3.5, poster: 2.6, title: 'One degree' },
  { time: 3.5, end: 6, poster: 4.8, title: 'Moving parts' },
  { time: 6, end: 10, poster: 7.9, title: 'The big question' },
  { time: 10, end: 13, poster: 11.8, title: 'Study Report' },
  { time: 13, end: 16.5, poster: 16.27, title: 'Credit progress' },
  { time: 16.5, end: 21, poster: 18.1, title: 'See the gaps' },
  { time: 21, end: 23.5, poster: 22.6, title: 'Print your report' },
  { time: 23.5, end: 26, poster: 25.2, title: 'More clarity' },
  { time: 26, end: 30, poster: 28.4, title: 'In focus' },
]);
const P = {
  black: '#050506', white: '#fafafa', ink: '#121215', red: '#a61d3f',
  pink: '#ee547b', violet: '#9b7aff', peach: '#ffbf85',
  green: '#79d3ae', blue: '#82bde7', gold: '#e6bc70',
  muted: '#96969f', lightLine: '#e4e4e8', darkLine: '#24242a',
};
const limit = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
const lerp = (a, b, p) => a + (b - a) * p;
const at = (t, start, length = 0.5) => limit((t - start) / length);
const out = (p) => 1 - (1 - limit(p)) ** 5;
const inOut = (p) => (p = limit(p)) < 0.5 ? 16 * p ** 5 : 1 - (-2 * p + 2) ** 5 / 2;
const e = (t, start = 0, length = 0.65) => out(at(t, start, length));
const io = (t, start = 0, length = 0.65) => inOut(at(t, start, length));
const TAU = Math.PI * 2;
function fill(ctx, color) { ctx.fillStyle = color; ctx.fillRect(0, 0, 1920, 1080); }
function box(ctx, x, y, w, h, radius, color, stroke, lineWidth = 1) {
  if (w <= 0 || h <= 0) return;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius);
  if (color) { ctx.fillStyle = color; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}
function circle(ctx, x, y, r, color, stroke, lineWidth = 1) {
  if (r <= 0) return;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  if (color) { ctx.fillStyle = color; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}
function line(ctx, x1, y1, x2, y2, color, w = 2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}
function tx(ctx, value, x, y, size, options = {}) {
  ctx.save(); ctx.font = `${Math.round((options.weight ?? 720) / 100) * 100} ${size}px "Inter", Arial, sans-serif`;
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = options.align ?? 'center';
  ctx.letterSpacing = `${options.tracking ?? -size * 0.055}px`;
  ctx.fillStyle = options.color ?? P.white;
  if (options.stroke) { ctx.strokeStyle = options.stroke; ctx.lineWidth = options.strokeWidth ?? 2; ctx.strokeText(String(value), x, y); }
  else ctx.fillText(String(value), x, y);
  ctx.restore();
}
function width(ctx, value, size, weight = 720, tracking = -size * 0.055) {
  ctx.save(); ctx.font = `${Math.round(weight / 100) * 100} ${size}px "Inter", Arial, sans-serif`;
  ctx.letterSpacing = `${tracking}px`; const w = ctx.measureText(value).width; ctx.restore(); return w;
}
function gradient(ctx, x = 420, y = 390, w = 1050, h = 310, phase = 0) {
  const g = ctx.createLinearGradient(x + Math.sin(phase) * 140, y, x + w, y + h);
  g.addColorStop(0, P.violet); g.addColorStop(0.46, P.pink); g.addColorStop(1, P.peach); return g;
}
function transform(ctx, x, y, scale, angle, fn, sx = scale) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(sx, scale); fn(); ctx.restore();
}
function maskText(ctx, value, x, baseline, size, p, options = {}) {
  if (p <= 0) return;
  ctx.save(); ctx.beginPath(); ctx.rect(-4000, baseline - size * 1.17, 10000, size * 1.4); ctx.clip();
  tx(ctx, value, x, baseline + (1 - p) * size * 1.25, size, options); ctx.restore();
}
function splitText(ctx, value, x, y, size, t, options = {}) {
  const tracking = options.tracking ?? -size * 0.055;
  let cursor = x - width(ctx, value, size, options.weight ?? 720, tracking) / 2;
  ctx.save(); ctx.beginPath(); ctx.rect(-3000, y - size * 1.35, 8000, size * 1.62); ctx.clip();
  for (let i = 0; i < value.length; i++) {
    const ch = value[i]; const w = width(ctx, ch, size, options.weight ?? 720, 0);
    const p = e(t, i * (options.stagger ?? 0.022), options.speed ?? 0.58);
    ctx.save(); ctx.globalAlpha *= limit(p * 2);
    transform(ctx, cursor + w / 2, y + (1 - p) * size * 1.23, 1, (1 - p) * 0.2, () => tx(ctx, ch, 0, 0, size, { ...options, tracking: 0 }));
    ctx.restore(); cursor += w + tracking;
  }
  ctx.restore();
}
function sample(ctx, dark = true) {
  tx(ctx, 'Illustrative study plan', 1804, 1015, 21, { color: dark ? '#898991' : '#777780', weight: 450, tracking: 0, align: 'right' });
}
function iris(ctx, x, y, p, color) { circle(ctx, x, y, 2400 * inOut(p), color); }

export function createFilm({ logo }) {
  function degree(ctx, t) {
    fill(ctx, P.black);
    if (t < 1.18) {
      const p = e(t, 0.04, 0.62); const end = io(t, 0.98, 0.2);
      transform(ctx, 960, 540 - 200 * end, 1 + end * 0.5, 0, () => {
        ctx.globalAlpha *= 1 - end; maskText(ctx, 'One degree.', 0, 47, 142, p, { tracking: -7.5 });
      });
      circle(ctx, 1314, 579, 8 * p, P.pink);
    } else if (t < 1.96) {
      transform(ctx, 960, 540, lerp(0.86, 1, e(t, 1.18, 0.45)), 0, () => maskText(ctx, 'A lot of', 0, 57, 181, e(t, 1.18, 0.37)));
    } else {
      const local = t - 1.96;
      transform(ctx, 960, 540, lerp(1.5, 1, e(local, 0, 1)), -0.033, () => {
        for (let row = -3; row <= 3; row++) for (let col = -2; col <= 2; col++) {
          const x = col * 870 + (row % 2 ? 130 : -200) + (row % 2 ? 1 : -1) * local * 88;
          const y = row * 216 + 75;
          ctx.save(); ctx.globalAlpha = 0.17 * e(local, 0.02 + (row + 3) * 0.025, 0.5);
          tx(ctx, row % 2 ? 'credits' : 'courses', x, y, 230, { color: gradient(ctx, -960, -540, 1920, 1080, t) }); ctx.restore();
        }
      });
      transform(ctx, 960, 540, lerp(1.22, 1, e(local, 0, 0.7)), 0, () => maskText(ctx, 'moving parts.', 0, 70, 220, e(local, 0.01, 0.5), { tracking: -12 }));
      const exit = io(t, 3.26, 0.24);
      if (exit) { ctx.fillStyle = `rgba(5,5,6,${exit})`; ctx.fillRect(0, 0, 1920, 1080); }
    }
  }
  function inventory(ctx, t) {
    fill(ctx, P.black);
    const step = t < 0.8 ? 0 : t < 1.6 ? 1 : 2;
    const local = t - step * 0.8;
    const words = ['Courses.', 'Credits.', 'Choices.'];
    const p = e(local, 0, 0.4); const exit = io(local, 0.59, 0.21);
    transform(ctx, 960 - exit * 1350, 540, lerp(0.85, 1, p), 0, () => maskText(ctx, words[step], (1 - p) * 220, 73, 232, p, { color: step === 1 ? gradient(ctx, -500, -120, 1000, 200, t) : P.white, tracking: -12 }));
    if (step === 0) {
      for (let i = 0; i < 3; i++) { const u = e(local, 0.04 + i * 0.045, 0.45); box(ctx, 900 + i * 49, 252 + (1 - u) * 60, 35, 70 + i * 23, 7, null, '#73737d', 3); }
    } else if (step === 1) {
      for (let i = 0; i < 12; i++) box(ctx, 740 + i * 38, 784, 24, 7 + e(local, i * 0.018, 0.25) * 44, 6, i < 7 ? P.green : i < 9 ? P.blue : P.gold);
    } else {
      const p2 = e(local, 0.05, 0.5); ctx.save(); ctx.globalAlpha = 0.6 * (1 - exit);
      for (let i = -1; i <= 1; i++) { line(ctx, 960, 745, 960 + i * 150 * p2, 870, '#64646e', 3); circle(ctx, 960 + i * 150 * p2, 870, 8, i === 0 ? P.pink : '#64646e'); }
      ctx.restore();
    }
  }
  function question(ctx, t) {
    fill(ctx, P.black);
    if (t < 0.82) maskText(ctx, 'And one big question.', 960, 580, 116, e(t, 0, 0.48));
    else if (t < 3) {
      const u = t - 0.82; const p = e(u, 0, 0.6);
      tx(ctx, 'Am I on', 960, 401 + (1 - p) * 65, 123, { color: P.white, tracking: -5 });
      transform(ctx, 960, 592, lerp(1.8, 1, p), (1 - p) * -0.07, () => {
        ctx.globalAlpha *= p; tx(ctx, 'track?', 0, 123, 338, { color: gradient(ctx, -450, -80, 900, 200, u), tracking: -21 });
      });
      const q = e(u, 0.15, 0.7);
      line(ctx, 627, 818, 1292, 818, '#34343e', 3); circle(ctx, lerp(630, 1292, q), 818, 12, P.pink);
      if (t > 2.65) iris(ctx, 1292, 818, at(t, 2.65, 0.35), P.white);
    } else {
      fill(ctx, P.white);
      if (t < 3.48) maskText(ctx, 'Let’s make it', 960, 588, 139, e(t, 3, 0.32), { color: P.ink });
      else transform(ctx, 960, 540, lerp(0.4, 1, e(t, 3.48, 0.36)), 0, () => tx(ctx, 'clear.', 0, 105, 320, { color: P.ink, tracking: -19 }));
    }
  }
  function introduction(ctx, t) {
    fill(ctx, P.white); const p = e(t, 0.05, 0.9);
    ctx.save(); ctx.globalAlpha = e(t, 0.06, 0.6);
    tx(ctx, 'Introducing', 960, 310, 37, { color: '#777780', weight: 550, tracking: -1 }); ctx.restore();
    const first = 'Study'; const second = 'Report.'; const size = 198;
    const w1 = width(ctx, first, size); const w2 = width(ctx, second, size); const gap = 40; const left = 960 - (w1 + gap + w2) / 2;
    transform(ctx, left + w1 / 2 - (1 - p) * 1100, 575, 1, -(1 - p) * 0.08, () => tx(ctx, first, 0, 0, size, { color: P.ink, tracking: -11 }));
    transform(ctx, left + w1 + gap + w2 / 2 + (1 - p) * 1100, 575, 1, (1 - p) * 0.08, () => tx(ctx, second, 0, 0, size, { color: P.ink, tracking: -11 }));
    const logoP = e(t, 0.2, 0.65); ctx.save(); ctx.globalAlpha = logoP;
    transform(ctx, 960, 184, lerp(0.7, 1, logoP), 0, () => ctx.drawImage(logo, -35, -35, 70, 70)); ctx.restore();
    splitText(ctx, 'Your degree. In focus.', 960, 704, 51, t - 0.57, { color: '#73737b', weight: 450, tracking: -1.6, stagger: 0.013 });
    const bars = [{ x: 600, w: 432, c: P.green }, { x: 1040, w: 108, c: P.blue }, { x: 1156, w: 144, c: P.gold }, { x: 1308, w: 36, c: '#dedee4' }];
    bars.forEach((b, i) => box(ctx, b.x, 801, b.w * e(t, 0.55 + i * 0.08, 0.85), 13, 7, b.c));
    if (t > 2.5) iris(ctx, 960, 540, at(t, 2.5, 0.5), P.black);
  }
  function credits(ctx, t) {
    fill(ctx, P.black);
    const slide = (io(t, 0.68, 0.34) + io(t, 1.55, 0.34)) * 1100;
    const pull = io(t, 2.54, 0.62); const camera = lerp(slide, 1100, pull); const zoom = lerp(1, 0.56, pull);
    ctx.save(); ctx.globalAlpha = e(t, 0, 0.3);
    ctx.beginPath(); ctx.rect(160, 80, 1600, 830); ctx.clip();
    transform(ctx, 960, lerp(540, 580, pull), zoom, 0, () => {
      ctx.translate(-camera, 0);
      const states = [{ count: 72, label: 'Completed', c: P.green }, { count: 18, label: 'In progress', c: P.blue }, { count: 24, label: 'Planned', c: P.gold }];
      states.forEach((state, i) => {
        const x = i * 1100;
        tx(ctx, state.count, x, 80, 480, { color: state.c, tracking: -35, weight: 760 });
        tx(ctx, state.label, x, 230, 73, { color: P.white, tracking: -3, weight: 570 });
        tx(ctx, 'credits', x, -343, 31, { color: '#9c9ca7', weight: 450, tracking: 0 });
      });
    }); ctx.restore();
    ctx.save(); ctx.globalAlpha = pull; tx(ctx, 'Every credit. Accounted for.', 960, 235, 91, { tracking: -4.5 }); ctx.restore(); sample(ctx);
  }
  function gap(ctx, t) {
    fill(ctx, P.white);
    maskText(ctx, 'See what’s missing.', 960, 175, 95, e(t, 0.03, 0.55), { color: P.ink, tracking: -4.8 });
    const p = e(t, 0, 0.8);
    transform(ctx, 960, 569, lerp(0.55, 1, p), -(1 - p) * 0.7, () => {
      for (let i = 0; i < 20; i++) {
        const a = -Math.PI / 2 + i / 20 * TAU; const begin = a + 0.05; const end = a + TAU / 20 - 0.05;
        const q = e(t, 0.12 + i * 0.022, 0.6);
        ctx.beginPath(); ctx.arc(0, 0, 304, begin, begin + (end - begin) * q);
        ctx.lineWidth = 21; ctx.lineCap = 'round';
        ctx.strokeStyle = i < 12 ? '#367f62' : i < 15 ? '#4784af' : i < 19 ? '#bc8c3f' : '#e9d3da';
        if (i === 19) { ctx.lineWidth = 7; ctx.strokeStyle = P.red; ctx.setLineDash([7, 10]); }
        ctx.stroke(); ctx.setLineDash([]);
      }
      const numberP = e(t, 0.32, 0.65); ctx.save(); ctx.globalAlpha = numberP;
      tx(ctx, '6', 0, 77 + (1 - numberP) * 65, 288, { color: P.red, weight: 760, tracking: -14 });
      tx(ctx, 'credits still to plan', 0, 159, 33, { color: '#6e6e77', tracking: -1, weight: 500 }); ctx.restore();
    });
    sample(ctx, false); if (t > 2.1) iris(ctx, 960, 568, at(t, 2.1, 0.4), P.black);
  }
  function next(ctx, t) {
    fill(ctx, P.black);
    splitText(ctx, 'Know what’s next.', 960, 395, 150, t, { tracking: -8, stagger: 0.015 });
    const p = e(t, 0.2, 0.7);
    for (let i = 0; i < 6; i++) {
      const x = 583 + i * 149; const q = e(t, 0.19 + i * 0.05, 0.64);
      circle(ctx, x, 586 + (1 - q) * 130, 25 * q, i < 3 ? P.pink : P.peach);
      if (i < 5) line(ctx, x + 44, 586, x + 44 + 61 * q, 586, '#373741', 3);
    }
    ctx.save(); ctx.globalAlpha = p;
    tx(ctx, 'General education', 733, 723, 35, { weight: 500, tracking: -1 });
    tx(ctx, '3 credits to plan', 733, 775, 27, { color: P.pink, weight: 450, tracking: -0.5 });
    tx(ctx, 'Free electives', 1180, 723, 35, { weight: 500, tracking: -1 });
    tx(ctx, '3 credits to plan', 1180, 775, 27, { color: P.peach, weight: 450, tracking: -0.5 });
    ctx.restore(); sample(ctx); if (t > 1.69) iris(ctx, 1330, 586, at(t, 1.69, 0.31), P.white);
  }
  function print(ctx, t) {
    fill(ctx, P.white);
    ['Print.', 'Meet.', 'Plan.'].forEach((title, i) => maskText(ctx, title, 335, 325 + i * 189, 184, e(t, i * 0.23, 0.58), { color: i === 2 ? P.red : P.ink, align: 'left', tracking: -10 }));
    ctx.save(); ctx.globalAlpha = e(t, 0.52, 0.6);
    tx(ctx, 'Ready for your advisor.', 345, 940, 38, { color: '#767680', align: 'left', weight: 450, tracking: -1.1 }); ctx.restore();
    const p = e(t, 0.13, 0.95); const exit = io(t, 2.12, 0.38);
    transform(ctx, lerp(1335, 960, exit), lerp(540 + 350 * (1 - p), 540, exit), lerp(0.88 + 0.12 * p, 6, exit), lerp(0.12 * (1 - p) - 0.055 * p, 0, exit), () => {
      ctx.globalAlpha *= p; ctx.shadowColor = '#00000018'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 25;
      box(ctx, -255, -330, 510, 660, 9, P.white, '#dcdce3', 2); ctx.shadowColor = 'transparent';
      ctx.drawImage(logo, -210, -281, 34, 34);
      tx(ctx, 'TU Class Check', -160, -256, 17, { color: P.ink, align: 'left', tracking: -0.2, weight: 650 });
      line(ctx, -210, -221, 211, -221, P.lightLine, 2);
      tx(ctx, 'Study Report', -210, -148, 49, { color: P.ink, align: 'left', tracking: -2.5 });
      tx(ctx, 'Your degree. In focus.', -210, -106, 20, { color: '#74747e', align: 'left', tracking: -0.4, weight: 450 });
      tx(ctx, '60%', -210, 36, 109, { color: P.red, align: 'left', tracking: -7 });
      tx(ctx, 'of required credits completed', -205, 74, 18, { color: '#74747e', align: 'left', tracking: -0.4, weight: 450 });
      const widths = [244, 61, 81, 20]; let x = -210;
      widths.forEach((w, i) => { box(ctx, x, 112, w, 11, 4, [P.green, P.blue, P.gold, '#dedee4'][i]); x += w + 5; });
      line(ctx, -210, 163, 211, 163, P.lightLine, 2);
      tx(ctx, '6', -209, 226, 49, { color: P.red, align: 'left', tracking: -3 });
      tx(ctx, 'credits still to plan', -150, 217, 23, { color: '#74747e', align: 'left', tracking: -0.5, weight: 500 });
      tx(ctx, 'Illustrative study plan', -209, 295, 15, { color: '#8b8b95', align: 'left', tracking: 0, weight: 450 });
    });
  }
  function clarity(ctx, t) {
    fill(ctx, P.black);
    if (t < 0.92) {
      tx(ctx, 'Less', 960, 346, 72, { color: '#9e9ea8', tracking: -2 });
      transform(ctx, 960, 566, lerp(0.88, 1, e(t, 0, 0.52)), 0, () => maskText(ctx, 'guesswork.', 0, 77, 230, e(t, 0, 0.46), { tracking: -13 }));
      line(ctx, 423, 539, 423 + 1090 * e(t, 0.32, 0.5), 539, P.pink, 13);
    } else {
      const u = t - 0.92; const zoom = 1 + 8 * io(u, 1.18, 0.4);
      transform(ctx, 960, 590, zoom, 0, () => {
        for (let row = -2; row <= 2; row++) for (let col = -2; col <= 2; col++) {
          const x = col * 1250 + (row % 2 ? -280 : 160) + (row % 2 ? -1 : 1) * u * 140; const y = row * 310 + 87;
          ctx.save(); ctx.globalAlpha = 0.15 * e(u, 0.05, 0.6);
          tx(ctx, 'clarity.', x, y, 353, { color: gradient(ctx, -1100, -450, 2100, 900, t), tracking: -23 }); ctx.restore();
        }
        ctx.save(); ctx.globalAlpha = e(u, 0, 0.4);
        tx(ctx, 'More', 0, -235, 69, { color: P.white, tracking: -2 });
        tx(ctx, 'clarity.', 0, 100, 356, { color: gradient(ctx, -550, -150, 1100, 300, u), tracking: -24 }); ctx.restore();
      });
      if (u > 1.28) iris(ctx, 960, 540, at(u, 1.28, 0.3), P.white);
    }
  }
  function end(ctx, t) {
    fill(ctx, P.white); const p = e(t, 0.05, 1);
    const titleWidth = width(ctx, 'Study Report.', 151, 720, -8);
    const lockupLeft = (1920 - 132 - 52 - titleWidth) / 2;
    const logoX = lerp(960, lockupLeft + 66, io(t, 0.25, 0.7));
    transform(ctx, logoX, 478, lerp(0.72, 1, p), -0.1 * (1 - p), () => { ctx.globalAlpha *= p; ctx.drawImage(logo, -66, -66, 132, 132); });
    ctx.save(); ctx.globalAlpha = e(t, 0.44, 0.7);
    splitText(ctx, 'Study Report.', lockupLeft + 184 + titleWidth / 2, 530, 151, t - 0.41, { color: P.ink, tracking: -8, speed: 0.72, stagger: 0.017 }); ctx.restore();
    maskText(ctx, 'Your degree. In focus.', 960, 692, 52, e(t, 0.82, 0.85), { color: '#777780', weight: 500, tracking: -1.7 });
    ctx.save(); ctx.globalAlpha = e(t, 1.25, 0.8);
    tx(ctx, 'Now in TU Class Check', 960, 792, 25, { color: P.red, weight: 620, tracking: -0.4 });
    tx(ctx, 'tuclasscheck.chukite.me/study-report', 960, 857, 27, { color: '#62626c', weight: 450, tracking: -0.4 });
    tx(ctx, 'Sign in to view your personal report.', 960, 974, 20, { color: '#898992', weight: 450, tracking: 0 }); ctx.restore();
  }
  return {
    render(ctx, seconds) {
      const t = limit(seconds, 0, FILM.duration - 0.00001);
      ctx.save(); ctx.setTransform(ctx.canvas.width / 1920, 0, 0, ctx.canvas.height / 1080, 0, 0); ctx.globalAlpha = 1; ctx.shadowColor = 'transparent';
      if (t < 3.5) degree(ctx, t);
      else if (t < 6) inventory(ctx, t - 3.5);
      else if (t < 10) question(ctx, t - 6);
      else if (t < 13) introduction(ctx, t - 10);
      else if (t < 16.5) credits(ctx, t - 13);
      else if (t < 19) gap(ctx, t - 16.5);
      else if (t < 21) next(ctx, t - 19);
      else if (t < 23.5) print(ctx, t - 21);
      else if (t < 26) clarity(ctx, t - 23.5);
      else end(ctx, t - 26);
      ctx.restore();
    },
  };
}
