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

export function bowlGeometry(width, height) {
  const cx = width / 2;
  const peakY = height * 0.12;
  const baseY = height * 0.8;
  const baseRx = Math.min(width * 0.46, height * 0.5);
  const baseRy = baseRx * 0.2;
  return {
    cx,
    cy: (peakY + baseY) / 2,
    rx: baseRx,
    ry: (baseY - peakY) / 2 + baseRy,
    peakY,
    baseY,
    baseRx,
    baseRy,
    width,
    height,
  };
}

export function inMound(g, x, y) {
  const top = g.peakY;
  const bottom = g.baseY + g.baseRy * 0.85;
  const t = (y - top) / Math.max(bottom - top, 1);
  if (t < -0.02 || t > 1.02) return false;
  const tt = Math.min(1, Math.max(0, t));
  const localRx = g.baseRx * (0.07 + 0.93 * tt ** 0.55);
  const dx = (x - g.cx) / Math.max(localRx, 1);
  return dx * dx <= 1.06;
}

function estimateRadius(count, g) {
  const area = g.baseRx * (g.baseY - g.peakY) * 0.72;
  const r = Math.sqrt(area / (Math.max(count, 1) * 2.6));
  const max = Math.min(g.baseRx, g.baseY - g.peakY) * (count <= 3 ? 0.28 : 0.12);
  return Math.min(Math.max(r, 5), max);
}

function candidates(g, radius, random) {
  const positions = [];
  const v = radius * 1.05;
  const h = radius * 1.18;
  const top = g.peakY + radius * 0.35;
  const bottom = g.baseY + g.baseRy * 0.4;
  let row = 0;
  for (let y = top; y <= bottom; y += v, row += 1) {
    const t = (y - g.peakY) / Math.max(g.baseY - g.peakY, 1);
    const localRx = g.baseRx * (0.08 + 0.92 * Math.min(1, Math.max(0, t)) ** 0.55);
    const offset = (row % 2) * h * 0.5;
    for (let x = g.cx - localRx; x <= g.cx + localRx; x += h) {
      const px = x + offset + (random() - 0.5) * radius * 0.26;
      const py = y + (random() - 0.5) * radius * 0.2;
      if (inMound(g, px, py)) positions.push({ x: px, y: py });
    }
  }
  return positions;
}

function pickPositions(positions, count) {
  if (positions.length <= count) return positions;
  return [...positions].sort((a, b) => b.y - a.y || a.x - b.x).slice(0, count);
}

function makeBean(id, pos, radius, random, g) {
  const sizeJitter = 0.88 + random() * 0.22;
  const t = (pos.y - g.peakY) / Math.max(g.baseY - g.peakY, 1);
  const perspective = 0.86 + 0.22 * Math.min(1, Math.max(0, t));
  const r = radius * sizeJitter * perspective;
  return {
    id,
    x: pos.x,
    y: pos.y,
    rotation: (random() - 0.5) * 1.2,
    color: BEAN_COLORS[Math.floor(random() * BEAN_COLORS.length)],
    radius: r,
    rx: r * (1.18 + random() * 0.12),
    ry: r * (0.74 + random() * 0.04),
    bend: (random() - 0.5) * 0.16,
    gloss: 0.58 + random() * 0.28,
  };
}

function sortBeans(beans) {
  return [...beans].sort((a, b) => a.y - b.y || a.x - b.x || a.id - b.id);
}

export function createPile({ count, width, height, random = Math.random }) {
  const bowl = bowlGeometry(width, height);
  if (count <= 0) {
    return { bowl, beans: [], nextId: 1, radius: 12 };
  }
  if (count === 1) {
    const radius = estimateRadius(1, bowl);
    const bean = makeBean(
      1,
      { x: bowl.cx, y: bowl.baseY - bowl.baseRy * 0.15 },
      radius,
      random,
      bowl,
    );
    return { bowl, beans: [bean], nextId: 2, radius };
  }

  let radius = estimateRadius(count, bowl);
  let positions = [];
  for (let attempt = 0; attempt < 32; attempt += 1) {
    positions = candidates(bowl, radius, random);
    if (positions.length >= count && positions.length <= count * 1.18) break;
    if (positions.length < count) radius *= 0.9;
    else radius *= 1.06;
  }
  while (positions.length < count) {
    const t = 0.2 + random() * 0.75;
    const localRx = bowl.baseRx * (0.08 + 0.92 * t ** 0.55);
    positions.push({
      x: bowl.cx + (random() * 2 - 1) * localRx * 0.9,
      y: bowl.peakY + t * (bowl.baseY - bowl.peakY),
    });
  }
  const chosen = pickPositions(positions, count);
  const beans = sortBeans(chosen.map((pos, i) => makeBean(i + 1, pos, radius, random, bowl)));
  return { bowl, beans, nextId: count + 1, radius };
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

export function addBeanToMound(pile, { random = Math.random } = {}) {
  const radius = pile.radius || pile.beans[0]?.radius || 10;
  let pos = null;
  for (let i = 0; i < 90; i += 1) {
    const t = 0.12 + random() * 0.55;
    const localRx = pile.bowl.baseRx * (0.08 + 0.92 * t ** 0.55);
    const x = pile.bowl.cx + (random() * 2 - 1) * localRx * 0.82;
    const y = pile.bowl.peakY + t * (pile.bowl.baseY - pile.bowl.peakY);
    if (!inMound(pile.bowl, x, y)) continue;
    const tooClose = pile.beans.some((bean) => {
      const dx = bean.x - x;
      const dy = bean.y - y;
      return dx * dx + dy * dy < (radius * 1.05) ** 2;
    });
    if (!tooClose) {
      pos = { x, y };
      break;
    }
  }
  if (!pos) {
    pos = {
      x: pile.bowl.cx + (random() - 0.5) * pile.bowl.baseRx * 0.3,
      y: pile.bowl.peakY + (pile.bowl.baseY - pile.bowl.peakY) * 0.28,
    };
  }
  const bean = makeBean(pile.nextId, pos, radius, random, pile.bowl);
  return {
    ...pile,
    beans: sortBeans([...pile.beans, bean]),
    nextId: pile.nextId + 1,
  };
}

export function rescalePile(pile, width, height) {
  const nextBowl = bowlGeometry(width, height);
  const sx = nextBowl.baseRx / pile.bowl.baseRx;
  const sy = (nextBowl.baseY - nextBowl.peakY) / Math.max(pile.bowl.baseY - pile.bowl.peakY, 1);
  const scale = (sx + sy) / 2;
  const beans = sortBeans(
    pile.beans.map((bean) => ({
      ...bean,
      x: nextBowl.cx + (bean.x - pile.bowl.cx) * sx,
      y: nextBowl.peakY + (bean.y - pile.bowl.peakY) * sy,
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
    ctx.fillStyle = "rgba(48, 22, 10, 0.14)";
    ctx.translate(ry * 0.06, ry * 0.18);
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

    ctx.strokeStyle = mix(color, "#fff8ee", 0.4, 0.35);
    ctx.lineWidth = Math.max(0.7, ry * 0.07);
    jellybeanPath(ctx, rx, ry);
    ctx.stroke();
  });
}

function drawGround(ctx, g) {
  ctx.save();
  ctx.fillStyle = "rgba(72, 38, 14, 0.18)";
  ctx.beginPath();
  ctx.ellipse(g.cx, g.baseY + g.baseRy * 1.2, g.baseRx * 1.12, g.baseRy * 1.45, 0, 0, Math.PI * 2);
  ctx.fill();

  const plate = ctx.createRadialGradient(g.cx, g.baseY, g.baseRx * 0.12, g.cx, g.baseY + 8, g.baseRx * 1.25);
  plate.addColorStop(0, "rgba(214, 176, 122, 0.4)");
  plate.addColorStop(0.55, "rgba(176, 128, 74, 0.16)");
  plate.addColorStop(1, "rgba(176, 128, 74, 0)");
  ctx.fillStyle = plate;
  ctx.beginPath();
  ctx.ellipse(g.cx, g.baseY + 12, g.baseRx * 1.2, g.baseRy * 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, pile, { hoverId = null, hiddenId = null, poisonId = null } = {}) {
  const { bowl, beans } = pile;
  ctx.clearRect(0, 0, bowl.width, bowl.height);
  drawGround(ctx, bowl);
  for (const bean of beans) {
    if (bean.id === hiddenId || bean.id === hoverId) continue;
    drawBean(ctx, bean, { dark: bean.id === poisonId });
  }
  const hover = beans.find((bean) => bean.id === hoverId);
  if (hover && hover.id !== hiddenId) {
    drawBean(ctx, hover, { lift: Math.min(12, hover.radius * 0.5), dark: hover.id === poisonId });
  }
}
