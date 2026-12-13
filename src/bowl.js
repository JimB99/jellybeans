export const BEAN_COLORS = [
  "#e4454a",
  "#ef7a1a",
  "#f2c94c",
  "#3caf66",
  "#2b7de9",
  "#7b4ecf",
  "#f06292",
  "#6d4c41",
  "#f4efe6",
  "#222222",
  "#26c6da",
  "#d4a017",
];

export function bowlGeometry(width, height) {
  const cx = width / 2;
  const cy = height * 0.5;
  const rx = Math.min(width * 0.46, height * 0.46);
  const ry = rx * 0.66;
  return { cx, cy, rx, ry, width, height };
}

function estimateRadius(count, bowl) {
  const area = Math.PI * bowl.rx * bowl.ry * 0.58;
  const r = Math.sqrt(area / (Math.max(count, 1) * Math.PI * 0.9));
  const max = Math.min(bowl.rx, bowl.ry) * (count <= 3 ? 0.34 : 0.22);
  return Math.min(Math.max(r, 5), max);
}

function insideMound(x, y, bowl) {
  const dx = (x - bowl.cx) / (bowl.rx * 0.9);
  const dy = (y - bowl.cy) / (bowl.ry * 0.9);
  if (dx * dx + dy * dy > 1) return false;
  const top = bowl.cy - bowl.ry * 0.72;
  return y >= top;
}

function candidates(bowl, radius, random) {
  const positions = [];
  const v = radius * 1.48;
  const h = radius * 1.68;
  const top = bowl.cy - bowl.ry;
  const bottom = bowl.cy + bowl.ry * 0.88;
  const left = bowl.cx - bowl.rx;
  const right = bowl.cx + bowl.rx;
  let row = 0;
  for (let y = top + radius * 0.9; y <= bottom - radius * 0.2; y += v, row += 1) {
    const offset = (row % 2) * h * 0.5;
    for (let x = left + radius; x <= right - radius; x += h) {
      const px = x + offset + (random() - 0.5) * radius * 0.3;
      const py = y + (random() - 0.5) * radius * 0.22;
      if (insideMound(px, py, bowl)) {
        positions.push({ x: px, y: py });
      }
    }
  }
  return positions;
}

function makeBean(id, pos, radius, random) {
  const color = BEAN_COLORS[Math.floor(random() * BEAN_COLORS.length)];
  return {
    id,
    x: pos.x,
    y: pos.y,
    rotation: (random() - 0.5) * 0.9,
    color,
    radius,
    rx: radius * 1.18,
    ry: radius * 0.78,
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
      { x: bowl.cx, y: bowl.cy + bowl.ry * 0.08 },
      radius,
      random,
    );
    return { bowl, beans: [bean], nextId: 2, radius };
  }

  let radius = estimateRadius(count, bowl);
  let positions = [];
  for (let attempt = 0; attempt < 28; attempt += 1) {
    positions = candidates(bowl, radius, random);
    if (positions.length >= count) break;
    radius *= 0.88;
  }
  while (positions.length < count) {
    const angle = random() * Math.PI * 2;
    const dist = Math.sqrt(random()) * 0.82;
    positions.push({
      x: bowl.cx + Math.cos(angle) * bowl.rx * dist * 0.78,
      y: bowl.cy + Math.sin(angle) * bowl.ry * dist * 0.7,
    });
  }
  positions.sort((a, b) => b.y - a.y || a.x - b.x);
  const chosen = positions.slice(0, count);
  const beans = sortBeans(chosen.map((pos, i) => makeBean(i + 1, pos, radius, random)));
  return { bowl, beans, nextId: count + 1, radius };
}

export function pointInBean(bean, x, y) {
  const dx = x - bean.x;
  const dy = y - bean.y;
  const c = Math.cos(-bean.rotation);
  const s = Math.sin(-bean.rotation);
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return (lx * lx) / (bean.rx * bean.rx) + (ly * ly) / (bean.ry * bean.ry) <= 1;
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
    const angle = random() * Math.PI * 2;
    const dist = 0.2 + Math.sqrt(random()) * 0.65;
    const x = pile.bowl.cx + Math.cos(angle) * pile.bowl.rx * dist * 0.72;
    const y = pile.bowl.cy - pile.bowl.ry * 0.22 + Math.abs(Math.sin(angle)) * pile.bowl.ry * dist * 0.4;
    if (!insideMound(x, y, pile.bowl)) continue;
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
      x: pile.bowl.cx + (random() - 0.5) * pile.bowl.rx * 0.35,
      y: pile.bowl.cy - pile.bowl.ry * 0.2,
    };
  }
  const bean = makeBean(pile.nextId, pos, radius, random);
  return {
    ...pile,
    beans: sortBeans([...pile.beans, bean]),
    nextId: pile.nextId + 1,
  };
}

export function rescalePile(pile, width, height) {
  const nextBowl = bowlGeometry(width, height);
  const sx = nextBowl.rx / pile.bowl.rx;
  const sy = nextBowl.ry / pile.bowl.ry;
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

function shade(hex, amount) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, ((n >> 16) & 255) + amount));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amount));
  const b = Math.min(255, Math.max(0, (n & 255) + amount));
  return `rgb(${r} ${g} ${b})`;
}

function drawBean(ctx, bean, { lift = 0, dark = false } = {}) {
  ctx.save();
  ctx.translate(bean.x, bean.y - lift);
  ctx.rotate(bean.rotation);
  ctx.shadowColor = "rgba(40, 18, 8, 0.28)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  const fill = dark ? "#2a1d1a" : bean.color;
  const gradient = ctx.createRadialGradient(-bean.rx * 0.35, -bean.ry * 0.45, 2, 0, 0, bean.rx);
  gradient.addColorStop(0, shade(dark ? "#5a4038" : bean.color, 42));
  gradient.addColorStop(0.45, fill);
  gradient.addColorStop(1, shade(dark ? "#1a1210" : bean.color, -36));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(0, 0, bean.rx, bean.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(-bean.rx * 0.32, -bean.ry * 0.38, bean.rx * 0.28, bean.ry * 0.18, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(40, 16, 8, 0.22)";
  ctx.lineWidth = Math.max(1, bean.radius * 0.08);
  ctx.stroke();
  ctx.restore();
}

function drawBowlBack(ctx, bowl) {
  ctx.save();
  ctx.fillStyle = "rgba(42, 22, 12, 0.2)";
  ctx.beginPath();
  ctx.ellipse(bowl.cx, bowl.cy + bowl.ry * 1.02, bowl.rx * 0.96, bowl.ry * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  const glass = ctx.createRadialGradient(
    bowl.cx - bowl.rx * 0.2,
    bowl.cy - bowl.ry * 0.35,
    12,
    bowl.cx,
    bowl.cy,
    bowl.rx,
  );
  glass.addColorStop(0, "rgba(255,255,255,0.42)");
  glass.addColorStop(0.45, "rgba(196, 224, 232, 0.2)");
  glass.addColorStop(1, "rgba(92, 122, 132, 0.16)");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(bowl.cx, bowl.cy, bowl.rx, bowl.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBowlRim(ctx, bowl) {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = Math.max(3, bowl.rx * 0.028);
  ctx.beginPath();
  ctx.ellipse(bowl.cx, bowl.cy, bowl.rx, bowl.ry, 0, 0.12, Math.PI - 0.12);
  ctx.stroke();
  ctx.strokeStyle = "rgba(70, 90, 100, 0.35)";
  ctx.lineWidth = Math.max(2, bowl.rx * 0.018);
  ctx.beginPath();
  ctx.ellipse(bowl.cx, bowl.cy, bowl.rx, bowl.ry, 0, Math.PI + 0.15, Math.PI * 2 - 0.15);
  ctx.stroke();
  ctx.restore();
}

export function drawScene(ctx, pile, { hoverId = null, hiddenId = null, poisonId = null } = {}) {
  const { bowl, beans } = pile;
  ctx.clearRect(0, 0, bowl.width, bowl.height);
  drawBowlBack(ctx, bowl);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(bowl.cx, bowl.cy, bowl.rx * 0.985, bowl.ry * 0.985, 0, 0, Math.PI * 2);
  ctx.clip();
  for (const bean of beans) {
    if (bean.id === hiddenId || bean.id === hoverId) continue;
    drawBean(ctx, bean, { dark: bean.id === poisonId });
  }
  ctx.restore();
  drawBowlRim(ctx, bowl);
  const hover = beans.find((bean) => bean.id === hoverId);
  if (hover && hover.id !== hiddenId) {
    drawBean(ctx, hover, { lift: Math.min(10, hover.radius * 0.45), dark: hover.id === poisonId });
  }
}
