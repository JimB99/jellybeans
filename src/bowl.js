export const BEAN_COLORS = [
  "#e23b48",
  "#f15a24",
  "#f0c033",
  "#2fba62",
  "#2a7def",
  "#6b3cc9",
  "#ef5d9a",
  "#c81e3a",
  "#8fd14f",
  "#1cb8c9",
  "#e6a817",
  "#7a3e1d",
  "#f6f0e4",
  "#1c1c1c",
];

export const MAX_DRAW = 12_000;

export function bowlGeometry(width, height) {
  const cx = width / 2;
  const cy = height * 0.52;
  const rx = Math.min(width, height) * 0.42;
  const ry = rx * 0.94;
  return { cx, cy, rx, ry, width, height };
}

export function inBowl(g, x, y) {
  const dx = (x - g.cx) / Math.max(g.rx, 1);
  const dy = (y - g.cy) / Math.max(g.ry, 1);
  return dx * dx + dy * dy <= 1.04;
}

function beanRadiusFor(g) {
  const minDim = Math.min(g.width, g.height);
  return Math.min(21, Math.max(13, minDim * 0.038));
}

function clampToBowl(g, x, y) {
  const dx = x - g.cx;
  const dy = y - g.cy;
  const e = (dx / (g.rx * 0.9)) ** 2 + (dy / (g.ry * 0.9)) ** 2;
  if (e <= 1 || !Number.isFinite(e)) return { x, y };
  const s = 1 / Math.sqrt(e);
  return { x: g.cx + dx * s, y: g.cy + dy * s };
}

function scatter(n, bowl, radius, random) {
  const fill = Math.min(1, Math.max(0, (n - 1) / 220) ** 0.42);
  const spread = 0.2 + 0.72 * fill;
  const positions = [];
  for (let i = 0; i < n; i += 1) {
    const t = Math.sqrt(random()) * spread;
    const a = random() * Math.PI * 2;
    const pos = clampToBowl(
      bowl,
      bowl.cx + Math.cos(a) * bowl.rx * t + (random() - 0.5) * radius * 0.55,
      bowl.cy + Math.sin(a) * bowl.ry * t + (random() - 0.5) * radius * 0.55,
    );
    positions.push({ ...pos, z: random() });
  }
  return positions;
}

function makeBean(id, pos, radius, random) {
  const r = radius * (0.86 + random() * 0.28);
  return {
    id,
    x: pos.x,
    y: pos.y,
    z: pos.z,
    rotation: (random() - 0.5) * Math.PI,
    color: BEAN_COLORS[Math.floor(random() * BEAN_COLORS.length)],
    radius: r,
    rx: r * (1.18 + random() * 0.12),
    ry: r * (0.74 + random() * 0.04),
    bend: (random() - 0.5) * 0.14,
    gloss: 0.58 + random() * 0.28,
  };
}

function sortBeans(beans) {
  return [...beans].sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x || a.id - b.id);
}

export function createPile({ count, remaining, width, height, random = Math.random }) {
  const total = remaining ?? count;
  const bowl = bowlGeometry(width, height);
  if (total <= 0) {
    return { bowl, beans: [], nextId: 1, radius: 12 };
  }
  const radius = beanRadiusFor(bowl);
  const drawn = Math.min(MAX_DRAW, total);
  const beans = scatter(drawn, bowl, radius, random).map((pos, i) =>
    makeBean(i + 1, pos, radius, random),
  );
  return { bowl, beans: sortBeans(beans), nextId: drawn + 1, radius };
}

export function pointInBean(bean, x, y) {
  const dx = x - bean.x;
  const dy = y - bean.y;
  const c = Math.cos(-bean.rotation);
  const s = Math.sin(-bean.rotation);
  let lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  lx -= (bean.bend || 0) * ly;
  const cap = bean.ry;
  const body = Math.max(0, bean.rx - cap);
  if (Math.abs(lx) <= body) return Math.abs(ly) <= cap;
  const capX = lx > 0 ? body : -body;
  return (lx - capX) ** 2 + ly ** 2 <= cap * cap;
}

export function hitTest(beans, x, y) {
  for (let i = beans.length - 1; i >= 0; i -= 1) {
    if (pointInBean(beans[i], x, y)) return beans[i];
  }
  return null;
}

export function removeBean(pile, id) {
  return {
    ...pile,
    beans: pile.beans.filter((bean) => bean.id !== id),
  };
}

export function rescalePile(pile, width, height) {
  const nextBowl = bowlGeometry(width, height);
  const sx = nextBowl.rx / Math.max(pile.bowl.rx, 1);
  const sy = nextBowl.ry / Math.max(pile.bowl.ry, 1);
  const scale = (sx + sy) / 2;
  const beans = sortBeans(
    pile.beans.map((bean) => ({
      ...bean,
      x: nextBowl.cx + (bean.x - pile.bowl.cx) * sx,
      y: nextBowl.cy + (bean.y - pile.bowl.cy) * sy,
      radius: bean.radius * scale,
      rx: bean.rx * scale,
      ry: bean.ry * scale,
    })),
  );
  return { ...pile, bowl: nextBowl, beans, radius: pile.radius * scale };
}

function hexToRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function mix(hex, toward, t, alpha = 1) {
  const a = hexToRgb(hex);
  const b = hexToRgb(toward);
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  return `rgba(${r}, ${g}, ${bl}, ${alpha})`;
}

function jellybeanPath(ctx, rx, ry) {
  ctx.beginPath();
  ctx.moveTo(-rx, -ry * 0.06);
  ctx.bezierCurveTo(-rx * 1.04, -ry * 0.78, -rx * 0.42, -ry * 1.04, rx * 0.1, -ry * 0.96);
  ctx.bezierCurveTo(rx * 0.82, -ry * 0.86, rx * 1.08, -ry * 0.38, rx, ry * 0.14);
  ctx.bezierCurveTo(rx * 0.96, ry * 0.78, rx * 0.38, ry * 1.08, -rx * 0.16, ry * 0.72);
  ctx.bezierCurveTo(-rx * 0.58, ry * 0.42, -rx * 0.98, ry * 0.52, -rx, -ry * 0.06);
  ctx.closePath();
}

function withBeanFrame(ctx, bean, lift, draw) {
  ctx.save();
  ctx.translate(bean.x, bean.y - lift);
  ctx.rotate(bean.rotation);
  ctx.transform(1, 0, bean.bend || 0, 1, 0, 0);
  draw();
  ctx.restore();
}

function drawBean(ctx, bean, { lift = 0, dark = false } = {}) {
  const color = dark ? "#2b1c18" : bean.color;
  const rx = bean.rx;
  const ry = bean.ry;

  withBeanFrame(ctx, bean, lift, () => {
    ctx.fillStyle = "rgba(48, 22, 10, 0.16)";
    ctx.translate(ry * 0.05, ry * 0.14);
    jellybeanPath(ctx, rx * 0.96, ry * 0.92);
    ctx.fill();
  });

  withBeanFrame(ctx, bean, lift, () => {
    jellybeanPath(ctx, rx, ry);
    ctx.save();
    ctx.clip();

    const shell = ctx.createLinearGradient(-rx, -ry, rx * 0.2, ry);
    shell.addColorStop(0, mix(color, "#ffffff", 0.48, 0.7));
    shell.addColorStop(0.35, mix(color, "#ffffff", 0.08, 0.78));
    shell.addColorStop(0.7, mix(color, color, 0, 0.82));
    shell.addColorStop(1, mix(color, "#3a120c", 0.22, 0.74));
    ctx.fillStyle = shell;
    ctx.fillRect(-rx - 2, -ry - 2, rx * 2 + 4, ry * 2 + 4);

    const jelly = ctx.createRadialGradient(-rx * 0.08, -ry * 0.08, ry * 0.08, rx * 0.05, ry * 0.05, rx * 0.95);
    jelly.addColorStop(0, mix(color, "#ffffff", 0.42, 0.28));
    jelly.addColorStop(0.45, mix(color, color, 0, 0.08));
    jelly.addColorStop(1, mix(color, "#140806", 0.18, 0.16));
    ctx.fillStyle = jelly;
    ctx.fillRect(-rx - 2, -ry - 2, rx * 2 + 4, ry * 2 + 4);

    const gloss = bean.gloss ?? 0.65;
    ctx.fillStyle = `rgba(255,255,255,${0.16 + gloss * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(-rx * 0.12, -ry * 0.32, rx * 0.42, ry * 0.28, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.28 + gloss * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(-rx * 0.22, -ry * 0.42, rx * 0.18, ry * 0.1, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = mix(color, "#fff8ee", 0.28, 0.4);
    ctx.lineWidth = Math.max(0.7, ry * 0.07);
    jellybeanPath(ctx, rx, ry);
    ctx.stroke();
  });
}

function drawBowl(ctx, g) {
  ctx.save();
  ctx.fillStyle = "rgba(72, 38, 14, 0.12)";
  ctx.beginPath();
  ctx.ellipse(g.cx, g.cy + 10, g.rx * 1.12, g.ry * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#c9a36e";
  ctx.beginPath();
  ctx.ellipse(g.cx, g.cy + 4, g.rx * 1.08, g.ry * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();

  const inner = ctx.createRadialGradient(
    g.cx - g.rx * 0.18,
    g.cy - g.ry * 0.22,
    g.rx * 0.08,
    g.cx,
    g.cy,
    g.rx,
  );
  inner.addColorStop(0, "#f0e2c8");
  inner.addColorStop(0.45, "#e0c49a");
  inner.addColorStop(1, "#b88958");
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.ellipse(g.cx, g.cy, g.rx, g.ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(90, 48, 18, 0.22)";
  ctx.lineWidth = Math.max(6, g.rx * 0.045);
  ctx.beginPath();
  ctx.ellipse(g.cx, g.cy, g.rx * 0.93, g.ry * 0.93, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const spriteCache = new Map();

function makeOffscreen(width, height) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function beanSprite(color) {
  let sprite = spriteCache.get(color);
  if (sprite) return sprite;
  const width = 96;
  const height = 64;
  sprite = makeOffscreen(width, height);
  const ctx = sprite.getContext("2d");
  ctx.translate(width / 2, height / 2);
  drawBean(ctx, {
    x: 0,
    y: 0,
    rotation: 0,
    bend: 0,
    rx: 38,
    ry: 22,
    color,
    gloss: 0.68,
  });
  spriteCache.set(color, sprite);
  return sprite;
}

function drawBeanSprite(ctx, bean) {
  const sprite = beanSprite(bean.color);
  ctx.save();
  ctx.translate(bean.x, bean.y);
  ctx.rotate(bean.rotation);
  ctx.transform(1, 0, bean.bend || 0, 1, 0, 0);
  ctx.drawImage(sprite, -bean.rx * 1.2, -bean.ry * 1.25, bean.rx * 2.4, bean.ry * 2.5);
  ctx.restore();
}

export function drawScene(ctx, pile, { hoverId = null, hiddenId = null, poisonId = null } = {}) {
  const { bowl, beans } = pile;
  ctx.clearRect(0, 0, bowl.width, bowl.height);
  drawBowl(ctx, bowl);
  for (const bean of beans) {
    if (bean.id === hiddenId || bean.id === hoverId) continue;
    if (bean.id === poisonId) {
      drawBean(ctx, bean, { dark: true });
    } else {
      drawBeanSprite(ctx, bean);
    }
  }
  const hover = beans.find((bean) => bean.id === hoverId);
  if (hover && hover.id !== hiddenId) {
    drawBean(ctx, hover, { lift: Math.min(8, hover.radius * 0.35), dark: hover.id === poisonId });
  }
}
