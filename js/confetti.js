// Lightweight canvas holiday confetti engine.

const DEFAULT_COLORS = ['#d62839', '#f2b705', '#fcf7ec', '#3ddc84', '#6ad1ff', '#ff6b6b'];

let particles = [];
let rafId = null;
let canvasEl = null;
let ctx = null;

function initCanvas() {
  if (!canvasEl) {
    canvasEl = document.getElementById('confetti-canvas');
    if (canvasEl) {
      ctx = canvasEl.getContext('2d');
      window.addEventListener('resize', resizeCanvas);
    }
  }
  resizeCanvas();
}

function resizeCanvas() {
  if (!canvasEl) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvasEl.width = Math.floor(window.innerWidth * dpr);
  canvasEl.height = Math.floor(window.innerHeight * dpr);
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

export function burstConfetti({ count = 90, colors = DEFAULT_COLORS, originY = 0.35, originX = 0.5 } = {}) {
  initCanvas();
  if (!ctx || !canvasEl) return;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const startX = width * originX;
  const startY = height * originY;

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 4 + Math.random() * 11;
    particles.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed * (0.85 + Math.random() * 0.5),
      vy: Math.sin(angle) * speed - 5.5 - Math.random() * 4,
      size: 6 + Math.random() * 7,
      color: colors[i % colors.length],
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 14,
      shape: i % 3 === 0 ? 'circle' : 'rect',
      life: 1,
      decay: 0.008 + Math.random() * 0.008,
    });
  }

  if (!rafId) {
    rafId = requestAnimationFrame(tick);
  }
}

function tick() {
  if (!ctx || !canvasEl) {
    rafId = null;
    return;
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  ctx.clearRect(0, 0, width, height);

  particles = particles.filter((p) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.28; // gravity
    p.vx *= 0.99;
    p.rotation += p.rotSpeed;
    p.life -= p.decay;

    if (p.life <= 0 || p.y > height + 40) return false;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.translate(p.x, p.y);
    ctx.rotate((p.rotation * Math.PI) / 180);
    ctx.fillStyle = p.color;

    if (p.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
    }
    ctx.restore();
    return true;
  });

  if (particles.length > 0) {
    rafId = requestAnimationFrame(tick);
  } else {
    ctx.clearRect(0, 0, width, height);
    rafId = null;
  }
}

export function stopConfetti() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  particles = [];
  if (ctx && canvasEl) {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
}
