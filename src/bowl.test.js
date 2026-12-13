import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addBeanToMound,
  createPile,
  hitTest,
  inMound,
  pointInBean,
  removeBean,
} from "./bowl.js";

function seeded(seed) {
  return function random() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe("createPile", () => {
  it("packs the requested number of beans", () => {
    const pile = createPile({ count: 100, width: 720, height: 520, random: seeded(1) });
    assert.equal(pile.beans.length, 100);
  });

  it("packs a single bean", () => {
    const pile = createPile({ count: 1, width: 400, height: 400, random: seeded(2) });
    assert.equal(pile.beans.length, 1);
    assert.ok(pile.beans[0].radius > 0);
  });

  it("keeps beans inside the mountain", () => {
    const pile = createPile({ count: 150, width: 800, height: 560, random: seeded(3) });
    for (const bean of pile.beans) {
      assert.ok(inMound(pile.bowl, bean.x, bean.y), `bean ${bean.id} outside mountain`);
    }
  });

  it("is wider at the base than at the peak", () => {
    const pile = createPile({ count: 100, width: 720, height: 520, random: seeded(9) });
    const ys = pile.beans.map((bean) => bean.y);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const span = maxY - minY;
    assert.ok(span > 520 * 0.36, span);
    const top = pile.beans.filter((bean) => bean.y <= minY + span * 0.28);
    const bottom = pile.beans.filter((bean) => bean.y >= maxY - span * 0.22);
    const widthOf = (beans) => Math.max(...beans.map((bean) => bean.x)) - Math.min(...beans.map((bean) => bean.x));
    assert.ok(bottom.length > 0 && top.length > 0);
    assert.ok(widthOf(bottom) > widthOf(top) * 1.25);
  });
});

describe("jellybean silhouette", () => {
  it("is an elongated jellybean, not a round candy", () => {
    const pile = createPile({ count: 40, width: 600, height: 480, random: seeded(4) });
    for (const bean of pile.beans) {
      assert.ok(bean.rx / bean.ry >= 1.5, `aspect ${bean.rx / bean.ry}`);
    }
  });

  it("hits along the bean and misses beside the waist", () => {
    const bean = { x: 100, y: 80, rotation: 0, bend: 0, rx: 20, ry: 10 };
    assert.equal(pointInBean(bean, 100, 80), true);
    assert.equal(pointInBean(bean, 118, 80), true);
    assert.equal(pointInBean(bean, 100, 92), false);
  });
});

describe("hitTest", () => {
  it("returns the frontmost bean at a point", () => {
    const pile = createPile({ count: 40, width: 600, height: 480, random: seeded(4) });
    const front = pile.beans.reduce((a, b) => (a.y >= b.y ? a : b));
    const hit = hitTest(pile.beans, front.x, front.y);
    assert.equal(hit.id, front.id);
  });

  it("misses empty space", () => {
    const pile = createPile({ count: 8, width: 500, height: 400, random: seeded(5) });
    assert.equal(hitTest(pile.beans, 2, 2), null);
  });
});

describe("removeBean and addBeanToMound", () => {
  it("removes the clicked bean", () => {
    const pile = createPile({ count: 20, width: 500, height: 400, random: seeded(6) });
    const id = pile.beans[3].id;
    const next = removeBean(pile, id);
    assert.equal(next.beans.length, 19);
    assert.equal(next.beans.some((bean) => bean.id === id), false);
  });

  it("refills the mound back to the target count", () => {
    let pile = createPile({ count: 150, width: 800, height: 560, random: seeded(7) });
    const removed = pile.beans[10].id;
    pile = removeBean(pile, removed);
    pile = addBeanToMound(pile, { random: seeded(8) });
    assert.equal(pile.beans.length, 150);
    assert.equal(pile.beans.some((bean) => bean.id === removed), false);
  });

  it("leaves other beans in place when one is eaten", () => {
    const pile = createPile({ count: 40, width: 600, height: 480, random: seeded(11) });
    const before = new Map(pile.beans.map((bean) => [bean.id, { x: bean.x, y: bean.y, color: bean.color }]));
    const removed = pile.beans[7].id;
    const next = removeBean(pile, removed);
    assert.equal(next.beans.length, 39);
    for (const bean of next.beans) {
      const prev = before.get(bean.id);
      assert.equal(bean.x, prev.x);
      assert.equal(bean.y, prev.y);
      assert.equal(bean.color, prev.color);
    }
  });

  it("keeps existing beans when the mound is refilled", () => {
    let pile = createPile({ count: 20, width: 500, height: 400, random: seeded(12) });
    const before = new Map(pile.beans.map((bean) => [bean.id, { x: bean.x, y: bean.y, color: bean.color }]));
    const removed = pile.beans[2].id;
    pile = removeBean(pile, removed);
    pile = addBeanToMound(pile, { random: seeded(13) });
    assert.equal(pile.beans.length, 20);
    for (const bean of pile.beans) {
      const prev = before.get(bean.id);
      if (!prev) continue;
      assert.equal(bean.x, prev.x);
      assert.equal(bean.y, prev.y);
      assert.equal(bean.color, prev.color);
    }
  });
});
