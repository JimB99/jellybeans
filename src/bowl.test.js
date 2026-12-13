import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addBeanToMound, createPile, hitTest, removeBean } from "./bowl.js";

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

  it("keeps beans inside the bowl ellipse", () => {
    const pile = createPile({ count: 150, width: 800, height: 560, random: seeded(3) });
    for (const bean of pile.beans) {
      const dx = (bean.x - pile.bowl.cx) / pile.bowl.rx;
      const dy = (bean.y - pile.bowl.cy) / pile.bowl.ry;
      assert.ok(dx * dx + dy * dy <= 1.05, `bean ${bean.id} outside bowl`);
    }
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
});
