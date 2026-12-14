export const DEFAULT_BEAN_COUNT = 100;
export const DEFAULT_PAY = 10000;
export const MIN_BEAN_COUNT = 1;
export const MAX_BEAN_COUNT = 1_000_000;
export const MIN_PAY = 1;
export const MAX_PAY = 1_000_000_000;
export const MOUND_THRESHOLD = 200;
export const MOUND_VISIBLE = 150;

export function formatGrouped(amount) {
  return Math.trunc(amount).toLocaleString("en-US");
}

export function formatMoney(amount) {
  return `${formatGrouped(amount)}€`;
}

export function formatOdds(remaining) {
  return `1 in ${formatGrouped(remaining)}`;
}

export function formatBest(best) {
  if (!best) return "";
  return `${best.eaten}/${best.beanCount}`;
}

export function visibleMoundSize({ remaining, beanCount }) {
  const cap = beanCount <= MOUND_THRESHOLD ? beanCount : MOUND_VISIBLE;
  return Math.min(remaining, cap);
}

export function formatEatenHint({ eaten, beanCount }) {
  return `${formatGrouped(eaten)} of ${formatGrouped(beanCount)} eaten`;
}

export function createRound({
  beanCount = DEFAULT_BEAN_COUNT,
  pay = DEFAULT_PAY,
  random = Math.random,
} = {}) {
  return {
    beanCount,
    pay,
    remaining: beanCount,
    eaten: 0,
    total: 0,
    status: "playing",
    random,
  };
}

export function eat(round) {
  if (round.status !== "playing" || round.remaining <= 0) {
    return round;
  }
  const remaining = round.remaining;
  const isPoison = round.random() < 1 / remaining;
  return {
    ...round,
    eaten: round.eaten + 1,
    total: round.total + round.pay,
    remaining: remaining - 1,
    status: isPoison ? "dead" : "playing",
  };
}

export function walkAway(round) {
  if (round.status !== "playing") {
    return round;
  }
  return { ...round, status: "walkedAway" };
}

export function updateBest(best, round) {
  if (round.status !== "walkedAway" || round.eaten <= 0) {
    return best;
  }
  if (!best || round.eaten > best.eaten) {
    return { eaten: round.eaten, beanCount: round.beanCount };
  }
  return best;
}

function parseIntInRange(raw, min, max) {
  if (raw === "" || raw === null || raw === undefined) return null;
  const n = Number.parseInt(String(raw).replace(/,/g, ""), 10);
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, n));
}

export function parseBeanCount(raw) {
  return parseIntInRange(raw, MIN_BEAN_COUNT, MAX_BEAN_COUNT);
}

export function parsePay(raw) {
  return parseIntInRange(raw, MIN_PAY, MAX_PAY);
}

export function shouldWarnBeanCountReset(best, nextBeanCount) {
  return Boolean(best) && best.beanCount !== nextBeanCount;
}
