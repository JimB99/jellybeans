import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_BEAN_COUNT, DEFAULT_PAY } from "./game.js";
import { loadSaved, saveSaved } from "./storage.js";

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
  };
}

describe("storage", () => {
  it("returns defaults when nothing is saved", () => {
    const saved = loadSaved(memoryStorage());
    assert.equal(saved.beanCount, DEFAULT_BEAN_COUNT);
    assert.equal(saved.pay, DEFAULT_PAY);
    assert.equal(saved.best, null);
  });

  it("round-trips settings and a best", () => {
    const storage = memoryStorage();
    saveSaved(
      {
        beanCount: 40,
        pay: 250,
        best: { eaten: 12, beanCount: 40 },
      },
      storage,
    );
    assert.deepEqual(loadSaved(storage), {
      beanCount: 40,
      pay: 250,
      best: { eaten: 12, beanCount: 40 },
    });
  });

  it("ignores malformed JSON", () => {
    const storage = memoryStorage({ "jellybeans.v1": "{not json" });
    const saved = loadSaved(storage);
    assert.equal(saved.beanCount, DEFAULT_BEAN_COUNT);
    assert.equal(saved.best, null);
  });

  it("drops a best that does not match the saved bean count", () => {
    const storage = memoryStorage();
    saveSaved(
      {
        beanCount: 100,
        pay: 10000,
        best: { eaten: 9, beanCount: 50 },
      },
      storage,
    );
    assert.equal(loadSaved(storage).best, null);
  });
});
