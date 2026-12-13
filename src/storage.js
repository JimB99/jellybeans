import {
  DEFAULT_BEAN_COUNT,
  DEFAULT_PAY,
  parseBeanCount,
  parsePay,
} from "./game.js";

export const STORAGE_KEY = "jellybeans.v1";

function defaults() {
  return { beanCount: DEFAULT_BEAN_COUNT, pay: DEFAULT_PAY, best: null };
}

function sanitizeBest(best, beanCount) {
  if (!best || typeof best !== "object") return null;
  const eaten = Number(best.eaten);
  const bestCount = Number(best.beanCount);
  if (!Number.isFinite(eaten) || eaten <= 0) return null;
  if (bestCount !== beanCount) return null;
  return { eaten, beanCount };
}

export function loadSaved(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaults();
    const parsed = JSON.parse(raw);
    const beanCount = parseBeanCount(parsed.beanCount) ?? DEFAULT_BEAN_COUNT;
    const pay = parsePay(parsed.pay) ?? DEFAULT_PAY;
    return {
      beanCount,
      pay,
      best: sanitizeBest(parsed.best, beanCount),
    };
  } catch {
    return defaults();
  }
}

export function saveSaved(state, storage) {
  storage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      beanCount: state.beanCount,
      pay: state.pay,
      best: state.best,
    }),
  );
}
