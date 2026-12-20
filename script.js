(() => {
  'use strict';

  const body = document.body;
  const giftButton = document.getElementById('giftButton');
  const giftBox = document.getElementById('giftBox');
  const replayButton = document.getElementById('replayButton');
  const soundToggle = document.getElementById('soundToggle');
  const letterStage = document.getElementById('letterStage');
  const bokehLayer = document.getElementById('bokehLayer');
  const snowCanvas = document.getElementById('snowCanvas');
  const sparkleCanvas = document.getElementById('sparkleCanvas');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let isAnimating = false;
  let isOpen = false;
  let soundEnabled = true;
  let audioCtx = null;
  let timers = [];

  /* =========================================================
     HELPERS
     ========================================================= */
  const rand = (min, max) => Math.random() * (max - min) + min;

  const schedule = (fn, delay) => {
    const id = window.setTimeout(fn, delay);
    timers.push(id);
    return id;
  };

  const clearScheduled = () => {
    while (timers.length) {
      window.clearTimeout(timers.pop());
    }
  };

  /* =========================================================
     AMBIENT BOKEH LIGHTS
     ========================================================= */
  function createBokehLights() {
    if (!bokehLayer) return;
    const palette = [
      'rgba(255, 224, 130, 0.55)',
      'rgba(232, 92, 96, 0.45)',
      'rgba(255, 244, 214, 0.5)',
      'rgba(92, 198, 132, 0.36)',
    ];
    const count = window.innerWidth < 600 ? 14 : 24;
    const frag = document.createDocumentFragment();

    for (let i = 0; i < count; i++) {
      const dot = document.createElement('span');
      dot.className = 'bokeh-dot';
      const size = rand(18, 64);
      dot.style.width = `${size}px`;
      dot.style.height = `${size}px`;
      dot.style.left = `${rand(-2, 98)}%`;
      dot.style.top = `${rand(2, 84)}%`;
      dot.style.background = `radial-gradient(circle, ${palette[i % palette.length]} 0%, transparent 72%)`;
      dot.style.setProperty('--dur', `${rand(4.5, 9.5).toFixed(2)}s`);
      dot.style.setProperty('--delay', `${rand(-6, 0).toFixed(2)}s`);
      frag.appendChild(dot);
    }

    bokehLayer.appendChild(frag);
  }

  /* =========================================================
     SNOW CANVAS
     ========================================================= */
  const snowCtx = snowCanvas.getContext('2d');
  let snowFlakes = [];
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;

  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;

    [snowCanvas, sparkleCanvas].forEach((canvas) => {
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });

    initSnow();
  }

  function initSnow() {
    const targetCount = prefersReducedMotion
      ? 24
      : Math.min(115, Math.max(48, Math.floor((viewW * viewH) / 14000)));
    snowFlakes = Array.from({ length: targetCount }, () => ({
      x: rand(0, viewW),
      y: rand(0, viewH),
      r: rand(1.1, 3.8),
      vy: rand(0.35, 1.35),
      vx: rand(-0.25, 0.25),
      phase: rand(0, Math.PI * 2),
      swayAmp: rand(0.25, 0.85),
      alpha: rand(0.28, 0.88),
      twinkle: rand(0.008, 0.02),
    }));
  }

  function drawSnow() {
    snowCtx.clearRect(0, 0, viewW, viewH);

    for (let i = 0; i < snowFlakes.length; i++) {
      const f = snowFlakes[i];
      if (!prefersReducedMotion) {
        f.phase += f.twinkle;
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.phase) * f.swayAmp;

        if (f.y > viewH + 8) {
          f.y = -8;
          f.x = rand(0, viewW);
        }
        if (f.x > viewW + 10) f.x = -10;
        if (f.x < -10) f.x = viewW + 10;
      }

      snowCtx.beginPath();
      snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      snowCtx.fillStyle = `rgba(255, 250, 238, ${f.alpha * (0.8 + Math.sin(f.phase) * 0.2)})`;
      snowCtx.fill();
    }
  }

  /* =========================================================
     SPARKLES, STARS, HEARTS & CONFETTI BURST CANVAS
     ========================================================= */
  const sparkleCtx = sparkleCanvas.getContext('2d');
  let particles = [];

  const particleColors = [
    '#fae4a2',
    '#e3b247',
    '#fff8e2',
    '#d93842',
    '#a31b24',
    '#5ec985',
  ];

  function spawnSparkleBurst(cx, cy, count = 90) {
    if (prefersReducedMotion) return;
    const shapes = ['star', 'circle', 'confetti', 'heart'];

    for (let i = 0; i < count; i++) {
      const angle = rand(-Math.PI * 0.95, -Math.PI * 0.05) + rand(-0.45, 0.45);
      const speed = rand(2.6, 10.5);
      const shape = shapes[Math.floor(Math.random() * shapes.length)];

      particles.push({
        x: cx + rand(-26, 26),
        y: cy + rand(-14, 14),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(1.2, 3.8),
        gravity: shape === 'confetti' ? 0.11 : 0.14,
        drag: 0.985,
        size: shape === 'heart' ? rand(6, 10) : rand(3.5, 8.5),
        rotation: rand(0, Math.PI * 2),
        rotSpeed: rand(-0.14, 0.14),
        color: particleColors[Math.floor(Math.random() * particleColors.length)],
        alpha: 1,
        life: 0,
        maxLife: rand(68, 132),
        shape,
      });
    }
  }

  function spawnHoverDust(cx, cy, count = 3) {
    if (prefersReducedMotion) return;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: cx + rand(-48, 48),
        y: cy + rand(-42, 36),
        vx: rand(-0.6, 0.6),
        vy: rand(-1.5, -0.4),
        gravity: -0.015,
        drag: 0.99,
        size: rand(2, 4.5),
        rotation: rand(0, Math.PI * 2),
        rotSpeed: rand(-0.08, 0.08),
        color: Math.random() > 0.35 ? '#fae4a2' : '#fff8e2',
        alpha: 0.95,
        life: 0,
        maxLife: rand(26, 48),
        shape: 'star',
      });
    }
  }

  function drawStar(ctx, size) {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
      ctx.lineTo(Math.cos(a + Math.PI / 4) * (size * 0.34), Math.sin(a + Math.PI / 4) * (size * 0.34));
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawHeart(ctx, size) {
    ctx.beginPath();
    const s = size * 0.52;
    ctx.moveTo(0, s);
    ctx.bezierCurveTo(-s * 1.4, s * 0.1, -s * 1.4, -s * 1.15, 0, -s * 0.35);
    ctx.bezierCurveTo(s * 1.4, -s * 1.15, s * 1.4, s * 0.1, 0, s);
    ctx.closePath();
    ctx.fill();
  }

  function drawParticles() {
    sparkleCtx.clearRect(0, 0, viewW, viewH);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += 1;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }

      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.rotSpeed;

      const progress = p.life / p.maxLife;
      p.alpha = progress > 0.65 ? (1 - progress) / 0.35 : 1;

      sparkleCtx.save();
      sparkleCtx.translate(p.x, p.y);
      sparkleCtx.rotate(p.rotation);
      sparkleCtx.globalAlpha = Math.max(0, p.alpha);
      sparkleCtx.fillStyle = p.color;

      if (p.shape === 'star') {
        drawStar(sparkleCtx, p.size);
      } else if (p.shape === 'heart') {
        drawHeart(sparkleCtx, p.size);
      } else if (p.shape === 'confetti') {
        sparkleCtx.fillRect(-p.size * 0.65, -p.size * 0.35, p.size * 1.3, p.size * 0.7);
      } else {
        sparkleCtx.beginPath();
        sparkleCtx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
        sparkleCtx.fill();
      }

      sparkleCtx.restore();
    }
  }

  function animate() {
    drawSnow();
    drawParticles();
    window.requestAnimationFrame(animate);
  }

  /* =========================================================
     GENTLE MUSIC-BOX CHIME (Web Audio API)
     ========================================================= */
  function getAudioContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playNote(ctx, freq, startOffset, duration, gainPeak = 0.08) {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const shimmer = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(freq * 2, now);

    const shimmerGain = ctx.createGain();
    shimmerGain.gain.setValueAtTime(gainPeak * 0.22, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    shimmer.start(now);
    osc.stop(now + duration + 0.05);
    shimmer.stop(now + duration + 0.05);
  }

  function playGiftOpenChime() {
    if (!soundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    // Gentle festive music-box phrase (inspired by warm winter bell chords)
    const notes = [
      { f: 523.25, t: 0.0, d: 0.9, g: 0.065 },  // C5
      { f: 659.25, t: 0.14, d: 0.9, g: 0.065 }, // E5
      { f: 783.99, t: 0.28, d: 1.0, g: 0.07 },  // G5
      { f: 987.77, t: 0.44, d: 1.15, g: 0.06 }, // B5
      { f: 1046.5, t: 0.62, d: 1.6, g: 0.075 }, // C6
      // Soft sparkling tail as the letter unfolds
      { f: 783.99, t: 1.05, d: 0.95, g: 0.055 }, // G5
      { f: 880.0, t: 1.32, d: 0.95, g: 0.055 },  // A5
      { f: 987.77, t: 1.58, d: 1.05, g: 0.055 }, // B5
      { f: 1046.5, t: 1.88, d: 2.0, g: 0.07 },   // C6
      { f: 523.25, t: 1.88, d: 2.2, g: 0.05 },   // C5
      { f: 659.25, t: 1.94, d: 2.1, g: 0.045 },  // E5
    ];

    notes.forEach((n) => playNote(ctx, n.f, n.t, n.d, n.g));
  }

  function playWiggleSound() {
    if (!soundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    playNote(ctx, 740, 0.0, 0.35, 0.03);
    playNote(ctx, 880, 0.16, 0.35, 0.03);
    playNote(ctx, 987.77, 0.32, 0.45, 0.032);
  }

  /* =========================================================
     GIFT OPENING SEQUENCE
     ========================================================= */
  function getGiftCenter() {
    const rect = giftBox.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
  }

  function openGift() {
    if (isAnimating || isOpen) return;
    isAnimating = true;
    giftButton.disabled = true;

    const { x, y } = getGiftCenter();

    if (prefersReducedMotion) {
      body.classList.remove('state-closed', 'state-shaking', 'state-opening', 'state-envelope-open');
      body.classList.add('state-open');
      letterStage.setAttribute('aria-hidden', 'false');
      isAnimating = false;
      isOpen = true;
      return;
    }

    // Step 1: Anticipation wiggle + soft twinkle
    body.classList.remove('state-closed');
    body.classList.add('state-shaking');
    playWiggleSound();
    spawnHoverDust(x, y - 20, 12);

    // Step 2: Pop lid off + light beam + big sparkle burst + rising envelope
    schedule(() => {
      body.classList.remove('state-shaking');
      body.classList.add('state-opening');
      playGiftOpenChime();
      spawnSparkleBurst(x, y - 28, 95);
    }, 680);

    // Step 3: Secondary celebratory sparkle shimmer
    schedule(() => {
      spawnSparkleBurst(x, y - 92, 42);
    }, 1180);

    // Step 4: Break wax seal & open envelope flap
    schedule(() => {
      body.classList.add('state-envelope-open');
    }, 2050);

    // Step 5: Reveal full Christmas letter
    schedule(() => {
      body.classList.remove('state-opening', 'state-envelope-open');
      body.classList.add('state-open');
      letterStage.setAttribute('aria-hidden', 'false');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      isAnimating = false;
      isOpen = true;
    }, 2800);
  }

  function resetGift() {
    clearScheduled();
    isAnimating = false;
    isOpen = false;
    giftButton.disabled = false;
    letterStage.setAttribute('aria-hidden', 'true');
    body.classList.remove('state-shaking', 'state-opening', 'state-envelope-open', 'state-open');
    // Force reflow so CSS animations replay cleanly next time
    void giftBox.offsetWidth;
    body.classList.add('state-closed');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    schedule(() => giftButton.focus({ preventScroll: true }), 120);
  }

  /* =========================================================
     EVENT LISTENERS
     ========================================================= */
  giftButton.addEventListener('click', openGift);
  replayButton.addEventListener('click', resetGift);

  giftButton.addEventListener('pointermove', (e) => {
    if (isAnimating || isOpen) return;
    if (Math.random() < 0.28) {
      spawnHoverDust(e.clientX, e.clientY, 1);
    }
  });

  soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggle.classList.toggle('is-muted', !soundEnabled);
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    if (soundEnabled) {
      const ctx = getAudioContext();
      if (ctx) playNote(ctx, 880, 0, 0.35, 0.04);
    }
  });

  let resizeTimer;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resizeCanvases, 140);
  });

  /* =========================================================
     BOOT
     ========================================================= */
  createBokehLights();
  resizeCanvases();
  animate();
})();
