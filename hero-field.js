(() => {
  const canvas = document.querySelector(".hero-field");
  const masthead = document.querySelector(".masthead");
  if (!canvas || !masthead) return;

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dust = [];
  const cloud = [];
  const strands = [];
  const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
  let width = 0;
  let height = 0;
  let dpr = 1;
  let frame = 0;
  let running = false;
  let visible = true;
  let last = 0;

  function theme() {
    const light = document.documentElement.dataset.theme === "light";
    return light
      ? { bg: "#f4f7fb", dot: [18, 78, 102], glow: [8, 110, 132] }
      : { bg: "#050814", dot: [153, 211, 255], glow: [220, 242, 255] };
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function envelope(x) {
    const pinch = Math.exp(-Math.pow((x - 0.57) / 0.036, 2));
    const right = Math.exp(-Math.pow((x - 0.78) / 0.15, 2)) * 0.78;
    const tail = Math.exp(-Math.pow((x - 0.98) / 0.05, 2)) * 0.1;
    return Math.max(0.02, (right + tail) * (1 - pinch * 0.93));
  }

  function leftSpread(x) {
    const wide = mobile() ? 0.22 : 0.44;
    if (x < 0.3) return wide;
    const t = Math.min(1, Math.max(0, (x - 0.3) / 0.27));
    const ease = t * t * (3 - 2 * t);
    return wide * (1 - ease * 0.95);
  }

  function mobile() {
    return width < 900;
  }

  let mobileLayout = { top: 74, lensY: 420 };

  function updateMobileLayout() {
    const nav = document.querySelector(".nav");
    const portrait = document.querySelector(".portrait");
    const canvasRect = canvas.getBoundingClientRect();
    const navH = nav ? nav.getBoundingClientRect().height : 72;
    mobileLayout.top = navH + 2;
    mobileLayout.lensY = height * 0.78;
    if (portrait) {
      const rect = portrait.getBoundingClientRect();
      mobileLayout.lensY = rect.top - canvasRect.top + rect.height / 2;
    }
  }

  function screenPoint(along, across) {
    if (!mobile()) return { x: along * width, y: across * height };
    const top = mobileLayout.top;
    const span = Math.max(180, mobileLayout.lensY - top);
    return {
      x: (0.5 + (across - 0.52) * 1.42) * width,
      y: top + along * (span / 0.78),
    };
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    draw(performance.now());
  }

  function seed() {
    dust.length = 0;
    cloud.length = 0;
    strands.length = 0;

    const dustCount = Math.round(Math.min(1400, Math.max(520, width * 0.82)));
    for (let i = 0; i < dustCount; i += 1) {
      dust.push({
        x: Math.random(),
        y: Math.random(),
        s: rand(1.2, 2.1),
        a: rand(0.12, 0.42),
        tw: rand(0, Math.PI * 2),
        vx: rand(-0.008, 0.014),
        vy: rand(-0.006, 0.006),
      });
    }

    const cloudCount = width < 720 ? 860 : 1900;
    for (let i = 0; i < cloudCount; i += 1) {
      const towardCenter = Math.random() < 0.22;
      const lane = towardCenter ? rand(-0.5, 0.5) : rand(-1, 1);
      cloud.push({
        t: Math.random() * 0.58,
        lane,
        jx: rand(-0.012, 0.012),
        jy: rand(-0.018, 0.018),
        s: rand(1.4, 2.5),
        a: rand(0.38, 0.92),
        speed: rand(0.018, 0.038),
        phase: rand(0, Math.PI * 2),
        drift: rand(0.6, 1.4),
      });
    }

    const strandCount = width < 720 ? 12 : 16;
    for (let i = 0; i < strandCount; i += 1) {
      const lane = (i / (strandCount - 1)) * 2 - 1 + rand(-0.025, 0.025);
      const particles = [];
      let t = 0.54 + rand(0, 0.012);
      while (t < 0.995) {
        const cluster = 6 + Math.floor(Math.random() * 5);
        for (let c = 0; c < cluster && t < 0.995; c += 1) {
          particles.push({
            t,
            jx: rand(-1.1, 1.1),
            jy: rand(-1.2, 1.2),
            s: rand(2.6, 3.5),
            a: rand(0.72, 1),
          });
          t += rand(0.005, 0.0075);
        }
        t += rand(0.006, 0.011);
      }
      strands.push({
        lane,
        speed: 0.02 + Math.abs(lane) * 0.006,
        phase: lane * 0.4 + rand(-0.2, 0.2),
        particles,
      });
    }
  }

  function waveY(x, lane, time, phase, spread) {
    const env = envelope(x);
    const breath = 1 + Math.sin(time * 0.45) * 0.05;
    const ripple =
      Math.sin(x * Math.PI * 2.2 + time * 0.65 + phase) * 0.032 * env +
      Math.sin(x * Math.PI * 5.4 - time * 0.35 + phase) * 0.012 * env;
    return 0.52 + lane * env * spread * breath + ripple;
  }

  function hoverOffset(x, y) {
    if (!pointer.active || motion.matches) return { x, y, boost: 0 };
    const dx = x - pointer.x;
    const dy = y - pointer.y;
    const dist = Math.hypot(dx, dy);
    const radius = Math.min(220, width * 0.18);
    if (dist > radius || dist < 0.001) return { x, y, boost: 0 };
    const force = (1 - dist / radius) ** 2;
    return {
      x: x + (dx / dist) * force * 28,
      y: y + (dy / dist) * force * 28,
      boost: force,
    };
  }

  function paintDot(x, y, size, alpha, palette, bright) {
    const hover = hoverOffset(x, y);
    const color = bright || hover.boost > 0.35 ? palette.glow : palette.dot;
    const drawSize = size + hover.boost * 1.1;
    ctx.fillStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${Math.min(1, alpha + hover.boost * 0.35)})`;
    ctx.fillRect(hover.x, hover.y, drawSize, drawSize);
  }

  function draw(now) {
    const palette = theme();
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);
    if (mobile()) updateMobileLayout();

    pointer.x += (pointer.tx - pointer.x) * 0.18;
    pointer.y += (pointer.ty - pointer.y) * 0.18;

    const time = motion.matches ? 0 : now / 1000;
    const still = motion.matches;
    const spread = height < 560 ? 0.28 : 0.36;

    for (let i = 0; i < dust.length; i += 1) {
      const p = dust[i];
      if (!still) {
        p.x += p.vx * 0.016;
        p.y += p.vy * 0.016;
        if (p.x < -0.02) p.x = 1.02;
        if (p.x > 1.02) p.x = -0.02;
        if (p.y < -0.02) p.y = 1.02;
        if (p.y > 1.02) p.y = -0.02;
      }
      const twinkle = still ? 1 : 0.62 + Math.sin(time * 1.7 + p.tw) * 0.38;
      paintDot(p.x * width, p.y * height, p.s, p.a * twinkle, palette, false);
    }

    for (let i = 0; i < cloud.length; i += 1) {
      const p = cloud[i];
      const t = still ? p.t : (p.t + time * p.speed) % 0.58;
      const x = t + p.jx;
      const spreadY = leftSpread(t);
      const wobble =
        Math.sin(t * Math.PI * 5.4 + time * p.drift + p.phase) * 0.028 * spreadY +
        Math.sin(t * Math.PI * 11 - time * 0.5 + p.phase) * 0.01 * spreadY;
      const flow = Math.sin(t * Math.PI * 3.6 + time * 0.5 + p.lane * 2.4) * 0.055 * spreadY;
      const y = 0.5 + p.lane * spreadY + p.jy * spreadY * 0.72 + wobble + flow;
      const nearPinch = Math.max(0, (t - 0.28) / 0.3);
      const fade = 0.48 + t * 0.42 + nearPinch * 0.18;
      const bright = t > 0.46 && Math.abs(p.lane) < 0.28;
      const point = screenPoint(x, y);
      paintDot(point.x, point.y, p.s + nearPinch * 0.4, p.a * fade, palette, bright);
    }

    for (let s = 0; s < strands.length; s += 1) {
      const strand = strands[s];
      for (let i = 0; i < strand.particles.length; i += 1) {
        const particle = strand.particles[i];
        const t = still ? particle.t : 0.54 + ((particle.t - 0.54 + time * strand.speed) % 0.46);
        const env = envelope(t);
        const y = waveY(t, strand.lane, time, strand.phase, spread);
        const fade = 0.48 + env * 0.52;
        const bright = env > 0.45 && Math.abs(strand.lane) < 0.35;
        const point = screenPoint(t, y);
        const jx = mobile() ? particle.jy : particle.jx;
        const jy = mobile() ? particle.jx : particle.jy;
        paintDot(point.x + jx, point.y + jy, particle.s + env * 0.25, particle.a * fade, palette, bright);
      }
    }
  }

  function loop(now) {
    if (!running) return;
    if (now - last > 16) {
      draw(now);
      last = now;
    }
    frame = requestAnimationFrame(loop);
  }

  function start() {
    if (running || motion.matches || !visible) return;
    running = true;
    frame = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(frame);
  }

  function setPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.tx = event.clientX - rect.left;
    pointer.ty = event.clientY - rect.top;
    pointer.active = true;
    if (motion.matches) draw(performance.now());
  }

  function clearPointer() {
    pointer.active = false;
    pointer.tx = -9999;
    pointer.ty = -9999;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) start();
      else stop();
    },
    { threshold: 0.02 },
  );

  observer.observe(canvas);
  window.addEventListener("resize", resize);
  const nav = document.querySelector(".nav");
  masthead.addEventListener("pointermove", setPointer);
  masthead.addEventListener("pointerleave", clearPointer);
  if (nav) {
    nav.addEventListener("pointermove", setPointer);
    nav.addEventListener("pointerleave", clearPointer);
  }
  motion.addEventListener("change", () => {
    if (motion.matches) {
      stop();
      draw(performance.now());
    } else {
      start();
    }
  });

  const themeObserver = new MutationObserver(() => draw(performance.now()));
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  resize();
  if (motion.matches) draw(performance.now());
  else start();
})();
