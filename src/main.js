import {
  DEFAULT_BEAN_COUNT,
  DEFAULT_PAY,
  createRound,
  eat,
  formatBest,
  formatMoney,
  formatOdds,
  parseBeanCount,
  parsePay,
  shouldWarnBeanCountReset,
  updateBest,
  visibleMoundSize,
  walkAway,
} from "./game.js";
import {
  addBeanToMound,
  createPile,
  drawScene,
  hitTest,
  removeBean,
  rescalePile,
} from "./bowl.js";
import { loadSaved, saveSaved } from "./storage.js";

const els = {
  canvas: document.getElementById("bowl"),
  stage: document.getElementById("stage"),
  flyLayer: document.getElementById("fly-layer"),
  money: document.getElementById("money"),
  odds: document.getElementById("odds"),
  best: document.getElementById("best"),
  countLine: document.getElementById("count-line"),
  walkAway: document.getElementById("walk-away"),
  openSettings: document.getElementById("open-settings"),
  settingsDialog: document.getElementById("settings-dialog"),
  beanCount: document.getElementById("bean-count"),
  pay: document.getElementById("pay"),
  warn: document.getElementById("reset-warning"),
    settingsForm: document.getElementById("settings-form"),
    apply: document.getElementById("apply-settings"),
  defaults: document.getElementById("reset-defaults"),
  closeSettings: document.getElementById("close-settings"),
  confirmDialog: document.getElementById("confirm-dialog"),
  confirmText: document.getElementById("confirm-text"),
  confirmCancel: document.getElementById("confirm-cancel"),
  confirmOk: document.getElementById("confirm-ok"),
  endDialog: document.getElementById("end-dialog"),
  endTitle: document.getElementById("end-title"),
  endMoney: document.getElementById("end-money"),
  endDetail: document.getElementById("end-detail"),
  pourAgain: document.getElementById("pour-again"),
};

let settings = { beanCount: DEFAULT_BEAN_COUNT, pay: DEFAULT_PAY };
let best = null;
let round = createRound(settings);
let pile = null;
let ctx = null;
let hoverId = null;
let poisonId = null;
let eating = false;
let pendingSettings = null;

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function persist() {
  saveSaved({ beanCount: settings.beanCount, pay: settings.pay, best }, localStorage);
}

function sizeCanvas() {
  const rect = els.canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  els.canvas.width = Math.floor(width * dpr);
  els.canvas.height = Math.floor(height * dpr);
  ctx = els.canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { width, height };
}

function canvasPoint(event) {
  const rect = els.canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function draw() {
  if (!ctx || !pile) return;
  const canGrab = round.status === "playing" && !eating && hoverId != null;
  els.canvas.style.cursor = canGrab ? "pointer" : "default";
  els.stage.classList.toggle("is-dead", round.status === "dead");
  drawScene(ctx, pile, { hoverId, poisonId });
}

function renderHud() {
  els.money.textContent = formatMoney(round.total);
  if (round.status === "playing") {
    els.odds.textContent = round.remaining > 0 ? formatOdds(round.remaining) : "";
  } else if (round.status === "dead") {
    els.odds.textContent = "Poison";
  } else {
    els.odds.textContent = "Walked away";
  }
  els.best.textContent = best ? `Best ${formatBest(best)}` : "Best —";
  els.walkAway.disabled = round.status !== "playing" || round.eaten === 0;
  els.walkAway.textContent = `Walk away with ${formatMoney(round.total)}`;
  if (round.beanCount > 200) {
    els.countLine.hidden = false;
    els.countLine.textContent = `${round.remaining.toLocaleString("en-US")} in the bowl`;
  } else {
    els.countLine.hidden = true;
  }
}

function pour() {
  round = createRound({ beanCount: settings.beanCount, pay: settings.pay });
  const { width, height } = sizeCanvas();
  pile = createPile({
    count: visibleMoundSize(round),
    width,
    height,
  });
  hoverId = null;
  poisonId = null;
  eating = false;
  els.endDialog.close();
  renderHud();
  draw();
}

function flyPayout(bean, event, { poison = false } = {}) {
  const stage = els.stage.getBoundingClientRect();
  const money = els.money.getBoundingClientRect();
  const startX = event.clientX - stage.left;
  const startY = event.clientY - stage.top;
  const endX = money.left + money.width / 2 - stage.left;
  const endY = money.top + money.height / 2 - stage.top;
  const color = poison ? "#2a1d1a" : bean.color;
  const chip = document.createElement("div");
  chip.className = "fly-chip";
  chip.style.left = `${startX}px`;
  chip.style.top = `${startY}px`;
  chip.innerHTML = `<span class="fly-bean" style="background:${color}"></span><span class="fly-pay" style="color:${color}">+${formatMoney(round.pay)}</span>`;
  els.flyLayer.appendChild(chip);
  const animation = chip.animate(
    [
      { left: `${startX}px`, top: `${startY}px`, opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
      { left: `${endX}px`, top: `${endY}px`, opacity: 0, transform: "translate(-50%, -50%) scale(0.35)" },
    ],
    { duration: 560, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
  );
  return animation.finished.finally(() => chip.remove());
}

function nudgeTowardGap(hole) {
  pile = {
    ...pile,
    beans: [...pile.beans]
      .map((bean) => {
        const dx = hole.x - bean.x;
        const dy = hole.y - bean.y;
        const dist = Math.hypot(dx, dy);
        const reach = bean.radius * 7;
        if (dist === 0 || dist > reach) return bean;
        const w = 0.18 * (1 - dist / reach);
        return { ...bean, x: bean.x + dx * w, y: bean.y + dy * w };
      })
      .sort((a, b) => a.y - b.y || a.x - b.x || a.id - b.id),
  };
}

function showEnd(kind, { newBest = false } = {}) {
  const beans = `${round.eaten.toLocaleString("en-US")} ${round.eaten === 1 ? "jellybean" : "jellybeans"}`;
  if (kind === "dead") {
    els.endTitle.textContent = "That one was poison.";
    els.endDetail.textContent = `${beans}. Dying does not set a best.`;
  } else {
    els.endTitle.textContent = "You walked away.";
    els.endDetail.textContent = newBest
      ? `${beans}. New best ${formatBest(best)}.`
      : beans;
  }
  els.endMoney.textContent = formatMoney(round.total);
  els.endDialog.showModal();
}

async function eatBean(bean, event) {
  if (round.status !== "playing" || eating) return;
  eating = true;
  hoverId = null;
  const hole = { x: bean.x, y: bean.y };
  const shownTotal = round.total;
  round = eat(round);
  const died = round.status === "dead";
  if (died) poisonId = bean.id;
  pile = removeBean(pile, bean.id);
  const visible = visibleMoundSize(round);
  if (pile.beans.length < visible) {
    pile = addBeanToMound(pile);
  }
  nudgeTowardGap(hole);
  els.money.textContent = formatMoney(shownTotal);
  draw();
  if (!reducedMotion()) {
    await flyPayout(bean, event, { poison: died });
  }
  renderHud();
  draw();
  if (died) {
    showEnd("dead");
  }
  eating = false;
}

function onWalkAway() {
  if (round.status !== "playing" || round.eaten === 0) return;
  const previous = best;
  round = walkAway(round);
  best = updateBest(best, round);
  persist();
  renderHud();
  draw();
  const newBest = Boolean(best && (!previous || best.eaten > previous.eaten));
  showEnd("walkedAway", { newBest });
}

function fillSettingsFields() {
  els.beanCount.value = String(settings.beanCount);
  els.pay.value = String(settings.pay);
  refreshSettingsHint();
}

function refreshSettingsHint() {
  const beanCount = parseBeanCount(els.beanCount.value);
  if (beanCount != null && shouldWarnBeanCountReset(best, beanCount)) {
    els.warn.hidden = false;
    els.warn.textContent = `Changing the number of jellybeans will reset your high score of ${formatBest(best)}.`;
  } else {
    els.warn.hidden = true;
  }
}

function readSettingsFields() {
  const beanCount = parseBeanCount(els.beanCount.value);
  const pay = parsePay(els.pay.value);
  if (beanCount == null || pay == null) {
    els.warn.hidden = false;
    els.warn.textContent = "Enter a whole number for both fields.";
    return null;
  }
  els.beanCount.value = String(beanCount);
  els.pay.value = String(pay);
  return { beanCount, pay };
}

function applySettings(next, { confirmed = false } = {}) {
  if (shouldWarnBeanCountReset(best, next.beanCount) && !confirmed) {
    pendingSettings = next;
    els.confirmText.textContent = `Changing the number of jellybeans will reset your high score of ${formatBest(best)}.`;
    els.confirmDialog.showModal();
    return;
  }
  if (shouldWarnBeanCountReset(best, next.beanCount)) {
    best = null;
  }
  settings = next;
  persist();
  els.settingsDialog.close();
  pour();
}

els.canvas.addEventListener("pointermove", (event) => {
  if (!pile || round.status !== "playing" || eating) return;
  const point = canvasPoint(event);
  const hit = hitTest(pile.beans, point.x, point.y);
  const next = hit?.id ?? null;
  if (next !== hoverId) {
    hoverId = next;
    draw();
  }
});

els.canvas.addEventListener("pointerleave", () => {
  if (hoverId == null) return;
  hoverId = null;
  draw();
});

els.canvas.addEventListener("pointerdown", (event) => {
  if (!pile || round.status !== "playing" || eating) return;
  const point = canvasPoint(event);
  const bean = hitTest(pile.beans, point.x, point.y);
  if (!bean) return;
  event.preventDefault();
  eatBean(bean, event);
});

els.walkAway.addEventListener("click", onWalkAway);
els.openSettings.addEventListener("click", () => {
  fillSettingsFields();
  els.settingsDialog.showModal();
});
els.closeSettings.addEventListener("click", () => els.settingsDialog.close());
els.beanCount.addEventListener("input", refreshSettingsHint);
els.settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const next = readSettingsFields();
  if (next) applySettings(next);
});
els.defaults.addEventListener("click", () => {
  els.beanCount.value = String(DEFAULT_BEAN_COUNT);
  els.pay.value = String(DEFAULT_PAY);
  refreshSettingsHint();
  applySettings({ beanCount: DEFAULT_BEAN_COUNT, pay: DEFAULT_PAY });
});
els.confirmDialog.addEventListener("close", () => {
  pendingSettings = null;
});
els.confirmCancel.addEventListener("click", () => {
  els.confirmDialog.close();
});
els.confirmOk.addEventListener("click", () => {
  const next = pendingSettings;
  els.confirmDialog.close();
  if (next) applySettings(next, { confirmed: true });
});
els.pourAgain.addEventListener("click", () => {
  els.endDialog.close();
  pour();
});

new ResizeObserver(() => {
  if (!pile) return;
  const { width, height } = sizeCanvas();
  pile = rescalePile(pile, width, height);
  draw();
}).observe(els.canvas);

const saved = loadSaved(localStorage);
settings = { beanCount: saved.beanCount, pay: saved.pay };
best = saved.best;
fillSettingsFields();
pour();
